import { it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { build } from 'vite';
import { registry } from '../memory/registry';
import { Driver } from '../memory/driver';
import { initialize, inspect, migrate } from '../memory/schema';
import { seal } from '../memory/ledger';
import { service, type MemoryCommand } from '../memory/service';
import { createSnapshot, compare, type Revision } from '../src/core/lifecycle-model';
import { evaluateLifecycle } from '../src/core/lifecycle';
import { unit, edge, append, seed, ref, revise } from './storage-fixture';
import { synthetic, cap, cut, check, event, observe, rich, other, link } from './integrity-fixture';

const cleanup: (() => void)[] = [];
afterEach(() => {
  while (cleanup.length) cleanup.pop()!();
});
function setup(policy = synthetic) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'p42-')));
  const reg = registry(root, 'create', policy),
    id = reg.create('test'),
    raw = reg.open(id),
    m = reg.memory(id);
  const file = path.join(root, 'workspaces', id, 'memory.sqlite');
  const open = () => {
    const next = reg.memory(id);
    cleanup.push(next.close);
    return next;
  };
  const sql = (fn: (d: DatabaseSync) => void) => {
    const d = new DatabaseSync(file);
    try {
      fn(d);
    } finally {
      d.close();
    }
  };
  cleanup.push(
    () => fs.rmSync(root, { recursive: true, force: true }),
    reg.close,
    raw.close,
    m.close,
  );
  return { root, reg, id, raw, m, file, open, sql };
}
function basic(root: string, rows = [unit('a')]): MemoryCommand[] {
  return [...seed(root), ...rows.map(append), observe(rows[0]), ...rows.map((r) => check(r))];
}
it('A03 A04 isolates identical local workspaces and requires local references', () => {
  const { reg, root, m } = setup(),
    b = reg.memory(reg.create('test'));
  cleanup.push(b.close);
  const type: MemoryCommand = {
    op: 'type',
    definition: { id: 'test', name: 'test', direction: 'directed' },
  };
  m.applyMemoryCommands(0, [type, ...basic(root)], cap);
  expect(() => b.applyMemoryCommands(0, [check(unit('a'))], cap)).toThrow();
  b.applyMemoryCommands(0, [type, ...basic(root)], cap);
  m.requestForget(1, 'req', 's', cap);
  expect(b.selectTrustedContext(cut, cap).current).toHaveLength(1);
  expect(b.selectTrustedContext(cut, cap).workspace).not.toBe(
    m.selectTrustedContext(cut, cap).workspace,
  );
});
it('A05 A11 atomic reopen, exact v1 history and order independent replay', () => {
  const { root, m, open } = setup(),
    a = unit('a'),
    b = unit('b'),
    r = link('r', 'a', 'b'),
    legacy = unit('legacy');
  legacy.change = { kind: 'legacy' };
  delete legacy.observedAt;
  const rows = [a, b, legacy, r],
    e = event(r, 'accept'),
    o = observe(a),
    checks = rows.map((v) => check(v));
  const body = (c: MemoryCommand) => ('body' in c ? c.body : null);
  const events = [e, event(legacy, 'review')],
    observations = [o, observe(b, 'obs2')];
  const manual = createSnapshot({
    ...cut,
    policy: 'strict',
    schemaVersion: 1,
    revisions: rows,
    events: events.map(body),
    observations: observations.map(body),
    checks: checks.map(body),
    forget: [],
    tombstones: [],
    customTypes: [],
  });
  expect(
    m.applyMemoryCommands(
      0,
      [
        ...seed(root),
        ...rows.map(append),
        ...events.reverse(),
        ...checks.reverse(),
        ...observations.reverse(),
      ],
      cap,
    ).generation,
  ).toBe(1);
  m.close();
  const n = open(),
    s = n.buildFullSnapshot(cut);
  expect(s.generation).toBe(1);
  expect(s.snapshot.revisions).toStrictEqual(rows);
  expect(n.evaluateMemory(cut, cap).evaluation).toEqual(evaluateLifecycle(manual));
  for (const list of [manual.events, manual.revisions, manual.checks, manual.observations])
    list.reverse();
  expect(evaluateLifecycle(s.snapshot)).toEqual(evaluateLifecycle(manual));
});
it('A06 A07 A08 rejects stale generation, lost response retry, head fork, cancel and commit busy', () => {
  const { root, m, open, raw, sql, file, id } = setup(),
    other = open();
  const batch = basic(root);
  expect(() => m.applyMemoryCommands(0, [...batch, append(unit('a'))], cap)).toThrow();
  let calls = 0;
  expect(() =>
    m.applyMemoryCommands(0, batch, cap, {
      get aborted() {
        return ++calls > batch.length + 1;
      },
    } as AbortSignal),
  ).toThrow('CANCELLED');
  sql((d) => {
    d.exec('BEGIN;SELECT * FROM workspace');
    expect(() => m.applyMemoryCommands(0, batch, cap)).toThrow('BUSY');
    d.exec('ROLLBACK');
  });
  const ro = service(new Driver(file, true), root, id, synthetic);
  cleanup.push(ro.close);
  expect(() => ro.applyMemoryCommands(0, batch, cap)).toThrow('IO_ERROR');
  expect(raw.generation()).toBe(0);
  m.applyMemoryCommands(0, batch, cap);
  expect(() => other.applyMemoryCommands(0, batch, cap)).toThrow('REVISION_CONFLICT');
  other.applyMemoryCommands(1, [append(revise(unit('a')))]);
  expect(() => m.applyMemoryCommands(2, [append(revise(unit('a'), 'fork'))])).toThrow(
    'REVISION_CONFLICT',
  );
  expect(raw.generation()).toBe(2);
});
it('A09 shared signal IDs and independent contradictory checks', () => {
  const { m, root } = setup(),
    a = unit('a');
  m.applyMemoryCommands(0, basic(root), cap);
  expect(() => m.applyMemoryCommands(1, [event(a, 'review', 'obs')], cap)).toThrow();
  expect(() => m.applyMemoryCommands(1, [check(a)], cap)).toThrow();
  m.applyMemoryCommands(1, [{ op: 'check', body: { ...cut, ref: a.ref, trusted: false } }], cap);
  expect(m.buildFullSnapshot(cut).snapshot.checks).toHaveLength(2);
  expect(m.selectTrustedContext(cut, cap).current).toEqual([]);
});
it('A10 invalid reference, version, alias, authority, binding or tombstone rolls back', () => {
  const { m, root, raw } = setup(),
    a = unit('a'),
    b = unit('b'),
    r = link('r', 'a', 'b');
  const bad = event(r, 'accept');
  if (bad.op === 'event' && bad.body.type === 'accept') bad.body.authority!.ref = a.ref;
  const wrong = event(r, 'accept');
  if (wrong.op === 'event' && wrong.body.type === 'accept') wrong.body.binding.target = 'invalid';
  const missing = unit('c');
  missing.payload.evidence[0].address.source.revision = { version: 'bad' };
  for (const c of [
    bad,
    wrong,
    observe(missing, 'version'),
    observe(other(unit('d')), 'alias'),
    event(unit('c'), 'review'),
    append(edge('e', 'a', 'absent')),
    { op: 'tombstone' as const, body: ref('missing') },
  ]) {
    expect(() => m.applyMemoryCommands(0, [...basic(root, [a, b, r]), c], cap)).toThrow();
    expect(raw.rawRegistry().sources).toEqual([]);
    expect(raw.generation()).toBe(0);
  }
});
it('A12 reader holds one generation against concurrent SQL commit', () => {
  const { root, m, file } = setup({
    ...synthetic,
    allow: ({ operation }) => {
      if (operation === 'source') {
        const d = new DatabaseSync(file);
        try {
          d.exec('BEGIN IMMEDIATE; UPDATE workspace SET generation=9');
          expect(() => d.exec('COMMIT')).toThrow(/locked/);
        } finally {
          d.close();
        }
      }
      return true;
    },
  });
  m.applyMemoryCommands(0, basic(root), cap);
  expect(m.selectTrustedContext(cut, cap)).toMatchObject({
    generation: 1,
    current: [{ ref: ref('a') }],
  });
});
it.each([
  "DELETE FROM acceptance_bindings WHERE side='target'",
  "DELETE FROM endpoints WHERE id='conflict'",
  "DELETE FROM evidence WHERE id='next'",
  "UPDATE revisions SET body='{}' WHERE id='old'",
  'DELETE FROM controls',
  "DELETE FROM signals WHERE family='observation'",
  "DELETE FROM signals WHERE id='revoke-revoked'",
  "UPDATE signals SET body='{}' WHERE family='observation'",
  "UPDATE revisions SET previous='missing' WHERE previous IS NOT NULL",
  "UPDATE types SET name='fake' WHERE builtin=1",
  "UPDATE controls SET body='{}'",
  'DELETE FROM attestations',
])('A13 A14 fail closed on %s', (statement) => {
  const { root, m, sql } = setup();
  m.applyMemoryCommands(0, rich(root), cap);
  sql((d) => d.exec('PRAGMA foreign_keys=OFF;' + statement));
  expect(() => m.selectTrustedContext(cut, cap)).toThrow('INTEGRITY_ERROR');
});
it.each([1, 2] as const)(
  'A15 A16 migrate v%i with verified backup, rollback and legacy distrust',
  (v) => {
    const { root, reg } = setup(),
      id = randomUUID(),
      dir = path.join(root, 'workspaces', id);
    fs.mkdirSync(dir);
    const file = path.join(dir, 'memory.sqlite');
    initialize(file, id, v);
    const d = new Driver(file);
    d.run("INSERT INTO entities VALUES('retained')");
    expect(() =>
      migrate(
        d,
        file,
        id,
        (stage) => {
          if (stage === 'upgrade') throw Error();
        },
        3,
      ),
    ).toThrow();
    expect(inspect(d, id).version).toBe(v);
    d.close();
    const backup = fs.readdirSync(dir).find((f) => f.includes('pre-v3'))!;
    reg.register(id, 'legacy');
    const raw = reg.open(id);
    cleanup.push(raw.close);
    raw.batch(0, [...seed(root), append(unit('a'))]);
    const legacy = new DatabaseSync(file);
    legacy
      .prepare(
        "INSERT INTO controls(family,kind,record,rev,body) VALUES('check','knowledge','a','z',?)",
      )
      .run(JSON.stringify({ ...cut, ref: ref('a'), trusted: true, conditions: 'satisfied' }));
    legacy.close();
    const m = reg.memory(id);
    cleanup.push(m.close);
    m.applyMemoryCommands(1, [observe(unit('a'))], cap);
    expect(m.selectTrustedContext(cut, cap).current).toEqual([]);
    expect(raw.integrity().version).toBe(3);
    expect(m.buildFullSnapshot(cut).snapshot.checks).toHaveLength(1);
    const copy = new Driver(path.join(dir, backup), true);
    try {
      expect(inspect(copy, id).version).toBe(v);
      expect(copy.scalar('SELECT ref FROM entities')).toBe('retained');
    } finally {
      copy.close();
    }
  },
);
it('A17 A18 offset, mixed precision, future signals and retroactive checks', () => {
  const { root, m } = setup();
  const a = unit('a'),
    late = unit('late');
  late.observedAt = '2026-03-01T12:00:00.0001Z';
  const revoke = event(a, 'revoke'),
    o = observe(a, 'later');
  if (revoke.op === 'event') revoke.body.recordedAt = late.observedAt;
  if (o.op === 'observation') {
    o.body.observedAt = late.observedAt;
    o.body.status = 'missing';
  }
  m.applyMemoryCommands(0, [...basic(root, [a, late]), revoke, o], cap);
  expect(compare(cut.knownAsOf, late.observedAt)).toBe(-1);
  expect(
    m
      .selectTrustedContext({ ...cut, knownAsOf: '2026-03-01T15:00:00+03:00' }, cap)
      .current.map((r) => r.ref.id),
  ).toEqual(['a']);
  expect(m.selectTrustedContext({ ...cut, effectiveAsOf: cut.knownAsOf }, cap).current).toEqual([]);
  const later = setup({ ...synthetic, now: () => late.observedAt! });
  later.m.applyMemoryCommands(0, rich(later.root), cap);
  expect(later.m.evaluateMemory(cut, cap).evaluation.applied).toEqual([]);
  expect(later.m.selectTrustedContext(cut, cap).current).toEqual([]);
});
it('A18 late checks alone cannot prove an earlier acceptance', () => {
  let now = cut.knownAsOf;
  const { root, m } = setup({ ...synthetic, now: () => now });
  const all = rich(root);
  m.applyMemoryCommands(
    0,
    all.filter((c) => c.op !== 'check'),
    cap,
  );
  now = '2026-04-01T12:00:00Z';
  const at = { ...cut, knownAsOf: now };
  m.applyMemoryCommands(
    1,
    [
      ...all.filter((c) => c.op === 'check'),
      ...all.flatMap((c) => (c.op === 'append' ? [check(c.revision as Revision, at)] : [])),
    ],
    cap,
  );
  expect(m.evaluateMemory(at, cap).evaluation.applied).toHaveLength(0);
  expect(m.selectTrustedContext(at, cap).current.map((r) => r.ref.id)).toEqual(['mixed', 'safe']);
});
it('A19 A20 rejects forged execution context, untrusted authority and missing provider', () => {
  const { root, m, id } = setup(),
    fake = { trusted: true, actorId: 'user' };
  m.applyMemoryCommands(0, rich(root), fake);
  expect(m.selectTrustedContext(cut, cap).current).toEqual([]);
  const r = registry(root, 'open'),
    n = r.memory(id);
  cleanup.push(r.close, n.close);
  expect(n.selectTrustedContext(cut, fake).current).toEqual([]);
  const f = setup({
    ...synthetic,
    allow: ({ operation, value }) =>
      operation !== 'attest' || (value as MemoryCommand).op !== 'event',
  });
  f.m.applyMemoryCommands(0, rich(f.root), cap);
  expect(f.m.selectTrustedContext(cut, cap).current.map((v) => v.ref.id)).toEqual([
    'mixed',
    'safe',
  ]);
  expect(f.m.selectTrustedContext(cut, fake).current).toEqual([]);
});
it('A20 A21 scope, conditions, permission, rejection and changed evidence veto', () => {
  let access = true;
  const { m, root } = setup({
    ...synthetic,
    allow: ({ operation }) => operation !== 'source' || access,
  });
  const a = unit('a'),
    b = unit('b'),
    c = unit('c');
  b.payload.approval = 'rejected';
  const commands = basic(root, [a, b, c]);
  for (const item of commands)
    if (item.op === 'check' && item.body.ref.id === 'c') item.body.conditions = 'unknown';
  m.applyMemoryCommands(0, commands, cap);
  expect(m.selectTrustedContext(cut, cap).current.map((v) => v.ref.id)).toEqual(['a']);
  expect(m.selectTrustedContext({ ...cut, context: { state: 'unknown' } }, cap).current).toEqual(
    [],
  );
  access = false;
  expect(m.selectTrustedContext(cut, cap).current).toEqual([]);
  access = true;
  const o = observe(a, 'bad');
  if (o.op === 'observation') o.body.status = 'changed';
  m.applyMemoryCommands(1, [o], cap);
  expect(m.selectTrustedContext(cut, cap).current).toEqual([]);
});
it('A22 A23 normal correction succeeds, revoke and supersession review survives metadata and activate', () => {
  const { m, root } = setup();
  m.applyMemoryCommands(0, rich(root), cap);
  const changes = ['safe', 'revoked', 'old'].flatMap((id) => {
    const r = revise(id === 'revoked' ? revise(unit(id)) : other(unit(id)), 'correction');
    r.change = {
      kind: 'correction',
      previous: id === 'revoked' ? 'a' : 'z',
      effectiveAt: cut.effectiveAsOf,
    };
    return [r, revise(r, 'latest')];
  });
  const at = { ...cut, knownAsOf: '2026-03-02T12:00:00Z' };
  for (const r of changes) {
    r.observedAt = at.knownAsOf;
    if ('effectiveAt' in r.change) r.change.effectiveAt = cut.effectiveAsOf;
  }
  m.applyMemoryCommands(
    1,
    [
      ...changes.map(append),
      ...changes.map((r) => check(r, at)),
      ...changes.filter((r) => r.ref.revision === 'latest').map((r) => event(r, 'activate')),
    ],
    cap,
  );
  const v = m.evaluateMemory(at, cap);
  expect(v.current.map((r) => r.ref)).toContainEqual(ref('safe', 'knowledge', 'latest'));
  for (const id of ['old', 'revoked']) {
    expect(v.current.some((r) => r.ref.id === id)).toBe(false);
    expect(
      v.evaluation.history.find((r) => r.ref.id === id && r.ref.revision === 'latest')!.reasons,
    ).toContain('PRIOR_LIFECYCLE_REVIEW');
  }
  expect(v.evaluation.applied).toHaveLength(1);
});
it.each(['cycle', 'fork', 'contradiction'])('A24 %s never chooses an unsafe winner', (scenario) => {
  const { root, m } = setup();
  const links =
    scenario === 'contradiction'
      ? [link('r', 'a', 'b', 'CONTRADICTS')]
      : [link('r', 'a', 'b'), scenario === 'cycle' ? link('s', 'b', 'a') : link('s', 'c', 'b')];
  m.applyMemoryCommands(
    0,
    [
      ...basic(root, [unit('a'), unit('b'), ...(scenario === 'fork' ? [unit('c')] : []), ...links]),
      ...(scenario === 'contradiction' ? [] : links.map((r) => event(r, 'accept'))),
    ],
    cap,
  );
  expect(m.selectTrustedContext(cut, cap).current).toEqual([]);
});
it('A25 A26 A27 pending privacy persists across reopen, aliases, versions, mixed evidence and equal hashes', () => {
  const { root, m, raw, open } = setup();
  const hash = 'a'.repeat(64);
  const alias = unit('alias');
  alias.payload.evidence[0].address.source = {
    kind: 'markdown',
    ref: 'alias.md',
    revision: { sha256: hash.toUpperCase() },
  };
  m.applyMemoryCommands(
    0,
    [
      ...rich(root),
      { op: 'locator', source: 's', kind: 'markdown', ref: 'alias.md' },
      { op: 'version', source: 's', revision: { sha256: hash } },
      { op: 'version', source: 'keep', revision: { sha256: hash } },
      append(alias),
    ],
    cap,
  );
  expect(() => m.requestForget(1, 'req', 's', {})).toThrow('ACCESS_DENIED');
  m.requestForget(1, 'req', 's', cap);
  m.close();
  const n = open();
  expect(n.planForget('req').counts).toMatchObject({ aliases: 2, versions: 2 });
  expect(n.selectTrustedContext(cut, cap).current.map((r) => r.ref.id)).toEqual(['safe']);
  expect(n.selectTrustedContext({ ...cut, effectiveAsOf: '2026-01-01' }, cap).current).toEqual([]);
  for (const id of ['alias', 'mixed', 'next'])
    expect(() => raw.rawExact(ref(id))).toThrow('NOT_FOUND');
  expect(raw.rawNeighbors({ kind: 'knowledge', ref: 'old' }).revisions).toEqual([]);
  expect(raw.rawRegistry().sources.map((r) => r.id)).toEqual(['keep']);
  expect(raw.rawRegistry().versions.map((r) => r.value)).toContain(hash);
  expect(() => raw.batch(2, [append(revise(unit('mixed')))])).toThrow();
});
it('A28 A29 A31 A32 A33 purge removes live canaries, blocks reentry and preserves originals and independent claims', () => {
  const { root, m, raw, open, sql, file } = setup(),
    marker = randomUUID();
  const doc = path.join(root, 'doc.md'),
    backup = file + '.pre-v3-synthetic';
  fs.writeFileSync(doc, marker);
  const commands = rich(root);
  for (const c of commands) {
    if (c.op === 'append' && c.revision.ref.id === 'mixed') {
      const p = (c.revision as Revision).payload;
      p.evidence[0].quote = marker;
      p.conditions = [marker];
      if ('claim' in p) p.claim = marker;
    }
    if (c.op === 'event') c.body.reason = marker;
  }
  m.applyMemoryCommands(
    0,
    [...commands, { op: 'locator', source: 's', kind: 'markdown', ref: marker }],
    cap,
  );
  fs.copyFileSync(file, backup);
  m.requestForget(1, 'req', 's', cap);
  const p = m.planForget('req');
  expect(JSON.stringify(p)).not.toContain(marker);
  expect(() => m.applyForget(p, {})).toThrow('ACCESS_DENIED');
  expect(m.applyForget(p, cap).status).toBe('removed');
  m.close();
  const n = open();
  expect(n.verifyForget('req', cut, cap).physicalDeletion).toBe(false);
  expect(n.buildFullSnapshot(cut).coverage).toMatchObject({
    barriers: 1,
    omissions: 1,
    pending: 0,
  });
  expect(n.selectTrustedContext(cut, cap).current.map((r) => r.ref.id)).toEqual(['safe']);
  expect(raw.rawExact(ref('old')).revision).toEqual(other(unit('old')));
  const corrected = revise(other(unit('old')));
  n.applyMemoryCommands(3, [append(corrected), check(corrected)], cap);
  expect(n.selectTrustedContext(cut, cap).current.map((r) => r.ref.id)).toEqual(['safe']);
  expect(() => raw.rawExact(ref('mixed'))).toThrow();
  expect(raw.rawNeighbors({ kind: 'knowledge', ref: 'old' }).revisions).toEqual([]);
  for (const c of [
    append(other(unit('mixed'))),
    append(other(link('decision', 'old', 'safe'))),
    ...seed(root).slice(1),
    { op: 'locator' as const, source: 'keep', kind: 'markdown', ref: marker },
    { op: 'source' as const, id: 'fresh', kind: 'markdown', root: 'root', path: 'doc.md' },
  ])
    expect(() => raw.batch(4, [c])).toThrow();
  sql((d) => {
    for (const r of d.prepare("SELECT name FROM sqlite_schema WHERE type='table'").all()) {
      expect(JSON.stringify(d.prepare('SELECT * FROM "' + r.name + '"').all())).not.toContain(
        marker,
      );
    }
    expect(d.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
  });
  expect(fs.readFileSync(doc, 'utf8')).toBe(marker);
  expect(fs.readFileSync(backup).includes(Buffer.from(marker))).toBe(true);
});
it('A30 stale plan, precommit abort, actual process kill and retry retain pending block', async () => {
  const { root, id, m, raw, open } = setup();
  m.applyMemoryCommands(0, rich(root), cap);
  m.requestForget(1, 'req', 's', cap);
  const p = m.planForget('req');
  raw.batch(2, [{ op: 'entity', ref: 'unrelated' }]);
  expect(() => m.applyForget(p, cap)).toThrow('REVISION_CONFLICT');
  const plan = m.planForget('req');
  let polls = 0;
  expect(() =>
    m.applyForget(plan, cap, {
      get aborted() {
        return ++polls === 2;
      },
    } as AbortSignal),
  ).toThrow('CANCELLED');
  const outDir = path.join(root, 'temp');
  await build({
    configFile: false,
    logLevel: 'error',
    build: {
      outDir,
      target: 'node24',
      lib: {
        entry: path.resolve('scripts/storage/kill42.ts'),
        formats: ['es'],
        fileName: () => 'kill.mjs',
      },
      rolldownOptions: { external: (id) => id.startsWith('node:') },
    },
  });
  const child = spawnSync(process.execPath, [path.join(outDir, 'kill.mjs'), root, id]);
  expect(child.signal).toBe('SIGKILL');
  const n = open();
  expect(n.planForget('req')).toEqual(plan);
  expect(n.buildFullSnapshot(cut).snapshot.revisions).toHaveLength(10);
  expect(() => raw.rawExact(ref('mixed'))).toThrow();
  expect(n.applyForget(plan, cap).generation).toBe(4);
  expect(() => n.applyForget(plan, cap)).toThrow('REVISION_CONFLICT');
});
it('A34 deterministic freshness and endpoint visibility', () => {
  const { m, root } = setup(),
    a = unit('a'),
    b = unit('b'),
    r = link('r', 'a', 'b', 'SUPPORTS');
  m.applyMemoryCommands(0, basic(root, [a, b, r]), cap);
  const s = m.selectTrustedContext(cut, cap);
  expect(s.current).toHaveLength(3);
  expect(m.selectTrustedContext(cut, cap)).toEqual(s);
  expect(JSON.stringify(s)).not.toContain('doc.md');
  m.applyMemoryCommands(1, [event(a, 'revoke')], cap);
  expect(m.selectTrustedContext(cut, cap)).toMatchObject({
    generation: 2,
    current: [{ ref: b.ref }],
  });
});
it('A35 work limit never returns partial context', () => {
  const { m, root } = setup(),
    r = link('r', 'a', 'b');
  m.applyMemoryCommands(
    0,
    [
      ...basic(root, [unit('a'), unit('b'), r]),
      ...Array.from({ length: 257 }, (_, i) => event(r, 'accept', 'e' + i)),
    ],
    cap,
  );
  expect(() => m.selectTrustedContext(cut, cap)).toThrow('WORK_LIMIT');
});
it('A36 sealed projection validation is independent of a matching history checksum', () => {
  const { m, root, file } = setup();
  m.applyMemoryCommands(0, rich(root), cap);
  const d = new Driver(file);
  try {
    d.exec("UPDATE signals SET source='keep' WHERE id='obs'");
    seal(d);
  } finally {
    d.close();
  }
  expect(() => m.buildFullSnapshot(cut)).toThrow('INTEGRITY_ERROR');
});
it('A10 A14 A25 strict tombstone authority, duplicate rejection and missing ledger detection', () => {
  const { root, m, sql, raw } = setup();
  m.applyMemoryCommands(0, basic(root), cap);
  const t: MemoryCommand = { op: 'tombstone', body: ref('a') };
  expect(() => m.applyMemoryCommands(1, [t], {})).toThrow('ACCESS_DENIED');
  m.applyMemoryCommands(1, [t], cap);
  expect(m.selectTrustedContext(cut, cap).current).toEqual([]);
  expect(() => m.applyMemoryCommands(2, [t], cap)).toThrow();
  m.requestForget(2, 'req', 's', cap);
  sql((d) => d.exec('DELETE FROM suppression'));
  expect(() => raw.rawExact(ref('a'))).toThrow('INTEGRITY_ERROR');
  expect(() => m.selectTrustedContext(cut, cap)).toThrow('INTEGRITY_ERROR');
});
it('A15 A16 cannot migrate ambiguous legacy forget, no data loss', () => {
  const { root, reg } = setup(),
    id = randomUUID(),
    dir = path.join(root, 'workspaces', id);
  fs.mkdirSync(dir);
  const file = path.join(dir, 'memory.sqlite');
  initialize(file, id, 2);
  reg.register(id, 'legacy');
  const w = reg.open(id);
  cleanup.push(w.close);
  w.batch(0, [...seed(root), append(unit('a'))]);
  const db = new DatabaseSync(file);
  try {
    db.prepare(
      "INSERT INTO forget_requests(format,ref,body) VALUES('markdown','old/doc.md',?)",
    ).run(JSON.stringify({ source: { kind: 'markdown', ref: 'old/doc.md' }, state: 'requested' }));
    expect(() => reg.memory(id)).toThrow('INTEGRITY_ERROR');
    expect(() => w.rawExact(ref('a'))).toThrow('ACCESS_DENIED');
    expect(w.integrity().version).toBe(2);
    expect(db.prepare('SELECT count(*) AS n FROM revisions').get()?.n).toBe(1);
  } finally {
    db.close();
  }
});
it('A21 disabled root, missing evidence and untrusted activation cannot grant context', () => {
  const { root, m } = setup();
  const rows = basic(root);
  for (const r of rows) if (r.op === 'root') r.permission = 'disabled';
  m.applyMemoryCommands(0, rows, cap);
  expect(m.selectTrustedContext(cut, cap).current).toEqual([]);
  const f = setup(),
    a = unit('a');
  delete a.payload.validity;
  f.m.applyMemoryCommands(0, basic(f.root, [a]), cap);
  f.m.applyMemoryCommands(1, [event(a, 'activate')], {});
  expect(f.m.selectTrustedContext(cut, cap).current).toEqual([]);
  const b = setup(),
    bad = observe(unit('a'));
  if (bad.op === 'observation') bad.body.status = 'missing';
  b.m.applyMemoryCommands(0, [...basic(b.root).filter((c) => c.op !== 'observation'), bad], cap);
  expect(b.m.selectTrustedContext(cut, cap).current).toEqual([]);
});
it('A24 unproven competing acceptance also vetoes the otherwise proven fork', () => {
  const { root, m } = setup();
  const a = link('r', 'a', 'b'),
    c = link('s', 'c', 'b');
  m.applyMemoryCommands(
    0,
    [...basic(root, [unit('a'), unit('b'), unit('c'), a, c]), event(a, 'accept')],
    cap,
  );
  m.applyMemoryCommands(1, [event(c, 'accept')], {});
  expect(m.selectTrustedContext(cut, cap).current).toEqual([]);
});
it('A26 A31 rebind history and pending writes cannot bypass removal', () => {
  const { root, m, raw } = setup();
  raw.batch(0, [
    ...seed(root),
    { op: 'rebind', id: 's', root: 'root', path: 'move.md' },
    append(unit('x')),
  ]);
  m.requestForget(1, 'req', 's', cap);
  expect(() =>
    raw.batch(2, [{ op: 'locator', source: 's', kind: 'markdown', ref: 'later.md' }]),
  ).toThrow('ACCESS_DENIED');
  expect(() =>
    m.applyMemoryCommands(2, [{ op: 'version', source: 's', revision: { version: 'v9' } }], cap),
  ).toThrow('ACCESS_DENIED');
  m.applyForget(m.planForget('req'), cap);
  for (const p of ['doc.md', 'move.md'])
    expect(() =>
      raw.batch(3, [{ op: 'source', id: 'new', kind: 'markdown', root: 'root', path: p }]),
    ).toThrow('ACCESS_DENIED');
});
it('A28 A29 removed conflict keeps independent endpoints in review', () => {
  const { root, m, raw } = setup();
  const a = other(unit('ind1')),
    b = other(unit('ind2')),
    r = link('opposition', 'ind1', 'ind2', 'CONTRADICTS');
  m.applyMemoryCommands(
    0,
    [...rich(root), append(a), append(b), append(r), check(a), check(b), check(r)],
    cap,
  );
  m.requestForget(1, 'req', 's', cap);
  m.applyForget(m.planForget('req'), cap);
  expect(raw.rawExact(a.ref).revision).toEqual(a);
  expect(m.selectTrustedContext(cut, cap).current.map((r) => r.ref.id)).toEqual(['safe']);
});
it('A28 A30 metadata review and real commit failure preserve the pending closure', () => {
  let allow = false;
  const { root, m, sql, raw } = setup({
    ...synthetic,
    allow: ({ operation }) => operation !== 'metadata' || allow,
  });
  const a = unit('a');
  if ('claim' in a.payload) a.payload.entity = { ref: 'shared' };
  m.applyMemoryCommands(0, [{ op: 'entity', ref: 'shared' }, ...basic(root, [a])], cap);
  m.requestForget(1, 'req', 's', cap);
  const plan = m.planForget('req');
  expect(() => m.applyForget(plan, cap)).toThrow('ACCESS_DENIED');
  allow = true;
  sql((d) => {
    d.exec('BEGIN;SELECT * FROM workspace');
    expect(() => m.applyForget(plan, cap)).toThrow('BUSY');
    d.exec('ROLLBACK');
  });
  expect(m.planForget('req')).toEqual(plan);
  expect(raw.generation()).toBe(2);
  expect(() => raw.rawExact(a.ref)).toThrow();
  expect(m.applyForget(plan, cap).status).toBe('removed');
});
it.each([
  "UPDATE revisions SET body=json_set(body,'$.payload.claim','changed') WHERE id='a'",
  "INSERT INTO locators VALUES('markdown','fake.md','s')",
  "UPDATE types SET name='tampered' WHERE builtin=0",
])('A13 attested payload or registry drift cannot inherit trust %s', (statement) => {
  const { root, m, sql } = setup();
  m.applyMemoryCommands(
    0,
    [
      ...basic(root),
      { op: 'type', definition: { id: 'test', name: 'test', direction: 'directed' } },
    ],
    cap,
  );
  sql((d) => d.exec(statement));
  expect(() => m.selectTrustedContext(cut, cap)).toThrow('INTEGRITY_ERROR');
});
