import {
  compare,
  createSnapshot,
  key,
  type Revision,
  type Cut,
  type Event,
  type Snapshot,
} from './lifecycle-model';
import {
  baseStates,
  requireLifecycleReview,
  due,
  endpoints,
  group,
  known,
  matches,
  indexSnapshot,
  order,
  type Index,
  type State,
  type States,
} from './lifecycle-state';

function flag(rows: State[], code: string) {
  for (const row of rows) {
    row.reasons.add(code);
    for (const other of rows) if (other !== row) row.related.add(key(other.record.ref));
  }
}

function contradictions(states: States) {
  const pairs = new Map<string, State[]>();
  const conflicts: State[][] = [];
  for (const a of states.values()) {
    const p = a.record.payload;
    if (!('type' in p)) continue;
    const ends = endpoints(a, states);
    if (!ends) {
      a.reasons.add('ENDPOINT_UNRESOLVED');
      continue;
    }
    const rows = [a, ends.source, ends.target];
    if (
      rows.some(
        (r) =>
          r.phase !== 'active' ||
          [...r.reasons].some((c) => /^(SCOPE_|CONDITION_|REVISION_|APPROVAL_REJECTED)/.test(c)),
      )
    )
      continue;
    if (p.type === 'CONTRADICTS') {
      if (rows.some((r) => r.reasons.size)) a.reasons.add('CONFLICT_CANDIDATE');
      else conflicts.push(rows);
    }
    if (p.type === 'SATISFIES' || p.type === 'VIOLATES') {
      const id = JSON.stringify([
        key(ends.source.record.ref),
        key(ends.target.record.ref),
        [...(p.conditions ?? [])].sort(),
      ]);
      if (!pairs.has(id)) pairs.set(id, []);
      pairs.get(id)!.push(a);
    }
  }
  for (const rows of pairs.values()) {
    const types = (list: State[]) =>
      new Set(list.map((a) => 'type' in a.record.payload && a.record.payload.type));
    if (types(rows).size < 2) continue;
    const trusted = rows.filter((a) => !a.reasons.size);
    const ends = endpoints(rows[0], states)!;
    if (types(trusted).size === 2 && !ends.source.reasons.size && !ends.target.reasons.size)
      conflicts.push([...trusted, ends.source, ends.target]);
    else for (const r of rows) r.reasons.add('CONFLICT_CANDIDATE');
  }
  for (const rows of conflicts) flag(rows, 'CONFLICT_UNRESOLVED');
}

type Acceptance = Extract<Event, { type: 'accept' }>;
type Edge = {
  event: Acceptance;
  source: string;
  target: string;
  relation: string;
  observations: string[];
};
function authorityMatches(e: Acceptance, binding: Revision['binding'], cut: Cut) {
  const auth = e.authority;
  const sameBinding = (b: Acceptance['binding']) =>
    b.source === e.binding.source && b.target === e.binding.target;
  return (
    binding &&
    sameBinding(binding) &&
    auth &&
    key(auth.ref) === key(e.ref) &&
    sameBinding(auth.binding) &&
    matches(auth.context, e.context) &&
    matches(e.context, cut.context) &&
    compare(auth.effectiveAt, e.effectiveAt) === 0
  );
}

// Only explicit, revision-bound decisions enter this graph. Walk iteratively, even on cycles.
function graphConflicts(edges: Edge[], states: States) {
  const outgoing = group(edges, (e) => e.source);
  function reaches(start: string, end: string) {
    const seen = new Set<string>(),
      stack = [start];
    while (stack.length) {
      const node = stack.pop()!;
      if (node === end) return true;
      if (seen.has(node)) continue;
      seen.add(node);
      for (const e of outgoing.get(node) ?? []) stack.push(e.target);
    }
    return false;
  }
  const blocked = new Set<string>();
  const mark = (list: Edge[], reason: string) => {
    const ids = [...new Set(list.flatMap((e) => [e.source, e.target, e.relation]))];
    ids.forEach((id) => blocked.add(id));
    flag(
      ids.map((id) => states.get(id)!),
      reason,
    );
  };
  for (const e of edges) if (reaches(e.target, e.source)) mark([e], 'SUPERSESSION_CYCLE');
  for (const list of group(edges, (e) => e.target).values()) {
    if (
      list.some((a) =>
        list.some((b) => !reaches(a.source, b.source) && !reaches(b.source, a.source)),
      )
    )
      mark(list, 'SUPERSESSION_FORK');
  }
  // Quarantine dependent decisions without inventing a winner.
  let changed = true;
  while (changed) {
    changed = false;
    for (const e of edges) {
      const ids = [e.source, e.target, e.relation];
      if (ids.some((id) => blocked.has(id)) && ids.some((id) => !blocked.has(id))) {
        mark([e], 'SUPERSESSION_BLOCKED');
        changed = true;
      }
    }
  }
  return blocked;
}

