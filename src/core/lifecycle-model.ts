import { z } from 'zod';
import { createKnowledgeUnit, knowledgeFields, type KnowledgeUnit } from './knowledge';
import {
  createKnowledgeRelation,
  createRelationCatalog,
  type KnowledgeRelation,
  type RelationType,
} from './relations';

const text = knowledgeFields.id;
const instant = z.iso
  .datetime({ offset: true })
  .refine((v) => Number.isFinite(Date.parse(v)), 'Invalid instant');
const time = z.union([z.iso.date(), instant]);
const context = knowledgeFields.context;
const ref = z.strictObject({ kind: z.enum(['knowledge', 'relation']), id: text, revision: text });
export type RevisionRef = z.infer<typeof ref>;
export const key = (r: RevisionRef) => JSON.stringify([r.kind, r.id, r.revision]);
export const logical = (r: RevisionRef) => JSON.stringify([r.kind, r.id]);

// Compare instants by UTC second and the entire fractional part, including sub-millisecond precision.
export function compare(a: string, b: string): number | undefined {
  if ((a.length === 10) !== (b.length === 10)) return undefined;
  if (a.length === 10) return a === b ? 0 : a < b ? -1 : 1;
  const diff = Math.floor(Date.parse(a) / 1000) - Math.floor(Date.parse(b) / 1000);
  if (diff) return Math.sign(diff);
  const fraction = (s: string) => s.match(/\.(\d+)/)?.[1].replace(/0+$/, '') ?? '';
  const x = fraction(a),
    y = fraction(b);
  return x === y ? 0 : x < y ? -1 : 1;
}

const binding = z.strictObject({ source: text, target: text });
const revision = z.strictObject({
  ref,
  payload: z.unknown(),
  observedAt: instant.optional(),
  binding: binding.optional(),
  change: z.discriminatedUnion('kind', [
    z.strictObject({ kind: z.literal('initial') }),
    z.strictObject({ kind: z.literal('legacy') }),
    z.strictObject({ kind: z.enum(['correction', 'metadata']), previous: text, effectiveAt: time }),
  ]),
});
const origin = knowledgeFields.provenance.shape.origin;
const common = { id: text, ref, recordedAt: instant, origin, reason: text, effectiveAt: time };
const event = z.discriminatedUnion('type', [
  z.strictObject({ ...common, type: z.enum(['activate', 'revoke', 'review']) }),
  z.strictObject({
    ...common,
    type: z.literal('accept'),
    binding,
    context,
    authority: z
      .strictObject({ ref, binding, context, effectiveAt: time, allowed: z.boolean() })
      .optional(),
  }),
]);
const source = knowledgeFields.evidence.element.shape.address.shape.source;
const observation = z.strictObject({
  id: text,
  source,
  observedAt: instant,
  status: z.enum(['current', 'changed', 'missing', 'inaccessible', 'archived']),
});
const cut = { effectiveAsOf: time, knownAsOf: instant, context };
const check = z.strictObject({
  ...cut,
  ref,
  trusted: z.boolean(),
  conditions: z.enum(['satisfied', 'unsatisfied', 'unknown']).optional(),
});
const snapshot = z.strictObject({
  schemaVersion: z.literal(1),
  policy: z.literal('strict'),
  ...cut,
  revisions: z.array(revision),
  events: z.array(event),
  observations: z.array(observation),
  checks: z.array(check),
  customTypes: z.array(z.unknown()),
  forget: z.array(
    z.strictObject({
      source: z.strictObject({ kind: z.literal('markdown'), ref: text }),
      state: z.enum(['requested', 'removed']),
    }),
  ),
  tombstones: z.array(ref),
});
export type Revision = Omit<z.infer<typeof revision>, 'payload'> & {
  payload: KnowledgeUnit | KnowledgeRelation;
};
export type Snapshot = Omit<z.infer<typeof snapshot>, 'revisions' | 'customTypes'> & {
  revisions: Revision[];
  customTypes: RelationType[];
};
export type Cut = Pick<Snapshot, 'effectiveAsOf' | 'knownAsOf' | 'context'>;
export type Event = Snapshot['events'][number];

export function legacySnapshot(
  kind: RevisionRef['kind'],
  payload: KnowledgeUnit | KnowledgeRelation,
  revision: string,
): Revision {
  return { ref: { kind, id: payload.id, revision }, payload, change: { kind: 'legacy' } };
}

function validateChains(records: Revision[]) {
  const ids = new Map<string, Revision>();
  const children = new Set<string>();
  const roots = new Set<string>();
  for (const r of records) {
    if (ids.has(key(r.ref))) throw Error('Duplicate revision ' + key(r.ref));
    ids.set(key(r.ref), r);
  }
  const visited = new Set<string>();
  for (const r of records) {
    const change = r.change;
    if ('previous' in change) {
      const previous = key({ ...r.ref, revision: change.previous });
      const parent = ids.get(previous);
      if (!parent) throw Error('Missing predecessor ' + previous);
      if (children.has(previous)) throw Error('Ambiguous revision heads ' + previous);
      children.add(previous);
      if (
        'effectiveAt' in parent.change &&
        compare(change.effectiveAt, parent.change.effectiveAt) === -1
      )
        throw Error('Revision effective time precedes predecessor');
    } else {
      if (roots.has(logical(r.ref))) throw Error('Multiple revision roots ' + logical(r.ref));
      roots.add(logical(r.ref));
    }
    let cursor: Revision | undefined = r;
    const path = new Set<string>();
    while (cursor && !visited.has(key(cursor.ref))) {
      const id = key(cursor.ref);
      if (path.has(id)) throw Error('Revision cycle ' + id);
      path.add(id);
      cursor =
        'previous' in cursor.change
          ? ids.get(key({ ...cursor.ref, revision: cursor.change.previous }))
          : undefined;
    }
    for (const id of path) visited.add(id);
  }
  return ids;
}

export function createSnapshot(input: unknown): Snapshot {
  const raw = snapshot.parse(input);
  const customTypes = raw.customTypes as RelationType[];
  createRelationCatalog(customTypes);
  const revisions = raw.revisions.map((r, i) => {
    const payload =
      r.ref.kind === 'knowledge'
        ? createKnowledgeUnit(r.payload)
        : createKnowledgeRelation(r.payload, customTypes);
    if (payload.id !== r.ref.id || (r.binding && r.ref.kind !== 'relation'))
      throw Error('Invalid revision identity or binding at revisions.' + i);
    return { ...r, payload };
  });
  const ids = validateChains(revisions);
  const seen = new Set<string>();
  for (const e of [...raw.events, ...raw.observations]) {
    if (seen.has(e.id)) throw Error('Duplicate event/observation ID ' + e.id);
    seen.add(e.id);
  }
  for (const e of [...raw.events, ...raw.checks]) {
    if (!ids.has(key(e.ref))) throw Error('Unknown revision ' + key(e.ref));
  }
  for (const e of raw.events) {
    if (e.type === 'accept') {
      const payload = ids.get(key(e.ref))!.payload;
      if (!('type' in payload) || payload.type !== 'SUPERSEDES')
        throw Error('Acceptance requires SUPERSEDES');
    }
  }
  return { ...raw, revisions, customTypes: structuredClone(customTypes) };
}
export const serializeSnapshot = (value: Snapshot) =>
  JSON.stringify(createSnapshot(value), null, 2);
export const parseSnapshot = (json: string) => createSnapshot(JSON.parse(json));
