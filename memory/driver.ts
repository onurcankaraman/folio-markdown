import { createRequire } from 'node:module';
import type { DatabaseSync, SQLInputValue, StatementSync } from 'node:sqlite';
import { isMainThread } from 'node:worker_threads';

type Code =
  | 'ACCESS_DENIED'
  | 'NOT_FOUND'
  | 'WORKSPACE_MISMATCH'
  | 'UNSAFE_PATH'
  | 'SCHEMA_UNSUPPORTED'
  | 'VALIDATION_FAILED'
  | 'REFERENCE_MISSING'
  | 'REVISION_CONFLICT'
  | 'BUSY'
  | 'IO_ERROR'
  | 'INTEGRITY_ERROR'
  | 'DRIVER_UNAVAILABLE'
  | 'WORK_LIMIT'
  | 'CANCELLED';
export class StorageError extends Error {
  constructor(readonly code: Code) {
    super(code);
  }
}
export function fail(code: Code): never {
  throw new StorageError(code);
}
export function guard<T>(fn: () => T): T {
  try {
    return fn();
  } catch (e) {
    if (e instanceof StorageError) throw e;
    const { errcode, code, name } = (e ?? {}) as { errcode?: number; code?: string; name?: string };
    if (name === 'ZodError') fail('VALIDATION_FAILED');
    if (code === 'ENOENT') fail('NOT_FOUND');
    if (errcode === 787) fail('REFERENCE_MISSING');
    switch ((errcode ?? 0) & 255) {
      case 5:
      case 6:
        fail('BUSY');
      case 19:
        fail('VALIDATION_FAILED');
      case 11:
      case 26:
        fail('INTEGRITY_ERROR');
      default:
        fail('IO_ERROR');
    }
  }
}
export function valid<T>(fn: () => T): T {
  try {
    return fn();
  } catch {
    fail('VALIDATION_FAILED');
  }
}

// Private infrastructure. Never return this object from the registry.
export class Driver {
  #db: DatabaseSync;
  #cache = new Map<string, StatementSync>();
  constructor(file: string, readOnly = false) {
    if (
      process.versions.electron &&
      isMainThread &&
      (process as NodeJS.Process & { type?: string }).type !== 'utility'
    )
      fail('ACCESS_DENIED');
    const { DatabaseSync } = (() => {
      try {
        return createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');
      } catch {
        fail('DRIVER_UNAVAILABLE');
      }
    })();
    this.#db = new DatabaseSync(file, { allowExtension: false, readOnly });
    try {
      this.exec(
        'PRAGMA trusted_schema=OFF;PRAGMA busy_timeout=150;PRAGMA foreign_keys=ON;PRAGMA synchronous=FULL',
      );
      if (this.scalar('PRAGMA foreign_keys') !== 1 || this.scalar('PRAGMA synchronous') !== 2)
        fail('DRIVER_UNAVAILABLE');
    } catch (e) {
      this.close();
      throw e;
    }
  }
  private statement(sql: string) {
    let stmt = this.#cache.get(sql);
    if (!stmt) {
      stmt = this.#db.prepare(sql);
      this.#cache.set(sql, stmt);
    }
    return stmt;
  }
  exec(sql: string) {
    this.#db.exec(sql);
  }
  run(sql: string, ...args: SQLInputValue[]) {
    return this.statement(sql).run(...args);
  }
  iterate(sql: string) {
    return this.statement(sql).iterate();
  }
  all(sql: string, ...args: SQLInputValue[]) {
    return this.statement(sql).all(...args);
  }
  one(sql: string, ...args: SQLInputValue[]) {
    return this.statement(sql).get(...args);
  }
  scalar(sql: string, ...args: SQLInputValue[]) {
    return Object.values(this.one(sql, ...args) ?? {})[0];
  }
  transaction<T>(write: boolean, fn: () => T) {
    return guard(() => {
      this.exec(write ? 'BEGIN IMMEDIATE' : 'BEGIN');
      try {
        const value = fn();
        this.exec('COMMIT');
        return value;
      } catch (e) {
        if (this.#db.isTransaction) {
          try {
            this.exec('ROLLBACK');
          } catch {
            this.close();
            fail('IO_ERROR');
          }
        }
        throw e;
      }
    });
  }
  close() {
    this.#cache.clear();
    if (this.#db.isOpen) this.#db.close();
  }
}
