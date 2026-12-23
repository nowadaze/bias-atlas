'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const { create } = require('../server/app.js');
const R = require('../reading.js'), F = require('../feedback.js'), X = require('./fixtures.js');
const TOKEN = 'test-admin-token-000000';
const ST = ['R3-EN-01', 'R3-RE-35', 'R3-DI-01'], REF = [ST[0] + '.hap', ST[1] + '.amhap', ST[2] + '.chung.hap'];

async function boot(opt, fn) {
  const app = create(Object.assign({ adminToken: TOKEN }, opt));
  await new Promise((ok) => app.server.listen(0, '127.0.0.1', ok));
  const base = 'http://127.0.0.1:' + app.server.address().port;
  const call = async (method, url, body, token) => {
    const r = await fetch(base + url, { method, headers: Object.assign({}, body ? { 'Content-Type': 'application/json' } : {}, token ? { Authorization: 'Bearer ' + token } : {}), body: body ? JSON.stringify(body) : undefined });
    const t = await r.text();
    let j; try { j = JSON.parse(t); } catch (e) { j = null; }
    return { s: r.status, j, t };
  };
  const report = async (o) => (await call('POST', '/api/reports', Object.assign({ interpretation_version: R.VERSION, statements: REF, statement_id: ST[1] }, o))).j;
  const answer = (r, o) => call('PUT', '/api/reports/' + r.id + '/response', Object.assign({ consent: true, question_version: 'BA1', q1: '4' }, o), r.token);
  try { await fn({ app, call, report, answer, db: app.db }); } finally { app.server.closeAllConnections(); await app.close(); }
}