function supersessions(index: Index, cut: Cut, states: States) {
  const cache = new Map<string, States>();
  const candidates: Edge[] = [];
  const applied: Edge[] = [];
  for (const event of index.events) {
    if (event.type !== 'accept' || !known(event.recordedAt, cut)) continue;
    const relation = key(event.ref),
      a = states.get(relation);
    const record = index.byRevision.get(relation)!;
    const p = record.payload;
    if (
      !('type' in p) ||
      p.target.kind !== 'knowledge' ||
      !authorityMatches(event, record.binding, cut) ||
      !event.authority?.allowed
    ) {
      a?.reasons.add('SUPERSESSION_UNAUTHORIZED');
      continue;
    }
    const target = states.get(
      key({ kind: 'knowledge', id: p.target.ref, revision: event.binding.target }),
    );
    if (!due(event.effectiveAt, cut)) {
      const unknown = compare(event.effectiveAt, cut.effectiveAsOf) === undefined;
      a?.reasons.add(unknown ? 'EVENT_TIME_UNKNOWN' : 'ACCEPTANCE_FUTURE');
      if (unknown) target?.reasons.add('SUPERSESSION_TIME_UNKNOWN');
      continue;
    }
    if (!a) {
      target?.reasons.add('ACCEPTANCE_HISTORY_INCOMPLETE');
      continue;
    }
    const denied = index.byEvent
      .get(relation)
      ?.some(
        (other) =>
          other.type === 'accept' &&
          known(other.recordedAt, cut) &&
          compare(other.effectiveAt, event.effectiveAt) === 0 &&
          authorityMatches(other, record.binding, cut) &&
          other.authority?.allowed === false,
      );
    if (denied) {
      const pair = endpoints(a, states);
      flag(pair ? [a, pair.source, pair.target] : [a], 'AUTHORITY_CONFLICT');
      continue;
    }
    // Replay the recorded decision with its original knowledge horizon, never today's observations.
    const at = {
      context: event.context,
      effectiveAsOf: event.effectiveAt,
      knownAsOf: event.recordedAt,
    };
    const id = JSON.stringify([at.effectiveAsOf, at.knownAsOf]);
    if (!cache.has(id)) {
      const historical = baseStates(index, at);
      contradictions(historical);
      cache.set(id, historical);
    }
    const view = cache.get(id)!,
      then = view.get(relation);
    const ends = then && endpoints(then, view);
    if (!then || !ends) {
      a.reasons.add('ENDPOINT_UNRESOLVED');
      target?.reasons.add('ACCEPTANCE_HISTORY_INCOMPLETE');
      continue;
    }
    const rows = [then, ends.source, ends.target];
    if (rows.some((r) => r.reasons.size)) {
      a.reasons.add('ACCEPTANCE_UNPROVEN');
      if (
        rows.some(
          (r) =>
            r.reasons.has('TRUST_MISSING') ||
            r.reasons.has('SOURCE_UNCHECKED') ||
            r.reasons.has('HISTORY_INCOMPLETE'),
        )
      )
        target?.reasons.add('ACCEPTANCE_HISTORY_INCOMPLETE');
      for (const r of rows)
        for (const reason of r.reasons) a.reasons.add('AT_ACCEPTANCE_' + reason);
      continue;
    }
    candidates.push({
      event,
      relation,
      source: key(ends.source.record.ref),
      target: key(ends.target.record.ref),
      observations: [
        ...new Set(rows.flatMap((r) => r.evidence.flatMap((e) => e.observations))),
      ].sort(),
    });
  }
  const blocked = graphConflicts(candidates, states);
  for (const e of candidates) {
    if (blocked.has(e.relation)) continue;
    // A previously displaced source cannot initiate a later replacement.
    if (
      candidates.some(
        (previous) =>
          previous.target === e.source &&
          compare(previous.event.effectiveAt, e.event.effectiveAt) === -1,
      )
    ) {
      blocked.add(e.relation);
      flag([states.get(e.relation)!, states.get(e.target)!], 'SUPERSESSION_BLOCKED');
    }
  }
  for (const edge of candidates) {
    const a = states.get(edge.relation)!,
      old = states.get(edge.target)!,
      next = states.get(edge.source)!;
    if (blocked.has(edge.relation)) continue;
    old.phase = 'superseded';
    old.reasons.add('SUPERSEDED');
    old.related.add(edge.relation);
    if ([a, next, old].some((r) => r.evidence.some((e) => e.status !== 'current')))
      flag([a, old], 'ACCEPTANCE_SOURCE_REVIEW');
    applied.push(edge);
  }
  // Evaluate successors only after replay, without changing the historical binding.
  for (const [id, state] of states) {
    if (
      state.phase === 'superseded' ||
      state.reasons.has('ACCEPTANCE_HISTORY_INCOMPLETE') ||
      state.reasons.has('SUPERSESSION_TIME_UNKNOWN')
    )
      requireLifecycleReview(index, states, id);
  }
  for (const a of states.values()) {
    const p = a.record.payload;
    if (
      'type' in p &&
      p.type === 'SUPERSEDES' &&
      !applied.some((e) => e.relation === key(a.record.ref))
    )
      a.reasons.add('ACCEPTANCE_MISSING');
  }
  return applied;
}

