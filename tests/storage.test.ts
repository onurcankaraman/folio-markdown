import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { Driver } from '../memory/driver';
import { initialize, migrate, inspect } from '../memory/schema';
import { createSnapshot } from '../src/core/lifecycle-model';
import { type KnowledgeRelation } from '../src/core/relations';
import { registry } from '../memory/registry';
import { append, edge, ref, revise, seed, unit } from './storage-fixture';

const cleanup: (() => void)[] = [];
afterEach(() => {
  while (cleanup.length) cleanup.pop()!();
});
function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'folio-memory-'));
  cleanup.push(() => fs.rmSync(root, { recursive: true, force: true }));
  const profile = path.join(root, 'profile'),
    project = path.join(root, 'project');
  fs.mkdirSync(profile);
  fs.mkdirSync(project);
  const reg = registry(profile, 'create'),
    id = reg.create('Demo'),
    db = reg.open(id);
  const file = path.join(profile, 'workspaces', id, 'memory.sqlite');
  cleanup.push(
    () => reg.close(),
    () => db.close(),
  );
  return { root, profile, project, reg, id, db, file };
}
describe('P004.1 storage', () => {
  it('A05 reopens immutable records after rename', () => {
    const { reg, id, db, project } = fixture();
    db.batch(0, [...seed(project), append(unit('a')), append(unit('b')), append(edge('ab'))]);
    db.close();
    reg.rename(id, 'new');
    const next = reg.open(id);
    expect(next.rawExact(ref('a')).revision).toStrictEqual(unit('a'));
    expect(next.rawNeighbors({ kind: 'knowledge', ref: 'a' }).revisions).toEqual([edge('ab')]);
    expect(next.integrity()).toMatchObject({
      generation: 1,
      foreignKeys: 1,
      synchronous: 2,
      journal: 'delete',
    });
    next.close();
  });
});

function sql(file: string, fn: (raw: DatabaseSync) => void) {
  const raw = new DatabaseSync(file);
  try {
    raw.exec('PRAGMA foreign_keys=ON');
    fn(raw);
  } finally {
    raw.close();
  }
}
const custom = {
  op: 'type',
  definition: { id: 'user:link', name: 'Link', direction: 'symmetric' },
} as const;
const catalogPath = (profile: string) => path.join(profile, 'workspaces', 'catalog.sqlite');

