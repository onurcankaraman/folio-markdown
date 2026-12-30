// Synthetic crash fixture. Force dirty pages out before the parent kills this process.
const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync(process.argv[2]);
db.exec(
  'PRAGMA foreign_keys=ON; PRAGMA synchronous=FULL; PRAGMA cache_size=5; BEGIN IMMEDIATE; UPDATE workspace SET generation=98765',
);
const insert = db.prepare('INSERT INTO entities VALUES(?)');
for (let i = 0; i < 3000; i++) insert.run('uncommitted-' + i + 'x'.repeat(200));
process.send('locked');
setInterval(() => {}, 1000);
