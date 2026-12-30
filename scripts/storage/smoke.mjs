import { _electron as electron } from '@playwright/test';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import probe from './probe.cjs';
const root = await mkdtemp(path.join(os.tmpdir(), 'folio-sqlite-'));
const report = {};
try {
  report.host = await probe(root);
  for (const [name, executablePath] of [
    ['development', undefined],
    [
      'packaged',
      process.argv[2] || path.resolve('release/mac-arm64/Folio.app/Contents/MacOS/Folio'),
    ],
  ]) {
    const dir = path.join(root, name);
    await mkdir(dir);
    const env = { ...process.env, FOLIO_DATA_DIR: dir, FOLIO_TEST_DATA: dir };
    delete env.ELECTRON_RUN_AS_NODE;
    const instance = await electron.launch({
      executablePath,
      args: [...(executablePath ? [] : ['.']), '--user-data-dir=' + dir],
      env,
    });
    try {
      await instance.firstWindow();
      report[name] = await instance.evaluate(
        ({ app, utilityProcess }, { script, dir }) => {
          if (app.getPath('userData') !== dir) throw Error('Test profile mismatch');
          return new Promise((resolve, reject) => {
            const child = utilityProcess.fork(script, [dir]);
            const timer = setTimeout(() => {
              child.kill();
              reject(Error('Probe timeout'));
            }, 30000);
            child.once('message', (data) => {
              clearTimeout(timer);
              resolve({ ...data, packaged: app.isPackaged, mainVersions: process.versions });
              child.kill();
            });
            child.once('exit', (code) => {
              clearTimeout(timer);
              reject(Error('Utility exit ' + code));
            });
          });
        },
        { script: path.resolve('scripts/storage/probe.cjs'), dir },
      );
      assert.equal(report[name].packaged, !!executablePath);
      console.log(
        name,
        report[name].mainVersions.electron,
        report[name].versions.node,
        report[name].version,
        report[name].settings,
      );
    } finally {
      await instance
        .evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach((w) => w.destroy()))
        .catch(() => {});
      await instance.close();
    }
  }
} finally {
  await writeFile('docs/p004.1/runtime.json', JSON.stringify(report, null, 2) + '\n');
  await rm(root, { recursive: true, force: true });
}