it('A06 metadata catalog has no claims, evidence, indexes or relation tables', () => {
  const { profile, project, db } = fixture();
  db.batch(0, [...seed(project), append(unit('secret'))]);
  sql(catalogPath(profile), (raw) => {
    expect(raw.prepare("SELECT name FROM sqlite_schema WHERE type='table'").all()).toEqual([
      { name: 'workspaces' },
    ]);
    expect(Object.keys(raw.prepare('SELECT * FROM workspaces').get()!)).toEqual([
      'id',
      'label',
      'state',
      'location',
    ]);
  });
  expect(fs.readFileSync(catalogPath(profile)).includes('Sentetik')).toBe(false);
});
it('A07 explicitly recovers lost catalog and pending registration without replacing missing memory', () => {
  const { profile, reg, db, project, file, id } = fixture();
  db.batch(0, [...seed(project), append(unit('a'))]);
  db.close();
  reg.close();
  fs.renameSync(catalogPath(profile), catalogPath(profile) + '.old');
  expect(() => registry(profile, 'open')).toThrow(/NOT_FOUND/);
  const fresh = registry(profile, 'create');
  cleanup.push(() => fresh.close());
  expect(fresh.list()).toEqual([]);
  fresh.register(id, 'again');
  sql(catalogPath(profile), (raw) => raw.exec("UPDATE workspaces SET state='pending'"));
  expect(() => fresh.open(id)).toThrow(/NOT_FOUND/);
  fresh.register(id, 'again');
  const reopened = fresh.open(id);
  expect(reopened.rawExact(ref('a')).generation).toBe(1);
  reopened.close();
  fs.renameSync(file, file + '.moved');
  expect(() => fresh.open(id)).toThrow(/NOT_FOUND/);
  expect(fs.existsSync(file)).toBe(false);
});
it('A08 isolates equal names and IDs, including local catalogs and database identity', () => {
  const { reg, id, db, project, file, profile } = fixture();
  const other = reg.create('Demo'),
    second = reg.open(other);
  expect(other).not.toBe(id);
  db.batch(0, [...seed(project), custom, append(unit('a'))]);
  expect(second.rawRegistry()).toMatchObject({ roots: [], sources: [], customTypes: [] });
  expect(() => second.batch(0, [append(unit('a'))])).toThrow(/REFERENCE_MISSING/);
  second.batch(0, [...seed(project), append(unit('a'))]);
  expect(() => second.batch(1, [append(edge('x', 'a', 'a', 'user:link'))])).toThrow(
    /VALIDATION_FAILED/,
  );
  second.close();
  db.close();
  fs.copyFileSync(file, path.join(profile, 'workspaces', other, 'memory.sqlite'));
  expect(() => reg.open(other)).toThrow(/WORKSPACE_MISMATCH/);
});
it('A09 A10 stores multiple root permissions, never changes source directories', () => {
  const { db, root, project, file, profile, id } = fixture();
  fs.writeFileSync(path.join(project, '.gitignore'), 'sentinel');
  db.batch(0, [
    ...seed(project),
    { op: 'root', id: 'other', binding: path.join(root, 'unavailable'), permission: 'disabled' },
  ]);
  expect(db.rawRegistry().roots.map((r) => r.permission)).toEqual(['disabled', 'allowed']);
  expect(file).toBe(path.join(profile, 'workspaces', id, 'memory.sqlite'));
  expect(fs.readdirSync(project)).toEqual(['.gitignore']);
  expect(fs.readFileSync(path.join(project, '.gitignore'), 'utf8')).toBe('sentinel');
  if (process.platform !== 'win32') {
    expect(fs.statSync(file).mode & 0o777).toBe(0o600);
    expect(fs.statSync(path.dirname(file)).mode & 0o777).toBe(0o700);
  }
});
it('A11 denies traversal, UNC, alternate streams, invalid roots, symlinks and journal redirects', () => {
  const { reg, db, project, file, id } = fixture();
  for (const value of ['../escape', '/tmp/a', 'C:relative', '\\\\server\\path'])
    expect(() => reg.open(value)).toThrow(/UNSAFE_PATH/);
  db.batch(0, seed(project));
  for (const value of ['../a', '/absolute', 'c:/win', 'a:b', 'a//b', 'a/..', 'a\\b', 'con', 'a.'])
    expect(() => db.batch(1, [{ op: 'rebind', id: 's', root: 'root', path: value }])).toThrow(
      /UNSAFE_PATH/,
    );
  expect(() => db.batch(1, [{ op: 'rebind', id: 's', root: 'missing', path: 'ok' }])).toThrow(
    /REFERENCE_MISSING/,
  );
  fs.symlinkSync(path.join(project, 'outside'), file + '-journal');
  expect(() => db.batch(1, [append(unit('a'))])).toThrow(/UNSAFE_PATH/);
  expect(fs.readdirSync(project)).toEqual([]);
  db.close();
  fs.unlinkSync(file + '-journal');
  fs.renameSync(file, file + '.saved');
  fs.symlinkSync(file + '.saved', file);
  expect(() => reg.open(id)).toThrow(/UNSAFE_PATH/);
});
it('A12 A13 distinct sources with same hash, typed versions and stable locator after rebind', () => {
  const { db, project } = fixture(),
    hash = 'A'.repeat(64);
  db.batch(0, [
    ...seed(project),
    { op: 'source', id: 's2', kind: 'markdown', root: 'root', path: 'other.md' },
    ...['s', 's2'].map((source) => ({
      op: 'version' as const,
      source,
      revision: { sha256: hash },
    })),
    { op: 'rebind', id: 's', root: 'root', path: 'new.md' },
  ]);
  const a = unit('a');
  a.payload.evidence[0].address.source.revision = { version: hash };
  expect(() => db.batch(1, [append(a)])).toThrow(/REFERENCE_MISSING/);
  a.payload.evidence[0].address.source.revision = { sha256: hash };
  db.batch(1, [append(a)]);
  expect(db.rawExact(a.ref).revision).toStrictEqual(a);
  expect(db.rawRegistry()).toMatchObject({
    sources: [{ path: 'new.md' }, { path: 'other.md' }],
    versions: [{ value: hash.toLowerCase() }, { value: 'V1' }, { value: hash.toLowerCase() }],
    locators: [{ ref: 'old/doc.md', source: 's' }],
  });
});
it('A14 rejects malformed JSON, invalid claims, provenance and extra fields', () => {
  const { db } = fixture();
  for (const payload of [
    '{',
    { ...unit('a').payload, claim: ' ' },
    { ...unit('a').payload, provenance: {} },
    { ...unit('a').payload, extra: true },
  ]) {
    expect(() => db.batch(0, [append({ ...unit('a'), payload: payload as never })])).toThrow(
      /VALIDATION_FAILED/,
    );
  }
  expect(db.generation()).toBe(0);
});
it('A15 preserves legacy, bound and unbound revision envelopes without inventing dates', () => {
  const { db, project } = fixture(),
    legacy = unit('a'),
    r = edge('r', 'a', 'b', 'user:link');
  legacy.change = { kind: 'legacy' };
  delete legacy.observedAt;
  delete r.binding;
  const records = [legacy, unit('b'), edge('ab'), r];
  db.batch(0, [...seed(project), custom, ...records.map(append)]);
  for (const record of records) expect(db.rawExact(record.ref).revision).toStrictEqual(record);
});
it('A16 rejects missing version, locator, logical endpoint or entity without partial writes', () => {
  const { db, project } = fixture();
  const missing = unit('x');
  missing.payload.evidence[0].address.source.revision = { version: 'absent' };
  const unknown = unit('y');
  unknown.payload.evidence[0].address.source.ref = 'new';
  const entity = edge('e');
  delete entity.binding;
  (entity.payload as KnowledgeRelation).target.kind = 'entity';
  for (const r of [missing, unknown, edge('r'), entity]) {
    expect(() => db.batch(0, [...seed(project), append(unit('a')), append(r)])).toThrow(
      /REFERENCE_MISSING/,
    );
    expect(db.rawRegistry()).toMatchObject({ generation: 0, sources: [] });
  }
});
it('A17 separates typed refs and requires both bindings on the correct knowledge endpoints', () => {
  const { db, project } = fixture(),
    r = edge('r', 'a', 'a');
  delete r.binding;
  (r.payload as KnowledgeRelation).target.kind = 'entity';
  db.batch(0, [
    ...seed(project),
    { op: 'entity', ref: 'a' },
    append(unit('a')),
    append(unit('b')),
    append(revise(unit('a'))),
    append(r),
  ]);
  expect(db.rawNeighbors({ kind: 'entity', ref: 'a' }, 'incoming').revisions).toEqual([r]);
  expect(db.rawNeighbors({ kind: 'knowledge', ref: 'a' }, 'incoming').revisions).toEqual([]);
  expect(() =>
    db.batch(1, [append({ ...edge('wrong'), binding: { source: 'z', target: 'a' } })]),
  ).toThrow(/REFERENCE_MISSING/);
  expect(() =>
    db.batch(1, [
      append({
        ...r,
        ref: ref('r2', 'relation'),
        payload: { ...r.payload, id: 'r2' },
        binding: { source: 'z', target: 'z' },
      }),
    ]),
  ).toThrow(/REFERENCE_MISSING/);
});
it('A18 immutable type catalog, symmetric single rows and deterministic pages', () => {
  const { db, project } = fixture();
  const links = [edge('one', 'a', 'b', 'user:link'), edge('two', 'a', 'a', 'EQUIVALENT_TO')];
  db.batch(0, [
    ...seed(project),
    custom,
    append(unit('a')),
    append(unit('b')),
    ...links.map(append),
  ]);
  for (const id of ['SUPPORTS', 'user:link'])
    expect(() => db.batch(1, [{ op: 'type', definition: { ...custom.definition, id } }])).toThrow(
      /VALIDATION_FAILED/,
    );
  const a = { kind: 'knowledge' as const, ref: 'a' };
  expect(db.rawNeighbors(a, 'incoming').revisions).toEqual(links);
  expect(db.rawNeighbors(a, 'both', 1, 1).revisions).toEqual([links[1]]);
  expect(db.rawNeighbors({ ...a, ref: 'b' }, 'outgoing').revisions).toEqual([links[0]]);
  expect(() => db.rawNeighbors(a, 'both', 101)).toThrow(/VALIDATION_FAILED/);
});
it('A19 rejects duplicate, self, gap, wrong kind, reversed time and competing successors', () => {
  const { db, project } = fixture(),
    a = unit('a'),
    b = revise(a);
  db.batch(0, [...seed(project), append(a)]);
  for (const bad of [
    a,
    revise(a, 'z'),
    revise(unit('absent')),
    { ...a, ref: ref('a', 'relation') },
    { ...a, payload: { ...a.payload, claim: 'changed' } },
  ])
    expect(() => db.batch(1, [append(bad)])).toThrow(/REVISION_CONFLICT|VALIDATION_FAILED/);
  db.batch(1, [append(b)]);
  expect(() => db.batch(2, [append(revise(a, 'branch'))])).toThrow(/REVISION_CONFLICT/);
  const back = revise(b, 'back');
  if ('effectiveAt' in back.change) back.change.effectiveAt = '2026-01-01';
  expect(() => db.batch(2, [append(back)])).toThrow(/VALIDATION_FAILED/);
  expect(db.rawExact(b.ref).revision).toEqual(b);
});

