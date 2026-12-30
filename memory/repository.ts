import { checkPrivacy, blocked, protect, digest, registryDigest } from './ledger';
import { z } from 'zod';
import { isDeepStrictEqual } from 'node:util';
import { createKnowledgeUnit, knowledgeFields, type Evidence } from '../src/core/knowledge';
import {
  createKnowledgeRelation,
  createRelationCatalog,
  type RelationType,
  type RelationEndpoint,
} from '../src/core/relations';
import { compare, type Revision, type RevisionRef } from '../src/core/lifecycle-model';
import { Driver, fail, valid, guard } from './driver';
import { absolute, relative, managed, pin } from './paths';
import { inspect } from './schema';

const text = knowledgeFields.id.refine((v) => !v.includes('\0'));
const ref = z.strictObject({ kind: z.enum(['knowledge', 'relation']), id: text, revision: text });
const instant = z.iso.datetime({ offset: true });
const envelope = z.strictObject({
  ref,
  payload: z.unknown(),
  observedAt: instant.optional(),
  binding: z.strictObject({ source: text, target: text }).optional(),
  change: z.union([
    z.strictObject({ kind: z.enum(['legacy', 'initial']) }),
    z.strictObject({
      kind: z.enum(['correction', 'metadata']),
      previous: text,
      effectiveAt: z.union([instant, z.iso.date()]),
    }),
  ]),
});
const version = knowledgeFields.evidence.element.shape.address.shape.source.shape.revision;
const sourceFields = { root: text, path: text };
const command = z.discriminatedUnion('op', [
  z.strictObject({
    op: z.literal('root'),
    id: text,
    binding: text,
    permission: z.enum(['allowed', 'disabled']),
  }),
  z.strictObject({ op: z.literal('source'), id: text, kind: text, ...sourceFields }),
  z.strictObject({ op: z.literal('rebind'), id: text, ...sourceFields }),
  z.strictObject({ op: z.literal('version'), source: text, revision: version }),
  z.strictObject({ op: z.literal('locator'), kind: text, ref: text, source: text }),
  z.strictObject({ op: z.literal('entity'), ref: text }),
  z.strictObject({
    op: z.literal('type'),
    definition: z.strictObject({
      id: text,
      name: text,
      direction: z.enum(['directed', 'symmetric']),
    }),
  }),
  z.strictObject({ op: z.literal('append'), revision: envelope, expectedHead: text.nullable() }),
]);
export type Command = z.input<typeof command>;
const query = z.strictObject({ kind: z.enum(['entity', 'knowledge']), ref: text });
export const lookup = 'SELECT * FROM revisions WHERE kind=? AND id=? AND rev=?';
export const successor = 'SELECT rev FROM revisions WHERE kind=? AND id=? AND previous=?';
export const neighborhood = `SELECT DISTINCT e.id,e.rev FROM endpoints e JOIN revisions r
 ON r.kind=e.kind AND r.id=e.id AND r.rev=e.rev JOIN types t ON t.id=r.predicate
 WHERE e.target_kind=? AND e.ref=? AND (e.side=? OR t.direction='symmetric' OR ?='both')
 ORDER BY e.id,e.rev LIMIT ? OFFSET ?`;
