import type { Evidence } from './knowledge';
import {
  compare,
  key,
  logical,
  type Cut,
  type Revision,
  type Snapshot,
  type Event,
} from './lifecycle-model';

export const order = (a: string, b: string) => (a === b ? 0 : a < b ? -1 : 1);
export const known = (time: string, cut: Cut) => compare(time, cut.knownAsOf)! <= 0;
export const due = (time: string, cut: Cut) => (compare(time, cut.effectiveAsOf) ?? 1) <= 0;
export function group<T>(items: T[], id: (v: T) => string) {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const k = id(item);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(item);
  }
  return groups;
}
type Source = Evidence['address']['source'];
function sourceKey(s: Source) {
  const rev = s.revision;
  return JSON.stringify([
    s.kind,
    s.ref,
    'version' in rev ? 'version' : 'sha256',
    'version' in rev ? rev.version : rev.sha256.toLowerCase(),
  ]);
}
export function indexSnapshot(s: Snapshot) {
  const sorted = [...s.revisions].sort((a, b) => order(key(a.ref), key(b.ref)));
  const events = [...s.events].sort((a, b) => order(a.id, b.id));
  const observations = [...s.observations].sort((a, b) => order(a.id, b.id));
  const successors = new Map<string, string>();
  for (const { ref, change } of sorted) {
    if ('previous' in change) successors.set(key({ ...ref, revision: change.previous }), key(ref));
  }
  const removed = new Set(s.tombstones.map(key));
  const plans = [];
  for (const f of s.forget)
    if (f.state === 'removed') {
      for (const r of sorted)
        if (r.payload.evidence.some((e) => e.address.source.ref === f.source.ref))
          removed.add(key(r.ref));
    }
  for (const f of s.forget) {
    if (f.state !== 'requested') continue;
    const affected = [];
    for (const r of sorted) {
      const evidence = r.payload.evidence;
      const indices = evidence.flatMap((e, i) =>
        e.address.source.ref === f.source.ref ? [i] : [],
      );
      if (!indices.length) continue;
      if (removed.has(key(r.ref)) || (r.observedAt && !known(r.observedAt, s))) continue;
      const other = evidence.some(
        (e) => e.role === 'supports' && e.address.source.ref !== f.source.ref,
      );
      affected.push({ ref: r.ref, indices, action: other ? 'reassess' : 'removal_candidate' });
    }
    plans.push({ source: f.source, affected, physicalDeletion: false });
  }
  plans.sort((a, b) => order(a.source.ref, b.source.ref));
  return {
    successors,
    byRevision: new Map(sorted.map((r) => [key(r.ref), r])),
    events,
    removed,
    plans,
    byEvent: group(events, (e) => key(e.ref)),
    byCheck: group(s.checks, (c) => key(c.ref)),
    bySource: group(observations, (o) => sourceKey(o.source)),
    chains: group(sorted, (r) => logical(r.ref)),
  };
}
export type Index = ReturnType<typeof indexSnapshot>;

function scopeId(c: Cut['context']) {
  if (c.state === 'unknown') return;
  const pairs = new Map<string, string>();
  for (const { dimension, value } of c.scopes) {
    if (pairs.has(dimension) && pairs.get(dimension) !== value) return;
    pairs.set(dimension, value);
  }
  return JSON.stringify([...pairs].sort(([a], [b]) => order(a, b)));
}
export const matches = (a: Cut['context'], b: Cut['context']) =>
  scopeId(a) !== undefined && scopeId(a) === scopeId(b);

function health(e: Evidence, index: Index, cut: Cut) {
  const observations = (index.bySource.get(sourceKey(e.address.source)) ?? []).filter((o) =>
    known(o.observedAt, cut),
  );
  const live = observations.filter((o) => o.status !== 'archived');
  const latest = live.reduce<string | undefined>(
    (t, o) => (!t || compare(o.observedAt, t) === 1 ? o.observedAt : t),
    undefined,
  );
  const current = live.filter((o) => latest && compare(o.observedAt, latest) === 0);
  const status =
    new Set(current.map((o) => o.status)).size > 1 ? 'mixed' : (current[0]?.status ?? 'unchecked');
  return {
    role: e.role,
    status,
    observations: current.map((o) => o.id),
    archived: observations.filter((o) => o.status === 'archived').map((o) => o.id),
  };
}

type Phase = 'scheduled' | 'expired' | 'active' | 'unknown' | 'revoked' | 'superseded';
function timing(r: Revision, events: Event[], cut: Cut, reasons: Set<string>): Phase {
  const { from, until } = r.payload.validity ?? {};
  const cmp = (t: string) => compare(t, cut.effectiveAsOf);
  const actions = events.filter((e) => e.type === 'activate' || e.type === 'revoke');
  const past = actions.filter((e) => due(e.effectiveAt, cut));
  const latest = past.filter(
    (e) => !past.some((other) => compare(other.effectiveAt, e.effectiveAt) === 1),
  );
  const ambiguous = actions.some((e) => cmp(e.effectiveAt) === undefined);
  if (ambiguous) reasons.add('EVENT_TIME_UNKNOWN');
  if (
    past.some((e) =>
      past.some((o) => o.type !== e.type && compare(e.effectiveAt, o.effectiveAt) === 0),
    )
  ) {
    reasons.add('EVENT_CONFLICT');
    return 'unknown';
  }
  if (latest[0]?.type === 'revoke') return 'revoked';
  if ((from && cmp(from) === undefined) || (until && cmp(until) === undefined) || ambiguous)
    return 'unknown';
  if (until && cmp(until) === -1) return 'expired';
  if (from && cmp(from) === 1) return 'scheduled';
  if (from || latest[0]?.type === 'activate') return 'active';
  return actions.some((e) => e.type === 'activate' && cmp(e.effectiveAt) === 1)
    ? 'scheduled'
    : 'unknown';
}