it('A20 lifecycle v1 fixture preserves typed signals, binding, controls and forget references', () => {
  const { db, file, project } = fixture();
  const revisions = [unit('a'), unit('b'), edge('r', 'a', 'b', 'SUPERSEDES')];
  db.batch(0, [...seed(project), ...revisions.map(append)]);
  const recordedAt = '2026-02-01T12:00:00+03:00',
    effectiveAt = '2026-02-01',
    context = revisions[0].payload.context;
  const binding = revisions[2].binding!,
    link = revisions[2].ref;
  const cut = { context, effectiveAsOf: effectiveAt, knownAsOf: recordedAt };
  const snapshot = createSnapshot({
    schemaVersion: 1,
    policy: 'strict',
    ...cut,
    revisions,
    customTypes: [],
    events: [
      {
        id: 'event',
        type: 'accept',
        reason: 'demo',
        origin: 'user',
        ref: link,
        binding,
        context,
        recordedAt,
        effectiveAt,
        authority: { ref: link, binding, context, effectiveAt, allowed: true },
      },
      {
        id: 'event2',
        type: 'review',
        reason: 'pilot',
        origin: 'source',
        ref: link,
        recordedAt,
        effectiveAt,
      },
    ],
    observations: [
      {
        id: 'obs',
        source: revisions[0].payload.evidence[0].address.source,
        status: 'changed',
        observedAt: recordedAt,
      },
    ],
    checks: [{ ...cut, ref: link, trusted: true, conditions: 'satisfied' }],
    tombstones: [link],
    forget: [{ source: { kind: 'markdown', ref: 'old/doc.md' }, state: 'requested' }],
  });
  sql(file, (raw) => {
    const event = raw.prepare(
      "INSERT INTO signals(id,family,kind,record,rev,body) VALUES(?,'event','relation','r','z',?)",
    );
    for (const e of snapshot.events) event.run(e.id, JSON.stringify(e));
    const observation = raw.prepare(
      "INSERT INTO signals(id,family,source,tag,value,body) VALUES(?,'observation','s','version','V1',?)",
    );
    observation.run('obs', JSON.stringify(snapshot.observations[0]));
    expect(() => observation.run('event', '{}')).toThrow(/UNIQUE/);
    const bind = raw.prepare(
      "INSERT INTO acceptance_bindings VALUES('event','relation','r','z',?,?)",
    );
    expect(() => bind.run('source', 'absent')).toThrow(/FOREIGN KEY/);
    bind.run('source', 'z');
    bind.run('target', 'z');
    const control = raw.prepare(
      "INSERT INTO controls(family,kind,record,rev,body) VALUES(?,'relation','r',?,?)",
    );
    for (const family of ['check', 'tombstone']) {
      expect(() => control.run(family, 'missing', '{}')).toThrow(/FOREIGN KEY/);
      control.run(family, 'z', JSON.stringify(family === 'check' ? snapshot.checks[0] : link));
    }
    raw
      .prepare("INSERT INTO forget_requests(format,ref,body) VALUES('markdown','old/doc.md',?)")
      .run(JSON.stringify(snapshot.forget[0]));
    const bodies = (query: string) =>
      raw
        .prepare(query)
        .all()
        .map((r) => JSON.parse(String(r.body)));
    expect(bodies('SELECT body FROM signals ORDER BY rowid')).toStrictEqual([
      ...snapshot.events,
      ...snapshot.observations,
    ]);
    expect(bodies('SELECT body FROM controls ORDER BY rowid')).toStrictEqual([
      ...snapshot.checks,
      ...snapshot.tombstones,
    ]);
    expect(bodies('SELECT body FROM forget_requests')).toStrictEqual(snapshot.forget);
  });
  expect(db.integrity().integrity).toBe('ok');
});
it('A21 two connections cannot both win the same generation or head', () => {
  const { db, reg, project, id } = fixture(),
    other = reg.open(id);
  cleanup.push(() => other.close());
  db.batch(0, [...seed(project), append(unit('a'))]);
  const stale = other.generation(),
    cmd = append(revise(unit('a'), 'new'));
  expect(db.batch(stale, [cmd])).toBe(2);
  expect(() => other.batch(stale, [cmd])).toThrow(/REVISION_CONFLICT/);
  expect(() => other.batch(2, [append(revise(unit('a'), 'other'))])).toThrow(/REVISION_CONFLICT/);
  expect(other.rawExact(ref('a', 'knowledge', 'new')).generation).toBe(2);
});
it('A22 validation, SQL, cancellation and thrown mid-batch faults roll back all projections', () => {
  const { db, project, file } = fixture();
  const commands = [...seed(project), append(unit('a')), append(unit('b')), append(edge('r'))];
  expect(() => db.batch(0, [...commands, { op: 'entity', ref: '' }])).toThrow(/VALIDATION_FAILED/);
  expect(() => db.batch(0, [...commands, commands[0]])).toThrow(/VALIDATION_FAILED/);
  const cancel = new AbortController();
  const faulty = [...commands, commands[0]];
  Object.defineProperty(faulty, commands.length, {
    configurable: true,
    get() {
      throw Error('secret');
    },
  });
  expect(() => db.batch(0, faulty)).toThrow(/^IO_ERROR$/);
  Object.defineProperty(faulty, commands.length, {
    get() {
      cancel.abort();
      return commands[0];
    },
  });
  expect(() => db.batch(0, faulty, cancel.signal)).toThrow(/CANCELLED/);
  expect(db.generation()).toBe(0);
  sql(file, (d) => {
    for (const table of ['records', 'evidence', 'revisions', 'endpoints', 'roots'])
      expect(d.prepare('SELECT count(*) n FROM ' + table).get()!.n).toBe(0);
  });
  expect(db.batch(0, commands)).toBe(1);
});
it('A23 real subprocess death rolls back dirty pages and preserves committed history', async () => {
  const { db, reg, id, project, file } = fixture();
  db.batch(0, [...seed(project), append(unit('a'))]);
  const child = fork(path.resolve('scripts/storage/lock.cjs'), [file], {
    execArgv: [],
    stdio: ['ignore', 'ignore', 'inherit', 'ipc'],
  });
  const exit = once(child, 'exit');
  try {
    await Promise.race([
      once(child, 'message'),
      exit.then(() => {
        throw Error('Lock process exited early');
      }),
    ]);
    expect(fs.statSync(file + '-journal').size).toBeGreaterThan(0);
    expect(() => db.batch(1, [append(unit('b'))])).toThrow(/BUSY/);
    db.close();
  } finally {
    child.kill('SIGKILL');
    await exit;
  }
  const after = reg.open(id);
  cleanup.push(() => after.close());
  expect(after.integrity()).toMatchObject({ generation: 1, integrity: 'ok' });
  expect(after.rawExact(ref('a')).revision).toStrictEqual(unit('a'));
  sql(file, (raw) => expect(raw.prepare('SELECT count(*) n FROM entities').get()!.n).toBe(0));
});
it('A24 real busy at COMMIT rolls back then permits a clean retry', () => {
  const { db, file, project } = fixture();
  sql(file, (d) => {
    d.exec('BEGIN; SELECT * FROM workspace');
    expect(() => db.batch(0, seed(project))).toThrow(/BUSY/);
    d.exec('ROLLBACK');
  });
  expect(db.generation()).toBe(0);
  expect(db.batch(0, seed(project))).toBe(1);
});
it('A25 verified pre-migration copy, abort before DDL, rollback and successful upgrade', () => {
  const { root } = fixture(),
    id = randomUUID(),
    file = path.join(root, 'old.sqlite');
  initialize(file, id, 1);
  const d = new Driver(file);
  try {
    d.run("INSERT INTO entities VALUES('preserved')");
    for (const stage of ['backup', 'upgrade']) {
      let injected = false;
      expect(() =>
        migrate(d, file, id, (s) => {
          if (stage === s) {
            injected = true;
            throw Error('injected');
          }
        }),
      ).toThrow(/IO_ERROR/);
      expect(injected).toBe(true);
      expect(inspect(d, id).version).toBe(1);
      expect(d.scalar('SELECT ref FROM entities')).toBe('preserved');
    }
    migrate(d, file, id);
    migrate(d, file, id);
    expect(inspect(d, id).version).toBe(2);
    expect(d.scalar('SELECT ref FROM entities')).toBe('preserved');
    const copies = fs.readdirSync(root).filter((v) => v.includes('.pre-v2-'));
    expect(copies).toHaveLength(3);
    for (const name of copies) {
      const copy = new Driver(path.join(root, name), true);
      try {
        expect(inspect(copy, id).version).toBe(1);
        expect(copy.scalar('SELECT ref FROM entities')).toBe('preserved');
      } finally {
        copy.close();
      }
    }
  } finally {
    d.close();
  }
});
it('A26 future, foreign and corrupt files remain byte identical', () => {
  const { reg, db, id, file } = fixture();
  db.close();
  for (const cmd of [
    'PRAGMA user_version=999',
    'PRAGMA user_version=2;PRAGMA application_id=0',
    'corrupt',
  ]) {
    if (cmd === 'corrupt') fs.writeFileSync(file, 'not sqlite');
    else sql(file, (d) => d.exec(cmd));
    const before = fs.readFileSync(file);
    expect(() => reg.open(id)).toThrow(/SCHEMA_UNSUPPORTED|INTEGRITY_ERROR/);
    expect(fs.readFileSync(file)).toEqual(before);
  }
});
it('A27 refuses corrupt projections or invalid payload on raw lookup', () => {
  const { file, db, project } = fixture();
  db.batch(0, [...seed(project), append(unit('a')), append(unit('b')), append(edge('r'))]);
  sql(file, (d) =>
    d.exec(
      "UPDATE evidence SET role='questions' WHERE id='a'; UPDATE revisions SET body='{}' WHERE id='b'; UPDATE endpoints SET ref='b',knowledge='b' WHERE side='source'",
    ),
  );
  for (const r of [ref('a'), ref('b'), ref('r', 'relation')])
    expect(() => db.rawExact(r)).toThrow(/INTEGRITY_ERROR/);
});
it('A28 parameter binding, redacted errors and narrow handles', () => {
  const { db, project } = fixture(),
    id = "'; DROP TABLE records; --";
  db.batch(0, [...seed(project), append(unit(id))]);
  expect(db.rawExact(ref(id)).revision).toEqual(unit(id));
  expect(() => db.batch(1, [append(unit(id))])).toThrow(/^REVISION_CONFLICT$/);
  expect(Object.keys(db).sort()).toEqual([
    'batch',
    'close',
    'generation',
    'id',
    'integrity',
    'rawExact',
    'rawNeighbors',
    'rawRegistry',
  ]);
});
it('A30 raw reopening includes rejected history, no automatic context or forget result', () => {
  const { db, id, reg, project } = fixture(),
    r = edge('ab');
  db.batch(0, [
    ...seed(project),
    append(unit('a')),
    append(unit('b')),
    append(r),
    append(revise(r)),
  ]);
  db.close();
  const reopened = reg.open(id);
  cleanup.push(() => reopened.close());
  expect(reopened.rawNeighbors({ kind: 'knowledge', ref: 'b' }, 'incoming').revisions).toEqual([
    revise(r),
    r,
  ]);
  expect(reopened.generation()).toBe(1);
});

