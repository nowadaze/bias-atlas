'use strict';
// 관리자 화면을 서버가 있을 때와 없을 때 모두 눌러 본다. 자료는 지어낸 코드다.  node test/admin.check.js
const { chromium } = require('playwright'), { statics, live, report } = require('./serve.js');
const X = require('./fixtures.js'), TOKEN = 'check-only-token-0000';
const ROWS = [X.legacy(1), X.legacy(2), X.legacy(3, { q1: '5' }), X.legacy(4), X.legacy(5, { q1: '2' })];
const MIX = X.csv(ROWS.concat([X.legacy(6, { consent_scope: 'unknown' }), X.legacy(1)]));
const text = (p, s) => p.textContent(s).then((t) => t.replace(/\s+/g, ' ').trim());
const tab = (p, n) => p.click('.tabs label:has-text("' + n + '")');

async function run(b, t, url, name, before) {
  const c = await b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true }), p = await c.newPage(), errs = [], at = name + ': ';
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(url + '/admin.html'); if (before) await before(p, at);
  await p.waitForSelector('#csv');
  t.ok((await text(p, '.adm')).includes('기존 자료 연결 대기'), at + '자료가 없으면 연결 대기라고 말한다');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('.pill:has-text("빈 양식")')]); t.ok(dl.suggestedFilename() === 'bias_atlas_template.csv', at + '빈 양식 받기');
  await p.fill('#csv', 'a,b\n1,2'); await p.click('.pill:has-text("미리보기")'); await p.waitForSelector('.err[role=alert]'); t.ok(true, at + '열이 다르면 받지 않는다');
  await p.setInputFiles('#csv-file', { name: 'x.csv', mimeType: 'text/csv', buffer: Buffer.from(MIX) }); await p.waitForSelector('#plan');
  const n = await p.$$eval('#plan .counts b', (l) => l.map((x) => +x.textContent));
  t.ok(n[0] === 7 && n[1] === 5 && n[2] + n[3] + n[4] === 2, at + '미리보기 건수', n);
  t.ok((await p.$$('#plan tbody tr')).length === 2, at + '넣지 않는 행마다 이유가 있다');
  await p.click('#commit'); await p.waitForFunction(() => /‘대기’/.test(document.querySelector('#import-msg').textContent));
  await p.fill('#csv', MIX); await p.click('.pill:has-text("미리보기")'); await p.waitForSelector('#plan'); t.ok(+(await p.textContent('#plan .counts div:nth-child(2) b')) === 0 && await p.isDisabled('#commit'), at + '같은 파일을 다시 넣어도 늘지 않는다');
  await tab(p, '사례함'); await p.waitForSelector('td select'); t.ok((await p.$$eval('td select', (l) => l.filter((x) => x.value === 'pending').length)) === 5, at + '모두 대기로 들어온다');
  await tab(p, '통계'); await p.waitForSelector('#combined'); t.ok(/Claude 상담\s*응답 없음/.test(await text(p, '#combined')), at + '대기 자료는 비율에 넣지 않는다');
  await tab(p, '사례함'); for (let i = 1; i <= 5; i++) { await p.selectOption('select[aria-label="TC' + i + '-R1 상태"]', 'approved'); await p.waitForSelector('select[aria-label="TC' + i + '-R1 상태"].st-approved'); }
  await tab(p, '통계'); await p.waitForSelector('#combined'); const cmb = await text(p, '#combined');
  t.ok(/80\.0% \(4\/5\)/.test(cmb), at + '승인한 상담 자료는 4/5', cmb);
  if (before) t.ok(/76\.9% \(60\/78\)/.test(cmb) && /77\.1% \(64\/83\)/.test(cmb), at + '합치면 64/83 = 77.1%, 사이트 값은 그대로', cmb);
  await p.selectOption('.filters label:has-text("출처") select', 'claude_legacy'); await p.waitForFunction(() => document.querySelector('#kinds b').textContent === '5'); t.ok((await p.$$('.filters select, .filters input')).length === 8, at + '기간, 출처, 종류, 버전, 문장, 주제, 규칙으로 거른다');
  await tab(p, '최애 명단'); const pend = await p.$$('#idols .st-pending'); await p.click('#idols tr:has(.st-pending) .pill:has-text("승인")'); await p.waitForFunction((k) => document.querySelectorAll('#idols .st-pending').length === k, pend.length - 1); t.ok(true, at + '이름을 승인한다');
  await p.fill('#idol-name', '지어낸이름'); await p.fill('#idol-y', '2000'); await p.fill('#idol-m', '2'); await p.fill('#idol-d', '31'); await p.click('.pill:has-text("명단에 추가")'); await p.waitForFunction(() => document.querySelector('.adm [role=status]').textContent); t.ok(!(await text(p, '#idols')).includes('지어낸이름'), at + '없는 날짜는 넣지 않는다');
  await p.fill('#idol-d', '29'); await p.click('.pill:has-text("명단에 추가")'); await p.waitForFunction(() => /지어낸이름/.test(document.querySelector('#idols').textContent)); t.ok(true, at + '직접 추가한다');
  await tab(p, '설정'); await p.fill('#min', '3'); await p.click('.pill:has-text("저장")'); await p.waitForFunction(() => /5부터/.test(document.querySelector('.adm').textContent)); t.ok(true, at + '공개 기준은 5건 아래로 내릴 수 없다'); t.ok((await text(p, '.adm table')).includes('5'), at + '가져온 기록이 남는다');
  t.ok(!errs.length, at + '오류 없음', errs); await c.close();
}
(async () => {
  const st = await statics(), s = await live(TOKEN), b = await chromium.launch(), t = report('관리자');
  // 서버에는 사이트 응답 84건(노출 140)과 승인 대기 이름 하나를 실제 API로 넣는다
  const call = (m, u, body, tok) => fetch(s.url + '/api' + u, { method: m, headers: Object.assign({ 'Content-Type': 'application/json' }, tok ? { Authorization: 'Bearer ' + tok } : {}), body: body ? JSON.stringify(body) : undefined }).then((r) => r.json());
  const R = require('../reading.js'), codes = ['R3-EN-01.hap', X.ST + '.amhap', 'R3-DI-01.chung'], ans = X.N.flatMap(([v, n]) => Array(n).fill(v));
  let i = 0; const seed = async () => { // 접속 주소 한 곳의 상한(시간당 120)을 넘는 몫은 DB에 바로 넣는다
    for (const v of ans) { const r = await call('POST', '/reports', { interpretation_version: R.VERSION, statements: codes, statement_id: X.ST, has_c: false }); await call('POST', '/reports/' + r.id + '/exposure', {}, r.token); await call('PUT', '/reports/' + r.id + '/response', { consent: true, question_version: 'BA1', q1: v, q2: null, q2_shown: false }, r.token); i++; }
    const one = s.db.prepare('SELECT * FROM reports LIMIT 1').get(), k = Object.keys(one), ins = s.db.prepare('INSERT INTO reports (' + k + ') VALUES (' + k.map(() => '?') + ')'); for (let j = 0; j < 56; j++) ins.run(...k.map((x) => (x === 'id' ? 'EXTRA' + j : one[x])));
  };
  await seed(); await call('POST', '/idols', { name: '가상의별', team: '', y: 1999, m: 8, d: 19, is_public: true, role: 'B', key: 'a'.repeat(32) });
  const pubs = await call('GET', '/stats'); t.ok(i === 84 && pubs.site.q1.rate.toFixed(1) === '76.9' && pubs.site.response.rate.toFixed(1) === '60.0', '공개 통계: 76.9%, 응답률 60.0%', pubs.site);
  await Promise.all([run(b, t, st.url, '시연'), run(b, t, s.url, '서버', async (p, at) => {
    await p.fill('#token', 'wrong-token-wrong-token'); await p.click('.pill:has-text("들어가기")'); await p.waitForSelector('.err'); t.ok(!(await p.$('#csv')), at + '암호가 틀리면 열리지 않는다');
    await p.fill('#token', TOKEN); await p.click('.pill:has-text("들어가기")');
  })].map((x) => x.catch((e) => t.ok(false, '멈춤: ' + e.message.split('\n').slice(0, 4).join(' ')))));
  const after = await call('GET', '/stats'); t.ok(after.combined.status !== 'open' && after.site.q1.valid === 78, '상담 자료가 20건 미만이면 공개 통합값은 닫혀 있다', after.combined);
  await b.close(); st.close(); await s.close(); t.end(); setTimeout(() => process.exit(), 200);
})().catch((e) => { console.error(e); process.exit(1); });