function assess(r: Revision, index: Index, cut: Cut) {
  const p = r.payload,
    id = key(r.ref);
  const reasons = new Set<string>();
  const events = (index.byEvent.get(id) ?? []).filter((e) => known(e.recordedAt, cut));
  const phase = timing(r, events, cut, reasons);
  if (phase !== 'active')
    reasons.add('TIME_' + (phase === 'scheduled' ? 'FUTURE' : phase.toUpperCase()));
  if (!r.observedAt) reasons.add('HISTORY_INCOMPLETE');
  if ('effectiveAt' in r.change && compare(r.change.effectiveAt, cut.effectiveAsOf) === undefined)
    reasons.add('EVENT_TIME_UNKNOWN');
  if (!scopeId(p.context) || !scopeId(cut.context)) reasons.add('SCOPE_UNKNOWN');
  else if (!matches(p.context, cut.context)) reasons.add('SCOPE_MISMATCH');
  if (p.approval !== 'approved')
    reasons.add(p.approval === 'rejected' ? 'APPROVAL_REJECTED' : 'APPROVAL_MISSING');
  if (p.verification !== 'verified') reasons.add('VERIFICATION_UNCONFIRMED');
  const checks = (index.byCheck.get(id) ?? []).filter(
    (c) =>
      matches(c.context, cut.context) &&
      compare(c.knownAsOf, cut.knownAsOf) === 0 &&
      compare(c.effectiveAsOf, cut.effectiveAsOf) === 0,
  );
  if (!checks.length || checks.some((c) => !c.trusted)) reasons.add('TRUST_MISSING');
  if (new Set(checks.map((c) => c.trusted)).size > 1) reasons.add('TRUST_CONFLICT');
  if (
    p.conditions?.length &&
    (!checks.length || checks.some((c) => c.conditions !== 'satisfied'))
  ) {
    reasons.add(
      checks.some((c) => c.conditions === 'unsatisfied')
        ? 'CONDITION_UNSATISFIED'
        : 'CONDITION_UNRESOLVED',
    );
  }
  if (events.some((e) => e.type === 'review' && compare(e.effectiveAt, cut.effectiveAsOf) !== 1))
    reasons.add('REVIEW_REQUESTED');
  const evidence = p.evidence.map((e) => health(e, index, cut));
  if (!evidence.some((e) => e.role === 'supports')) reasons.add('NO_SUPPORTING_EVIDENCE');
  for (const e of evidence)
    if (e.status !== 'current') reasons.add('SOURCE_' + e.status.toUpperCase());
  const evidenceHealth =
    new Set(evidence.map((e) => e.status)).size > 1 ? 'mixed' : (evidence[0]?.status ?? 'none');
  return {
    record: r,
    phase,
    reasons,
    evidence,
    evidenceHealth,
    events: events.map((e) => e.id),
    related: new Set<string>(),
  };
}
export type State = ReturnType<typeof assess>;
export type States = Map<string, State>;

// The validated chain has one successor per revision. Carry only a review
// requirement forward, never the predecessor's event or lifecycle status.
export function requireLifecycleReview(index: Index, states: States, previous: string) {
  let id = index.successors.get(previous);
  while (id) {
    const next = states.get(id);
    if (next) {
      next.reasons.add('PRIOR_LIFECYCLE_REVIEW');
      if (next.phase === 'active') next.phase = 'unknown';
    }
    id = index.successors.get(id);
  }
}

export function baseStates(index: Index, cut: Cut) {
  const states: States = new Map();
  for (const chain of index.chains.values()) {
    const visible = chain.filter((r) => !r.observedAt || known(r.observedAt, cut));
    const replaced = new Set<string>();
    let uncertain = false;
    for (const r of visible) {
      const c = r.change;
      if ('previous' in c) {
        const parent = visible.find((v) => v.ref.revision === c.previous);
        if (
          !parent ||
          !r.observedAt ||
          compare(c.effectiveAt, cut.effectiveAsOf) === undefined ||
          ('effectiveAt' in parent.change &&
            compare(c.effectiveAt, parent.change.effectiveAt) === undefined)
        )
          uncertain = true;
        if (due(c.effectiveAt, cut)) replaced.add(c.previous);
      }
    }
    for (const r of visible) {
      if (index.removed.has(key(r.ref))) continue;
      const a = assess(r, index, cut);
      if (uncertain) a.reasons.add('HISTORY_INCOMPLETE');
      if (replaced.has(r.ref.revision)) a.reasons.add('REVISION_REPLACED');
      if ('effectiveAt' in r.change && compare(r.change.effectiveAt, cut.effectiveAsOf) === 1)
        a.reasons.add('REVISION_NOT_EFFECTIVE');
      states.set(key(r.ref), a);
    }
  }
  for (const e of index.events) {
    if (
      e.type === 'revoke' &&
      known(e.recordedAt, cut) &&
      compare(e.effectiveAt, cut.effectiveAsOf) !== 1
    )
      requireLifecycleReview(index, states, key(e.ref));
  }
  return states;
}

export function endpoints(a: State, states: States) {
  const { payload: p, binding } = a.record;
  if (!('type' in p) || !binding || p.source.kind !== 'knowledge' || p.target.kind !== 'knowledge')
    return;
  const find = (id: string, revision: string) =>
    states.get(key({ kind: 'knowledge', id, revision }));
  const source = find(p.source.ref, binding.source),
    target = find(p.target.ref, binding.target);
  if (source && target) return { source, target };
}