it('A16 requires explicit P001 entity subjects', () => {
  const { db, project } = fixture(),
    record = unit('x');
  if ('claim' in record.payload) record.payload.entity = { ref: 'subject' };
  expect(() => db.batch(0, [...seed(project), append(record)])).toThrow(/REFERENCE_MISSING/);
  db.batch(0, [...seed(project), { op: 'entity', ref: 'subject' }, append(record)]);
  expect(db.rawExact(record.ref).revision).toStrictEqual(record);
});
it('A27 refuses stale heads and inconsistent evidence locator projections', () => {
  const { file, db, project } = fixture();
  db.batch(0, [...seed(project), append(unit('a')), append(revise(unit('a'))), append(unit('b'))]);
  sql(file, (d) =>
    d.exec(
      "UPDATE records SET head='z' WHERE id='a'; PRAGMA foreign_keys=OFF; UPDATE evidence SET source='elsewhere' WHERE id='b'",
    ),
  );
  expect(() => db.rawExact(ref('a'))).toThrow(/INTEGRITY_ERROR/);
  expect(() => db.rawExact(ref('b'))).toThrow(/INTEGRITY_ERROR/);
  expect(() => db.integrity()).toThrow(/INTEGRITY_ERROR/);
});
it('A24 SQLite read-only fault never acknowledges a failed write', () => {
  const { file } = fixture();
  const reader = new Driver(file, true);
  try {
    expect(() =>
      reader.transaction(true, () => reader.exec('UPDATE workspace SET generation=2')),
    ).toThrow(/IO_ERROR/);
    expect(reader.scalar('SELECT generation FROM workspace')).toBe(0);
  } finally {
    reader.close();
  }
});

