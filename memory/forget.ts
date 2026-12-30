import { logical, type Snapshot, type RevisionRef } from '../src/core/lifecycle-model';
import { Driver, fail } from './driver';
import { digest, blocked } from './ledger';
import { fingerprint } from './snapshot';

export const requestToken = (id: string, request: string) => digest('request', id, request);
function closure(db: Driver, s: Snapshot, source: string) {
  const row = db.one("SELECT * FROM sources WHERE kind='markdown' AND id=?", source);
  if (!row) fail('REFERENCE_MISSING');
  const aliases = db
    .all('SELECT ref FROM locators WHERE source=? ORDER BY ref', source)
    .map((r) => String(r.ref));
  const names = new Set(aliases);
  const affected = new Set<string>(),
    barriers = new Set<string>();
  for (const r of s.revisions)
    if (r.payload.evidence.some((e) => names.has(e.address.source.ref)))
      affected.add(logical(r.ref));
  // Only knowledge can be a record endpoint. One extra pass closes all relation chains.
  for (const { payload: p, ref } of s.revisions)
    if (
      'type' in p &&
      [p.source, p.target].some(
        (e) => e.kind === 'knowledge' && affected.has(JSON.stringify(['knowledge', e.ref])),
      )
    )
      affected.add(logical(ref));
  const hit = (ref: RevisionRef) => affected.has(logical(ref));
  const revisions = s.revisions.filter((r) => hit(r.ref));
  const entries = new Map<string, string>();
  function add(domain: string, ...parts: unknown[]) {
    entries.set(digest(domain, ...parts), domain);
  }
  add('source', source);
  add('path', row.root, row.path);
  for (const old of db.all(
    'SELECT digest FROM former_paths WHERE source=? ORDER BY digest',
    source,
  ))
    entries.set(String(old.digest), 'path');
  for (const a of aliases) add('alias', 'markdown', a);
  for (const { ref, payload: p } of revisions) {
    add('record', ref.kind, ref.id);
    if ('type' in p && ['SUPERSEDES', 'CONTRADICTS', 'SATISFIES', 'VIOLATES'].includes(p.type))
      for (const e of [p.source, p.target])
        if (e.kind === 'knowledge' && !affected.has(JSON.stringify(['knowledge', e.ref])))
          barriers.add(e.ref);
  }
  for (const id of barriers) add('barrier', 'knowledge', id);
  const signals = [
    ...s.events.filter((e) => hit(e.ref)),
    ...s.observations.filter((o) => names.has(o.source.ref)),
  ];
  for (const e of signals) add('signal', e.id);
  const controls = [...s.checks.filter((c) => hit(c.ref)), ...s.tombstones.filter(hit)];
  const entities = new Set<string>(),
    custom = new Set<string>();
  const typeIds = new Set(s.customTypes.map((t) => t.id));
  for (const { payload: p } of revisions) {
    if ('claim' in p) {
      if (p.entity) entities.add(p.entity.ref);
    } else {
      if (typeIds.has(p.type)) custom.add(p.type);
      for (const end of [p.source, p.target]) if (end.kind === 'entity') entities.add(end.ref);
    }
  }
  const counts = {
    entities: entities.size,
    customTypes: custom.size,
    aliases: aliases.length,
    versions: Number(db.scalar('SELECT count(*) FROM versions WHERE source=?', source)),
    records: affected.size,
    revisions: revisions.length,
    signals: signals.length,
    controls: controls.length,
    barriers: barriers.size,
    bindings: signals.filter((e) => 'type' in e && e.type === 'accept').length * 2,
    evidence: revisions.reduce((n, r) => n + r.payload.evidence.length, 0),
  };
  return { entries, counts, aliases, revisions, signals, controls, affected };
}
export function request(db: Driver, s: Snapshot, token: string, source: string, g: number) {
  if (db.one("SELECT 1 FROM requests WHERE state='pending'") || blocked(db, 'source', source))
    fail('REVISION_CONFLICT');
  const c = closure(db, s, source);
  db.run("INSERT INTO requests VALUES(?,?,'pending',1)", token, g);
  for (const [hash, domain] of c.entries)
    db.run('INSERT INTO suppression VALUES(?,?,?)', token, domain, hash);
  for (const ref of c.aliases)
    db.run(
      "INSERT INTO forget_requests(format,ref,body) VALUES('markdown',?,?)",
      ref,
      JSON.stringify({ source: { kind: 'markdown', ref }, state: 'requested' }),
    );
}
export function pending(db: Driver, s: Snapshot, token: string) {
  if (!db.one("SELECT 1 FROM requests WHERE token=? AND state='pending'", token)) fail('NOT_FOUND');
  const sources = db.all('SELECT id FROM sources').filter((r) => blocked(db, 'source', r.id));
  if (sources.length !== 1) fail('INTEGRITY_ERROR');
  const source = String(sources[0].id),
    c = closure(db, s, source);
  if (
    c.entries.size !== db.scalar('SELECT count(*) FROM suppression WHERE token=?', token) ||
    s.forget.length !== c.aliases.length ||
    s.forget.some((f) => !c.aliases.includes(f.source.ref))
  )
    fail('INTEGRITY_ERROR');
  for (const [hash, domain] of c.entries)
    if (
      !db.one(
        'SELECT 1 FROM suppression WHERE token=? AND domain=? AND digest=?',
        token,
        domain,
        hash,
      )
    )
      fail('INTEGRITY_ERROR');
  return { source, ...c };
}
export function plan(
  db: Driver,
  s: Snapshot,
  workspace: string,
  generation: number,
  token: string,
) {
  const c = pending(db, s, token);
  return {
    workspace,
    generation,
    token,
    counts: c.counts,
    scope: 'markdown-chains' as const,
    reason: 'SOURCE_FORGET' as const,
    fingerprint: digest(
      workspace,
      generation,
      token,
      c.counts,
      db.all('SELECT tag,value FROM versions WHERE source=? ORDER BY tag,value', c.source),
      [...c.entries],
      c.revisions,
      c.signals,
      c.controls,
    ),
  };
}
export type Plan = ReturnType<typeof plan>;
export function purge(db: Driver, s: Snapshot, token: string) {
  const c = pending(db, s, token);
  db.exec('PRAGMA secure_delete=ON');
  for (const b of [...c.signals, ...c.controls])
    db.run('DELETE FROM attestations WHERE digest=?', fingerprint(b));
  for (const e of c.signals) {
    db.run('DELETE FROM acceptance_bindings WHERE signal=?', e.id);
    db.run('DELETE FROM signals WHERE id=?', e.id);
  }
  for (const id of c.affected) {
    const [kind, record] = JSON.parse(id);
    db.run('DELETE FROM controls WHERE kind=? AND record=?', kind, record);
    db.run('DELETE FROM evidence WHERE kind=? AND id=?', kind, record);
    db.run('DELETE FROM endpoints WHERE kind=? AND id=?', kind, record);
  }
  for (const id of c.affected) {
    const [kind, record] = JSON.parse(id);
    db.run('DELETE FROM revisions WHERE kind=? AND id=?', kind, record);
    db.run('DELETE FROM records WHERE kind=? AND id=?', kind, record);
  }
  db.run(
    'DELETE FROM forget_requests WHERE ref IN (SELECT ref FROM locators WHERE source=?)',
    c.source,
  );
  db.run('DELETE FROM locators WHERE source=?', c.source);
  db.run('DELETE FROM versions WHERE source=?', c.source);
  db.run('DELETE FROM former_paths WHERE source=?', c.source);
  db.run('DELETE FROM sources WHERE id=?', c.source);
  db.run("UPDATE requests SET state='removed' WHERE token=?", token);
}
// Compare the retained live set to all removed digests, also before acknowledging a purge.
export function verifyLive(db: Driver, s: Snapshot) {
  const removed = new Set(
    db
      .all(
        "SELECT digest FROM suppression JOIN requests USING(token) WHERE state='removed' AND domain<>'barrier'",
      )
      .map((r) => r.digest),
  );
  if (!removed.size) return;
  function absent(domain: string, ...parts: unknown[]) {
    if (removed.has(digest(domain, ...parts))) fail('INTEGRITY_ERROR');
  }
  for (const r of db.iterate('SELECT * FROM sources')) {
    absent('source', r.id);
    absent('path', r.root, r.path);
  }
  for (const r of db.iterate('SELECT * FROM locators')) absent('alias', r.kind, r.ref);
  for (const { ref } of s.revisions) absent('record', ref.kind, ref.id);
  for (const e of [...s.observations, ...s.events]) absent('signal', e.id);
}
