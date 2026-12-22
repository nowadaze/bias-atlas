// node test/ui.check.js  — Playwright end-to-end checks (file:// 로 연다, 네트워크 없음)
const { chromium } = require('playwright');
const path = require('path');
const F = require('../feedback.js');
const OUT = process.env.OUT || path.resolve(__dirname, 'shots');
require('fs').mkdirSync(OUT, { recursive: true });
const URL = 'file://' + path.resolve(__dirname, '../index.html');
const results = [];
const ok = (name, cond, info) => { results.push([cond ? 'PASS' : 'FAIL', name, info || '']); };

(async () => {
  const browser = await chromium.launch();
  for (const vp of [{ w: 1440, h: 900, tag: 'desktop' }, { w: 390, h: 844, tag: 'mobile' }]) {
    const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: 1, acceptDownloads: true });
    const page = await ctx.newPage();
    const errs = [], reqs = [];
    page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    page.on('pageerror', (e) => errs.push(String(e)));
    page.on('request', (r) => { if (!r.url().startsWith('file://') && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) reqs.push(r.url()); });
    await page.goto(URL);
    await page.waitForSelector('#sumline');
    const T = vp.tag + ' ';
    ok(T + 'no console errors on load', errs.length === 0, errs.join(' | '));
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(T + 'no horizontal scroll', overflow <= 0, 'overflow=' + overflow);
    await page.screenshot({ path: `${OUT}/${vp.tag}-1-hero.png` });
    const sum = await page.textContent('#sumline');
    ok(T + 'summary from calc', /최애는 내 빈자리에 숨은 합으로 앉은 사람, 차애는 첫눈에 결이 맞물린 사람/.test(sum), sum);

    // 지도 스크린샷
    await page.locator('.atlas').scrollIntoViewIfNeeded();
    await page.locator('#result').screenshot({ path: `${OUT}/${vp.tag}-2-result.png` });

    // 키보드: B 일지 노드에 포커스 → Enter → 근거 패널
    await page.focus('[data-node="P-day-B"]');
    const focusedIsNode = await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-node'));
    ok(T + 'node focusable', focusedIsNode === 'P-day-B');
    await page.keyboard.press('Enter');
    await page.waitForSelector('.detail.open');
    const dt = await page.textContent('.detail .dtitle');
    ok(T + 'keyboard Enter opens node detail', /일지 亥\(해\)/.test(dt), dt);
    const gmTxt = await page.textContent('.detail');
    ok(T + 'node detail shows 일주 기준 공망 걸림', /일주 기준\(나, 甲子순 · 戌·亥\): 걸림/.test(gmTxt));
    if (vp.tag === 'mobile') {
      const fixed = await page.evaluate(() => getComputedStyle(document.querySelector('.detail.open')).position);
      ok(T + 'detail is bottom sheet', fixed === 'fixed', fixed);
      const focusInSheet = await page.evaluate(() => !!document.activeElement.closest('.detail'));
      ok(T + 'focus moves into sheet', focusInSheet);
      await page.screenshot({ path: `${OUT}/${vp.tag}-3-sheet.png` });
      await page.keyboard.press('Escape');
      await page.waitForTimeout(50);
      const back = await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-node'));
      ok(T + 'Escape closes sheet and returns focus', back === 'P-day-B' && !(await page.$('.detail.open')), String(back));
    }

    // 관계 목록에서 암합 선택 → 상세 순서
    const am = page.locator('.relbtn', { hasText: '암합 丁壬' }).first();
    await am.click();
    const order = await page.$$eval('.detail h3', (hs) => hs.map((h) => h.textContent.replace(/^\d/, '')));
    ok(T + 'detail order 판정→글자→지장간·십성→공망→덕질→한계', order.join(',') === '판정,실제 글자,지장간·십성,공망과 겹치는 자리,덕질 해석,해석의 한계', order.join(','));
    const amTxt = await page.textContent('.detail');
    ok(T + '암합 detail links 공망 on same B 지지', /하제 일지 亥\(해\).*걸림/.test(amTxt) && /丁壬/.test(amTxt));
    ok(T + 'used hidden stem marked', /← 이 관계/.test(amTxt));
    if (vp.tag === 'desktop') await page.locator('.atlas').screenshot({ path: `${OUT}/${vp.tag}-4-amhap.png` });
    if (vp.tag === 'mobile') { await page.screenshot({ path: `${OUT}/${vp.tag}-4-amhap.png` }); await page.keyboard.press('Escape'); }

    // 원국 탭: A 원국 子午충 은 원국에만
    await page.click('.tabs button:has-text("나 원국")');
    const natalList = await page.textContent('.box:has(h3:has-text("관계 목록"))');
    ok(T + 'A 원국 탭에 子午 충', /× 충/.test(natalList) && /나 월지 午\(오\) ↔ 나 일지 子\(자\)/.test(natalList));
    await page.click('.tabs button:has-text("두 사람 사이")');
    const crossList = await page.textContent('.box:has(h3:has-text("관계 목록"))');
    ok(T + '교차 목록에 A 원국 子午충 없음', !/나 월지 午\(오\) ↔ 나 일지 子\(자\)/.test(crossList));

    // 차애 세그먼트
    await page.click('.seg button:has-text("나 → 차애")');
    const ev = await page.textContent('.evidence');
    ok(T + '차애 evidence: 일간끼리 甲己합', /나 일간 甲\(갑\) ↔ 윤슬 일간 己\(기\)/.test(ev), ev);
    const gmc = await page.textContent('.box:has(h3:has-text("공망 — 일주 기준 순공"))');
    ok(T + '차애 공망: 알려진 자리 없음 + 시지 미확인', /알려진 자리에는 걸린 곳 없음 · 시지 미확인/.test(gmc));
    await page.locator('.atlas').screenshot({ path: `${OUT}/${vp.tag}-5-chaae.png` });

    // 필터 모두 끄기 → 장식 선 없음
    await page.click('.chip:has-text("모두 끄기")');
    const noLines = await page.$$eval('svg.map [data-rel]', (x) => x.length);
    const emptyTxt = await page.textContent('svg.map');
    ok(T + 'filters off → no lines, empty message', noLines === 0 && /표시할 관계 없음/.test(emptyTxt));
    await page.click('.chip:has-text("모두 켜기")');

    // 심층 미리보기
    await page.click('button:has-text("심층 리포트 미리보기")');
    await page.waitForSelector('#deep-body');
    const deep = await page.textContent('#deep-body');
    ok(T + 'deep preview opens', /두 사람의 차이/.test(deep) && /같은 매력에도 반응이 다른 이유/.test(deep) && /별도 보기 · 연주 기준 공망/.test(deep));
    ok(T + 'deep: 같은 매력 대비(암합)', /암합 — 최애: .*하제 쪽은 공망이 걸린 지지와 겹치고, 윤슬 쪽은 겹치지 않습니다/.test(deep));
    if (vp.tag === 'desktop') await page.locator('#deep-body').screenshot({ path: `${OUT}/${vp.tag}-6-deep.png` });

    // PNG 저장
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }).catch(() => null), page.click('button:has-text("공유 카드 PNG 저장")')]);
    if (dl) { const f = `${OUT}/${vp.tag}-card.png`; await dl.saveAs(f); const sz = require('fs').statSync(f).size; ok(T + 'PNG saved', sz > 20000, sz + ' bytes'); }
    else ok(T + 'PNG saved', false, 'no download event');
    const cardAlt = await page.getAttribute('.share img', 'alt');
    ok(T + 'card preview present', !!cardAlt);

    // BA1 두 문항: 가상 예제에는 받지 않고, 직접 넣은 명식에서만 연다
    ok(T + '예제에서는 설문을 받지 않음', (await page.$$('#survey input')).length === 0 && /가상 예제라 답을 받지 않습니다/.test(await page.textContent('#survey')));
    await page.click('button:has-text("초기화")');
    await page.fill('#A-name', '비밀가명'); await page.fill('#A-day', '甲子'); await page.fill('#B-day', '丁亥');
    await page.click('button:has-text("관계 지도 그리기")');
    await page.waitForSelector('#survey input');
    const sv = await page.textContent('#survey');
    const quote = await page.textContent('#survey blockquote');
    ok(T + 'BA1 문항 그대로, 실제 요약 문장 제시', sv.includes('오늘 풀이가 내 덕질 경험과 얼마나 맞았어?') && sv.includes('이 문장은 어때?') && quote === (await page.textContent('#sumline')), quote);
    await page.click('#survey button:has-text("응답 복사")');
    ok(T + '답 없이 내보내기 막음', /하나 이상 골라/.test(await page.textContent('#survey [role=alert]')));
    await page.focus('#survey input[name=q1][value="1"]');
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');
    await page.locator('#survey label', { hasText: '일부만 맞아' }).click();
    await page.click('#survey button:has-text("응답 복사")');
    ok(T + '동의 선택 전에는 내보내지 않음', /어디까지 써도/.test(await page.textContent('#survey [role=alert]')) && !(await page.$('#survey textarea')));
    await page.locator('#survey label', { hasText: '통계로 써도 됩니다' }).click();
    const [sd] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }).catch(() => null), page.click('#survey button:has-text("CSV로 저장")')]);
    const got = sd ? require('fs').readFileSync(await sd.path(), 'utf8') : '';
    const imp = F.importText(got, []);
    const r0 = imp.added[0] || {};
    ok(T + '응답 CSV가 검사를 통과 (키보드로 고른 q1=4, q2=partial)', imp.added.length === 1 && r0.q1 === '4' && r0.q2 === 'partial' && r0.consent_scope === 'aggregate' && r0.question_version === 'BA1', got);
    ok(T + '응답에 가명·명식 없음', !!got && /^[\x20-\x7e\n]*$/.test(got));
    await page.locator('#survey').screenshot({ path: `${OUT}/${vp.tag}-9-survey.png` });
    await page.click('#survey button:has-text("다른 사람이 답하기")');
    await page.waitForTimeout(80);
    ok(T + '다른 사람: 앞사람 명식이 비워짐', (await page.inputValue('#A-day')) === '' && (await page.inputValue('#A-name')) === '');
    await page.fill('#A-day', '乙丑'); await page.fill('#B-day', '庚午');
    await page.click('button:has-text("관계 지도 그리기")');
    await page.waitForSelector('#survey input');
    const none = await page.$$('#survey input:checked');
    await page.locator('#survey label', { hasText: '반반이야' }).click();
    await page.locator('#survey label', { hasText: '참고해 주세요' }).click();
    const r1 = F.importText(await page.inputValue('#survey textarea'), []).added[0];
    ok(T + '다른 사람: 답이 비워지고 응답 번호가 바뀜', none.length === 0 && r1.case_id !== r0.case_id && r1.consent_scope === 'internal' && r1.q2 === '' && r1.statement_id === '');

    // 십성 기준 전환: 丁 은 甲 일간에 상관, 乙 일간에 식신
    await page.click('button:has-text("초기화")');
    await page.fill('#A-year', '丁卯'); await page.fill('#A-day', '甲子');
    await page.fill('#B-day', '을축');
    await page.click('button:has-text("관계 지도 그리기")');
    await page.waitForSelector('svg.map');
    await page.click('[data-node="A-year-S"]');
    const tg1 = await page.textContent('[data-tg="A-year-S"]');
    await page.click('.tg button:nth-child(2)');
    const tg2 = await page.textContent('[data-tg="A-year-S"]');
    ok(T + '십성 전환 丁: 甲 기준 상관 → 乙 기준 식신', /상관/.test(tg1) && /식신/.test(tg2), tg1 + ' → ' + tg2);
    if (vp.tag === 'mobile') await page.keyboard.press('Escape');
    // 위 입력(甲 일간 × 丑의 己)은 천간↔지장간 '후보'가 정상적으로 나온다
    const amCand = await page.textContent('.fam:has(h4:has-text("암합"))');
    ok(T + '천간↔지장간은 후보로만 표시', /암합 후보 · 후보/.test(amCand) && !/성립/.test(amCand), amCand);
    if (vp.tag === 'mobile') await page.keyboard.press('Escape');
    // 부족한 입력 + 암합 없는 결과: 일주만 甲子 / 甲子
    await page.click('button:has-text("초기화")');
    await page.fill('#A-day', '甲子'); await page.fill('#B-day', '갑자');
    await page.click('button:has-text("관계 지도 그리기")');
    await page.waitForSelector('svg.map');
    const amCount = await page.textContent('.chip:has-text("암합") i');
    const amNone = await page.textContent('.fam:has(h4:has-text("암합"))');
    ok(T + '암합 없는 결과: 0건 + 없음/미확인 문구', amCount.trim() === '0' && /없음 — 알려진 기둥 기준 · 나 년주·월주·시주, 최애 년주·월주·시주 미상 관련은 미확인/.test(amNone), amNone);
    const unkNodes = await page.$$eval('svg.map text', (t) => t.filter((x) => x.textContent === '미상').length);
    ok(T + '미상 기둥은 미상으로 남음 (생성 안 함)', unkNodes === 12, String(unkNodes));
    const gmSparse = await page.textContent('.box:has(h3:has-text("공망 — 일주 기준 순공"))');
    ok(T + '부족한 입력 공망: 미확인으로 표기', /알려진 자리에는 걸린 곳 없음 · 년지·월지·시지 미확인/.test(gmSparse), gmSparse.slice(0, 200));
    await page.locator('#result').screenshot({ path: `${OUT}/${vp.tag}-7-sparse.png` });

    // 잘못된 입력
    await page.fill('#A-day', '甲丑');
    await page.click('button:has-text("관계 지도 그리기")');
    await page.waitForTimeout(80);
    const errTxt = await page.textContent('#A-day-err');
    const inv = await page.getAttribute('#A-day', 'aria-invalid');
    const focused = await page.evaluate(() => document.activeElement.id);
    ok(T + 'invalid 60갑자 error + aria-invalid + focus', /60갑자에 없는 조합/.test(errTxt) && inv === 'true' && focused === 'A-day', [inv, focused].join(' '));
    await page.fill('#A-day', '');
    await page.click('button:has-text("관계 지도 그리기")');
    ok(T + 'missing 일주 error', /일주는 필수/.test(await page.textContent('#A-day-err')));
    await page.fill('#C-year', '갑자');
    await page.fill('#A-day', '甲子');
    await page.click('button:has-text("관계 지도 그리기")');
    ok(T + 'partial 차애 without 일주 error', /차애를 넣으려면 일주가 필요/.test(await page.textContent('#C-day-err')));
    await page.fill('#A-paste', '갑자 을축');
    await page.click('fieldset:has(#A-paste) button:has-text("채우기")');
    ok(T + 'paste needs 4 pillars', /네 기둥을 년→월→일→시/.test(await page.textContent('#A-paste-err')));
    await page.screenshot({ path: `${OUT}/${vp.tag}-8-errors.png`, fullPage: false });

    ok(T + 'no network requests', reqs.length === 0, reqs.join(' '));
    ok(T + 'no errors after interactions', errs.length === 0, errs.join(' | '));
    const overflow2 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(T + 'no horizontal scroll after interactions', overflow2 <= 0, 'overflow=' + overflow2);
    await ctx.close();
  }
  // reduced motion
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const p = await ctx.newPage(); await p.goto(URL); await p.waitForSelector('.swing');
  const anim = await p.$eval('.swing', (e) => getComputedStyle(e).animationName);
  ok('reduced motion stops swing', anim === 'none', anim);
  await browser.close();
  for (const r of results) console.log(r.join('  '));
  console.log(results.filter((r) => r[0] === 'FAIL').length + ' failed / ' + results.length);
})();