type Version = Evidence['address']['source']['revision'];
export function pair(v: Version) {
  return 'sha256' in v ? ['sha256', v.sha256.toLowerCase()] : ['version', v.version];
}
export function catalog(db: Driver) {
  const custom: RelationType[] = [];
  const builtin = new Map(createRelationCatalog());
  for (const row of db.all('SELECT * FROM types')) {
    const t = {
      id: String(row.id),
      name: String(row.name),
      direction: row.direction as RelationType['direction'],
    };
    if (row.builtin) {
      if (!isDeepStrictEqual(builtin.get(t.id), t)) fail('INTEGRITY_ERROR');
      builtin.delete(t.id);
    } else custom.push(t);
  }
  if (builtin.size) fail('INTEGRITY_ERROR');
  try {
    createRelationCatalog(custom);
  } catch {
    fail('INTEGRITY_ERROR');
  }
  return custom;
}
function validate(input: z.infer<typeof envelope>, types: RelationType[]): Revision {
  const payload =
    input.ref.kind === 'knowledge'
      ? createKnowledgeUnit(input.payload)
      : createKnowledgeRelation(input.payload, types);
  if (payload.id !== input.ref.id || (input.binding && input.ref.kind !== 'relation'))
    fail('VALIDATION_FAILED');
  return { ...input, payload };
}
function project(r: Revision) {
  const { payload: p, change: c, binding } = r;
  const predicate = 'type' in p ? p.type : null;
  const endpoints =
    'type' in p
      ? (['source', 'target'] as const).map((side) => {
          const e = p[side];
          if (binding && e.kind !== 'knowledge') fail('REFERENCE_MISSING');
          return [
            side,
            e.kind,
            e.ref,
            binding?.[side] ?? null,
            e.kind === 'entity' ? e.ref : null,
            e.kind === 'knowledge' ? e.ref : null,
          ];
        })
      : [];
  const evidence = p.evidence.map((e, i) => {
    const s = e.address.source;
    return [i, e.role, s.kind, s.ref, ...pair(s.revision)];
  });
  return {
    columns: [
      'previous' in c ? c.previous : null,
      r.observedAt ?? null,
      'effectiveAt' in c ? c.effectiveAt : null,
      predicate,
      'claim' in p ? (p.entity?.ref ?? null) : null,
    ],
    endpoints,
    evidence,
  };
}
function append(db: Driver, r: Revision, head: string | null, types: RelationType[]) {
  const { kind, id, revision } = r.ref;
  const pk = [kind, id, revision],
    { columns, endpoints, evidence } = project(r);
  const current = db.scalar('SELECT head FROM records WHERE kind=? AND id=?', kind, id) ?? null;
  if (current !== head || columns[0] !== head || head === revision || db.one(lookup, ...pk))
    fail('REVISION_CONFLICT');
  if (head === null) db.run('INSERT INTO records VALUES(?,?,?)', kind, id, revision);
  else {
    read(db, { kind, id, revision: head }, types);
    const parent = db.one(lookup, kind, id, head);
    if (!parent || db.one(successor, kind, id, head)) fail('INTEGRITY_ERROR');
    if (parent.effective && columns[2] && compare(columns[2], String(parent.effective)) === -1)
      fail('VALIDATION_FAILED');
    db.run('UPDATE records SET head=? WHERE kind=? AND id=?', revision, kind, id);
  }
  db.run('INSERT INTO revisions VALUES(?,?,?,?,?,?,?,?,?)', ...pk, ...columns, JSON.stringify(r));
  for (const values of endpoints)
    db.run('INSERT INTO endpoints VALUES(?,?,?,?,?,?,?,?,?)', ...pk, ...values);
  for (const [ordinal, role, format, ref, tag, value] of evidence) {
    const source = db.scalar('SELECT source FROM locators WHERE kind=? AND ref=?', format, ref);
    if (!source) fail('REFERENCE_MISSING');
    db.run(
      'INSERT INTO evidence VALUES(?,?,?,?,?,?,?,?,?,?)',
      ...pk,
      ordinal,
      role,
      format,
      ref,
      source,
      tag,
      value,
    );
  }
}
export function read(db: Driver, request: RevisionRef, types: RelationType[]) {
  const pk = [request.kind, request.id, request.revision];
  const row = db.one(lookup, ...pk);
  if (!row) fail('NOT_FOUND');
  try {
    const r = validate(envelope.parse(JSON.parse(String(row.body))), types);
    const { columns, endpoints, evidence } = project(r);
    const head = db.scalar(
      'SELECT head FROM records WHERE kind=? AND id=?',
      request.kind,
      request.id,
    );
    if (!head || (head === request.revision) === Boolean(db.one(successor, ...pk)))
      fail('INTEGRITY_ERROR');
    const ends = db
      .all(
        'SELECT side,target_kind,ref,bound,entity,knowledge FROM endpoints WHERE kind=? AND id=? AND rev=? ORDER BY side',
        ...pk,
      )
      .map((v) => Object.values(v));
    const items = db
      .all(
        `SELECT e.ordinal,e.role,e.format,e.ref,e.tag,e.value FROM evidence e
 JOIN locators l ON l.kind=e.format AND l.ref=e.ref AND l.source=e.source
 JOIN versions v ON v.source=e.source AND v.tag=e.tag AND v.value=e.value
 WHERE e.kind=? AND e.id=? AND e.rev=? ORDER BY e.ordinal`,
        ...pk,
      )
      .map((v) => Object.values(v));
    if (
      !isDeepStrictEqual(r.ref, request) ||
      !isDeepStrictEqual(columns, [
        row.previous,
        row.observed,
        row.effective,
        row.predicate,
        row.subject,
      ]) ||
      !isDeepStrictEqual(ends, endpoints) ||
      !isDeepStrictEqual(items, evidence)
    )
      fail('INTEGRITY_ERROR');
    return r;
  } catch {
    fail('INTEGRITY_ERROR');
  }
}
export function execute(db: Driver, input: Command, types: RelationType[], guarded = false) {
  const c = command.parse(input);
  if (guarded) protect(db, c);
  switch (c.op) {
    case 'root':
      db.run('INSERT INTO roots VALUES(?,?,?)', c.id, absolute(c.binding), c.permission);
      break;
    case 'source':
      db.run('INSERT INTO sources VALUES(?,?,?,?)', c.id, c.kind, c.root, relative(c.path));
      break;
    case 'rebind':
      if (db.scalar('PRAGMA user_version') === 3) {
        const old = db.one('SELECT root,path FROM sources WHERE id=?', c.id);
        if (old)
          db.run(
            'INSERT OR IGNORE INTO former_paths VALUES(?,?)',
            c.id,
            digest('path', old.root, old.path),
          );
      }
      if (
        !db.run('UPDATE sources SET root=?,path=? WHERE id=?', c.root, relative(c.path), c.id)
          .changes
      )
        fail('NOT_FOUND');
      break;
    case 'version':
      db.run('INSERT INTO versions VALUES(?,?,?)', c.source, ...pair(c.revision));
      break;
    case 'locator':
      db.run('INSERT INTO locators VALUES(?,?,?)', c.kind, c.ref, c.source);
      break;
    case 'entity':
      db.run('INSERT INTO entities VALUES(?)', c.ref);
      break;
    case 'type':
      types.push(c.definition);
      valid(() => createRelationCatalog(types));
      db.run(
        'INSERT INTO types VALUES(?,?,?,0)',
        c.definition.id,
        c.definition.name,
        c.definition.direction,
      );
      break;
    case 'append':
      append(
        db,
        valid(() => validate(c.revision, types)),
        c.expectedHead,
        types,
      );
      break;
  }
}

