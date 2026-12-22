'use strict';
// 실제 서버를 띄우고 이용자 흐름을 처음부터 끝까지 눌러 본다.  node test/ui.check.js
const { chromium } = require('playwright'), { statics, live, report, birth } = require('./serve.js');
const fs = require('fs'), TOKEN = 'check-only-token-0000';
const ME = ['2001', '02', '10', '14', '30'];
const auth = { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' };

async function open(b, url, opt) {
  const c = await b.newContext(Object.assign({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' }, opt)), p = await c.newPage(), net = [], errs = [];
  p.on('request', (r) => net.push({ m: r.method(), u: r.url(), b: r.postData() || '' }));
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(url); await p.waitForSelector('.app');
  return { c, p, net, errs };
}
const down = (p) => p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 300) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 25)); } });
const text = (p, s) => p.textContent(s).then((t) => t.replace(/\s+/g, ' ').trim());
const toResult = async (p) => { await p.click('.guest .pill.wide'); await p.waitForSelector('.result h1'); };

/* 1. 명단에 올리기, 승인, 다른 사람이 고르기, 순위, 설문 보내기·고치기·지우기 */
async function main(b, t) {
  const s = await live(TOKEN), { c, p, net, errs } = await open(b, s.url);
  t.ok((await text(p, '.head')).includes('이용 안내') && await p.isVisible('.door .wm'), '문 앞: 머리말과 레터링');
  await p.click('.door .pill'); await p.waitForSelector('#pA-y');
  await p.click('.guest .pill.wide');
  t.ok((await p.$$('.err')).length === 2 && await p.evaluate(() => document.activeElement.id === 'pA-y'), '빈 칸으로 열면 두 사람 모두 안내하고 첫 칸으로 간다');
  await birth(p, 'A', '2001', '02', '30'); await p.click('.guest h1');
  t.ok(await p.isVisible('.person.a .err'), '없는 날짜는 그 자리에서 알려 준다');
  await birth(p, 'A', ...ME); t.ok(!(await p.$('.person.a .err')), '고치면 안내가 사라진다');
  await p.fill('#pB-find', '가상의별'); t.ok((await text(p, '.person.b')).includes('아직 명단에 없어'), '없는 이름을 찾으면 알려 준다');
  await p.click('.person.b .find > .txt'); await birth(p, 'B', '1999', '08', '19');
  await p.click('.person.b .share .check'); t.ok(await p.inputValue('#pB-name') === '가상의별', '찾던 이름이 그대로 넘어온다');
  await toResult(p); await p.waitForSelector('.top .fine[role=status]');
  t.ok((await text(p, '.top')).includes('확인이 끝나면 모두에게 보여'), '올린 이름은 확인 뒤에 공개된다고 알린다');
  t.ok(!(await p.$('.side.c')) && !(await text(p, '.result')).includes('차애와는'), '차애를 넣지 않으면 비교를 지어내지 않는다');

  // 승인 전에는 보이지 않고, 승인하면 고를 수 있다
  const pub = async () => (await (await fetch(s.url + '/api/idols')).json()).idols;
  t.ok((await pub()).length === 0, '승인 전 이름은 공개 명단에 없다');
  const o = await (await fetch(s.url + '/api/admin/overview', { headers: auth })).json();
  t.ok(o.idols.length === 1 && o.idols[0].status === 'pending', '관리자에게는 대기로 보인다');
  await fetch(s.url + '/api/admin/idols/' + o.idols[0].id, { method: 'PATCH', headers: auth, body: '{"status":"approved"}' });
  for (const [name, y] of [['지어낸이름', 2000], ['또다른가명', 2002]]) await fetch(s.url + '/api/admin/idols', { method: 'POST', headers: auth, body: JSON.stringify({ name, team: '가상팀', y, m: 3, d: 9 }) });

  const other = await open(b, s.url + '/#guest', { colorScheme: 'dark' });
  await birth(other.p, 'A', '1997', '06', '03'); await other.p.click('.person.a .check'); await other.p.fill('#pB-find', '가상의'); await other.p.click('.person.b .find li button');
  t.ok((await text(other.p, '.person.b .chosen')).includes('가상의별'), '다른 사람이 명단에서 고를 수 있다');
  await toResult(other.p); await other.p.click('.head nav a'); await other.p.waitForSelector('.charts li');
  await other.p.waitForFunction(() => /번/.test(document.querySelector('.charts li em').textContent));
  const chart = await other.p.$$eval('.charts li', (l) => l.map((x) => [x.querySelector('i').textContent, x.querySelector('b').textContent, x.querySelector('em').textContent]));
  t.ok(chart[0][1] === '가상의별' && chart[0][0] === '1' && /^[12]번$/.test(chart[0][2]) && chart.length === 1, '고른 횟수로 순위를 매기고, 고른 사람이 없으면 순위에 넣지 않는다', chart);
  t.ok(!other.net.some((r) => /1997/.test(r.u + r.b)), '다른 이용자의 생일도 나가지 않는다'); t.ok(!other.errs.length, '오류 없음(밤)', other.errs); await other.c.close();

  // 설문
  await down(p); await p.click('.survey > div > .pill'); await p.waitForSelector('.sheet');
  t.ok(await p.isVisible('.q2 blockquote'), '화면에 나온 문장만 두 번째로 묻는다');
  await p.click('.sheet .pill'); t.ok(await p.isVisible('.sheet .err'), '아무것도 고르지 않으면 보내지 않는다');
  await p.click('.scale label:nth-child(4)'); await p.click('.sheet .pill'); t.ok((await text(p, '.sheet .err')).includes('동의'), '동의 없이는 보내지 않는다');
  await p.click('.q2 .pick label:nth-child(1), .q2 label:first-of-type'); await p.click('.agree .check');
  const cut = (r) => (r.request().method() === 'PUT' ? r.abort() : r.continue());
  await p.route('**/api/reports/*/response', cut); await p.click('.sheet .pill'); await p.waitForSelector('.sheet .err');
  t.ok(await p.isChecked('.scale label:nth-child(4) input') && await p.isChecked('.agree input') && s.db.prepare('SELECT count(*) n FROM responses').get().n === 0, '연결이 끊겨도 고른 답이 남는다');
  await p.unroute('**/api/reports/*/response', cut);
  await p.evaluate(() => { const x = [...document.querySelectorAll('.sheet .pill')].find((e) => /응답 보내기/.test(e.textContent)); x.click(); x.click(); });
  await p.waitForSelector('.sheet .copy');
  const row = () => s.db.prepare('SELECT * FROM responses').all();
  t.ok(row().length === 1 && row()[0].q1 === '4', '다시 보내면 한 번만 저장된다', row().length);
  const btn = (n) => p.click('.sheet .pill:has-text("' + n + '")');
  await btn('답변 수정'); await p.click('.sheet .txt:has-text("고치지 않고 두기")'); t.ok(await p.isVisible('.sheet .copy'), '고치지 않고 돌아오면 삭제 단추가 그대로 있다');
  await btn('답변 수정'); await p.click('.scale label:nth-child(2)'); await p.click('.sheet .pill'); await p.waitForSelector('.sheet .copy');
  t.ok(row().length === 1 && row()[0].q1 === '2', '고치면 그 답이 바뀌고 늘어나지 않는다');
  await p.click('.foot a'); await p.waitForSelector('.page.stats .big'); t.ok((await text(p, '.stats')).includes('응답을 모으고 있어') && !(await p.$('.pct')), '적은 응답은 비율을 보여 주지 않는다');
  await p.click('.backto button'); await p.waitForSelector('.sheet .copy'); await btn('답변 삭제'); await p.waitForFunction(() => /답을 지웠어/.test(document.querySelector('.survey').textContent));
  t.ok(row().length === 0, '지우면 서버에서도 사라진다');

  // 나간 자료
  const posts = net.filter((r) => r.b).map((r) => ({ p: new URL(r.u).pathname, k: Object.keys(JSON.parse(r.b)).sort().join() })), KEYS = { '/api/idols': 'd,is_public,key,m,name,role,team,y', '/api/reports': 'has_c,interpretation_version,statement_id,statements' };
  t.ok(posts.every((x) => !KEYS[x.p] || KEYS[x.p] === x.k) && posts.some((x) => x.p === '/api/idols'), '보내는 항목이 정해진 것뿐이다', posts);
  t.ok(!net.some((r) => /2001/.test(r.u + r.b) || /14:30|서울|%EC%84%9C/.test(r.u + r.b)), '내 생일, 시각, 도시는 어디로도 나가지 않는다');
  t.ok(!net.some((r) => !r.u.startsWith(s.url) && !/^(blob|data):/.test(r.u)), '다른 주소로 가는 요청이 없다');
  const kept = await p.evaluate(async () => ({ l: localStorage.length, s: sessionStorage.length, c: document.cookie, d: (await indexedDB.databases()).length, h: location.href }));
  t.ok(!kept.l && !kept.s && !kept.c && !kept.d && !/\d{4}/.test(kept.h.replace(/:\d+/, '')), '브라우저에 남기지 않는다', kept);
  t.ok(!errs.length, '오류 없음(낮)', errs); await c.close(); await s.close();
}

