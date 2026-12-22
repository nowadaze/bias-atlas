'use strict';
// 폭 다섯 가지와 낮·밤에서 넘침, 잘림, 누르는 크기, 대비를 본다.  node test/layout.check.js
const { chromium } = require('playwright'), { statics, report, birth } = require('./serve.js');
const SIZES = [[360, 740], [390, 844], [430, 932], [768, 1024], [1440, 900]];
const audit = () => {
  const vis = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && !e.closest('.sr,svg,[aria-hidden=true]'); };
  const lum = (c) => { const v = c.map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const rgb = (s) => { const v = (s.replace(/^color\(srgb/, '').match(/[\d.]+/g) || []).map(Number); return s.startsWith('color(srgb') ? v.map((x, i) => (i < 3 ? x * 255 : x)) : v; };
  const bg = (e) => { for (; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.length === 3 || c[3] > 0.85) return c.slice(0, 3); } return [255, 255, 255]; };
  const out = { wide: document.documentElement.scrollWidth - innerWidth, clip: [], small: [], faint: [], tiny: [] };
  document.querySelectorAll('main *, header *').forEach((e) => {
    if (!vis(e)) return;
    const s = getComputedStyle(e), own = Array.from(e.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim());
    if (own) {
      const r = e.getBoundingClientRect(), t = e.textContent.trim().slice(0, 24);
      if ((r.right > innerWidth + 1 || r.left < -1) && !e.closest('.scroll')) out.clip.push(t);
      if (e.scrollWidth > e.clientWidth + 1 && s.overflow === 'hidden') out.clip.push('넘침 ' + t);
      if (parseFloat(s.fontSize) < 13) out.tiny.push(s.fontSize + ' ' + t);
      const a = lum(rgb(s.color).slice(0, 3)), b = lum(bg(e)), k = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      const big = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.6 && +s.fontWeight >= 700);
      if (k < (big ? 3 : 4.5) && !e.closest(':disabled')) out.faint.push(k.toFixed(2) + ' ' + t);
    }
    if (e.matches('button,select,nav a,.brand,summary,.pill,.pick label,.scale label,.outside,.check,.lines label') && !e.closest('.flag')) {
      const r = e.getBoundingClientRect(); if (r.height < 43.5) out.small.push(Math.round(r.height) + ' ' + (e.textContent || e.id).slice(0, 20));
    }
  });
  return out;
};
const NAME = { clip: '글자 잘림', small: '44px 미만', faint: '대비 부족', tiny: '13px 미만' };
async function one(b, url, t, w, h, theme) {
  const p = await b.newPage({ viewport: { width: w, height: h }, colorScheme: theme, reducedMotion: 'reduce' }), at = w + ' ' + theme + ' ';
  p.on('pageerror', (e) => t.ok(false, at + e.message));
  const look = async (name) => { const r = await p.evaluate(audit); t.ok(r.wide <= 0, at + name + ' 가로 넘침', r.wide); Object.keys(NAME).forEach((k) => t.ok(!r[k].length, at + name + ' ' + NAME[k], r[k].slice(0, 6))); };
  await p.goto(url); await p.waitForSelector('.door');
  const d = await p.evaluate(() => ({ btn: document.querySelector('.door .pill').getBoundingClientRect().bottom, wm: document.querySelector('.door .wm').getBoundingClientRect().width, hole: document.querySelector('.hole').getBoundingClientRect().height, h: innerHeight }));
  t.ok(d.btn <= d.h, at + '문 앞: 단추가 첫 화면 안에 있다', d); t.ok(d.hole >= 240 && d.wm >= 310, at + '문 앞: 구멍과 레터링 크기', d);
  await look('문 앞');
  await p.click('.door .pill'); await p.waitForSelector('#pA-y'); await look('명단');
  await p.click('.add'); await birth(p, 'A', '2001', '02', '10', '14', '30');
  for (const k of ['b', 'c']) { await p.click('.person.' + k + ' .find .txt'); await birth(p, k.toUpperCase(), '2002', '11', k === 'b' ? '14' : '21'); }
  await p.click('.person.b .share .check'); await p.fill('#pB-name', '긴이름을가진가상의활동명예시'); await look('명단 펼침');
  await p.click('.guest .pill.wide'); await p.waitForSelector('.result');
  t.ok(await p.evaluate(() => document.querySelector('.top h1').getBoundingClientRect().bottom < innerHeight * 0.6), at + '결과: 한 문장이 맨 위에 있다');
  await p.click('.mirror'); await p.waitForSelector('.fog q');
  t.ok(await p.evaluate(() => { const f = document.querySelector('.fog').getBoundingClientRect(), q = document.querySelector('.fog q').getBoundingClientRect(); return q.top >= f.top && q.bottom <= f.bottom; }), at + '거울: 장면 글이 거울 안에 다 들어온다');
  for (const x of await p.$$('.side .ask')) await x.click();
  await p.click('.block > .pill.line'); await p.click('.basisd summary'); await p.click('.survey .pill'); await p.waitForSelector('.sheet'); await p.click('.agree .txt'); await look('결과 전부 펼침');
  for (const r of ['ranking', 'stats', 'guide']) { await p.evaluate((x) => { location.hash = x; }, r); await p.waitForSelector('.page.' + r); if (r === 'stats') await p.click('.empty .pill'); await p.waitForTimeout(160); await look({ ranking: '순위', stats: '통계', guide: '안내' }[r]); }
  await p.goto(url + '/admin.html'); await p.waitForSelector('.adm section'); await look('관리자');
  await p.close();
}
(async () => {
  const s = await statics(), b = await chromium.launch(), t = report('배치');
  await Promise.all(SIZES.map(async ([w, h]) => { for (const theme of ['light', 'dark']) await one(b, s.url, t, w, h, theme).catch((e) => t.ok(false, w + ' ' + theme + ' 멈춤: ' + e.message.split('\n')[0])); }));
  await b.close(); s.close(); t.end();
})().catch((e) => { console.error(e); process.exit(1); });
