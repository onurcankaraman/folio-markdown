import { z } from 'zod';
import { isDeepStrictEqual as equal } from 'node:util';
import {
  compare,
  createSnapshot,
  key,
  type RevisionRef,
  type Cut,
  type Snapshot,
} from '../src/core/lifecycle-model';
import { matches } from '../src/core/lifecycle-state';
import { Driver, fail, StorageError } from './driver';
import { inspect } from './schema';
import { catalog, read, pair } from './repository';
import { checkSeal, digest } from './ledger';
import { absolute, relative } from './paths';

export const auditCut: Cut = {
  effectiveAsOf: '1970-01-01',
  knownAsOf: '1970-01-01T00:00:00Z',
  context: { state: 'unknown' },
};
export type Observation = Snapshot['observations'][number];
export type Check = Snapshot['checks'][number];
export function sourceId(db: Driver, o: Observation) {
  const s = o.source;
  const id = db.scalar('SELECT source FROM locators WHERE kind=? AND ref=?', s.kind, s.ref);
  if (typeof id !== 'string') fail('REFERENCE_MISSING');
  return id;
}
function assert(ok: unknown): asserts ok {
  if (!ok) fail('INTEGRITY_ERROR');
}
export function fingerprint(value: unknown): string {
  return digest(
    JSON.stringify(value, (_, v) =>
      v && typeof v === 'object' && !Array.isArray(v)
        ? Object.fromEntries(
            Object.keys(v)
              .sort()
              .map((k) => [k, v[k]]),
          )
        : v,
    ),
  );
}
export function full(db: Driver, id: string, cut: Cut) {
  try {
    assert(inspect(db, id).version === 3);
    checkSeal(db);
    const count = Number(
      db.scalar(
        'SELECT (SELECT count(*) FROM revisions)+(SELECT count(*) FROM controls)+(SELECT count(*) FROM signals)+(SELECT count(*) FROM evidence)',
      ),
    );
    if (count > 250000) fail('WORK_LIMIT');
    const types = catalog(db).sort((a, b) => (a.id < b.id ? -1 : 1));
    for (const r of db.all('SELECT * FROM roots'))
      assert(absolute(String(r.binding)) === r.binding);
    for (const r of db.all('SELECT * FROM sources')) relative(String(r.path));
    for (const r of db.all("SELECT value FROM versions WHERE tag='sha256'"))
      assert(/^[a-f0-9]{64}$/.test(String(r.value)));
    const revisions = [];
    for (const r of db.iterate('SELECT kind,id,rev FROM revisions ORDER BY kind,id,rev')) {
      revisions.push(
        read(
          db,
          { kind: r.kind as RevisionRef['kind'], id: String(r.id), revision: String(r.rev) },
          types,
        ),
      );
    }
    const byKey = new Map(revisions.map((r) => [key(r.ref), r]));
    const input: Snapshot = {
      ...cut,
      schemaVersion: 1,
      policy: 'strict',
      revisions,
      customTypes: types,
      checks: [],
      tombstones: [],
      observations: [],
      events: [],
      forget: [],
    };
    let bindings = 0;
    const bodies = new Map<string, { family: unknown; ref?: RevisionRef }>();
    for (const row of db.iterate('SELECT * FROM signals ORDER BY id')) {
      const b = JSON.parse(String(row.body));
      assert(row.id === b.id);
      if (row.family === 'event') {
        input.events.push(b);
        assert(equal([row.kind, row.record, row.rev], [b.ref.kind, b.ref.id, b.ref.revision]));
        if (b.type === 'accept') {
          assert(equal(byKey.get(key(b.ref))?.binding, b.binding));
          const a = b.authority;
          if (a)
            assert(
              equal(a.ref, b.ref) &&
                equal(a.binding, b.binding) &&
                matches(a.context, b.context) &&
                compare(a.effectiveAt, b.effectiveAt) === 0,
            );
          for (const side of ['source', 'target']) {
            assert(
              db.one(
                'SELECT 1 FROM acceptance_bindings WHERE signal=? AND side=? AND bound=? AND record=? AND rev=?',
                b.id,
                side,
                b.binding[side],
                b.ref.id,
                b.ref.revision,
              ),
            );
            bindings++;
          }
        }
      } else {
        input.observations.push(b);
        assert(
          row.source === sourceId(db, b) && equal([row.tag, row.value], pair(b.source.revision)),
        );
      }
      bodies.set(fingerprint(b), { family: row.family, ref: b.ref });
    }
    assert(bindings === db.scalar('SELECT count(*) FROM acceptance_bindings'));
    for (const r of db.iterate('SELECT * FROM controls ORDER BY family,body')) {
      const b = JSON.parse(String(r.body)),
        ref = r.family === 'check' ? b.ref : b;
      assert(
        equal([r.kind, r.record, r.rev], [ref.kind, ref.id, ref.revision]) && byKey.has(key(ref)),
      );
      const fp = fingerprint(b);
      assert(!bodies.has(fp));
      bodies.set(fp, { family: r.family, ref });
      if (r.family === 'check') input.checks.push(b);
      else input.tombstones.push(b);
    }
    const aliases = new Set<string>();
    for (const r of db.iterate('SELECT * FROM forget_requests ORDER BY format,ref')) {
      const b = JSON.parse(String(r.body));
      assert(
        r.format === b.source.kind &&
          r.ref === b.source.ref &&
          !aliases.has(b.source.ref) &&
          b.state === 'requested',
      );
      aliases.add(b.source.ref);
      input.forget.push(b);
    }
    const proofs = new Map<string, { recorded: string; issuer: unknown }>();
    for (const r of db.iterate('SELECT * FROM attestations')) {
      const body = bodies.get(String(r.digest));
      assert(body && body.family === r.family);
      assert(r.subject === (body.ref ? fingerprint(byKey.get(key(body.ref))) : null));
      proofs.set(String(r.digest), {
        recorded: z.iso.datetime({ offset: true }).parse(r.recorded),
        issuer: r.issuer,
      });
    }
    const snapshot = createSnapshot(input);
    const coverage = {
      retained: true,
      revisionCount: revisions.length,
      pending: Number(db.scalar("SELECT count(*) FROM requests WHERE state='pending'")),
      omissions: Number(db.scalar("SELECT count(*) FROM requests WHERE state='removed'")),
      barriers: Number(db.scalar("SELECT count(*) FROM suppression WHERE domain='barrier'")),
    };
    return { snapshot, coverage, proofs };
  } catch (e) {
    if (e instanceof StorageError && e.code === 'WORK_LIMIT') throw e;
    fail('INTEGRITY_ERROR');
  }
}