/* 2. 서버 없이: 예시, 근거, 거울, 관계도, 포스터 */
async function demo(b, t, url) {
  const { c, p, net, errs } = await open(b, url, { acceptDownloads: true });
  await p.click('.door .pill'); await p.click('.try .txt'); await p.waitForSelector('.result h1');
  t.ok((await text(p, '.top')).includes('예시 체험'), '예시라고 밝힌다');
  t.ok((await text(p, '.top h1')) === '입덕은 무대로, 정착은 비하인드로.', '예시의 한 문장', await text(p, '.top h1'));
  t.ok((await p.$$('.side')).length === 6, '세 주제에서 최애와 차애를 나란히 본다');
  await p.click('.mirror'); t.ok((await text(p, '.fog')).includes('상상으로 쓴 장면'), '거울 장면에 상상이라고 적혀 있다');
  await p.click('.station >> nth=2'); t.ok(await p.isVisible('#t-distance .why') && /성립 조건.*반대되는 근거.*해석/.test(await text(p, '#t-distance .why')), '바닥의 지점을 누르면 근거가 계산에서 해석 순서로 열린다');
  t.ok(!/정확도|적중률|검증 완료|\d점 (?:높|낮)|궁합 점수/.test(await text(p, '.result')), '점수나 적중률을 말하지 않는다');
  await p.click('.rels button >> nth=5'); const on = await text(p, '.rels [aria-pressed=true]'); await p.click('.views button:has-text("바닥")');
  t.ok(await text(p, '.rels [aria-pressed=true]') === on && await p.getAttribute('.views button:has-text("바닥")', 'aria-pressed') === 'true', '보는 방향을 바꿔도 고른 근거가 남는다', on);
  t.ok(!(await p.$('.survey .pill')), '예시에는 설문이 없다');
  await p.click('.end .pill'); await p.waitForSelector('.pv img'); const size = await p.$eval('.pv img', (i) => i.decode().then(() => [i.naturalWidth, i.naturalHeight]));
  t.ok(size[0] * 5 === size[1] * 4, '포스터는 4:5', size);
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }), p.click('.poster .pill:has-text("저장")')]); const f = await dl.path();
  t.ok(fs.readFileSync(f).subarray(1, 4).toString() === 'PNG' && !/\d{4}/.test(dl.suggestedFilename()), '포스터를 그림 파일로 저장한다', dl.suggestedFilename());
  t.ok(net.every((r) => r.m === 'GET' && (r.u.startsWith(url) || /^(blob|data):/.test(r.u))), '시연은 아무것도 보내지 않는다'); t.ok(!errs.length, '오류 없음(시연)', errs); await c.close();
}

