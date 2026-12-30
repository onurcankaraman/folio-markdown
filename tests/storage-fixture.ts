import type { Command } from '../memory/repository';
import type { Revision, RevisionRef } from '../src/core/lifecycle-model';
import type { KnowledgeUnit } from '../src/core/knowledge';

export function seed(root: string): Command[] {
  return [
    { op: 'root', id: 'root', binding: root, permission: 'allowed' },
    { op: 'source', id: 's', kind: 'markdown', root: 'root', path: 'doc.md' },
    { op: 'version', source: 's', revision: { version: 'V1' } },
    { op: 'locator', kind: 'markdown', source: 's', ref: 'old/doc.md' },
  ];
}
export const ref = (
  id: string,
  kind: RevisionRef['kind'] = 'knowledge',
  revision = 'z',
): RevisionRef => ({ kind, id, revision });
export function unit(id: string): Revision {
  return {
    ref: ref(id),
    observedAt: '2026-01-01T12:00:00+03:00',
    change: { kind: 'initial' },
    payload: {
      id,
      claim: 'Sentetik karar ' + id,
      kind: 'decision',
      conditions: ['pilot'],
      context: { state: 'known', scopes: [{ dimension: 'project', value: 'A' }] },
      provenance: { origin: 'source', creatorId: 'demo' },
      validity: { from: '2026-01-01' },
      approval: 'approved',
      verification: 'verified',
      evidence: [
        {
          role: 'supports',
          quote: '  test\r\nverisi  ',
          address: {
            source: { kind: 'markdown', ref: 'old/doc.md', revision: { version: 'V1' } },
            startLine: 1,
            endLine: 2,
          },
        },
      ],
    },
  };
}
export function edge(id: string, from = 'a', to = 'b', type = 'SUPPORTS'): Revision {
  const u = unit(id);
  const { claim, kind, ...fields } = u.payload as KnowledgeUnit;
  return {
    ...u,
    ref: ref(id, 'relation'),
    binding: { source: 'z', target: 'z' },
    payload: {
      ...fields,
      type,
      approval: 'rejected',
      source: { kind: 'knowledge', ref: from },
      target: { kind: 'knowledge', ref: to },
    },
  };
}
export function revise(r: Revision, revision = 'a'): Revision {
  return {
    ...r,
    ref: { ...r.ref, revision },
    change: { kind: 'metadata', previous: r.ref.revision, effectiveAt: '2026-02-01' },
  };
}
export function append(revision: Revision): Command {
  return {
    op: 'append',
    revision,
    expectedHead: 'previous' in revision.change ? revision.change.previous : null,
  };
}
