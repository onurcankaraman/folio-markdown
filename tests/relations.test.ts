import { describe, expect, it } from 'vitest';
import {
  createKnowledgeUnit,
  parseKnowledgeUnit,
  serializeKnowledgeUnit,
  type Evidence,
  type SourceReference,
} from '../src/core/knowledge';
import {
  createKnowledgeRelation as create,
  createRelationCatalog,
  parseKnowledgeRelation as read,
  serializeKnowledgeRelation as write,
  queryRelations as query,
  type KnowledgeRelation,
  type RelationType,
} from '../src/core/relations';

const knowledge = (ref: string) => ({ kind: 'knowledge' as const, ref });
const d = knowledge('D-01'),
  r = knowledge('R-01'),
  old = knowledge('D-00');
const project = { dimension: 'project', value: 'A' };
const version = { dimension: 'version', value: 'v2.0' };
const context = { state: 'known' as const, scopes: [project, version] };
const proof: Evidence = {
  role: 'supports',
  quote: '  Çevrimdışı kullanım için\r\nyerel doğrulama seçildi. ',
  address: {
    source: { kind: 'markdown', ref: 'a.md', revision: { version: '2' } },
    startLine: 2,
    endLine: 3,
    heading: 'Karar',
  },
};
const question: Evidence = { ...proof, role: 'questions', quote: 'Gerekçe kesin mi?' };
const proposal: KnowledgeRelation = {
  id: 'REL-02',
  type: 'SUPERSEDES',
  source: d,
  target: old,
  context,
  provenance: { origin: 'user' },
  verification: 'unverified',
  evidence: [],
};
const reason: KnowledgeRelation = {
  ...proposal,
  id: 'REL-01',
  type: 'JUSTIFIED_BY',
  target: r,
  verification: 'verified',
  evidence: [proof],
  provenance: { origin: 'source' },
};
const testResult = {
  ...proposal,
  id: 'REL-03',
  type: 'SATISFIES',
  source: knowledge('T-01'),
  target: r,
};
const roundTrip = (record: KnowledgeRelation) => read(write(record)).relation;

