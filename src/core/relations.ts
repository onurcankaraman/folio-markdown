import { z } from 'zod';
import { hasRequiredEvidence, knowledgeFields, scope } from './knowledge';

const text = knowledgeFields.id;
const typeId = z.string().min(1).regex(/^\S+$/, 'Expected a type ID without whitespace');
const definition = z.strictObject({
  id: typeId,
  name: text,
  direction: z.enum(['directed', 'symmetric']),
});
export type RelationType = z.infer<typeof definition>;

const builtins: RelationType[] = [
  { id: 'SUPPORTS', name: 'Supports', direction: 'directed' },
  { id: 'CONTRADICTS', name: 'Contradicts', direction: 'symmetric' },
  { id: 'DERIVED_FROM', name: 'Derived from', direction: 'directed' },
  { id: 'JUSTIFIED_BY', name: 'Justified by', direction: 'directed' },
  { id: 'SUPERSEDES', name: 'Supersedes', direction: 'directed' },
  { id: 'SATISFIES', name: 'Satisfies', direction: 'directed' },
  { id: 'VIOLATES', name: 'Violates', direction: 'directed' },
  { id: 'IMPLEMENTS', name: 'Implements', direction: 'directed' },
  { id: 'DEPENDS_ON', name: 'Depends on', direction: 'directed' },
  { id: 'AFFECTS', name: 'Affects', direction: 'directed' },
  { id: 'PART_OF', name: 'Part of', direction: 'directed' },
  { id: 'PRECEDES', name: 'Precedes', direction: 'directed' },
  { id: 'EQUIVALENT_TO', name: 'Equivalent to', direction: 'symmetric' },
];

const customTypes = z.array(definition);
export function createRelationCatalog(
  custom: readonly RelationType[] = [],
): ReadonlyMap<string, RelationType> {
  const catalog = new Map<string, RelationType>();
  for (const item of [...builtins, ...customTypes.parse(custom)]) {
    if (catalog.has(item.id)) throw new Error('Duplicate relation type: ' + item.id);
    catalog.set(item.id, { ...item });
  }
  return catalog;
}

const endpoint = z.strictObject({ kind: z.enum(['knowledge', 'entity']), ref: text });
export type RelationEndpoint = z.infer<typeof endpoint>;
function same(a: RelationEndpoint, b: RelationEndpoint) {
  return a.kind === b.kind && a.ref === b.ref;
}

const relation = z
  .strictObject({
    ...knowledgeFields,
    type: typeId,
    source: endpoint,
    target: endpoint,
    explanation: text.optional(),
  })
  .refine(hasRequiredEvidence, {
    path: ['verification'],
    message: 'A verified relation requires supporting evidence',
  })
  .refine(
    (r) => !same(r.source, r.target) || !['CONTRADICTS', 'SUPERSEDES', 'PRECEDES'].includes(r.type),
    {
      path: ['target'],
      message: 'Self-loop forbidden for this relation type',
    },
  );
export type KnowledgeRelation = z.infer<typeof relation>;

function resolve(catalog: ReadonlyMap<string, RelationType>, id: string) {
  const item = catalog.get(id);
  if (!item) throw new Error('Unknown relation type: ' + id);
  return item;
}

export function createKnowledgeRelation(
  input: unknown,
  custom: readonly RelationType[] = [],
): KnowledgeRelation {
  const record = relation.parse(input);
  resolve(createRelationCatalog(custom), record.type);
  return record;
}

// Carry the supplied vocabulary with the record, including unused definitions.
const envelope = z.strictObject({ customTypes, relation });
function validateEnvelope(input: unknown) {
  const data = envelope.parse(input);
  resolve(createRelationCatalog(data.customTypes), data.relation.type);
  return data;
}

export function serializeKnowledgeRelation(
  record: KnowledgeRelation,
  custom: readonly RelationType[] = [],
) {
  return JSON.stringify(validateEnvelope({ relation: record, customTypes: custom }), null, 2);
}

export function parseKnowledgeRelation(json: string) {
  return validateEnvelope(JSON.parse(json));
}

const query = z.strictObject({
  endpoint,
  direction: z.enum(['incoming', 'outgoing', 'both']).optional(),
  type: typeId.optional(),
  verification: knowledgeFields.verification.optional(),
  approval: knowledgeFields.approval,
  scopes: z.array(scope).min(1).optional(),
});
export type RelationQuery = z.infer<typeof query>;

export function queryRelations(
  records: readonly KnowledgeRelation[],
  input: RelationQuery,
  custom: readonly RelationType[] = [],
) {
  const catalog = createRelationCatalog(custom);
  const q = query.parse(input);
  if (q.type !== undefined) resolve(catalog, q.type);
  const seen = new Set<string>();
  return z
    .array(relation)
    .parse(records)
    .filter((r) => {
      // Validate even records outside the requested neighbourhood.
      const { direction } = resolve(catalog, r.type);
      if (seen.has(r.id)) throw new Error('Duplicate relation ID: ' + r.id);
      seen.add(r.id);
      if (q.type && q.type !== r.type) return false;
      if (q.verification && q.verification !== r.verification) return false;
      if (q.approval && q.approval !== r.approval) return false;
      if (q.scopes) {
        const context = r.context;
        if (
          context.state === 'unknown' ||
          !q.scopes.every((pair) =>
            context.scopes.some((s) => s.dimension === pair.dimension && s.value === pair.value),
          )
        )
          return false;
      }
      const from = same(q.endpoint, r.source);
      const to = same(q.endpoint, r.target);
      if (direction === 'symmetric') return from || to;
      return (q.direction !== 'incoming' && from) || (q.direction !== 'outgoing' && to);
    });
}
