import { describe, expect, it } from 'vitest';
import {
  createKnowledgeUnit as create,
  parseKnowledgeUnit as read,
  serializeKnowledgeUnit as write,
  type Evidence,
  type KnowledgeUnit,
} from '../src/core/knowledge';

const address: Evidence['address'] = {
  source: { ref: 'docs/a.md', kind: 'markdown', revision: { sha256: 'a'.repeat(64) } },
  startLine: 3,
  endLine: 4,
  heading: 'Veritabanı',
};
const proof: Evidence = { address, quote: '  Seçimimiz\r\nPostgreSQL.  ', role: 'supports' };
const project = (value: string): KnowledgeUnit['context'] => ({
  state: 'known',
  scopes: [{ dimension: 'project', value }],
});
const decision: KnowledgeUnit = {
  id: 'd1',
  claim: 'PostgreSQL kullanılacaktır',
  kind: 'decision',
  entity: { ref: 'db' },
  context: project('A'),
  provenance: { origin: 'source' },
  verification: 'unverified',
  evidence: [proof],
};
const roundTrip = (value: KnowledgeUnit) => read(write(value));

describe('P001-T11 local knowledge core', () => {
  it('P001-T01 keeps Markdown and its revision separate from the decision', () => {
    expect(roundTrip(decision)).toStrictEqual(decision);
  });

  it('P001-T02 preserves a single conditional requirement', () => {
    const requirement = {
      ...decision,
      kind: 'requirement',
      claim: 'Ortalama cevap süresi 200 ms altında olmalı',
      conditions: ['1000 eşzamanlı kullanıcı', 'yerel ağ'],
      measurement: { metric: 'ortalama cevap süresi', value: '<200', unit: 'ms' },
      evidence: [],
    };
    expect(roundTrip(requirement)).toStrictEqual(requirement);
  });

  it('P001-T03 retains repeated evidence without upgrading verification', () => {
    const other = { ...address.source, ref: 'b.md', revision: { version: 'v2' } };
    const evidence = [proof, { ...proof, address: { ...address, source: other } }];
    expect(roundTrip({ ...decision, evidence })).toStrictEqual({ ...decision, evidence });
  });

  it.each([
    ['P001-T04', 'B'],
    ['P001-T05', 'A'],
  ])('%s retains opposite decisions', (_, scope) => {
    const yes = { ...decision, claim: 'Redis kullanılacak', evidence: [] };
    const no = { ...yes, id: 'd2', claim: 'Redis kullanılmayacak', context: project(scope) };
    expect([yes, no].map(roundTrip)).toStrictEqual([yes, no]);
  });

  it('P001-T06 distinguishes origins without assuming verification', () => {
    for (const origin of ['user', 'model', 'source'] as const) {
      const record = {
        ...decision,
        kind: origin === 'model' ? 'inference' : 'observation',
        provenance: { origin },
      };
      expect(roundTrip(record)).toStrictEqual(record);
    }
  });

  it('P001-T07 leaves missing facts unknown', () => {
    const value: KnowledgeUnit = {
      ...decision,
      kind: 'measurement',
      claim: 'Süre 10',
      context: { state: 'unknown' },
      measurement: { metric: 'süre', value: '10' },
      evidence: [],
    };
    expect(roundTrip(value)).toStrictEqual(value);
    expect(() => create({ ...value, verification: 'verified' })).toThrow(/verification/);
    expect(() => create({ ...value, context: { state: 'unknown', scopes: [] } })).toThrow(/scopes/);
  });

  it('P001-T08 round trips distinct times, review states and evidence roles', () => {
    const record: KnowledgeUnit = {
      ...decision,
      conditions: ['pilot'],
      occurredAt: '2026-01-10',
      validity: { from: '2026-02-01', until: '2026-03-01' },
      provenance: { origin: 'model', creatorId: 'agent', recordedAt: '2026-01-12T09:00:00Z' },
      evidence: [proof, { ...proof, role: 'questions', quote: 'Alternatif?' }],
      verification: 'verified',
      approval: 'rejected',
    };
    expect(roundTrip(record)).toStrictEqual(record);
    expect(() => write({ ...record, evidence: record.evidence.slice(1) })).toThrow(/verification/);
    expect(() =>
      create({ ...record, validity: { from: '2026-02-01', until: '2026-01-01' } }),
    ).toThrow(/validity/);
  });

  it('P001-T09 preserves custom kinds', () => {
    expect(roundTrip({ ...decision, kind: 'custom:trial' }).kind).toBe('custom:trial');
  });

  it('P001-T10 rejects missing claims, invalid addresses and silent field loss', () => {
    for (const claim of [undefined, '  ']) {
      expect(() => read(JSON.stringify({ ...decision, claim }))).toThrow(/claim/);
    }
    for (const patch of [
      { startLine: 0 },
      { endLine: 2 },
      { startLine: 1.5 },
      { source: { ...address.source, revision: undefined } },
      { source: { ...address.source, revision: { sha256: 'abc' } } },
    ]) {
      expect(() =>
        create({ ...decision, evidence: [{ ...proof, address: { ...address, ...patch } }] }),
      ).toThrow(/address/);
    }
    expect(() => create({ ...decision, score: 1 })).toThrow(/score/);
  });
});