test('응답 저장, 수정, 중복 제출은 리포트당 하나', () => boot({}, async ({ report, answer, db }) => {
  const r = await report();
  assert.strictEqual((await answer(r)).s, 200);
  assert.strictEqual((await answer(r)).s, 200);
  assert.strictEqual((await answer(r, { q1: '2' })).s, 200);
  assert.deepStrictEqual({ ...db.prepare('SELECT count(*) AS n, max(q1) AS q FROM responses').get() }, { n: 1, q: '2' });
}));
test('동의가 없거나 권한이 없으면 거절한다', () => boot({}, async ({ report, answer, call }) => {
  const a = await report(), b = await report();
  assert.strictEqual((await answer(a, { consent: false })).s, 400);
  assert.strictEqual((await answer({ id: a.id, token: b.token })).s, 403);
  assert.strictEqual((await call('PUT', '/api/reports/' + a.id + '/response', { consent: true, question_version: 'BA1', q1: '4' })).s, 403);
  assert.strictEqual((await answer(a, { q1: '9' })).s, 400);
  assert.strictEqual((await answer(a, { q1: null })).s, 400);
  assert.strictEqual((await answer(a, { q2: 'yes' })).s, 400, '노출되지 않은 문장에는 답할 수 없다');
}));
test('삭제하면 되살아나지 않는다', () => boot({}, async ({ report, answer, call, db }) => {
  const r = await report();
  await answer(r);
  assert.strictEqual((await call('DELETE', '/api/reports/' + r.id + '/response', null, r.token)).s, 200);
  assert.strictEqual((await answer(r)).s, 410);
  assert.strictEqual(db.prepare('SELECT count(*) AS n FROM responses').get().n, 0);
  assert.strictEqual((await call('DELETE', '/api/reports/' + r.id + '/response', null, r.token)).s, 200, '다시 눌러도 괜찮다');
}));
test('풀이 번호는 서버의 표에 있어야 한다', () => boot({}, async ({ call, db }) => {
  const mk = (o) => call('POST', '/api/reports', Object.assign({ interpretation_version: R.VERSION, statements: REF, statement_id: ST[1] }, o));
  assert.strictEqual((await mk({ statements: ['없는번호'] })).s, 400);
  assert.strictEqual((await mk({ statement_id: 'R3-RE-36' })).s, 400);
  assert.strictEqual((await mk({ interpretation_version: 'OLD' })).s, 409);
  assert.strictEqual((await mk({ statements: ['__proto__'] })).s, 400);
  assert.strictEqual((await mk({ statements: ST })).s, 400, '무엇을 근거로 읽었는지 없으면 받지 않는다');
  assert.strictEqual((await mk({ statements: [ST[1] + '.amhap.amhap'] })).s, 400);
  assert.strictEqual((await mk({ statements: [ST[1] + '.1999'] })).s, 400, '규칙 이름이 아닌 것은 받지 않는다');
  const r = await mk({}); assert.strictEqual(r.s, 200);
  assert.deepStrictEqual({ ...db.prepare('SELECT rule_primary AS a, rule_tags AS b, statement_id AS c FROM reports').get() }, { a: 'amhap', b: '', c: ST[1] });
}));
test('공개 통계: 비어 있음 → 모으는 중(19) → 공개(20), 응답률', () => boot({}, async ({ report, answer, call, db }) => {
  assert.strictEqual((await call('GET', '/api/stats')).j.site.status, 'empty');
  const list = [];
  for (let i = 0; i < 20; i++) list.push(await report());
  for (let i = 0; i < 19; i++) await answer(list[i]);
  assert.strictEqual((await call('GET', '/api/stats')).j.site.status, 'collecting');
  await answer(list[19], { q1: '1' });
  const s = (await call('GET', '/api/stats')).j.site;
  assert.deepStrictEqual([s.status, s.q1.agree, s.q1.valid, s.q1.rate, s.response.rate], ['open', 19, 20, 95, 100]);
}));
test('인수 ①③을 서버에서: 60/78, 84/140, 관리자 통합 64/83', () => boot({}, async ({ call, db }) => {
  const S = require('../stats.js');
  const ir = db.prepare('INSERT INTO reports VALUES (?,?,?,?,?,?,?,?,?,NULL)'), ia = db.prepare("INSERT INTO responses (report_id, question_version, q1, consent_at, updated_at) VALUES (?, 'BA1', ?, ?, ?)");
  const t = '2030-01-05T00:00:00Z', q = [];
  X.N.forEach(([v, n]) => { for (let i = 0; i < n; i++) q.push(v); });
  for (let i = 0; i < 140; i++) { ir.run('R' + i, 'x', t, R.VERSION, 'retention', 'amhap', '', ST[1], t); if (q[i]) ia.run('R' + i, q[i], t, t); }
  const csv = X.csv([4, 4, 5, 5, 2].map((v, i) => X.legacy(i, { q1: String(v) })).concat([X.legacy(30, { feedback_kind: 'qualitative', qualitative_code: 'positive', q1: '' }), X.legacy(31, { scope: 'general', topic: 'career', q1: '5' }), X.legacy(32, { consent_scope: 'unknown', q1: '5' }), X.legacy(0)]));
  const imp = (commit) => call('POST', '/api/admin/import', { csv, commit }, TOKEN);
  const preview = await imp(false);
  assert.strictEqual(db.prepare('SELECT count(*) AS n FROM legacy_cases').get().n, 0, '미리보기는 저장하지 않는다');
  assert.deepStrictEqual([preview.j.plan.add.length, preview.j.plan.duplicate.length, preview.j.plan.held.length], [7, 1, 1]);
  await imp(true); const again = await imp(true);
  assert.strictEqual(again.j.plan.add.length, 0);
  let o = (await call('GET', '/api/admin/overview', null, TOKEN)).j;
  assert.strictEqual(S.combined({ rows: o.rows, version: R.VERSION }).total.valid, 78, '승인 전에는 들어가지 않는다');
  for (const r of o.rows.filter((r) => r.source === 'claude_legacy')) await call('PATCH', '/api/admin/rows/' + r.report_id, { review_status: 'approved' }, TOKEN);
  o = (await call('GET', '/api/admin/overview', null, TOKEN)).j;
  const c = S.combined({ rows: o.rows, version: R.VERSION }).total;
  assert.deepStrictEqual([c.agree, c.valid, c.rate], [64, 83, 77.1]);
  const pub = (await call('GET', '/api/stats')).j;
  assert.deepStrictEqual([pub.site.q1.rate, pub.site.response.rate, pub.combined.status], [76.9, 60, 'collecting']);
}));
test('철회한 상담 자료는 지워지고 다시 올려도 돌아오지 않는다', () => boot({}, async ({ call, db }) => {
  const imp = (rows) => call('POST', '/api/admin/import', { csv: X.csv(rows), commit: true }, TOKEN);
  await imp([X.legacy(1)]);
  await imp([X.legacy(1, { consent_scope: 'withdrawn' })]);
  const r = await imp([X.legacy(1)]);
  assert.strictEqual(r.j.plan.excluded.length, 1);
  assert.strictEqual(db.prepare('SELECT count(*) AS n FROM legacy_cases').get().n, 0);
}));
test('관리자 경로는 암호가 있어야 하고, 설정이 없으면 꺼져 있다', async () => {
  await boot({}, async ({ call }) => {
    for (const [m, u] of [['GET', '/api/admin/overview'], ['POST', '/api/admin/import'], ['PUT', '/api/admin/settings'], ['POST', '/api/admin/idols'], ['PATCH', '/api/admin/idols/x'], ['PATCH', '/api/admin/rows/x']]) {
      assert.strictEqual((await call(m, u, m === 'GET' ? null : {})).s, 401, u);
      assert.strictEqual((await call(m, u, m === 'GET' ? null : {}, 'wrong-token-0000000000')).s, 401, u);
    }
    assert.strictEqual((await call('PUT', '/api/admin/settings', { min_public: 30 }, TOKEN)).s, 200);
    assert.strictEqual((await call('GET', '/api/stats')).j.site.min, 30);
    assert.strictEqual((await call('PUT', '/api/admin/settings', { min_public: 1 }, TOKEN)).s, 400);
  });
  await boot({ adminToken: '' }, async ({ call }) => assert.strictEqual((await call('GET', '/api/admin/overview', null, TOKEN)).s, 503));
});

