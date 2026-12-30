import { unit, edge, append, revise, seed } from './storage-fixture';
import type { Cut, Revision, Event } from '../src/core/lifecycle-model';
import type { MemoryCommand } from '../memory/service';
import type { Policy } from '../memory/gate';
export const cap = Object.freeze({});
export const cut: Cut = {
  effectiveAsOf: '2026-03-01',
  knownAsOf: '2026-03-01T12:00:00Z',
  context: unit('a').payload.context,
};
export const synthetic: Policy = {
  capability: cap,
  issuer: 'synthetic',
  allow: () => true,
  now: () => cut.knownAsOf,
};
export function check(r: Revision, at = cut): MemoryCommand {
  return { op: 'check', body: { ...at, ref: r.ref, trusted: true, conditions: 'satisfied' } };
}
export function event(r: Revision, type: Event['type'], id = type + '-' + r.ref.id): MemoryCommand {
  const common = {
    id,
    reason: 'synthetic',
    origin: 'user' as const,
    ref: r.ref,
    effectiveAt: cut.effectiveAsOf,
    recordedAt: cut.knownAsOf,
  };
  const binding = r.binding!,
    context = cut.context;
  return {
    op: 'event',
    body:
      type === 'accept'
        ? {
            ...common,
            type,
            binding,
            context,
            authority: {
              context,
              ref: r.ref,
              binding,
              allowed: true,
              effectiveAt: common.effectiveAt,
            },
          }
        : { ...common, type },
  };
}
export function observe(r: Revision, id = 'obs'): MemoryCommand {
  return {
    op: 'observation',
    body: {
      id,
      observedAt: cut.knownAsOf,
      status: 'current',
      source: r.payload.evidence[0].address.source,
    },
  };
}
export function other(r: Revision) {
  r.payload.evidence[0].address.source.ref = 'independent.md';
  return r;
}
export function sources(root: string): MemoryCommand[] {
  return [
    ...seed(root),
    { op: 'source', id: 'keep', root: 'root', kind: 'markdown', path: 'independent.md' },
    { op: 'version', source: 'keep', revision: { version: 'V1' } },
    { op: 'locator', source: 'keep', kind: 'markdown', ref: 'independent.md' },
  ];
}
export function link(id: string, a: string, b: string, type = 'SUPERSEDES') {
  const r = edge(id, a, b, type);
  r.payload.approval = 'approved';
  return r;
}
export function rich(root: string): MemoryCommand[] {
  const old = other(unit('old')),
    next = unit('next'),
    rel = link('decision', 'next', 'old'),
    revoked = unit('revoked'),
    correction = revise(revoked);
  correction.change = { kind: 'correction', previous: 'z', effectiveAt: cut.effectiveAsOf };
  const mixed = unit('mixed');
  mixed.payload.evidence.push(...old.payload.evidence);
  const conflict = link('conflict', 'x', 'y', 'CONTRADICTS');
  const rows = [
    old,
    next,
    rel,
    revoked,
    correction,
    mixed,
    unit('x'),
    unit('y'),
    conflict,
    other(unit('safe')),
  ];
  return [
    ...sources(root),
    ...rows.map(append),
    ...rows.map((r) => check(r)),
    observe(next),
    observe(old, 'ind'),
    event(rel, 'accept'),
    event(revoked, 'revoke'),
  ];
}