function impacts(states: States, index: Index, cut: Cut, applied: Edge[]) {
  const affected = new Map<
    string,
    { revision: string; trigger: string; reason: string; via?: string }
  >();
  const adjacent = new Map<string, Set<string>>();
  for (const [id, a] of states) {
    const p = a.record.payload;
    if (!('type' in p)) continue;
    for (const end of [p.source, p.target]) {
      if (end.kind !== 'knowledge') continue;
      if (!adjacent.has(end.ref)) adjacent.set(end.ref, new Set());
      adjacent.get(end.ref)!.add(id);
    }
  }
  for (const [id, a] of states) {
    const r = a.record;
    const add = (trigger: string, reason: string) => {
      affected.set(JSON.stringify([id, trigger, reason]), { revision: id, trigger, reason });
      if (r.ref.kind === 'knowledge')
        for (const edge of adjacent.get(r.ref.id) ?? []) {
          affected.set(JSON.stringify([edge, trigger, id]), {
            revision: edge,
            trigger,
            reason: 'ENDPOINT_CHANGED',
            via: id,
          });
        }
    };
    for (const e of a.evidence)
      if (e.status !== 'current')
        for (const o of e.observations) add(o, 'SOURCE_' + e.status.toUpperCase());
    if ('previous' in r.change && due(r.change.effectiveAt, cut)) add(id, 'REVISION_CHANGED');
    for (const event of index.byEvent.get(id) ?? [])
      if (event.type !== 'accept' && known(event.recordedAt, cut) && due(event.effectiveAt, cut))
        add(event.id, 'LIFECYCLE_' + event.type.toUpperCase());
    for (const e of applied) if (e.target === id) add(e.event.id, 'SUPERSEDED');
  }
  return [...affected.entries()].sort(([a], [b]) => order(a, b)).map(([, v]) => v);
}

