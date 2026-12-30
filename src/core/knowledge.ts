import { z } from 'zod';

const text = z.string().regex(/\S/, 'Expected non-blank text');
const time = z.union([z.iso.date(), z.iso.datetime({ offset: true })]);
const revision = z.union([
  z.strictObject({ sha256: z.string().regex(/^[a-f0-9]{64}$/i) }),
  z.strictObject({ version: text }),
]);

const source = z.strictObject({ ref: text, kind: text, revision: revision.optional() });
export type SourceReference = z.infer<typeof source>;

// Keep the locator paired with its source kind when adding other address formats.
const markdownAddress = z
  .strictObject({
    source: source.extend({ kind: z.literal('markdown'), revision }),
    startLine: z.int().positive(),
    endLine: z.int().positive(),
    heading: text.optional(),
  })
  .refine((a) => a.endLine >= a.startLine, {
    path: ['endLine'],
    message: 'endLine must be at least startLine (one-based, inclusive)',
  });

const evidence = z.strictObject({
  address: markdownAddress,
  quote: text,
  role: z.enum(['supports', 'questions']),
});
export type Evidence = z.infer<typeof evidence>;

export const scope = z.strictObject({ dimension: text, value: text });
const context = z.discriminatedUnion('state', [
  z.strictObject({ state: z.literal('unknown') }),
  z.strictObject({
    state: z.literal('known'),
    scopes: z.array(scope).min(1),
  }),
]);

const provenance = z.strictObject({
  origin: z.enum(['source', 'user', 'model']),
  creatorId: text.optional(),
  recordedAt: z.iso.datetime({ offset: true }).optional(),
});

const validity = z
  .strictObject({ from: time.optional(), until: time.optional() })
  .refine((v) => v.from || v.until, 'Expected at least one validity bound')
  .refine((v) => {
    if (!v.from || !v.until) return true;
    if (v.from.length === 10 && v.until.length === 10) return v.from <= v.until;
    if (v.from.length === 10 || v.until.length === 10) return true;
    return Date.parse(v.from) <= Date.parse(v.until);
  }, 'Validity ends before it starts');

export const knowledgeFields = {
  id: text,
  context,
  conditions: z.array(text).optional(),
  provenance,
  validity: validity.optional(),
  approval: z.enum(['approved', 'rejected']).optional(),
  verification: z.enum(['unverified', 'verified']),
  evidence: z.array(evidence),
};

export function hasRequiredEvidence(record: { verification: string; evidence: Evidence[] }) {
  return record.verification !== 'verified' || record.evidence.some((e) => e.role === 'supports');
}

const unit = z
  .strictObject({
    ...knowledgeFields,
    claim: text,
    kind: text,
    entity: z.strictObject({ ref: text }).optional(),
    measurement: z
      .strictObject({
        metric: text,
        value: text,
        unit: text.optional(),
      })
      .optional(),
    occurredAt: time.optional(),
  })
  .refine(hasRequiredEvidence, {
    path: ['verification'],
    message: 'A verified claim requires supporting evidence',
  });

export type KnowledgeUnit = z.infer<typeof unit>;

export function createKnowledgeUnit(input: unknown): KnowledgeUnit {
  return unit.parse(input);
}

export function serializeKnowledgeUnit(value: KnowledgeUnit): string {
  return JSON.stringify(createKnowledgeUnit(value), null, 2);
}

export function parseKnowledgeUnit(json: string): KnowledgeUnit {
  return createKnowledgeUnit(JSON.parse(json));
}
