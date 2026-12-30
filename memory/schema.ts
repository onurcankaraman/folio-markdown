import { integrityDDL } from './migrations/003';
import { seal } from './ledger';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import { createRelationCatalog } from '../src/core/relations';
import { Driver, fail, guard } from './driver';
import { catalog, foundation } from './migrations/001';
import { indexes } from './migrations/002';

const registryId = 0x464f4c43,
  memoryId = 0x464f4c4d;
export function reserve(file: string) {
  fs.closeSync(fs.openSync(file, 'wx', 0o600));
}
function expected(id: string | undefined, version: number) {
  const ddl =
    id === undefined
      ? catalog
      : foundation + (version >= 2 ? indexes : '') + (version === 3 ? integrityDDL : '');
  return ddl
    .replace(/--[^\n]*/g, '')
    .split(';')
    .map((q) => q.trim())
    .filter(Boolean)
    .sort();
}
export function inspect(db: Driver, id?: string) {
  if (db.scalar('PRAGMA application_id') !== (id === undefined ? registryId : memoryId))
    fail('SCHEMA_UNSUPPORTED');
  const version = Number(db.scalar('PRAGMA user_version'));
  if (version !== 1 && (id === undefined || (version !== 2 && version !== 3)))
    fail('SCHEMA_UNSUPPORTED');
  if (db.scalar('PRAGMA journal_mode') !== 'delete') fail('SCHEMA_UNSUPPORTED');
  const definitions = db
    .all("SELECT sql FROM sqlite_schema WHERE sql IS NOT NULL AND name NOT GLOB 'sqlite_*'")
    .map((r) => r.sql)
    .sort();
  if (JSON.stringify(definitions) !== JSON.stringify(expected(id, version)))
    fail('INTEGRITY_ERROR');
  if (id !== undefined && db.scalar('SELECT id FROM workspace') !== id) fail('WORKSPACE_MISMATCH');
  if (db.scalar('PRAGMA integrity_check') !== 'ok' || db.one('PRAGMA foreign_key_check'))
    fail('INTEGRITY_ERROR');
  return {
    version,
    integrity: 'ok',
    foreignKeys: db.scalar('PRAGMA foreign_keys'),
    journal: db.scalar('PRAGMA journal_mode'),
    synchronous: db.scalar('PRAGMA synchronous'),
  };
}
export function initialize(file: string, id?: string, version: 1 | 2 | 3 = 3) {
  reserve(file);
  const db = new Driver(file);
  try {
    if (db.scalar('PRAGMA journal_mode=DELETE') !== 'delete') fail('DRIVER_UNAVAILABLE');
    db.transaction(true, () => {
      if (id === undefined) {
        db.exec(catalog + 'PRAGMA application_id=' + registryId + '; PRAGMA user_version=1');
      } else {
        db.exec(foundation + 'PRAGMA application_id=' + memoryId + '; PRAGMA user_version=1');
        db.run('INSERT INTO workspace VALUES(1,?,0)', id);
        for (const t of createRelationCatalog().values())
          db.run('INSERT INTO types VALUES(?,?,?,1)', t.id, t.name, t.direction);
        if (version >= 2) db.exec(indexes + 'PRAGMA user_version=2');
        if (version === 3) upgrade(db);
      }
      inspect(db, id);
    });
  } finally {
    db.close();
  }
}

// The IMMEDIATE lock excludes writers while another connection makes a consistent copy.
function upgrade(db: Driver) {
  if (db.one('SELECT 1 FROM forget_requests')) fail('INTEGRITY_ERROR');
  db.exec(integrityDDL + 'PRAGMA user_version=3');
  seal(db);
}
export function migrate(
  db: Driver,
  file: string,
  id: string,
  fault?: (stage: 'backup' | 'upgrade') => void,
  target: 2 | 3 = 2,
) {
  db.transaction(true, () => {
    const prior = inspect(db, id).version;
    if (prior >= target) return;
    const backup = file + '.pre-v' + target + '-' + randomUUID();
    reserve(backup);
    const reader = new Driver(file, true);
    try {
      reader.run('VACUUM INTO ?', backup);
    } finally {
      reader.close();
    }
    fault?.('backup');
    const copy = new Driver(backup, true);
    try {
      if (
        inspect(copy, id).version !== prior ||
        copy.scalar('SELECT generation FROM workspace') !==
          db.scalar('SELECT generation FROM workspace')
      )
        fail('INTEGRITY_ERROR');
    } finally {
      copy.close();
    }
    if (prior === 1) db.exec(indexes + 'PRAGMA user_version=2');
    if (target === 3) upgrade(db);
    fault?.('upgrade');
    inspect(db, id);
  });
}
export function openExisting(file: string, id?: string) {
  return guard(() => {
    const stat = fs.lstatSync(file);
    if (!stat.isFile() || stat.nlink !== 1) fail('UNSAFE_PATH');
    if (stat.size < 100) fail('INTEGRITY_ERROR');
    // Reject foreign files, future schemas and WAL before a writable connection.
    const header = Buffer.alloc(100),
      fd = fs.openSync(file, 'r');
    try {
      fs.readSync(fd, header, 0, 100, 0);
    } finally {
      fs.closeSync(fd);
    }
    if (header.toString('ascii', 0, 16) !== 'SQLite format 3\0') fail('INTEGRITY_ERROR');
    if (
      header.readUInt32BE(68) !== (id === undefined ? registryId : memoryId) ||
      header[18] !== 1 ||
      header[19] !== 1 ||
      header.readUInt32BE(60) > (id === undefined ? 1 : 3)
    )
      fail('SCHEMA_UNSUPPORTED');
    const db = new Driver(file);
    try {
      const after = fs.lstatSync(file);
      if (after.dev !== stat.dev || after.ino !== stat.ino) fail('UNSAFE_PATH');
      const info = db.transaction(false, () => inspect(db, id));
      if (id !== undefined && info.version === 1) migrate(db, file, id);
      return db;
    } catch (e) {
      db.close();
      throw e;
    }
  });
}
