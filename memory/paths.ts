import path from 'node:path';
import fs from 'node:fs';
import { fail } from './driver';

export function absolute(value: string) {
  if (
    !path.isAbsolute(value) ||
    /^[\\/]{2}|\0|^[a-z]:[^/\\]/i.test(value) ||
    value.split(/[\\/]/).includes('..') ||
    (process.platform === 'win32' && !/^[a-z]:[\\/]/i.test(value))
  )
    fail('UNSAFE_PATH');
  return path.resolve(value);
}
export function relative(value: string) {
  if (
    value
      .split('/')
      .some(
        (v) =>
          !v ||
          v === '.' ||
          v === '..' ||
          /[. ]$|[\\:\0]/.test(v) ||
          /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(v),
      )
  )
    fail('UNSAFE_PATH');
  return value;
}
function checkDir(dir: string) {
  const st = fs.lstatSync(dir);
  if (!st.isDirectory() || fs.realpathSync(dir) !== dir) fail('UNSAFE_PATH');
}
export function profileRoot(profile: string) {
  const input = absolute(profile);
  if (fs.lstatSync(input).isSymbolicLink()) fail('UNSAFE_PATH');
  const canonical = fs.realpathSync(input);
  checkDir(canonical);
  if (
    /(^|[\\/])(CloudStorage|Mobile Documents|Dropbox|OneDrive[^\\/]*|Google Drive)([\\/]|$)/i.test(
      canonical,
    ) ||
    /^[\\/]{2}/.test(canonical) ||
    [0x6969, 0xff534d42, 0xfe534d42].includes(fs.statfsSync(canonical).type >>> 0)
  )
    fail('UNSAFE_PATH');
  return canonical;
}
export function managed(profile: string, id?: string, create = false) {
  checkDir(profile);
  if (
    id !== undefined &&
    (typeof id !== 'string' || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id))
  )
    fail('UNSAFE_PATH');
  let dir = profile;
  for (const component of id === undefined ? ['workspaces'] : ['workspaces', id]) {
    dir = path.join(dir, component);
    if (create && !fs.existsSync(dir)) fs.mkdirSync(dir, { mode: 0o700 });
    checkDir(dir);
  }
  const file = path.join(dir, id === undefined ? 'catalog.sqlite' : 'memory.sqlite');
  for (const suffix of ['', '-journal', '-wal', '-shm']) {
    const st = fs.lstatSync(file + suffix, { throwIfNoEntry: false });
    if (st && (!st.isFile() || st.nlink !== 1 || suffix === '-wal' || suffix === '-shm'))
      fail('UNSAFE_PATH');
  }
  return file;
}

// A connection must still designate the file that was opened, even after a rename.
export function pin(profile: string, id?: string) {
  const { dev, ino } = fs.lstatSync(managed(profile, id), { bigint: true });
  return () => {
    const now = fs.lstatSync(managed(profile, id), { bigint: true });
    if (now.dev !== dev || now.ino !== ino) fail('UNSAFE_PATH');
  };
}
