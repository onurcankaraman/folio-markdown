import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { registry } from '../../memory/registry';
import { append, unit, edge, revise } from '../../tests/storage-fixture';
import { synthetic, cap, cut, rich, other, sources } from '../../tests/integrity-fixture';
import { evaluateLifecycle } from '../../src/core/lifecycle';
import { Driver } from '../../memory/driver';
// Harness-only instrumentation. Measure from successful BEGIN through COMMIT.
let held = 0,
  acquired = 0;
const exec = Driver.prototype.exec;
Driver.prototype.exec = function (sql) {
  exec.call(this, sql);
  if (sql.startsWith('BEGIN')) acquired = performance.now();
  if (sql === 'COMMIT') held += performance.now() - acquired;
};
function run(n: number) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'folio-memory-'));
  try {
    const reg = registry(root, 'create', synthetic),
      id = reg.create('synthetic'),
      m = reg.memory(id);
    const file = path.join(root, 'workspaces', id, 'memory.sqlite');
    function measure(repeats: number, fn: () => number) {
      const samples = [];
      for (let i = 0; i < repeats; i++) {
        held = 0;
        const start = performance.now(),
          output = fn();
        samples.push({
          transactionMs: held,
          ms: performance.now() - start,
          output,
          rss: process.memoryUsage.rss(),
          peakKiB: process.resourceUsage().maxRSS,
        });
      }
      const sorted = samples.map((s) => s.ms).sort((a, b) => a - b);
      return {
        samples,
        p50: sorted[Math.ceil(repeats * 0.5) - 1],
        p95: sorted[Math.ceil(repeats * 0.95) - 1],
        max: sorted[repeats - 1],
        errors: 0,
      };
    }
    const commands = n ? sources(root) : rich(root);
    for (let i = 0; i < n; i++)
      commands.push(append(i % 10 ? other(unit('k' + i)) : unit('k' + i)));
    for (let i = 0; i < 5 * n; i++) {
      const r = edge(
        'e' + i,
        'k' + (i % 2 === 0 ? 0 : i % n),
        'k' + (1 + (i % (n - 1))),
        i % 7 === 0 ? 'EQUIVALENT_TO' : 'SUPPORTS',
      );
      commands.push(append(i % 10 ? other(r) : r));
    }
    for (let i = 0; i < n / 10; i++)
      commands.push(append(revise(i % 10 ? other(unit('k' + i)) : unit('k' + i))));
    const batch = measure(1, () => m.applyMemoryCommands(0, commands, cap).generation);
    commands.length = 0;
    const dbBytes = fs.statSync(file).size;
    const snapshot = measure(10, () => m.buildFullSnapshot(cut).snapshot.revisions.length);
    function replay() {
      const s = m.buildFullSnapshot(cut).snapshot;
      return measure(10, () => evaluateLifecycle(s).current.length);
    }
    const lifecycle = replay();
    const evaluate = measure(10, () => m.evaluateMemory(cut, cap).evaluation.history.length);
    const select = measure(10, () => m.selectTrustedContext(cut, cap).current.length);
    if (!n) {
      assert.equal(m.evaluateMemory(cut, cap).evaluation.applied.length, 1);
      assert.deepEqual(
        m.selectTrustedContext(cut, cap).current.map((r) => r.ref.id),
        ['mixed', 'next', 'safe'],
      );
    }
    const request = measure(1, () => m.requestForget(1, 'request', 's', cap).generation);
    const plan = measure(3, () => m.planForget('request').counts.revisions);
    const approved = m.planForget('request');
    const purge = measure(1, () => m.applyForget(approved, cap).generation);
    const verify = measure(1, () => m.verifyForget('request', cut, cap).generation);
    m.close();
    const reopened = reg.memory(id);
    assert.equal(reopened.verifyForget('request', cut, cap).generation, 3);
    if (!n)
      assert.deepEqual(
        reopened.selectTrustedContext(cut, cap).current.map((r) => r.ref.id),
        ['safe'],
      );
    reopened.close();
    reg.close();
    return {
      n,
      dbBytes,
      batch,
      snapshot,
      lifecycle,
      evaluate,
      select,
      request,
      plan,
      purge,
      verify,
      counts: approved.counts,
    };
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}
const port = (process as typeof process & { parentPort?: { postMessage: (v: unknown) => void } })
  .parentPort;
const report = {
  node: process.versions.node,
  electron: process.versions.electron,
  sqlite: process.versions.sqlite,
  platform: os.platform(),
  arch: os.arch(),
  cpu: os.cpus()[0].model,
  ram: os.totalmem(),
  results: (port ? [0] : [0, 1000, 10000]).map(run),
};
if (port) port.postMessage(report);
else console.log(JSON.stringify(report));
