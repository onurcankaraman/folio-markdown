import { build } from 'vite';
import { builtinModules } from 'node:module';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import os from 'node:os';
import { _electron as electron } from '@playwright/test';

const temp = await mkdtemp(path.join(os.tmpdir(), 'folio-run-'));
try {
  const entry = path.resolve(process.argv[3] || 'scripts/storage/benchmark.ts');
  await build({
    configFile: false,
    logLevel: 'error',
    build: {
      target: 'node24',
      minify: false,
      outDir: temp,
      lib: { entry, formats: ['es'], fileName: () => 'benchmark.mjs' },
      rolldownOptions: { external: (id) => id.startsWith('node:') || builtinModules.includes(id) },
    },
  });
  const script = path.join(temp, 'benchmark.mjs');
  let report;
  if (!process.argv[2]) {
    report = JSON.parse(execFileSync(process.execPath, [script], { encoding: 'utf8' }));
  } else {
    const env = { ...process.env, FOLIO_DATA_DIR: temp };
    delete env.ELECTRON_RUN_AS_NODE;
    const instance = await electron.launch({
      executablePath: path.resolve(process.argv[2]),
      env,
      args: ['--user-data-dir=' + temp],
    });
    try {
      await instance.firstWindow();
      report = await instance.evaluate(({ utilityProcess, app }, script) => {
        if (!app.isPackaged) throw Error('Expected packaged host');
        return new Promise((resolve, reject) => {
          const child = utilityProcess.fork(script);
          child.once('message', (data) => {
            resolve(data);
            child.kill();
          });
          child.once('exit', (code) => reject(Error('Benchmark exit ' + code)));
        });
      }, script);
    } finally {
      await instance
        .evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach((w) => w.destroy()))
        .catch(() => {});
      await instance.close();
    }
  }
  await writeFile(
    'docs/p004.2/' +
      (process.argv[2] ? 'packaged' : 'host') +
      (process.argv[3] ? '-memory.json' : '-benchmark.json'),
    JSON.stringify(report, null, 2) + '\n',
  );
  console.log(
    report.node,
    report.sqlite,
    report.results.map((r) => r.n),
  );
} finally {
  await rm(temp, { recursive: true, force: true });
}
