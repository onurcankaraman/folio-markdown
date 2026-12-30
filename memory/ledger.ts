import { createHash } from 'node:crypto';
import { Driver, fail } from './driver';
import type { Command } from './repository';
export function digest(...parts: unknown[]) {
  return createHash('sha256')
    .update(JSON.stringify(['folio.memory.v1', ...parts]))
    .digest('hex');
}
function privacy(db: Driver) {
  return digest(
    db.all('SELECT * FROM requests ORDER BY token'),
    db.all('SELECT * FROM suppression ORDER BY token,domain,digest'),
    db.all('SELECT * FROM forget_requests ORDER BY format,ref'),
  );
}
export function registryDigest(db: Driver) {
  return digest(
    db.all('SELECT * FROM types ORDER BY id'),
    db.all('SELECT * FROM roots ORDER BY id'),
    db.all('SELECT * FROM sources ORDER BY id'),
    db.all('SELECT * FROM versions ORDER BY source,tag,value'),
    db.all('SELECT * FROM locators ORDER BY kind,ref'),
    db.all('SELECT * FROM former_paths ORDER BY source,digest'),
    db.all('SELECT * FROM entities ORDER BY ref'),
  );
}
function history(db: Driver) {
  return digest(
    db.all('SELECT * FROM signals ORDER BY id'),
    db.all('SELECT * FROM controls ORDER BY family,body'),
    db.all('SELECT * FROM attestations ORDER BY family,digest'),
  );
}
export function seal(db: Driver) {
  db.run(
    'INSERT OR REPLACE INTO seals VALUES(1,?,?,?,(SELECT count(*) FROM revisions))',
    privacy(db),
    registryDigest(db),
    history(db),
  );
}
export function checkSeal(db: Driver) {
  const r = db.one('SELECT * FROM seals');
  if (
    !r ||
    r.registry !== registryDigest(db) ||
    r.history !== history(db) ||
    r.revisions !== db.scalar('SELECT count(*) FROM revisions')
  )
    fail('INTEGRITY_ERROR');
  checkPrivacy(db);
}
export function checkPrivacy(db: Driver) {
  if (db.scalar('PRAGMA user_version') !== 3) {
    if (db.one('SELECT 1 FROM forget_requests')) fail('ACCESS_DENIED');
    return false;
  }
  if (db.scalar('SELECT privacy FROM seals') !== privacy(db)) fail('INTEGRITY_ERROR');
  return !!db.one('SELECT 1 FROM requests');
}
export function blocked(db: Driver, domain: string, ...values: unknown[]) {
  return !!db.one(
    'SELECT 1 FROM suppression WHERE domain=? AND digest=?',
    domain,
    digest(domain, ...values),
  );
}
export function protect(db: Driver, c: Command) {
  const deny = (domain: string, ...values: unknown[]) => {
    if (blocked(db, domain, ...values)) fail('ACCESS_DENIED');
  };
  switch (c.op) {
    case 'source':
    case 'rebind':
      deny('source', c.id);
      deny('path', c.root, c.path);
      break;
    case 'locator':
      deny('alias', c.kind, c.ref);
      deny('source', c.source);
      break;
    case 'version':
      deny('source', c.source);
      break;
    case 'append': {
      const { ref, payload } = c.revision;
      deny('record', ref.kind, ref.id);
      const p = payload as import('../src/core/lifecycle-model').Revision['payload'];
      for (const e of p.evidence) deny('alias', e.address.source.kind, e.address.source.ref);
      if ('type' in p) for (const end of [p.source, p.target]) deny('record', end.kind, end.ref);
    }
  }
}
