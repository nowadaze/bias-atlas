'use strict';
// 마이그레이션은 번호 순서로 한 번씩만 실행한다. 이미 있는 자료는 지우지 않는다.
const fs = require('fs'), path = require('path');
const { DatabaseSync } = require('node:sqlite');

function open(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA secure_delete = ON; CREATE TABLE IF NOT EXISTS migrations (name TEXT PRIMARY KEY, at TEXT NOT NULL);');
  const done = new Set(db.prepare('SELECT name FROM migrations').all().map((r) => r.name));
  const dir = path.join(__dirname, 'migrations');
  fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort().forEach((f) => {
    if (done.has(f)) return;
    tx(db, () => {
      db.exec(fs.readFileSync(path.join(dir, f), 'utf8'));
      db.prepare('INSERT INTO migrations VALUES (?, ?)').run(f, new Date().toISOString());
    });
  });
  return db;
}
function tx(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
}
module.exports = { open, tx };
