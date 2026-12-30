import { describe, it, expect } from 'vitest';
import {
  type KnowledgeUnit,
  parseKnowledgeUnit,
  serializeKnowledgeUnit,
} from '../src/core/knowledge';
import {
  type KnowledgeRelation,
  queryRelations,
  parseKnowledgeRelation,
  serializeKnowledgeRelation,
} from '../src/core/relations';
import {
  createSnapshot,
  serializeSnapshot,
  parseSnapshot,
  legacySnapshot,
  key,
  type Snapshot,
  type Revision,
  type Event,
  type Cut,
} from '../src/core/lifecycle-model';
import { evaluateLifecycle as evaluate, selectCurrentContext } from '../src/core/lifecycle';

const start = '2026-12-01',
  now = '2026-12-10',
  seen = '2026-12-01T00:00:00Z',
  later = '2026-12-05T00:00:00Z',
  today = '2026-12-10T00:00:00Z';
const scope = (value: string) => ({
  state: 'known' as const,
  scopes: [
    { dimension: 'project', value },
    { dimension: 'version', value: '2' },
  ],
});
const context = scope('A');
const cut = { context, effectiveAsOf: now, knownAsOf: today };
const at = { context, effectiveAsOf: start, knownAsOf: seen };
const source = (ref: string) => ({ kind: 'markdown' as const, ref, revision: { version: 'v1' } });
function unit(id: string): Revision {
  return {
    ref: { kind: 'knowledge', id, revision: 'r' },
    observedAt: seen,
    change: { kind: 'initial' },
    payload: {
      id,
      claim: 'Bilgi ' + id,
      kind: 'decision',
      context,
      validity: { from: start },
      verification: 'verified',
      approval: 'approved',
      provenance: { origin: 'user', creatorId: 'x' },
      evidence: [
        {
          role: 'supports',
          quote: '  Kanıt\r\n' + id,
          address: { startLine: 1, endLine: 2, source: source(id) },
        },
      ],
    },
  };
}
function edge(id: string, type = 'SUPERSEDES', from = 'A', to = 'B'): Revision {
  const a = unit(id);
  const { claim, kind, ...shared } = a.payload as KnowledgeUnit;
  return {
    ...a,
    ref: { ...a.ref, kind: 'relation' },
    binding: { source: 'r', target: 'r' },
    payload: {
      ...shared,
      type,
      source: { kind: 'knowledge', ref: from },
      target: { kind: 'knowledge', ref: to },
    },
  };
}
function check(r: Revision, c: Cut = cut) {
  return { ...c, ref: r.ref, trusted: true };
}
function fixture(...revisions: Revision[]): Snapshot {
  return structuredClone({
    schemaVersion: 1,
    policy: 'strict',
    ...cut,
    revisions,
    events: [],
    checks: revisions.flatMap((r) => [check(r), check(r, at)]),
    observations: revisions.map((r, i) => ({
      id: 'o' + i,
      observedAt: seen,
      status: 'current',
      source: source(r.ref.id),
    })),
    customTypes: [],
    forget: [],
    tombstones: [],
  });
}
function accept(r: Revision) {
  const fields = { ref: r.ref, binding: r.binding!, context, effectiveAt: start };
  return structuredClone({
    ...fields,
    id: 'accept' + r.ref.id,
    type: 'accept' as const,
    origin: 'user' as const,
    reason: 'Karar',
    recordedAt: seen,
    authority: { ...fields, allowed: true },
  });
}
function graph(...relations: Revision[]) {
  const s = fixture(unit('A'), unit('B'), unit('C'), ...relations);
  s.events = relations.map(accept);
  return s;
}
function decision() {
  return graph(edge('ab'));
}
const action = (type: 'activate' | 'revoke' | 'review', r: Revision): Event => ({
  type,
  id: type + r.ref.id,
  ref: r.ref,
  origin: 'user',
  reason: 'Test',
  recordedAt: later,
  effectiveAt: start,
});
function row(s: Snapshot, id = 'A', rev = 'r') {
  return evaluate(s).history.find((a) => a.ref.id === id && a.ref.revision === rev)!;
}
function blocked(s: Snapshot, id: string, reason: string) {
  expect(row(s, id).reasons).toContain(reason);
  expect(selectCurrentContext(s).current.map((a) => a.ref.id)).not.toContain(id);
}
function correction(a: Revision, revision = 'z'): Revision {
  return {
    ...structuredClone(a),
    ref: { ...a.ref, revision },
    observedAt: later,
    change: { kind: 'correction', previous: a.ref.revision, effectiveAt: '2026-12-04' },
  };
}
describe('P003 lifecycle', () => {
  it('T01 preserves raw historical and rejected records', () => {
    const a = unit('A').payload as KnowledgeUnit;
    const b = edge('ab').payload as KnowledgeRelation;
    b.approval = 'rejected';
    b.validity = { until: start };
    expect(parseKnowledgeUnit(serializeKnowledgeUnit(a))).toStrictEqual(a);
    expect(parseKnowledgeRelation(serializeKnowledgeRelation(b)).relation).toStrictEqual(b);
    expect(queryRelations([b], { endpoint: b.source })).toStrictEqual([b]);
  });
  it('T02 distinguishes rejected active and undated legacy', () => {
    const a = unit('A'),
      b = unit('B');
    a.payload.approval = 'rejected';
    delete b.payload.approval;
    delete b.payload.validity;
    b.payload.verification = 'unverified';
    const s = fixture(a, legacySnapshot('knowledge', b.payload, 'r'));
    expect(row(s)).toMatchObject({
      approval: 'rejected',
      verification: 'verified',
      lifecycle: 'active',
      eligibility: 'excluded',
    });
    expect(row(s, 'B')).toMatchObject({
      approval: 'unapproved',
      lifecycle: 'unknown',
      eligibility: 'review_required',
    });
    blocked(s, 'B', 'HISTORY_INCOMPLETE');
    expect(evaluate(s).current).toEqual([]);
  });
  it('T03 compares inclusive days and offset instants independently of local time', () => {
    const s = fixture(unit('A'));
    for (const [from, until, when, expected] of [
      [start, now, start, 'active'],
      [start, now, now, 'active'],
      [start, now, '2026-11-30', 'scheduled'],
      [start, now, '2026-12-11', 'expired'],
      [seen, today, '2026-12-01T03:00:00+03:00', 'active'],
      [seen, today, '2026-12-09T19:00:00-05:00', 'active'],
      [seen, today, '2026-12-10T00:00:00.0001Z', 'expired'],
      [seen, today, '2026-12-01T00:00:00+01:00', 'scheduled'],
    ]) {
      s.revisions[0].payload.validity = { from, until };
      s.effectiveAsOf = when;
      expect(row(s).lifecycle).toBe(expected);
      if (expected !== 'active') expect(row(s).eligibility).toBe('excluded');
    }
  });
  it('T04 rejects invalid cuts and does not assume open starts or mixed precision', () => {
    const s = fixture(unit('A'));
    for (const validity of [{ from: start, until: today }, { until: now }]) {
      s.revisions[0].payload.validity = validity;
      blocked(s, 'A', 'TIME_UNKNOWN');
    }
    s.events = [action('activate', s.revisions[0])];
    expect(row(s).eligibility).toBe('eligible');
    for (const patch of [
      { knownAsOf: start },
      { effectiveAsOf: '2026-02-30' },
      { knownAsOf: '2026-12-01T12:00' },
    ])
      expect(() => evaluate({ ...s, ...patch })).toThrow();
  });
  it('T05 separates effective and learned time', () => {
    const s = fixture(unit('A'), unit('B'));
    s.revisions[1].observedAt = later;
    s.events = [action('revoke', s.revisions[0])];
    s.effectiveAsOf = start;
    s.knownAsOf = '2026-12-03T00:00:00Z';
    expect(row(s).lifecycle).toBe('active');
    expect(row(s, 'B')).toBeUndefined();
    s.knownAsOf = later;
    expect(row(s).lifecycle).toBe('revoked');
    expect(row(s, 'B')).toBeDefined();
    delete s.revisions[1].observedAt;
    blocked(s, 'B', 'HISTORY_INCOMPLETE');
  });
  it('T06 retains correction, decision and measurement independently', () => {
    const a = unit('A'),
      b = correction(a),
      m = unit('M');
    (b.payload as KnowledgeUnit).claim = 'Düzeltilmiş';
    (m.payload as KnowledgeUnit).kind = 'measurement';
    const s = fixture(b, a, unit('B'), m),
      before = structuredClone(s);
    expect(row(s).payload).toStrictEqual(a.payload);
    expect(row(s).reasons).toContain('REVISION_REPLACED');
    expect(evaluate(s).current.map((a) => a.ref.revision)).toEqual(['z', 'r', 'r']);
    expect(s).toStrictEqual(before);
    s.knownAsOf = seen;
    s.effectiveAsOf = start;
    expect(row(s).eligibility).toBe('eligible');
    expect(row(s, 'A', 'z')).toBeUndefined();
  });
  it('T07 rejects duplicate revisions, gaps, cycles and forks in either order', () => {
    const a = unit('A'),
      b = correction(a),
      c = correction(b, 'r');
    for (const list of [
      [a, { ...a, payload: { ...a.payload, approval: 'rejected' as const } }],
      [b],
      [b, c],
      [a, b, correction(a, 'x')],
      [correction(a, 'r')],
    ]) {
      expect(() => evaluate(fixture(...list))).toThrow(/revision|predecessor/i);
      expect(() => evaluate(fixture(...list.reverse()))).toThrow(/revision|predecessor/i);
    }
  });
  it('T08 binds observations to exact revision and distinguishes access failures', () => {
    const s = fixture(unit('A')),
      o = s.observations[0];
    expect(row(s).evidenceHealth).toBe('current');
    for (const status of ['changed', 'missing', 'inaccessible'] as const) {
      o.status = status;
      expect(row(s).evidenceHealth).toBe(status);
      blocked(s, 'A', 'SOURCE_' + status.toUpperCase());
    }
    o.status = 'current';
    o.source.revision = { version: 'v2' };
    blocked(s, 'A', 'SOURCE_UNCHECKED');
    o.source.revision = { sha256: 'A'.repeat(64) };
    blocked(s, 'A', 'SOURCE_UNCHECKED');
    s.revisions[0].payload.evidence[0].address.source.revision = { sha256: 'a'.repeat(64) };
    expect(row(s).eligibility).toBe('eligible');
  });
  it('T09 preserves partial support and never promotes questions', () => {
    const s = fixture(unit('A'), unit('B')),
      p = s.revisions[0].payload;
    p.evidence.push(s.revisions[1].payload.evidence[0]);
    s.observations[1].status = 'missing';
    expect(row(s).evidenceHealth).toBe('mixed');
    expect(row(s).evidence.map((e) => e.status)).toEqual(['current', 'missing']);
    blocked(s, 'A', 'SOURCE_MISSING');
    s.observations[0].status = 'missing';
    expect(evaluate(s).current).toEqual([]);
    p.verification = 'unverified';
    p.evidence = [{ ...p.evidence[0], role: 'questions' }];
    s.observations[0].status = 'current';
    blocked(s, 'A', 'NO_SUPPORTING_EVIDENCE');
  });
  it('T10 never interprets archive or future observation as current or revocation', () => {
    const s = fixture(unit('A'));
    s.observations[0].status = 'archived';
    s.observations.push({ ...s.observations[0], id: 'loss', observedAt: later, status: 'missing' });
    s.knownAsOf = seen;
    expect(row(s).evidenceHealth).toBe('unchecked');
    s.knownAsOf = today;
    expect(row(s)).toMatchObject({
      lifecycle: 'active',
      verification: 'verified',
      evidenceHealth: 'missing',
    });
    blocked(s, 'A', 'SOURCE_MISSING');
  });
  it('T11 requires equal unambiguous scopes and revision-bound conditions', () => {
    for (const ctx of [
      scope('B'),
      { state: 'unknown' as const },
      { ...scope('A'), scopes: context.scopes.slice(1) },
      { ...scope('A'), scopes: [...context.scopes, ...scope('B').scopes] },
    ]) {
      const s = decision();
      s.revisions[0].payload.context = ctx;
      expect(evaluate(s).applied).toEqual([]);
      expect(row(s, 'B').conflicts).toEqual([]);
    }
    const s = decision();
    s.revisions[0].payload.conditions = ['Pilot'];
    blocked(s, 'A', 'CONDITION_UNRESOLVED');
    expect(evaluate(s).applied).toEqual([]);
    s.checks[0].conditions = 'satisfied';
    expect(evaluate(s).applied).toEqual([]);
    s.checks[1].conditions = 'satisfied';
    s.revisions[0].payload.context = { ...context, scopes: [...context.scopes].reverse() };
    expect(evaluate(s).applied).toHaveLength(1);
  });
  it('T12 blocks proposed, unapproved, rejected and unsupported supersession', () => {
    for (const patch of [
      { verification: 'unverified' as const, evidence: [] },
      { approval: undefined },
      { approval: 'rejected' as const },
      {},
    ]) {
      const s = decision();
      Object.assign(s.revisions[3].payload, patch);
      if (!Object.keys(patch).length) s.observations[3].status = 'changed';
      expect(row(s, 'B').lifecycle).toBe('active');
      blocked(s, 'ab', 'ACCEPTANCE_UNPROVEN');
    }
    const s = decision();
    s.events = [];
    blocked(s, 'ab', 'ACCEPTANCE_MISSING');
    expect(row(s, 'B').lifecycle).toBe('active');
  });
  it('T13 binds authority to all revisions, context and effective time', () => {
    const s = decision(),
      e = accept(s.revisions[3]),
      a = e.authority;
    for (const authority of [
      undefined,
      { ...a, allowed: false },
      { ...a, ref: { ...a.ref, revision: 'other' } },
      { ...a, binding: { source: 'x', target: 'r' } },
      { ...a, context: scope('B') },
      { ...a, effectiveAt: now },
    ]) {
      s.events = [{ ...e, authority }];
      blocked(s, 'ab', 'SUPERSESSION_UNAUTHORIZED');
      expect(evaluate(s).applied).toEqual([]);
    }
    s.events = [e];
    s.revisions.push(correction(s.revisions[1]));
    expect(row(s, 'B', 'z').lifecycle).toBe('unknown');
    expect(row(s, 'B', 'z').reasons).toContain('PRIOR_LIFECYCLE_REVIEW');
    expect(row(s, 'B').lifecycle).toBe('superseded');
  });
  it('T14 applies only at the accepted time and keeps historical evidence IDs', () => {
    const s = decision(),
      e = accept(s.revisions[3]);
    e.effectiveAt = now;
    e.authority.effectiveAt = now;
    e.recordedAt = today;
    s.events = [e];
    s.effectiveAsOf = start;
    expect(row(s, 'B').lifecycle).toBe('active');
    blocked(s, 'ab', 'ACCEPTANCE_FUTURE');
    s.effectiveAsOf = now;
    blocked(s, 'B', 'SUPERSEDED');
    expect(evaluate(s).applied[0].observations).toEqual(['o0', 'o1', 'o3']);
    s.revisions[0].payload.validity = { from: '2026-12-11' };
    expect(evaluate(s).applied).toEqual([]);
  });
  it('T15 denies absent, entity, unbound and stale endpoints', () => {
    for (const mode of ['absent', 'entity', 'unbound', 'stale']) {
      const s = decision(),
        a = s.revisions[3],
        p = a.payload as KnowledgeRelation;
      if (mode === 'absent') p.source.ref = 'other';
      if (mode === 'entity') p.source.kind = 'entity';
      if (mode === 'unbound') delete a.binding;
      if (mode === 'stale') a.binding!.target = 'old';
      expect(row(s, 'B').lifecycle).toBe('active');
      blocked(s, 'ab', 'ENDPOINT_UNRESOLVED');
    }
  });
  it('T16 preserves direct history after expiry, revocation or lost evidence', () => {
    const s = graph(edge('ab'), edge('bc', 'SUPERSEDES', 'B', 'C'));
    s.revisions[0].payload.validity = { from: start, until: start };
    expect(row(s).lifecycle).toBe('expired');
    expect(row(s, 'B').lifecycle).toBe('superseded');
    s.events.push(action('revoke', s.revisions[0]));
    s.observations.push({ ...s.observations[3], observedAt: later, id: 'gone', status: 'changed' });
    expect(row(s).lifecycle).toBe('revoked');
    expect(row(s, 'C').lifecycle).toBe('superseded');
    blocked(s, 'B', 'ACCEPTANCE_SOURCE_REVIEW');
    expect(evaluate(s).applied.map((a) => a.event.id)).toEqual(['acceptab', 'acceptbc']);
    expect(evaluate(s).history).toHaveLength(5);
  });
  it('T17 quarantines two- and three-member cycles', () => {
    for (const list of [
      [edge('ab'), edge('ba', 'SUPERSEDES', 'B', 'A')],
      [edge('ab'), edge('bc', 'SUPERSEDES', 'B', 'C'), edge('ca', 'SUPERSEDES', 'C', 'A')],
    ]) {
      const s = graph(...list);
      expect(evaluate(s).applied).toEqual([]);
      for (const id of ['A', 'B', 'C'].slice(0, list.length)) blocked(s, id, 'SUPERSESSION_CYCLE');
    }
  });
  it('T18 reports forks and simultaneous contradictions without order bias', () => {
    const s = graph(edge('ab'), edge('cb', 'SUPERSEDES', 'C', 'B'));
    blocked(s, 'B', 'SUPERSESSION_FORK');
    const result = evaluate(s);
    s.events.reverse();
    s.revisions.reverse();
    s.observations.reverse();
    expect(evaluate(s)).toStrictEqual(result);
    s.revisions[0].payload.context = scope('B');
    expect(row(s, 'B').conflicts).toEqual([]);
    const x = decision();
    x.events.push({ ...x.events[0], id: 'repeat' });
    expect(row(x, 'B').lifecycle).toBe('superseded');
    x.events.push(action('activate', x.revisions[0]), action('revoke', x.revisions[0]));
    blocked(x, 'A', 'EVENT_CONFLICT');
    const before = evaluate(x);
    x.events.reverse();
    expect(evaluate(x)).toStrictEqual(before);
  });
  it('T19 separates explicit conflicts from proposals and different test conditions', () => {
    const s = fixture(unit('A'), unit('B'), edge('ab', 'CONTRADICTS'));
    for (const id of ['A', 'B', 'ab']) blocked(s, id, 'CONFLICT_UNRESOLVED');
    s.revisions[2].payload.verification = 'unverified';
    blocked(s, 'ab', 'CONFLICT_CANDIDATE');
    expect(row(s).conflicts).toEqual([]);
    const x = fixture(unit('A'), unit('B'), edge('s', 'SATISFIES'), edge('v', 'VIOLATES'));
    blocked(x, 's', 'CONFLICT_UNRESOLVED');
    blocked(x, 'v', 'CONFLICT_UNRESOLVED');
    x.revisions[2].payload.conditions = ['pilot'];
    x.checks[4].conditions = 'satisfied';
    expect(evaluate(x).current).toHaveLength(4);
    x.revisions[2].payload.context = scope('B');
    expect(row(x, 'v').conflicts).toEqual([]);
  });
  it('T20 reports direct impacts once without altering the measurement or cascading', () => {
    const a = unit('A'),
      b = unit('B'),
      c = correction(b);
    (a.payload as KnowledgeUnit).measurement = { metric: 'availability', value: '99.7', unit: '%' };
    (b.payload as KnowledgeUnit).claim = '99.5%';
    (c.payload as KnowledgeUnit).claim = '99.9%';
    const s = fixture(a, b, c, edge('ab', 'SATISFIES'), edge('ba', 'JUSTIFIED_BY', 'B', 'A'));
    s.observations[1].status = 'changed';
    s.observations[2].status = 'changed';
    s.observations[3].status = 'missing';
    const before = structuredClone(s),
      result = evaluate(s);
    expect(result.impacts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ revision: key(b.ref), trigger: 'o1', reason: 'SOURCE_CHANGED' }),
        expect.objectContaining({
          revision: key(s.revisions[3].ref),
          trigger: 'o3',
          reason: 'SOURCE_MISSING',
        }),
        ...s.revisions.slice(3).map((r) =>
          expect.objectContaining({
            revision: key(r.ref),
            trigger: key(c.ref),
            reason: 'ENDPOINT_CHANGED',
          }),
        ),
      ]),
    );
    expect(row(s).payload).toEqual(a.payload);
    expect(row(s, 'ab').lifecycle).toBe('active');
    expect(evaluate(s)).toStrictEqual(result);
    expect(s).toStrictEqual(before);
  });
  it('T21 selects only trusted current records and resolved edges', () => {
    const s = fixture(unit('A'), unit('B'), edge('ab', 'DEPENDS_ON'));
    expect(selectCurrentContext(s).current).toHaveLength(3);
    s.events.push(action('review', s.revisions[0]));
    blocked(s, 'ab', 'ENDPOINT_INELIGIBLE');
    expect(evaluate(s).review).toHaveLength(2);
    s.events = [action('revoke', s.revisions[0])];
    blocked(s, 'ab', 'ENDPOINT_INELIGIBLE');
    s.events = [];
    s.checks = [];
    blocked(s, 'A', 'TRUST_MISSING');
    expect(selectCurrentContext(s)).toMatchObject({
      current: [],
      reasons: ['NO_ELIGIBLE_RECORDS'],
    });
    s.checks = s.revisions.map((r) => check(r));
    s.observations = [];
    expect(evaluate(s).current).toEqual([]);
  });
  it('T22 forget requests plan only; removal hides payloads at every cut', () => {
    const s = fixture(unit('A'), unit('B'), edge('ab', 'SUPPORTS'));
    s.revisions[1].payload.evidence.push(s.revisions[0].payload.evidence[0]);
    s.forget = [{ source: { kind: 'markdown', ref: 'A' }, state: 'requested' }];
    expect(evaluate(s).forgetPlan[0].affected.map((a) => a.action)).toEqual([
      'removal_candidate',
      'reassess',
    ]);
    expect(evaluate(s).current).toHaveLength(3);
    s.forget[0].state = 'removed';
    s.tombstones = [s.revisions[2].ref];
    for (const sample of [cut, at]) {
      const result = evaluate({ ...s, ...sample });
      expect(result.history).toEqual([]);
      expect(result.current).toEqual([]);
      expect(JSON.stringify(result)).not.toContain('Kanıt');
    }
  });
  it('T13/T18 conflicting authority never selects a winner, even with matching event IDs in another namespace', () => {
    const s = decision(),
      positive = accept(s.revisions[3]);
    const denied = { ...positive, id: 'ab', authority: { ...positive.authority, allowed: false } };
    s.events = [positive, denied];
    expect(evaluate(s).applied).toEqual([]);
    blocked(s, 'B', 'AUTHORITY_CONFLICT');
    const before = evaluate(s);
    s.events.reverse();
    expect(evaluate(s)).toStrictEqual(before);
  });
  it('T16/T22 missing acceptance history never silently revives a previous decision', () => {
    const s = decision();
    s.forget = [{ source: { kind: 'markdown', ref: 'ab' }, state: 'removed' }];
    expect(row(s, 'ab')).toBeUndefined();
    blocked(s, 'B', 'ACCEPTANCE_HISTORY_INCOMPLETE');
    s.forget = [];
    s.tombstones = [s.revisions[0].ref];
    blocked(s, 'B', 'ACCEPTANCE_HISTORY_INCOMPLETE');
    s.tombstones = [];
    s.checks = s.checks.filter((c) => c.knownAsOf !== seen);
    blocked(s, 'B', 'ACCEPTANCE_HISTORY_INCOMPLETE');
  });
  it('T11/T19 disallows uncertain conditions and explicit opposition at acceptance', () => {
    const s = decision(),
      opposed = edge('conflict', 'CONTRADICTS');
    const x = fixture(...s.revisions, opposed);
    x.events = s.events;
    expect(evaluate(x).applied).toEqual([]);
    blocked(x, 'ab', 'AT_ACCEPTANCE_CONFLICT_UNRESOLVED');
    x.revisions[4].payload.conditions = ['special'];
    expect(evaluate(x).applied).toHaveLength(1);
    expect(row(x, 'conflict').conflicts).toEqual([]);
    const y = decision();
    y.revisions[3].payload.conditions = ['pilot'];
    y.checks[7].conditions = 'unsatisfied';
    expect(evaluate(y).applied).toEqual([]);
    y.checks[7].conditions = 'satisfied';
    y.checks[7].context = scope('B');
    expect(evaluate(y).applied).toEqual([]);
  });
  it('T05/T07 guards unknown historical ordering and stale endpoints after a correction', () => {
    const a = unit('A'),
      b = correction(a),
      s = fixture(a, b, unit('B'), edge('ab', 'DEPENDS_ON'));
    blocked(s, 'ab', 'ENDPOINT_INELIGIBLE');
    delete s.revisions[1].observedAt;
    blocked(s, 'A', 'HISTORY_INCOMPLETE');
    expect(evaluate(s).current.map((r) => r.ref.id)).toEqual(['B']);
    s.revisions[1].observedAt = later;
    s.effectiveAsOf = today;
    expect(evaluate(s).current).toEqual([]);
  });
  it('T23 validates strict versioned JSON, IDs, observations and custom predicates', () => {
    const s = fixture(unit('A'), unit('B'), edge('ab', 'supersedes'));
    s.customTypes = [{ id: 'supersedes', name: 'SUPERSEDES', direction: 'directed' }];
    s.events = [action('review', s.revisions[1])];
    expect(parseSnapshot(serializeSnapshot(s))).toStrictEqual(s);
    expect(evaluate(s).applied).toEqual([]);
    for (const patch of [
      { schemaVersion: 2 },
      { customTypes: [] },
      { extra: true },
      { events: [...s.events, ...s.events] },
      { events: [accept(s.revisions[2])] },
      { observations: [...s.observations, s.observations[0]] },
      { events: [{ ...s.events[0], extra: 1 }] },
      { revisions: [{ ...s.revisions[0], payload: { ...s.revisions[0].payload, id: 'X' } }] },
    ])
      expect(() => createSnapshot({ ...s, ...patch })).toThrow();
    expect(() => parseSnapshot('{')).toThrow(SyntaxError);
    s.observations.push({ ...s.observations[0], id: 'oppose', status: 'missing' });
    blocked(s, 'A', 'SOURCE_MIXED');
    expect(evaluate(s).applied).toEqual([]);
  });
});

