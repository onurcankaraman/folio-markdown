const assert = require('node:assert/strict');
const path = require('node:path');
const { DatabaseSync, backup } = require('node:sqlite');

async function probe(root) {
  const file = path.join(root, 'probe.sqlite'),
    copy = file + '.copy';
  let db = new DatabaseSync(file, { allowExtension: false });
  const get = (sql) => Object.values(db.prepare(sql).get())[0];
  const version = get('SELECT sqlite_version()');
  const compileOptions = db
    .prepare('pragma compile_options')
    .all()
    .map((r) => r.compile_options);
  db.exec('pragma foreign_keys=on;pragma journal_mode=delete;pragma synchronous=full');
  const settings = {
    journal: get('pragma journal_mode'),
    sync: get('pragma synchronous'),
    fk: get('pragma foreign_keys'),
  };
  assert.deepEqual(settings, { journal: 'delete', sync: 2, fk: 1 });
  db.exec(
    'create table p(id integer primary key); create table c(id references p(id),data text check(json_valid(data))); insert into p values(1)',
  );
  const stmt = db.prepare('insert into c values(?,?)');
  assert.throws(() => stmt.run(2, '{}'), /FOREIGN KEY/);
  stmt.run(1, '{"v":7}');
  db.exec('begin immediate');
  stmt.run(1, '{}');
  db.exec('rollback');
  let fts5 = true;
  try {
    db.exec('create virtual table temp.test using fts5(t)');
  } catch {
    fts5 = false;
  }
  await backup(db, copy);
  db.close();
  for (const name of [file, copy]) {
    db = new DatabaseSync(name, { readOnly: true });
    assert.equal(get("select sum(json_extract(data,'$.v')) from c"), 7);
    assert.equal(get('select count(*) from c'), 1);
    assert.equal(get('pragma integrity_check'), 'ok');
    assert.equal(db.prepare('pragma foreign_key_check').all().length, 0);
    db.close();
  }
  return {
    platform: process.platform,
    arch: process.arch,
    versions: process.versions,
    version,
    compileOptions,
    fts5,
    settings,
    apis: ['DatabaseSync', 'prepare', 'exec', 'backup', 'close'],
    rollback: true,
    reopen: true,
    integrity: true,
  };
}
if (process.parentPort)
  probe(process.argv[2])
    .then((data) => process.parentPort.postMessage(data))
    .catch((e) => {
      console.error(e.code);
      process.exit(1);
    });
else module.exports = probe;
