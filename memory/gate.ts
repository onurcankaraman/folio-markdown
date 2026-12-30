import { evaluateLifecycle } from '../src/core/lifecycle';
import {
  compare,
  key,
  logical,
  type Cut,
  type Revision,
  type Snapshot,
} from '../src/core/lifecycle-model';
import { known } from '../src/core/lifecycle-state';
import { Driver, fail } from './driver';
import { blocked } from './ledger';
import { fingerprint, type full } from './snapshot';

// Only installed by the trusted utility at registry construction. Never deserialize a policy.
export interface Policy {
  capability: object;
  issuer: string;
  now: () => string;
  allow: (input: {
    workspace: string;
    generation: number;
    operation: 'attest' | 'read' | 'source' | 'request' | 'purge' | 'tombstone' | 'metadata';
    value: unknown;
  }) => boolean;
}
export function authorize(
  policy: Policy | undefined,
  cap: unknown,
  workspace: string,
  generation: number,
) {
  return (operation: Parameters<Policy['allow']>[0]['operation'], value: unknown) =>
    !!policy &&
    !!cap &&
    typeof cap === 'object' &&
    policy.capability === cap &&
    policy.allow(structuredClone({ workspace, generation, operation, value })) === true;
}
type Permit = ReturnType<typeof authorize>;
export function gate(db: Driver, data: ReturnType<typeof full>, permit: Permit, issuer?: string) {
  const s = data.snapshot;
  const { effectiveAsOf, knownAsOf, context } = s;
  const cut: Cut = { effectiveAsOf, knownAsOf, context };
  // Bound quadratic work in revision chains, conflict expansion and replay.
  const chains = new Map<string, number>();
  for (const r of s.revisions) {
    const id = logical(r.ref),
      n = 1 + (chains.get(id) ?? 0);
    if (n > 512) fail('WORK_LIMIT');
    chains.set(id, n);
  }
  const accepts = s.events.filter((e) => e.type === 'accept');
  if (
    accepts.length > 256 ||
    s.revisions.length *
      (1 + new Set(accepts.map((e) => JSON.stringify([e.recordedAt, e.effectiveAt]))).size) >
      300000 ||
    s.events.length > 5000 ||
    s.observations.length * Math.max(1, s.revisions.length) > 10000000
  )
    fail('WORK_LIMIT');
  function attested(b: unknown, time: string) {
    const proof = data.proofs.get(fingerprint(b));
    return (
      !!proof &&
      !!issuer &&
      proof.issuer === issuer &&
      compare(proof.recorded, time)! <= 0 &&
      permit('read', { cut, body: b, proof })
    );
  }
  const denied = new Set<string>();
  const veto = (ref: Revision['ref']) => denied.add(logical(ref));
  const risky = (r: Revision) => {
    veto(r.ref);
    const p = r.payload;
    if ('type' in p)
      for (const e of [p.source, p.target])
        if (e.kind === 'knowledge') denied.add(JSON.stringify(['knowledge', e.ref]));
  };
  const byKey = new Map(s.revisions.map((r) => [key(r.ref), r]));
  for (const t of s.tombstones) risky(byKey.get(key(t))!);
  const active = data.coverage.pending + data.coverage.omissions > 0;
  const sources = new Map(
    db
      .all(
        `SELECT l.ref,l.source,s.root,s.path,r.permission FROM locators l JOIN sources s ON l.source=s.id JOIN roots r ON r.id=s.root WHERE l.kind='markdown'`,
      )
      .map((r) => [r.ref, r]),
  );
  const allowed = new Map<string, boolean>();
  for (const r of s.revisions) {
    if (
      active &&
      (blocked(db, 'record', r.ref.kind, r.ref.id) || blocked(db, 'barrier', r.ref.kind, r.ref.id))
    )
      veto(r.ref);
    if (r.observedAt && !known(r.observedAt, s)) continue;
    for (const e of r.payload.evidence) {
      const source = e.address.source,
        loc = sources.get(source.ref),
        k = JSON.stringify(source);
      if (!allowed.has(k))
        allowed.set(k, loc?.permission === 'allowed' && permit('source', { cut, source, loc }));
      if (!allowed.get(k)) veto(r.ref);
    }
  }
  const filtered: Snapshot = {
    ...s,
    checks: s.checks
      .filter((c) => {
        const proof = data.proofs.get(fingerprint(c));
        return !proof || compare(proof.recorded, c.knownAsOf)! <= 0;
      })
      .map((c) => (c.trusted && !attested(c, c.knownAsOf) ? { ...c, trusted: false } : c)),
    observations: s.observations.filter((o) => o.status !== 'current' || attested(o, o.observedAt)),
    events: s.events
      .filter((e) => {
        if (
          e.type === 'revoke' &&
          known(e.recordedAt, s) &&
          compare(e.effectiveAt, s.effectiveAsOf) !== 1
        )
          veto(e.ref);
        return e.type !== 'activate' || attested(e, e.recordedAt);
      })
      .map((e) =>
        e.type === 'accept' && e.authority?.allowed && !attested(e, e.recordedAt)
          ? { ...e, authority: { ...e.authority, allowed: false } }
          : e,
      ),
  };
  const evaluation = evaluateLifecycle(filtered);
  const applied = new Set(evaluation.applied.map((e) => e.event.id));
  const uncertainTargets = new Set<string>();
  const due = accepts.filter(
    (e) => known(e.recordedAt, s) && compare(e.effectiveAt, s.effectiveAsOf) !== 1,
  );
  for (const e of due) {
    const r = byKey.get(key(e.ref))!,
      p = r.payload;
    if (
      'type' in p &&
      (!applied.has(e.id) ||
        denied.has(logical(r.ref)) ||
        denied.has(JSON.stringify(['knowledge', p.target.ref])))
    )
      uncertainTargets.add(p.target.ref);
  }
  for (const e of due) {
    const r = byKey.get(key(e.ref))!,
      p = r.payload;
    if ('type' in p && uncertainTargets.has(p.target.ref)) risky(r);
    else if ('type' in p) denied.add(JSON.stringify(['knowledge', p.target.ref]));
  }
  for (const r of evaluation.history)
    if (r.reasons.some((c) => /CONFLICT|FORK|CYCLE|SUPERSESSION_BLOCKED/.test(c))) risky(r);
  const selected = evaluation.current.filter((r) => !denied.has(logical(r.ref)));
  const units = new Set(selected.filter((r) => r.ref.kind === 'knowledge').map((r) => key(r.ref)));
  const current = selected.flatMap<
    | { ref: Revision['ref']; claim: string }
    | {
        ref: Revision['ref'];
        type: string;
        source: string;
        target: string;
        binding: NonNullable<Revision['binding']>;
      }
  >((r) => {
    const p = r.payload;
    if ('claim' in p) return [{ ref: r.ref, claim: p.claim }];
    const b = r.binding;
    if (
      !b ||
      !units.has(key({ kind: 'knowledge', id: p.source.ref, revision: b.source })) ||
      !units.has(key({ kind: 'knowledge', id: p.target.ref, revision: b.target }))
    )
      return [];
    return [{ ref: r.ref, type: p.type, source: p.source.ref, target: p.target.ref, binding: b }];
  });
  return {
    evaluation,
    current,
    cut,
    vetoes: [
      ...(denied.size ? ['POLICY_OR_HISTORY_REVIEW'] : []),
      ...(active ? ['PRIVACY_LEDGER'] : []),
      ...(!current.length ? ['NO_TRUSTED_CONTEXT'] : []),
    ],
  };
}