/* 연예인 목록과 순위. 이름은 모두 지어냈다. */
const idol = (o) => Object.assign({ name: '가상가수', team: '가상팀', y: 2001, m: 2, d: 3, is_public: true }, o);
test('올린 이름은 승인 뒤에 목록에 나온다', () => boot({}, async ({ call }) => {
  const r = await call('POST', '/api/idols', idol());
  assert.deepStrictEqual(r.j, { id: null, status: 'pending' });
  assert.strictEqual((await call('GET', '/api/idols')).j.idols.length, 0);
  const id = (await call('GET', '/api/admin/overview', null, TOKEN)).j.idols[0].id;
  assert.strictEqual((await call('POST', '/api/picks', { id, role: 'B', key: 'k'.repeat(20) })).s, 404, '승인 전에는 순위에 못 들어간다');
  await call('PATCH', '/api/admin/idols/' + id, { status: 'approved' }, TOKEN);
  const l = (await call('GET', '/api/idols')).j.idols;
  assert.deepStrictEqual([l.length, l[0].name, l[0].y, l[0].n], [1, '가상가수', 2001, 0]);
  await call('PATCH', '/api/admin/idols/' + id, { status: 'excluded' }, TOKEN);
  assert.strictEqual((await call('GET', '/api/idols')).j.idols.length, 0);
}));
test('같은 사람은 띄어쓰기와 대소문자가 달라도 한 번만 올라간다', () => boot({}, async ({ call, db }) => {
  await call('POST', '/api/idols', idol({ name: 'Star Kim' }));
  await call('POST', '/api/idols', idol({ name: 'starkim' }));
  assert.strictEqual(db.prepare('SELECT count(*) AS n FROM idols').get().n, 1);
}));
test('잘못된 이름과 날짜, 공개 확인이 없는 등록은 거절한다', () => boot({}, async ({ call }) => {
  for (const o of [{ name: '' }, { name: '<b>x</b>' }, { name: 'http://a.b/c' }, { m: 2, d: 30 }, { y: 2999 }, { is_public: false }]) assert.strictEqual((await call('POST', '/api/idols', idol(o))).s, 400, JSON.stringify(o));
}));
test('순위: 같은 풀이는 한 번만 세고, 최애와 차애를 나눠 센다', () => boot({}, async ({ call }) => {
  const a = (await call('POST', '/api/admin/idols', idol(), TOKEN)).j.id, b = (await call('POST', '/api/admin/idols', idol({ name: '다른가수' }), TOKEN)).j.id;
  const pick = (id, role, key) => call('POST', '/api/picks', { id, role, key: key.repeat(20) });
  await pick(a, 'B', 'a'); await pick(a, 'B', 'a'); await pick(a, 'B', 'b'); await pick(b, 'B', 'c'); await pick(b, 'C', 'a');
  const l = Object.fromEntries((await call('GET', '/api/idols')).j.idols.map((i) => [i.id, i.n]));
  assert.deepStrictEqual([l[a], l[b]], [2, 1]);
}));
test('승인 전의 선택도 세어 두었다가 승인되면 순위에 나온다. 내린 이름은 다시 올려도 안 보인다', () => boot({}, async ({ call }) => {
  await call('POST', '/api/idols', idol({ key: 'z'.repeat(20) })); await call('POST', '/api/idols', idol({ key: 'z'.repeat(20) })); await call('POST', '/api/idols', idol({ key: 'y'.repeat(20) }));
  const id = (await call('GET', '/api/admin/overview', null, TOKEN)).j.idols[0].id;
  await call('PATCH', '/api/admin/idols/' + id, { status: 'approved' }, TOKEN);
  assert.strictEqual((await call('GET', '/api/idols')).j.idols[0].n, 2);
  await call('POST', '/api/idols/' + id + '/flag', {});
  assert.strictEqual((await call('GET', '/api/admin/overview', null, TOKEN)).j.idols[0].flags, 1);
  await call('PATCH', '/api/admin/idols/' + id, { status: 'excluded' }, TOKEN);
  assert.deepStrictEqual((await call('POST', '/api/idols', idol())).j, { id: null, status: 'pending' });
  assert.strictEqual((await call('GET', '/api/idols')).j.idols.length, 0);
}));
test('1년이 지난 응답은 지운다', async () => {
  let t = new Date('2030-01-01T00:00:00Z');
  await boot({ now: () => t }, async ({ report, answer, call, db }) => {
    await answer(await report());
    t = new Date('2030-12-30T00:00:00Z'); await call('GET', '/api/health');
    assert.strictEqual(db.prepare('SELECT count(*) AS n FROM responses').get().n, 1);
    t = new Date('2031-01-03T00:00:00Z'); await call('GET', '/api/health');
    assert.strictEqual(db.prepare('SELECT count(*) AS n FROM responses').get().n + db.prepare('SELECT count(*) AS n FROM reports').get().n, 0);
  });
});
test('이용자의 생일이 들어갈 칸이 응답·리포트 표에 없다', () => boot({}, async ({ db }) => {
  const cols = ['reports', 'responses', 'legacy_cases', 'idol_picks', 'pick_seen'].flatMap((t) => db.prepare('PRAGMA table_info(' + t + ')').all().map((c) => c.name));
  assert.ok(!cols.some((c) => /birth|name|pillar|city|ip|^y$|^m$|^d$/.test(c)), cols.join());
}));
test('정적 파일: 공개 목록에 있는 것만 준다', () => boot({}, async ({ call }) => {
  assert.strictEqual((await call('GET', '/')).s, 200);
  assert.match((await call('GET', '/config.js')).t, /api: '\/api'/);
  for (const u of ['/server/app.js', '/server/migrations/001_init.sql', '/.git/config', '/README.md', '/%2e%2e/etc/passwd', '/test/fixtures.js', '/data/bias-atlas.sqlite']) assert.strictEqual((await call('GET', u)).s, 404, u);
}));
test('파일 DB: 다시 켜도 자료가 남고 마이그레이션은 한 번만', async () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ba-')), 'x.sqlite');
  await boot({ db: file }, async ({ report, answer }) => { await answer(await report()); });
  await boot({ db: file }, async ({ db }) => {
    assert.strictEqual(db.prepare('SELECT count(*) AS n FROM responses').get().n, 1);
    assert.strictEqual(db.prepare('SELECT count(*) AS n FROM migrations').get().n, 2);
  });
});