// One synchronous owner per managed path in the utility isolate, plus SQLite's cross-process lock.
const writing = new Set<string>();
export function owner(db: Driver, profile: string, id: string) {
  const file = managed(profile, id),
    verify = pin(profile, id);
  let closed = false;
  function transaction<T>(write: boolean, fn: (generation: number) => T) {
    return guard(() => {
      if (closed) fail('NOT_FOUND');
      if (writing.has(file)) fail('BUSY');
      verify();
      writing.add(file);
      try {
        return db.transaction(write, () => {
          const row = db.one('SELECT id,generation FROM workspace');
          if (row?.id !== id) fail('WORKSPACE_MISMATCH');
          return fn(Number(row.generation));
        });
      } finally {
        writing.delete(file);
      }
    });
  }
  return {
    transaction,
    close() {
      if (!closed) {
        if (writing.has(file)) fail('BUSY');
        db.close();
        closed = true;
      }
    },
  };
}
export function repository(db: Driver, profile: string, id: string) {
  const { transaction, close } = owner(db, profile, id);
  return {
    id,
    close,
    generation() {
      return transaction(false, (g) => g);
    },
    integrity() {
      return transaction(false, (generation) => {
        const report = inspect(db, id),
          types = catalog(db);
        let checked = 0;
        for (const row of db.iterate('SELECT kind,id,rev FROM revisions')) {
          read(
            db,
            {
              kind: row.kind as RevisionRef['kind'],
              id: String(row.id),
              revision: String(row.rev),
            },
            types,
          );
          checked++;
        }
        return { ...report, generation, checked };
      });
    },
    batch(expected: number, commands: readonly Command[], signal?: AbortSignal) {
      return transaction(true, (g) => {
        if (!Number.isSafeInteger(expected) || g !== expected) fail('REVISION_CONFLICT');
        if (!Array.isArray(commands) || !commands.length) fail('VALIDATION_FAILED');
        const guarded = checkPrivacy(db),
          v3 = db.scalar('PRAGMA user_version') === 3;
        let added = 0,
          metadata = false;
        const types = catalog(db);
        for (const item of commands) {
          if (signal?.aborted) fail('CANCELLED');
          if (v3 && !metadata && item.op !== 'append') {
            if (db.scalar('SELECT registry FROM seals') !== registryDigest(db))
              fail('INTEGRITY_ERROR');
            metadata = true;
          }
          execute(db, item, types, guarded);
          if (item.op === 'append') added++;
        }
        if (signal?.aborted) fail('CANCELLED');
        if (metadata) db.run('UPDATE seals SET registry=?', registryDigest(db));
        if (v3 && added) db.run('UPDATE seals SET revisions=revisions+?', added);
        db.run('UPDATE workspace SET generation=generation+1');
        return g + 1;
      });
    },
    rawRegistry() {
      return transaction(false, (generation) => {
        const active = checkPrivacy(db);
        const visible = (id: unknown) => !active || !blocked(db, 'source', id);
        return {
          generation,
          roots: db.all('SELECT * FROM roots ORDER BY id'),
          sources: db.all('SELECT * FROM sources ORDER BY id').filter((r) => visible(r.id)),
          versions: db
            .all('SELECT * FROM versions ORDER BY source,tag,value')
            .filter((r) => visible(r.source)),
          locators: db
            .all('SELECT * FROM locators ORDER BY kind,ref')
            .filter((r) => visible(r.source)),
          customTypes: catalog(db),
        };
      });
    },
    rawExact(request: RevisionRef) {
      return transaction(false, (generation) => {
        const r = ref.parse(request);
        if (checkPrivacy(db) && blocked(db, 'record', r.kind, r.id)) fail('NOT_FOUND');
        return { generation, revision: read(db, r, catalog(db)) };
      });
    },
    rawNeighbors(
      endpoint: RelationEndpoint,
      direction: 'incoming' | 'outgoing' | 'both' = 'both',
      limit = 100,
      offset = 0,
    ) {
      return transaction(false, (generation) => {
        const e = query.parse(endpoint);
        z.enum(['incoming', 'outgoing', 'both']).parse(direction);
        z.int().min(1).max(100).parse(limit);
        z.int().nonnegative().parse(offset);
        const types = catalog(db);
        const active = checkPrivacy(db);
        const rows = db.all(
          active ? neighborhood.split(' LIMIT')[0] : neighborhood,
          e.kind,
          e.ref,
          direction === 'incoming' ? 'target' : 'source',
          direction,
          ...(active ? [] : [limit, offset]),
        );
        return {
          generation,
          revisions: (active
            ? rows
                .filter((v) => !blocked(db, 'record', 'relation', v.id))
                .slice(offset, offset + limit)
            : rows
          ).map((v) =>
            read(db, { kind: 'relation', id: String(v.id), revision: String(v.rev) }, types),
          ),
        };
      });
    },
  };
}
export type Workspace = ReturnType<typeof repository>;