describe('P002-T15 local relations', () => {
  it('P002-T01 reads existing unit JSON without relation fields', () => {
    const json =
      '{"id":"R-01","kind":"requirement","claim":"Çevrimdışı çalışır","context":{"state":"unknown"},"provenance":{"origin":"user"},"verification":"unverified","evidence":[]}';
    const source: SourceReference = proof.address.source;
    expect(source.ref).toBe('a.md');
    expect(JSON.parse(serializeKnowledgeUnit(parseKnowledgeUnit(json)))).toStrictEqual(
      JSON.parse(json),
    );
    expect(() => createKnowledgeUnit({ ...JSON.parse(json), verification: 'verified' })).toThrow(
      /verification/,
    );
    expect(() => parseKnowledgeUnit(json.replace('"id"', '"type"'))).toThrow(/id/);
  });

  it('P002-T02 preserves direction, identities and scope', () => {
    expect(roundTrip(reason)).toStrictEqual(reason);
    expect(query([reason], { endpoint: r, direction: 'outgoing' })).toEqual([]);
    expect(query([reason], { endpoint: r, direction: 'incoming' })).toStrictEqual([reason]);
    expect(query([reason], { endpoint: d, direction: 'incoming' })).toEqual([]);
  });

  it('P002-T03 finds symmetric assertions once each without reordering endpoints', () => {
    const a = { ...proposal, type: 'CONTRADICTS' };
    const b = { ...a, source: old, target: d, id: 'reverse' };
    expect([a, b].map(roundTrip)).toStrictEqual([a, b]);
    for (const endpoint of [d, old])
      for (const direction of ['incoming', 'outgoing', 'both'] as const)
        expect(query([a, b], { endpoint, direction })).toStrictEqual([a, b]);
  });

  it('P002-T04 retains raw relation evidence independently of verified units', () => {
    const record = { ...reason, evidence: [proof, question] };
    expect(roundTrip(record)).toStrictEqual(record);
    const units = [d, old].map(({ ref }) =>
      createKnowledgeUnit({
        id: ref,
        kind: 'decision',
        claim: 'Seçim',
        context,
        provenance: reason.provenance,
        verification: 'verified',
        evidence: [proof],
      }),
    );
    const [source, target] = units.map((u) => knowledge(u.id));
    expect(create({ ...proposal, source, target })).toStrictEqual(proposal);
  });

  it('P002-T05 requires explicit verification and supporting evidence', () => {
    expect(create(proposal)).toStrictEqual(proposal);
    for (const evidence of [[], [question]]) {
      expect(() => create({ ...reason, evidence, approval: 'approved' })).toThrow(/verification/);
    }
    expect(create({ ...proposal, evidence: [proof] }).verification).toBe('unverified');
  });

  it('P002-T06 preserves provenance, dates, review and conditions without scoring', () => {
    for (const origin of ['source', 'model', 'user'] as const) {
      const record: KnowledgeRelation = {
        ...proposal,
        approval: 'approved',
        conditions: ['pilot'],
        explanation: 'Geçiş',
        validity: { until: '2020-01-01' },
        provenance: { origin, creatorId: 'x', recordedAt: '2026-01-02T12:00:00+03:00' },
      };
      expect(roundTrip(record)).toStrictEqual(record);
      expect(query([record], { endpoint: d })).toStrictEqual([record]);
    }
  });

  it('P002-T07 requires every scope pair and shares P001 time precision rules', () => {
    const records = [
      proposal,
      {
        ...proposal,
        id: 'B',
        context: { ...context, scopes: [{ ...project, value: 'B' }, version] },
      },
      {
        ...proposal,
        id: 'v1',
        context: { ...context, scopes: [project, { ...version, value: 'v1' }] },
      },
      { ...proposal, id: '?', context: { state: 'unknown' as const } },
    ];
    expect(query(records, { endpoint: d })).toEqual(records);
    expect(query(records, { endpoint: d, scopes: [project] })).toEqual([proposal, records[2]]);
    expect(query(records, { endpoint: d, scopes: [version, project] })).toEqual([proposal]);
    const mixed = { from: '2026-02-01', until: '2026-01-01T00:00:00Z' };
    expect(create({ ...proposal, validity: mixed }).validity).toEqual(mixed);
    for (const validity of [
      {},
      { from: '2026-02-30' },
      { from: '2026-02-01', until: '2026-01-01' },
      { from: '2026-01-01T10:00:00Z', until: '2026-01-01T11:00:00+03:00' },
    ])
      expect(() => create({ ...proposal, validity })).toThrow(/validity/);
  });

  it('P002-T08 transports custom definitions and uses explicit direction only', () => {
    const custom: RelationType[] = [
      { id: 'supports', name: 'Supports', direction: 'symmetric' },
      { id: 'custom:x', name: 'Contradicts', direction: 'directed' },
    ];
    for (const item of custom) {
      const record = create({ ...proposal, type: item.id }, custom);
      const data = read(write(record, custom));
      expect(data).toStrictEqual({ customTypes: custom, relation: record });
      expect(
        query([data.relation], { endpoint: old, direction: 'outgoing' }, data.customTypes),
      ).toEqual(item.direction === 'symmetric' ? [record] : []);
      expect(() => read(write(record, custom).replace('"customTypes"', '"missing"'))).toThrow(
        /customTypes/,
      );
      expect(() => write(record)).toThrow(/Unknown/);
    }
  });

  it('P002-T09 protects the catalog and rejects unresolved types', () => {
    const catalog = createRelationCatalog();
    expect([...catalog.keys()]).toEqual(
      'SUPPORTS CONTRADICTS DERIVED_FROM JUSTIFIED_BY SUPERSEDES SATISFIES VIOLATES IMPLEMENTS DEPENDS_ON AFFECTS PART_OF PRECEDES EQUIVALENT_TO'.split(
        ' ',
      ),
    );
    expect(
      [...catalog.values()].filter((t) => t.direction === 'symmetric').map((t) => t.id),
    ).toEqual(['CONTRADICTS', 'EQUIVALENT_TO']);
    const item: RelationType = { id: 'X', name: 'Custom', direction: 'symmetric' };
    expect(() => createRelationCatalog([item, item])).toThrow(/Duplicate/);
    expect(() => createRelationCatalog([{ ...item, id: 'SUPPORTS' }])).toThrow(/Duplicate/);
    expect(() => createRelationCatalog([{ ...item, id: ' X' }])).toThrow(/whitespace/);
    expect(() =>
      read(JSON.stringify({ customTypes: [{ id: 'X', name: 'Custom' }], relation: proposal })),
    ).toThrow(/direction/);
    expect(() => create({ ...proposal, type: 'X' })).toThrow(/Unknown/);
    expect(() => read(write(proposal).replace('SUPERSEDES', 'X'))).toThrow(/Unknown/);
    expect(() => query([], { endpoint: d, type: 'X' })).toThrow(/Unknown/);
  });

  it('P002-T10 rejects malformed input at all boundaries', () => {
    for (const patch of [
      { source: undefined },
      { target: undefined },
      { id: ' ' },
      { type: undefined },
      { source: { kind: 'entity', ref: '' } },
      { explanation: ' ' },
      { conditions: [''] },
      { score: 1 },
      { context: { state: 'known', scopes: [] } },
      { provenance: { origin: 'model', recordedAt: 'today' } },
      { evidence: [{ ...proof, address: { ...proof.address, endLine: 1 } }] },
    ])
      expect(() => create({ ...proposal, ...patch })).toThrow();
    for (const type of ['CONTRADICTS', 'SUPERSEDES', 'PRECEDES'])
      expect(() => create({ ...proposal, type, target: { ...d } })).toThrow(/Self-loop/);
    expect(() => write({ ...proposal, id: '' })).toThrow(/id/);
    expect(() => read(write(proposal).replace('REL-02', ' '))).toThrow(/id/);
    expect(() => read('{')).toThrow(SyntaxError);
    expect(() => query([proposal], { endpoint: d, scopes: [] })).toThrow(/scopes/);
  });

  it('P002-T11 compares typed identities and rejects duplicates before filtering', () => {
    const entity = { kind: 'entity' as const, ref: d.ref };
    const a = create({ ...proposal, target: entity });
    const b = { ...a, id: 'other' };
    expect(query([a, b], { endpoint: d, direction: 'outgoing' })).toStrictEqual([a, b]);
    expect(query([a, b], { endpoint: entity, direction: 'outgoing' })).toEqual([]);
    expect(() => query([a, a], { endpoint: r })).toThrow(/Duplicate relation ID/);
    const loop = create({ ...a, type: 'SUPPORTS', target: d });
    expect(query([loop], { endpoint: d })).toEqual([loop]);
  });

  it('P002-T12 filters independently in stable input order without mutation', () => {
    const rejected: KnowledgeRelation = { ...reason, approval: 'rejected' };
    const approved: KnowledgeRelation = { ...testResult, approval: 'approved' };
    const records = [approved, proposal, rejected];
    const before = structuredClone(records);
    const endpoint = r;
    for (let i = 0; i < 2; i++) {
      expect(query(records, { endpoint, direction: 'both' })).toStrictEqual([approved, rejected]);
      expect(query(records, { endpoint, direction: 'incoming' })).toEqual([approved, rejected]);
      expect(query(records, { endpoint: d, direction: 'outgoing' })).toEqual([proposal, rejected]);
      expect(query(records, { endpoint, type: 'SATISFIES' })).toEqual([approved]);
      expect(query(records, { endpoint, verification: 'verified' })).toEqual([rejected]);
      expect(query(records, { endpoint, approval: 'approved' })).toEqual([approved]);
      expect(
        query(records, {
          endpoint,
          approval: 'rejected',
          verification: 'verified',
          scopes: [project],
        }),
      ).toEqual([rejected]);
      expect(query(records, { endpoint, approval: 'approved', verification: 'verified' })).toEqual(
        [],
      );
    }
    expect(records).toStrictEqual(before);
  });

  it('P002-T13 retains opposing assertions on the same pair', () => {
    const records = [testResult, { ...testResult, id: 'REL-04', type: 'VIOLATES' }];
    expect(query(records, { endpoint: r })).toStrictEqual(records);
  });

  it('P002-T14 performs no closure, merging or lifecycle updates', () => {
    const unit = createKnowledgeUnit({
      id: old.ref,
      kind: 'decision',
      claim: 'Harici doğrulama',
      context,
      provenance: proposal.provenance,
      verification: 'unverified',
      evidence: [],
    });
    const before = structuredClone(unit);
    for (const type of ['DEPENDS_ON', 'CONTRADICTS', 'SUPERSEDES', 'EQUIVALENT_TO']) {
      const a = create({ ...proposal, type, target: knowledge(unit.id) });
      const b = create({ ...a, id: 'next', source: old, target: r });
      expect(query([a, b], { endpoint: d })).toStrictEqual([a]);
      expect(query([a, b], { endpoint: old })).toStrictEqual([a, b]);
    }
    expect(unit).toStrictEqual(before);
  });
});
