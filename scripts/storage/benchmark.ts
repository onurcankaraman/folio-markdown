import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { createSnapshot } from '../../src/core/lifecycle-model';
import { registry } from '../../memory/registry';
import { lookup, successor, neighborhood, type Command } from '../../memory/repository';
import { unit, edge, ref, revise, seed, append } from '../../tests/storage-fixture';

function timed<T>(fn: () => T): [T, number] {
  const start = performance.now();
  const result = fn();
  return [result, performance.now() - start];
}
function sample(n: number, fn: (i: number) => void) {
  const times = Array.from({ length: n }, (_, i) => timed(() => fn(i))[1]).sort((a, b) => a - b);
  return {
    n,
    p50: times[Math.ceil(n * 0.5) - 1],
    p95: times[Math.ceil(n * 0.95) - 1],
    max: times[n - 1],
    errors: 0,
  };
}
function run(n: number) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'folio-cap-'));
  try {
    const [{ reg, id, db }, startupMs] = timed(() => {
      const reg = registry(root, 'create'),
        id = reg.create('capacity');
      return { reg, id, db: reg.open(id) };
    });
    const file = path.join(root, 'workspaces', id, 'memory.sqlite');
    const commands: Command[] = seed(path.join(root, 'synthetic'));
    for (let i = 0; i < n; i++) commands.push(append(unit('k' + i)));
    for (let i = 0; i < n * 5; i++) {
      const from = i % 2 === 0 ? 0 : i % n,
        to = 1 + (i % (n - 1));
      commands.push(
        append(edge('e' + i, 'k' + from, 'k' + to, i % 7 === 0 ? 'EQUIVALENT_TO' : 'SUPPORTS')),
      );
    }
    for (let i = 0; i < n / 10; i++) commands.push(append(revise(unit('k' + i))));
    const batchSize = commands.length;
    let journalBytes = 0;
    // Observe the on-disk journal at the final command, before commit.
    Object.defineProperty(commands, batchSize - 1, {
      get: () => {
        journalBytes = fs.statSync(file + '-journal').size;
        return append(revise(unit('k' + (n / 10 - 1))));
      },
    });
    const [generation, seedMs] = timed(() => db.batch(0, commands));
    commands.length = 0;
    db.close();
    const [reader, reopenMs] = timed(() => reg.open(id));
    const [integrity, integrityMs] = timed(() => reader.integrity());
    const exact = sample(200, (i) => {
      const id = 'k' + ((i * 7919) % n);
      assert.equal(reader.rawExact(ref(id)).revision.ref.id, id);
    });
    const neighbors = sample(200, (i) =>
      assert.equal(
        reader.rawNeighbors({ kind: 'knowledge', ref: 'k0' }, 'both', 100, (i % 20) * 100).revisions
          .length,
        100,
      ),
    );
    const smallCommit = sample(100, (i) =>
      assert.equal(
        reader.batch(generation + i, [append(revise(unit('k' + (n / 10 + i))))]),
        generation + i + 1,
      ),
    );
    reader.close();
    reg.close();
    // Separate foundation fixture only. No lifecycle service writes in the seed.
    const raw = new DatabaseSync(file);
    raw.exec('PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON');
    const [fixtureEvents, eventFixtureMs] = timed(() => {
      const first = unit('k0'),
        second = revise(first);
      const recordedAt = '2026-02-01T12:00:00Z',
        effectiveAt = '2026-02-01';
      const fixture = createSnapshot({
        schemaVersion: 1,
        policy: 'strict',
        context: first.payload.context,
        knownAsOf: recordedAt,
        effectiveAsOf: effectiveAt,
        revisions: [first, second],
        events: [first, second].map((r, i) => ({
          id: 'evt' + i,
          type: 'review',
          reason: 'Capacity',
          ref: r.ref,
          origin: 'user',
          recordedAt,
          effectiveAt,
        })),
        observations: [],
        checks: [],
        forget: [],
        tombstones: [],
        customTypes: [],
      });
      raw.exec('BEGIN IMMEDIATE');
      const insert = raw.prepare(
        "INSERT INTO signals(id,family,kind,record,rev,body) VALUES(?,'event',?,?,?,?)",
      );
      for (const e of fixture.events)
        insert.run(e.id, e.ref.kind, e.ref.id, e.ref.revision, JSON.stringify(e));
      raw.exec('COMMIT');
      const rows = raw.prepare('SELECT body FROM signals ORDER BY id').all();
      assert.deepEqual(
        rows.map((r) => JSON.parse(String(r.body))),
        fixture.events,
      );
      return rows.length;
    });
    const plan = (sql: string, ...params: (number | string)[]) =>
      raw
        .prepare('EXPLAIN QUERY PLAN ' + sql)
        .all(...params)
        .map((r) => r.detail);
    const plans = {
      exact: plan(lookup, 'knowledge', 'k0', 'z'),
      predecessor: plan(successor, 'knowledge', 'k0', 'z'),
      outgoing: plan(neighborhood, 'knowledge', 'k0', 'source', 'outgoing', 100, 0),
      incoming: plan(neighborhood, 'knowledge', 'k0', 'target', 'incoming', 100, 0),
    };
    const counts = raw.prepare('select kind,count(*) records from records group by kind').all();
    const revisions = raw.prepare('select count(*) n from revisions').get()!.n;
    assert.equal(revisions, n * 6 + n / 10 + 100);
    raw.close();
    return {
      n,
      counts,
      revisions,
      fixtureEvents,
      eventFixtureMs,
      batchSize,
      startupMs,
      seedMs,
      reopenMs,
      integrity,
      integrityMs,
      exact,
      neighbors,
      smallCommit,
      plans,
      dbBytes: fs.statSync(file).size,
      journalBytes,
      afterCommitJournal: fs.existsSync(file + '-journal'),
      rssBytes: process.memoryUsage.rss(),
      maxRSSKiB: process.resourceUsage().maxRSS,
    };
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}
const port = (process as typeof process & { parentPort?: { postMessage: (v: unknown) => void } })
  .parentPort;
const report = {
  platform: os.platform(),
  release: os.release(),
  arch: os.arch(),
  cpu: os.cpus()[0].model,
  ram: os.totalmem(),
  node: process.versions.node,
  sqlite: process.versions.sqlite,
  cache: 'warm OS, new connection after seed',
  pageSize: 100,
  results: [run(1000), run(10000)],
};
if (port) port.postMessage(report);
else console.log(JSON.stringify(report, null, 2));