it('A11 refuses replacement of a live managed path, even by a same-ID copy', () => {
  const { db, file, project } = fixture();
  fs.renameSync(file, file + '.old');
  fs.copyFileSync(file + '.old', file);
  expect(() => db.batch(0, seed(project))).toThrow(/UNSAFE_PATH/);
});

it('A25 automatically upgrades a registered v1 fixture and stops on a corrupt backup', () => {
  const { profile, reg, project } = fixture();
  const id = randomUUID(),
    dir = path.join(profile, 'workspaces', id);
  fs.mkdirSync(dir, { mode: 0o700 });
  const file = path.join(dir, 'memory.sqlite');
  initialize(file, id, 1);
  const d = new Driver(file);
  try {
    d.run('INSERT INTO roots VALUES(?,?,?)', 'legacy', project, 'disabled');
    expect(() =>
      migrate(d, file, id, (stage) => {
        if (stage === 'backup') {
          const name = fs.readdirSync(dir).find((n) => n.includes('.pre-v2-'))!;
          fs.writeFileSync(path.join(dir, name), 'corrupt synthetic copy');
        }
      }),
    ).toThrow(/INTEGRITY_ERROR/);
    expect(inspect(d, id).version).toBe(1);
  } finally {
    d.close();
  }
  reg.register(id, 'legacy');
  const upgraded = reg.open(id);
  try {
    expect(upgraded.integrity().version).toBe(2);
    expect(upgraded.rawRegistry().roots[0].id).toBe('legacy');
  } finally {
    upgraded.close();
  }
});
it('A21 prevents reentrant writes through a second local owner', () => {
  const { db, id, reg, project } = fixture(),
    other = reg.open(id);
  try {
    const items = seed(project);
    const first = items[0];
    let observed = false;
    Object.defineProperty(items, 0, {
      get() {
        expect(() => other.batch(0, [first])).toThrow(/^BUSY$/);
        observed = true;
        return first;
      },
    });
    expect(db.batch(0, items)).toBe(1);
    expect(observed).toBe(true);
    expect(other.generation()).toBe(1);
  } finally {
    other.close();
  }
});