/* 3. 그림이 없을 때, 글쇠만으로, 낮·밤 전환 */
async function edges(b, t, url) {
  const { c, p, errs } = await open(b, url, { colorScheme: 'light' });
  const bg = () => p.evaluate(() => getComputedStyle(document.body).backgroundColor), a = await bg();
  await p.click('.head nav button'); const d = await bg(); await p.click('.head nav button'); t.ok(a !== d && await bg() === a, '낮과 밤을 바꾼다', [a, d]);
  for (const v of ['light', 'dark']) { await p.emulateMedia({ colorScheme: v }); await p.evaluate((x) => { document.documentElement.dataset.theme = x; }, v === 'light' ? 'dark' : 'light'); t.ok(await bg() === (v === 'light' ? d : a), '기기 설정과 반대로 골라도 따른다 ' + v); }
  await p.evaluate(() => { delete document.documentElement.dataset.theme; });
  let ring = false; for (let i = 0; i < 9; i++) { await p.keyboard.press('Tab'); if (await p.evaluate(() => document.activeElement.matches('.door .pill'))) { ring = await p.evaluate(() => getComputedStyle(document.activeElement).outlineStyle !== 'none'); break; } }
  t.ok(ring, '글쇠로 단추에 닿고 테두리가 보인다');
  await p.keyboard.press('Enter'); await p.waitForSelector('#pA-y'); await p.focus('#pA-y'); await p.keyboard.type('20010210'); t.ok(await p.inputValue('#pA-d') === '10', '숫자를 이어서 치면 칸이 넘어간다');
  await p.click('.person.a .txt'); await p.fill('#pA-col2', '갑자'); await p.click('.person.b .find > .txt'); await birth(p, 'B', '1996', '05', '01'); await p.keyboard.press('Enter'); await p.waitForSelector('.result h1');
  t.ok((await text(p, '.top')).includes('비워 두고 봤어'), '시각을 모르면 비웠다고 알린다'); await p.goBack(); t.ok(await p.waitForSelector('.guest').then(() => p.inputValue('#pA-col2')) === '갑자', '뒤로 가도 적은 글자가 남는다');
  t.ok(!errs.length, '오류 없음(글쇠)', errs); await c.close();
  const n = await b.newContext({ viewport: { width: 390, height: 844 } }), q = await n.newPage(), e2 = []; q.on('pageerror', (e) => e2.push(e.message)); await q.route('**/assets/*', (r) => r.abort());
  await q.goto(url); await q.click('.door .pill'); await q.waitForSelector('#pA-y'); await q.click('.try .txt'); await q.waitForSelector('.result h1'); t.ok(await q.isVisible('.station') && !e2.length, '그림이 없어도 움직임까지 끝나고 풀이가 열린다', e2); await n.close();
}
(async () => {
  const st = await statics(), b = await chromium.launch(), t = report('이용자 흐름');
  await Promise.all([['서버', main(b, t)], ['시연', demo(b, t, st.url)], ['예외', edges(b, t, st.url)]].map(([n, x]) => x.catch((e) => t.ok(false, n + ' 흐름이 멈춤: ' + e.message.split('\n').slice(0, 3).join(' ')))));
  await b.close(); st.close(); t.end(); setTimeout(() => process.exit(), 200);
})();