const excluded = new Set([
  'APPROVAL_REJECTED',
  'TIME_REVOKED',
  'TIME_EXPIRED',
  'TIME_FUTURE',
  'SUPERSEDED',
  'REVISION_REPLACED',
  'REVISION_NOT_EFFECTIVE',
  'SCOPE_MISMATCH',
  'CONDITION_UNSATISFIED',
]);
function explanation(reason: string): string {
  if (reason.startsWith('AT_ACCEPTANCE_')) return 'At acceptance: ' + explanation(reason.slice(14));
  if (reason.startsWith('SOURCE_'))
    return 'Evidence source status is ' + reason.slice(7).toLowerCase() + '.';
  if (reason.startsWith('TIME_'))
    return 'Lifecycle at the requested time is ' + reason.slice(5).toLowerCase() + '.';
  const messages: Record<string, string> = {
    TRUST_MISSING: 'No unanimous positive external check for this revision, scope and time.',
    TRUST_CONFLICT: 'External trust checks disagree.',
    HISTORY_INCOMPLETE: 'Learning time or revision history is incomplete.',
    SCOPE_UNKNOWN: 'Scope is unknown or contains incompatible values.',
    SCOPE_MISMATCH: 'Scope pairs differ from the requested context.',
    APPROVAL_MISSING: 'Approval was not supplied.',
    APPROVAL_REJECTED: 'The record was rejected.',
    VERIFICATION_UNCONFIRMED: 'Verification was not confirmed.',
    NO_SUPPORTING_EVIDENCE: 'No supporting quotation was supplied.',
    CONDITION_UNRESOLVED: 'Conditions lack a positive evaluation.',
    CONDITION_UNSATISFIED: 'An external check reports unmet conditions.',
    ENDPOINT_UNRESOLVED: 'An endpoint cannot be resolved to a supplied knowledge revision.',
    ENDPOINT_INELIGIBLE: 'An endpoint is outside the trusted selection.',
    PRIOR_LIFECYCLE_REVIEW:
      'A prior revision has a revocation or replacement history that requires a new lifecycle decision.',
    REVISION_REPLACED: 'A later revision is in effect.',
    REVISION_NOT_EFFECTIVE: 'The revision takes effect later.',
    EVENT_CONFLICT: 'Activation and revocation share the same effective time.',
    EVENT_TIME_UNKNOWN: 'Time precisions differ.',
    REVIEW_REQUESTED: 'An explicit review is pending.',
    SUPERSEDED: 'An accepted decision replaced this revision.',
    SUPERSESSION_CYCLE: 'A replacement cycle has no safe winner.',
    SUPERSESSION_FORK: 'Several independent successors claim the same target.',
    SUPERSESSION_BLOCKED: 'A connected replacement is unsafe.',
    SUPERSESSION_UNAUTHORIZED: 'No matching positive authority result was supplied.',
    SUPERSESSION_TIME_UNKNOWN: 'The acceptance time cannot be compared to this cut.',
    ACCEPTANCE_HISTORY_INCOMPLETE: 'Historical acceptance inputs cannot be reconstructed.',
    ACCEPTANCE_MISSING: 'No applicable acceptance was established.',
    ACCEPTANCE_FUTURE: 'Acceptance is not effective yet.',
    ACCEPTANCE_UNPROVEN: 'The acceptance conditions were not met.',
    ACCEPTANCE_SOURCE_REVIEW: 'Historical acceptance evidence needs review.',
    AUTHORITY_CONFLICT: 'Authority decisions disagree at the same effective time.',
    CONFLICT_UNRESOLVED: 'Explicit opposing assertions remain unresolved.',
    CONFLICT_CANDIDATE: 'Potential opposition needs review.',
  };
  return messages[reason] ?? reason;
}

function describe(a: State) {
  const reasons = [...a.reasons].sort();
  const conflicts = reasons.filter((c) => /CONFLICT|CYCLE|FORK|BLOCKED|SCOPE_UNKNOWN/.test(c));
  const eligibility = reasons.some((c) => excluded.has(c))
    ? 'excluded'
    : reasons.length
      ? 'review_required'
      : 'eligible';
  return {
    ...a.record,
    lifecycle: a.phase,
    verification: a.record.payload.verification,
    approval: a.record.payload.approval ?? 'unapproved',
    evidenceHealth: a.evidenceHealth,
    evidence: a.evidence,
    events: a.events,
    related: [...a.related].sort(),
    eligibility,
    reasons,
    explanations: reasons.map(explanation),
    conflicts,
    reviewRequired: reasons.some((c) => !excluded.has(c)),
  };
}

export function evaluateLifecycle(input: unknown) {
  const s = createSnapshot(input);
  const { effectiveAsOf, knownAsOf, context, policy } = s;
  const index = indexSnapshot(s),
    states = baseStates(index, s);
  const applied = supersessions(index, s, states);
  contradictions(states);
  for (const a of states.values()) {
    if (a.record.ref.kind !== 'relation') continue;
    const ends = endpoints(a, states);
    if (!ends) a.reasons.add('ENDPOINT_UNRESOLVED');
    else if (ends.source.reasons.size || ends.target.reasons.size)
      a.reasons.add('ENDPOINT_INELIGIBLE');
  }
  const history = [...states.entries()].sort(([a], [b]) => order(a, b)).map(([, a]) => describe(a));
  const current = history.filter((a) => a.eligibility === 'eligible');
  return {
    effectiveAsOf,
    knownAsOf,
    context,
    policy,
    history,
    current,
    review: history.filter((a) => a.reviewRequired),
    reasons: current.length ? [] : ['NO_ELIGIBLE_RECORDS'],
    applied,
    impacts: impacts(states, index, s, applied),
    forgetPlan: index.plans,
  };
}

export function selectCurrentContext(snapshot: Snapshot) {
  const { current, reasons, policy, effectiveAsOf, knownAsOf, context } =
    evaluateLifecycle(snapshot);
  return { current, reasons, policy, effectiveAsOf, knownAsOf, context };
}
