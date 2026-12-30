import { z } from 'zod';
import { isDeepStrictEqual as equal } from 'node:util';
import {
  createSnapshot,
  type Cut,
  type Event,
  type RevisionRef,
} from '../src/core/lifecycle-model';
import { Driver, fail, valid } from './driver';
import { owner, catalog, execute, read, pair, type Command } from './repository';
import { auditCut, fingerprint, full, sourceId, type Check, type Observation } from './snapshot';
import { blocked, checkSeal, seal } from './ledger';
import { pending, plan, purge, request, requestToken, verifyLive, type Plan } from './forget';
import { authorize, gate, type Policy } from './gate';

export type MemoryCommand =
  | Command
  | { op: 'event'; body: Event }
  | { op: 'observation'; body: Observation }
  | { op: 'check'; body: Check }
  | { op: 'tombstone'; body: RevisionRef };
const name = z
  .string()
  .regex(/\S/)
  .refine((v) => !v.includes('\0'));
function validatedCut(c: Cut) {
  if (!c || Object.keys(c).some((k) => !['effectiveAsOf', 'knownAsOf', 'context'].includes(k)))
    fail('VALIDATION_FAILED');
  const { effectiveAsOf, knownAsOf, context } = valid(() =>
    createSnapshot({
      ...c,
      schemaVersion: 1,
      policy: 'strict',
      revisions: [],
      events: [],
      observations: [],
      checks: [],
      customTypes: [],
      forget: [],
      tombstones: [],
    }),
  );
  return { effectiveAsOf, knownAsOf, context };
}
export function service(db: Driver, profile: string, workspace: string, policy?: Policy) {
  const { transaction, close } = owner(db, profile, workspace);
  const token = (value: string) => requestToken(workspace, name.parse(value));
  const permit = (cap: unknown, g: number) => authorize(policy, cap, workspace, g);
  function load(cut: Cut) {
    const data = full(db, workspace, cut);
    if (data.coverage.pending) {
      if (data.coverage.pending !== 1) fail('INTEGRITY_ERROR');
      pending(
        db,
        data.snapshot,
        String(db.scalar("SELECT token FROM requests WHERE state='pending'")),
      );
    } else if (data.snapshot.forget.length) fail('INTEGRITY_ERROR');
    if (data.coverage.omissions) verifyLive(db, data.snapshot);
    return data;
  }
  function write<T>(expected: number, signal: AbortSignal | undefined, run: (g: number) => T) {
    return transaction(true, (g) => {
      if (expected !== g || !Number.isSafeInteger(expected)) fail('REVISION_CONFLICT');
      if (signal?.aborted) fail('CANCELLED');
      checkSeal(db);
      const result = run(g);
      seal(db);
      load(auditCut);
      if (signal?.aborted) fail('CANCELLED');
      db.run('UPDATE workspace SET generation=generation+1');
      return { workspace, generation: g + 1, ...result };
    });
  }
  function evaluate(generation: number, cut: Cut, cap: unknown) {
    const data = load(validatedCut(cut));
    return {
      workspace,
      generation,
      status: 'ok' as const,
      ...gate(db, data, permit(cap, generation), policy?.issuer),
    };
  }
  return {
    close,
    applyMemoryCommands(
      expected: number,
      commands: readonly MemoryCommand[],
      cap?: unknown,
      signal?: AbortSignal,
    ) {
      return write(expected, signal, (g) => {
        if (!Array.isArray(commands) || !commands.length) fail('VALIDATION_FAILED');
        const types = catalog(db),
          guarded = !!db.one('SELECT 1 FROM requests'),
          allow = permit(cap, g);
        for (const original of commands as readonly MemoryCommand[]) {
          if (signal?.aborted) fail('CANCELLED');
          const c = structuredClone(original);
          if (
            c.op !== 'event' &&
            c.op !== 'observation' &&
            c.op !== 'check' &&
            c.op !== 'tombstone'
          ) {
            execute(db, c, types, guarded);
            continue;
          }
          if (Object.keys(c).length !== 2) fail('VALIDATION_FAILED');
          const b = c.body,
            body = JSON.stringify(b);
          if (!equal(b, JSON.parse(body))) fail('VALIDATION_FAILED');
          if ('id' in b && blocked(db, 'signal', b.id)) fail('ACCESS_DENIED');
          if (c.op === 'observation') {
            const o = c.body,
              source = sourceId(db, o);
            if (blocked(db, 'source', source)) fail('ACCESS_DENIED');
            db.run(
              "INSERT INTO signals(id,family,source,tag,value,body) VALUES(?,'observation',?,?,?,?)",
              o.id,
              source,
              ...pair(o.source.revision),
              body,
            );
          } else {
            const r = c.op === 'tombstone' ? c.body : c.body.ref;
            if (blocked(db, 'record', r.kind, r.id)) fail('ACCESS_DENIED');
            if (c.op === 'event') {
              const e = c.body;
              db.run(
                "INSERT INTO signals(id,family,kind,record,rev,body) VALUES(?,'event',?,?,?,?)",
                e.id,
                r.kind,
                r.id,
                r.revision,
                body,
              );
              if (e.type === 'accept')
                for (const side of ['source', 'target'] as const)
                  db.run(
                    'INSERT INTO acceptance_bindings VALUES(?,?,?,?,?,?)',
                    e.id,
                    r.kind,
                    r.id,
                    r.revision,
                    side,
                    e.binding[side],
                  );
            } else {
              if (c.op === 'tombstone' && !allow('tombstone', r)) fail('ACCESS_DENIED');
              db.run(
                'INSERT INTO controls(family,kind,record,rev,body) VALUES(?,?,?,?,?)',
                c.op,
                r.kind,
                r.id,
                r.revision,
                body,
              );
            }
          }
          const subject =
            c.op === 'observation'
              ? null
              : read(db, c.op === 'tombstone' ? c.body : c.body.ref, types);
          const trusted = allow('attest', { ...c, subject });
          db.run(
            'INSERT INTO attestations VALUES(?,?,?,?,?)',
            c.op,
            fingerprint(b),
            z.iso.datetime({ offset: true }).parse(policy?.now() ?? new Date().toISOString()),
            trusted ? name.parse(policy!.issuer) : null,
            subject ? fingerprint(subject) : null,
          );
        }
        return { status: 'committed' as const };
      });
    },
    buildFullSnapshot(cut: Cut) {
      return transaction(false, (generation) => {
        const { snapshot, coverage } = load(validatedCut(cut));
        return { workspace, generation, snapshot, coverage, status: 'ok' as const };
      });
    },
    evaluateMemory(cut: Cut, cap?: unknown) {
      return transaction(false, (g) => evaluate(g, cut, cap));
    },
    selectTrustedContext(cut: Cut, cap?: unknown) {
      return transaction(false, (g) => {
        const { evaluation: _, ...safe } = evaluate(g, cut, cap);
        return safe;
      });
    },
    requestForget(
      expected: number,
      requestId: string,
      source: string,
      cap: unknown,
      signal?: AbortSignal,
    ) {
      return write(expected, signal, (g) => {
        const t = token(requestId);
        if (!permit(cap, g)('request', { token: t, source: name.parse(source) }))
          fail('ACCESS_DENIED');
        request(db, load(auditCut).snapshot, t, source, g + 1);
        return { status: 'pending' as const, token: t };
      });
    },
    planForget(requestId: string) {
      return transaction(false, (g) =>
        plan(db, load(auditCut).snapshot, workspace, g, token(requestId)),
      );
    },
    applyForget(approved: Plan, cap: unknown, signal?: AbortSignal) {
      return write(approved.generation, signal, (g) => {
        const data = load(auditCut);
        const actual = plan(db, data.snapshot, workspace, g, approved.token);
        if (!equal(actual, approved)) fail('REVISION_CONFLICT');
        if (
          (actual.counts.entities || actual.counts.customTypes) &&
          !permit(cap, g)('metadata', actual)
        )
          fail('ACCESS_DENIED');
        if (!permit(cap, g)('purge', actual)) fail('ACCESS_DENIED');
        purge(db, data.snapshot, actual.token);
        return { status: 'removed' as const };
      });
    },
    verifyForget(requestId: string, cut: Cut, cap?: unknown) {
      return transaction(false, (generation) => {
        if (!db.one("SELECT 1 FROM requests WHERE token=? AND state='removed'", token(requestId)))
          fail('NOT_FOUND');
        const result = evaluate(generation, cut, cap);
        return {
          workspace,
          generation,
          cut: result.cut,
          status: 'verified' as const,
          backups: 'retained-unmanaged' as const,
          physicalDeletion: false,
        };
      });
    },
  };
}
