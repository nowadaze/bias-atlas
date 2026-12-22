// node test/admin.check.js  — 관리자 화면 점검. 모든 행은 지어낸 코드다.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const F = require('../feedback.js');
const OUT = process.env.OUT || path.resolve(__dirname, 'shots');
fs.mkdirSync(OUT, { recursive: true });
const URL = 'file://' + path.resolve(__dirname, '../admin.html');
const results = [];
const ok = (name, cond, info) => { results.push([cond ? 'PASS' : 'FAIL', name, cond ? '' : info || '']); };

const base = { case_id: 'ZZ01', report_id: 'ZZ01-R01', source: 'claude_legacy', scope: 'general', topic: 'other', rule_primary: 'hap', rule_tags: 'chung|pa', interpretation_version: 'unknown', question_version: 'unknown', feedback_kind: 'report_only', qualitative_code: '', q1: '', q2: '', statement_id: '', consent_scope: 'aggregate', review_status: 'pending', evidence_ref: 'X01-T002' };
const row = (o) => Object.assign({}, base, o);
const app = (i, q1, q2) => row({ case_id: 'BA' + i, report_id: 'BA' + i + '-R01', source: 'app', scope: 'fandom', topic: 'retention', rule_primary: 'gongmang', rule_tags: 'amhap', interpretation_version: 'BA-RULES-v1.0.0', question_version: 'BA1', feedback_kind: 'comparable', q1, q2, statement_id: 'TAG1-OVAM', evidence_ref: 'APP-BA' + i + '-R01' });
const legacy = [
  base,
  row({ report_id: 'ZZ01-R02', evidence_ref: 'X01-T005-F020', feedback_kind: 'qualitative', qualitative_code: 'unclear' }),
  row({ report_id: 'ZZ01-R03', evidence_ref: 'X01-T010', topic: 'career' }),
];
const answers = Array.from({ length: 10 }, (_, i) => app(i, String((i % 5) + 1), ['yes', 'partial', 'no', 'unsure'][i % 4]));
const bad = [
  row({ report_id: 'ZZ01-R04', consent_scope: '', evidence_ref: 'X01-T030' }),
  row({ report_id: 'ZZ01-R05', topic: '<img src=x onerror=alert(1)>', evidence_ref: 'X01-T031' }),
];

(async () => {
  const browser = await chromium.launch();
  for (const vp of [{ w: 1280, h: 900, tag: 'desktop' }, { w: 390, h: 844, tag: 'mobile' }]) {
    const T = vp.tag + ' ';
    const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, acceptDownloads: true });
    const page = await ctx.newPage();
    const errs = [], reqs = [];
    page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    page.on('pageerror', (e) => errs.push(String(e)));
    page.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) reqs.push(r.url()); });
    const wide = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const status = () => page.textContent('section:has(#h-in) [role=status]');
    const stats = () => page.textContent('section:has(#h-stats)');
    await page.goto(URL);
    await page.waitForSelector('#csv');
    ok(T + '빈 화면: 목록·집계 없음', !(await page.$('#h-list')) && !(await page.$('#h-stats')));

    await page.fill('#csv', 'a,b\n1,2');
    await page.click('button:has-text("붙여 넣은 내용")');
    ok(T + '다른 헤더 거절', /17개 열 이름과 다릅니다/.test(await status()));

    await page.fill('#csv', F.toCSV(legacy.concat(bad)));
    await page.click('button:has-text("붙여 넣은 내용")');
    const s1 = await status();
    ok(T + '3건 반입, 동의 불명·형식 오류 분리', /3건을 가져왔습니다/.test(s1) && /동의 불명 1/.test(s1) && /형식 오류 1/.test(s1) && !/img/.test(s1), s1);
    ok(T + '경고: 중복 의심과 반응 연결', /같은 대화, 같은 주제/.test(await page.textContent('[data-id="ZZ01-R01"]')) && /반응 연결 확인 \(ZZ01-R03\)/.test(await page.textContent('[data-id="ZZ01-R02"]')));

    // 파일로 열기: 디스크에 쓰지 않고 메모리에서 넘긴다
    const joined = answers.map((r) => F.toCSV([r])).join('') + F.toCSV([base]);
    await page.setInputFiles('#file', { name: 'answers.csv', mimeType: 'text/csv', buffer: Buffer.from(joined, 'utf8') });
    await page.waitForFunction(() => /10건을 가져왔습니다/.test(document.querySelector('[role=status]').textContent));
    ok(T + '파일로 열기: 이어 붙인 응답 10건, 중복 1건 제외', /중복 1/.test(await status()), await status());
    ok(T + '승인 전에는 집계 0건', /지금 0건, 0명/.test(await stats()));

    for (let i = 0; i < 9; i++) await page.click(`[data-id="BA${i}-R01"] .approved`);
    let st = await stats();
    ok(T + '9명까지는 건수만', /9건, 9명/.test(st) && /비율은 10명부터/.test(st) && !/%/.test(st), st);
    await page.click('[data-id="BA9-R01"] .approved');
    st = await stats();
    ok(T + '10명부터 비율, 문장 원문 표시', /2건 · 20%/.test(st) && /최애는 내 빈자리에 숨은 합으로 앉은 사람/.test(st), st);
    await page.click('[data-id="ZZ01-R02"] .hold');
    await page.click('.chips button:has-text("보류")');
    ok(T + '보류만 거르기', (await page.$$eval('.item', (x) => x.map((e) => e.dataset.id).join())) === 'ZZ01-R02');
    await page.click('.chips button:has-text("전체")');

    await page.click('[data-id="ZZ01-R03"] .del');
    ok(T + '목록에서 지우기는 두 번 눌러야 함', !!(await page.$('[data-id="ZZ01-R03"]')));
    await page.click('[data-id="ZZ01-R03"] .del');
    ok(T + '두 번째에 목록에서 빠짐', !(await page.$('[data-id="ZZ01-R03"]')));

    ok(T + '저장 안 한 변경 표시', !!(await page.$('.unsaved')));
    await page.screenshot({ path: `${OUT}/${vp.tag}-admin.png`, fullPage: true });
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), page.click('button:has-text("검수 파일 저장")')]);
    const saved = fs.readFileSync(await dl.path(), 'utf8');
    await page.waitForTimeout(50);
    ok(T + '저장하면 변경 표시 사라짐', !(await page.$('.unsaved')));
    const over = await wide();
    ok(T + '가로 넘침 없음', over <= 0, String(over));

    // 새로고침하면 비워지고, 검수 파일로 이어서 작업한다
    await page.reload();
    await page.waitForSelector('#csv');
    ok(T + '새로고침하면 자료가 남지 않음', !(await page.$('#h-list')));
    await page.check('#keep');
    await page.fill('#csv', saved);
    await page.click('button:has-text("붙여 넣은 내용")');
    const n = await page.$$eval('.item .approved[aria-pressed=true]', (x) => x.length);
    ok(T + '검수 파일을 다시 열면 상태 유지', n === 10 && (await page.getAttribute('[data-id="ZZ01-R02"] .hold', 'aria-pressed')) === 'true', String(n));
    const store = await page.evaluate(() => localStorage.length + sessionStorage.length);
    ok(T + '저장소·네트워크 미사용, 오류 없음', store === 0 && !reqs.length && !errs.length, reqs.concat(errs).join(' | '));
    await ctx.close();
  }
  await browser.close();
  for (const r of results) console.log(r.join('  '));
  const fail = results.filter((r) => r[0] === 'FAIL').length;
  console.log(fail + ' failed / ' + results.length);
  process.exitCode = fail ? 1 : 0;
})();