describe('P003.1 revision lifecycle', () => {
  function revise(s: Snapshot, parent: Revision, kind: 'correction' | 'metadata', id = 'z') {
    const next = correction(parent, id);
    next.change = { kind, previous: parent.ref.revision, effectiveAt: '2026-12-04' };
    s.revisions.push(next);
    s.checks.push(check(next));
    return next;
  }

  function expectReview(s: Snapshot, next: Revision) {
    expect(selectCurrentContext(s).current.map((a) => key(a.ref))).not.toContain(key(next.ref));
    expect(row(s, next.ref.id, next.ref.revision)).toMatchObject({
      approval: 'approved',
      verification: 'verified',
      evidenceHealth: 'current',
      lifecycle: 'unknown',
      eligibility: 'review_required',
      reasons: ['PRIOR_LIFECYCLE_REVIEW'],
    });
  }

  it.each(['correction', 'metadata'] as const)('blocks a trusted %s after supersession', (kind) => {
    const s = decision();
    const next = revise(s, s.revisions[1], kind);
    expectReview(s, next);
    expect(evaluate(s).applied.map((e) => e.target)).toEqual([key(s.revisions[1].ref)]);
  });

  it('blocks a trusted revision after revoke only once the event is known', () => {
    const s = fixture(unit('A'));
    const next = revise(s, s.revisions[0], 'correction');
    s.events = [{ ...action('revoke', s.revisions[0]), recordedAt: today }];
    s.checks.push(check(next, { ...cut, knownAsOf: later }));
    expect(row({ ...s, knownAsOf: later }, 'A', 'z').eligibility).toBe('eligible');
    expectReview(s, next);
  });

  it('keeps the review gate across multiple revisions and an ordinary activation', () => {
    const s = decision();
    const next = revise(s, revise(s, s.revisions[1], 'metadata'), 'correction', 'aa');
    s.events.push(action('activate', next));
    s.revisions.reverse();
    expectReview(s, next);
  });

  it('does not restore a corrected decision when acceptance evidence is incomplete', () => {
    const s = decision();
    const next = revise(s, s.revisions[1], 'correction');
    s.checks = s.checks.filter((c) => c.knownAsOf !== seen);
    expect(row(s, 'B').reasons).toContain('ACCEPTANCE_HISTORY_INCOMPLETE');
    expectReview(s, next);
  });

  it('allows a trusted correction of an active decision', () => {
    const s = fixture(unit('A'));
    const next = revise(s, s.revisions[0], 'correction');
    expect(selectCurrentContext(s).current.map((a) => a.ref)).toEqual([next.ref]);
  });

  it('preserves the original target and acceptance across historical cuts', () => {
    const s = decision();
    const before = evaluate({ ...s, ...at });
    revise(s, s.revisions[1], 'metadata');
    expect(evaluate({ ...s, ...at })).toStrictEqual(before);
    expect(evaluate(s).applied).toStrictEqual(before.applied);
    expect(row(s, 'B')).toMatchObject({ lifecycle: 'superseded', payload: s.revisions[1].payload });
    expect(row(s, 'B', 'z').reasons).not.toContain('SUPERSEDED');
  });
});
