'use strict';
// 화면 검사용: 서버를 붙인 상태(live)와 정적 파일만 연 상태(static)를 같은 방법으로 띄운다
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const listen = (s) => new Promise((ok) => s.listen(0, '127.0.0.1', () => ok('http://127.0.0.1:' + s.address().port)));
async function statics() {
  const s = http.createServer((q, r) => {
    const f = new URL(q.url, 'http://x').pathname, file = path.join(root, path.normalize(f === '/' ? '/index.html' : f));
    fs.readFile(file, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(file)] || 'text/plain' }); r.end(b); });
  });
  return { url: await listen(s), close: () => { s.closeAllConnections(); s.close(); } };
}
async function live(token) {
  const app = require('../server/app.js').create({ adminToken: token });
  return { url: await listen(app.server), db: app.db, close: () => { app.server.closeAllConnections(); return app.close(); } };
}
function report(name) {
  let n = 0, bad = 0;
  return {
    ok(c, t, more) { n++; if (!c) { bad++; console.log('✖ ' + t + (more === undefined ? '' : '\n    ' + JSON.stringify(more).slice(0, 400))); } },
    end() { console.log(name + ': ' + (n - bad) + '/' + n + ' 통과'); process.exitCode = bad ? 1 : 0; },
  };
}
/** 네 자리 해, 두 자리 달과 날, 시각을 채운다 */
async function birth(p, id, y, m, d, hh, mm) {
  await p.fill('#p' + id + '-y', y); await p.fill('#p' + id + '-m', m); await p.fill('#p' + id + '-d', d);
  if (hh) { await p.fill('#p' + id + '-hh', hh); await p.fill('#p' + id + '-mm', mm); }
}
module.exports = { statics, live, report, birth };
