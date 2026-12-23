'use strict';
const test = require('node:test'), assert = require('node:assert');
const E = require('../engine.js'), R = require('../reading.js'), T = require('../phrases.js');
const chart = (id, c) => { const r = E.buildChart(id, id, c); assert.ok(r.ok, JSON.stringify(r)); return r.chart; };
const an = (a, b, nm) => E.analyze(chart('A', a), chart('P', b), { A: '나', P: nm || '최애' });
const pair = (a, b) => { const x = an(a, b); return { an: x, r: R.readPair(x) }; };
const rnd = (() => { let s = 7; return (n) => (s = (s * 16807) % 2147483647) % n; })();
const any = () => { const c = [0, 1, 2, 3].map(() => E.pillarName(E.GAPJA[rnd(60)])); if (rnd(2)) c[3] = ''; return c; };
/** 화면이 그리는 순서 그대로: 최애, 차애, 나란히 보기, 선 하나씩 */
const page = (a, b, c) => {
  const x = an(a, b), y = c && an(a, c, '차애'), pg = R.newPage(), rb = R.readPair(x, pg), rc = y && R.readPair(y, pg);
  return { x, y, rb, rc, ct: rc && R.contrast(rb, rc), lb: R.readLines(x, rb, pg), lc: y && R.readLines(y, rc, pg) };
};
const TOP = ['entry', 'retention', 'distance'];
const items = (r) => TOP.map((k) => r[k]).filter(Boolean);
/** ‘더 자세한 설명’을 모두 닫았을 때 보이는 글 */
const closed = (p) => [p.rb, p.rc].filter(Boolean).flatMap((r) => [r.headline, ...r.lead, ...items(r).flatMap((i) => [i.text, i.h, ...i.paras])])
  .concat(p.ct ? [...p.ct.paras, ...p.ct.more] : R.alone(p.rb), (p.lb || []).concat(p.lc || []).flatMap((l) => [l.it.text, l.it.h, l.at.a, l.at.p, ...l.it.paras]));
const strings = (o) => (typeof o === 'string' ? [o] : o && typeof o === 'object' ? Object.values(o).flatMap(strings) : []);
const JARGON = /[\u4e00-\u9fff]|(?<![가-힣])(공망|지장간|암합|육합|삼합|방합|반합|천간|지지|일지|월지|연지|시지|일간|월간|연간|일주(?!일)|월주|연주|시주|십성|비견|겁재|식신|상관(?!없)|편재|정재|편관|정관|편인|정인|비겁|식상|재성|관성|인성|오행|원국|명식|투간|통근|월령|합화|일진|사주)/;
const HEART = /운명|전생|확률|퍼센트|궁합|너를 좋아|널 좋아|그 사람도 (널|너를|너한테)|사귀|연애|썸|고백|이루어질|속마음을/;

test('문장 번호는 겹치지 않고 주제가 정해져 있다', () => {
  const l = Object.values(R.STATEMENTS);
  assert.strictEqual(l.length, 75);
  assert.strictEqual(new Set(l.map((s) => s.text)).size, l.length, '같은 문장이 두 번호를 갖지 않는다');
  l.forEach((s) => assert.ok(R.TOPICS[s.topic] && /^R3-(EN|RE|DI)-\d\d$/.test(s.code), s.code));
  assert.strictEqual(R.statement('__proto__'), null); assert.strictEqual(R.statement('R2-RE-05'), null); assert.strictEqual(R.statement('R3-RE-41'), null);
  const s = R.statement('R3-RE-35.amhap.gongmang'); assert.deepStrictEqual([s.code, s.rule, s.tags], ['R3-RE-35', 'amhap', ['gongmang']]);
});
test('문장표 어디에도 상대의 속마음, 예언, 점수, 연애 이야기가 없다', () => strings(T).forEach((s) => assert.ok(!HEART.test(s), s)));
test('문장표에 똑같은 문장이 두 번 들어 있지 않다', () => {
  const n = new Map(); strings(T).filter((s) => s.length > 24).forEach((s) => n.set(s, (n.get(s) || 0) + 1));
  assert.deepStrictEqual([...n].filter((x) => x[1] > 1).map((x) => x[0]), []);
});
test('무작위 1,500쌍: 다 닫은 글에 한자와 명리 말이 없고, 한 화면에 같은 문단이 두 번 나오지 않는다', () => {
  for (let i = 0; i < 1500; i++) {
    const p = page(any(), any(), i % 3 ? any() : null), t = closed(p);
    t.forEach((s) => { assert.ok(!JARGON.test(s), s); assert.ok(!/undefined|null|NaN|[{}]| {2}/.test(s), s); });
    const body = [p.rb, p.rc].filter(Boolean).flatMap((r) => [...r.lead, ...items(r).flatMap((x) => x.paras)]).filter((s) => !p.rc || !p.rb.lead.includes(s) || !p.rc.lead.includes(s));
    assert.strictEqual(new Set(body).size, body.length);
    // 바닥의 선 하나를 열었을 때, 위의 글과 겹치지 않는다
    p.lb.concat(p.lc || []).filter((l) => l.it.extra).forEach((l) => l.it.paras.forEach((s) => assert.ok(s === T.SEEN || !body.includes(s), s)));
  }
});
test('무작위 1,500쌍: 근거로 든 관계가 실제 계산에 있고, 설명과 표가 채워진다', () => {
  for (let i = 0; i < 1500; i++) {
    const a = any(), p = page(a, any(), any());
    [[p.x, p.rb, p.lb, '최애', { an: p.y, name: '차애' }], [p.y, p.rc, p.lc, '차애', { an: p.x, name: '최애' }]].forEach(([x, r, l, nm, o]) => {
      items(r).concat(l.map((k) => k.it)).forEach((it) => {
        if (it.basis.rel) assert.ok(x.cross.includes(it.basis.rel) && it.basis.line.firm, '후보를 성립한 것처럼 읽지 않는다');
        const e = R.explain(x, it, nm, o), all = JSON.stringify(e);
        assert.ok(e.q && e.paras.length >= 2 && e.table.length && e.rows.length, all);
        assert.ok(/[?]$/.test(e.q), e.q);
        assert.ok(!/undefined|NaN|\(\)| {2}/.test(e.q + e.paras.join() + e.rows.join()), all);
        assert.ok(/경험과 다를 수 있어/.test(e.paras.join(' ')), '한계를 적는다');
      });
      if (r.distance) assert.ok(R.statement(r.distance.ref)); assert.ok(R.statement(r.entry.ref) && R.statement(r.retention.ref));
    });
    p.ct.detail.concat(R.conditions([['최애', p.x], ['차애', p.y]]), R.voids(p.x, '최애'), R.layers(p.x).flatMap((k) => k.list), R.kinds(p.x, p.y).map((k) => k.b + k.c + k.diff)).forEach((s) => assert.ok(!/undefined|NaN|null| {2}/.test(s), s));
  }
});
test('길이: 최애의 세 풀이는 너무 짧거나 길지 않고, 근거가 없으면 더 짧다', () => {
  const len = { entry: [], retention: [], none: [], distance: [] };
  for (let i = 0; i < 2000; i++) { const r = pair(any(), any()).r; items(r).forEach((it) => { const n = it.paras.join('').length; assert.ok(it.paras.length >= 1 && it.paras.length <= 7 && n >= 180 && n <= 760, it.ref + ' ' + n); len[it.topic === 'retention' && !it.basis.rel ? 'none' : it.topic].push(n); }); }
  const mid = (l) => l.sort((a, b) => a - b)[l.length >> 1];
  assert.ok(mid(len.entry) >= 250 && mid(len.entry) <= 450); assert.ok(mid(len.distance) >= 250 && mid(len.distance) <= 450); assert.ok(mid(len.retention) >= 400 && mid(len.retention) <= 700);
  assert.ok(mid(len.none) < mid(len.retention) - 150);
});
test('같은 이름의 관계라도 자리나 내 일간이 다르면 글이 달라진다', () => {
  const share = (x, y) => x.filter((s) => y.includes(s)).length;
  // 같은 묘유충. 상대의 유금이 월지일 때와 시지일 때
  const m = pair(['甲子', '丙寅', '辛卯', ''], ['丙戌', '丁酉', '癸丑', '']).r.distance, h = pair(['甲子', '丙寅', '辛卯', ''], ['丙戌', '丁丑', '癸丑', '辛酉']).r.distance;
  assert.strictEqual(R.relName(m.basis.rel), R.relName(h.basis.rel)); assert.strictEqual(share(m.paras, h.paras) < m.paras.length, true); assert.notStrictEqual(m.paras[0], h.paras[0]);
  // 같은 인축 암합, 같은 자리. 내 일간만 다를 때
  const one = pair(['丁丑', '壬寅', '辛卯', ''], ['丙戌', '丁酉', '癸丑', '']).r.retention, two = pair(['丁丑', '壬寅', '乙卯', ''], ['丙戌', '丁酉', '癸丑', '']).r.retention;
  assert.strictEqual(one.basis.rel.kind, '암합'); assert.strictEqual(two.basis.rel.kind, '암합');
  assert.notStrictEqual(one.text, two.text); assert.strictEqual(share(one.paras, two.paras), 0);
  // 무작위: 관계 이름이 같고 자리·십성이 다른 두 풀이는 문단의 절반 넘게 다르다
  const by = new Map(); let n = 0;
  for (let i = 0; i < 3000; i++) { const it = pair(any(), any()).r.distance; if (!it) continue; const k = it.basis.line.kind, prev = by.get(k); if (prev && prev.basis.p.ten !== it.basis.p.ten && prev.basis.p.seat !== it.basis.p.seat && prev.basis.a?.seat !== it.basis.a?.seat && prev.basis.group !== it.basis.group) { n++; assert.ok(share(prev.paras, it.paras) <= Math.floor(it.paras.length / 2), k); } by.set(k, it); }
  assert.ok(n > 200, String(n));
});
test('겹친 조건은 무엇을 바꿨는지 본문과 설명에 나온다', () => {
  let gm = 0, add = 0, stay = 0;
  for (let i = 0; i < 2500; i++) {
    const { an: x, r } = pair(any(), any());
    items(r).forEach((it) => {
      const t = R.explain(x, it, '최애').paras.join(' ');
      if (it.topic === 'retention' && it.basis.gm) { gm++; assert.ok(it.paras.includes(T.VOID[it.basis.p.seat]) && /공망이 풀렸다고 보지도/.test(t)); }
      (it.adds || []).forEach((a) => { add++; assert.ok(it.paras.join(' ').includes(T.ADD[a.line.family][a.seat])); });
      if (it.topic === 'distance' && it.basis.stay && it.basis.stay.line) { stay++; assert.match(t, /합을 지우지도 않았어/); }
      assert.ok(!/두 배|강도|더 강해|더 세게/.test(t + it.paras.join()), t);
    });
  }
  assert.ok(gm > 30 && add > 300 && stay > 200, [gm, add, stay].join());
});
test('같은 글자끼리의 같은 관계는 자리를 모아 한 줄로 적는다', () => {
  const x = an(['丁丑', '壬寅', '辛卯', '辛卯'], ['己丑', '乙亥', '戊午', ''], '차애'), l = R.lines(x).filter((k) => k.family === '파' && k.A.char === '卯');
  assert.strictEqual(l.length, 1); assert.strictEqual(l[0].rels.length, 2);
  assert.strictEqual(R.lineText(l[0], '차애'), '네 일지와 시지의 묘목(卯)은 각각 차애의 일지 오화(午)와 묘오파를 이뤄.');
  assert.strictEqual(R.voids(x, '차애').filter((t) => /오화/.test(t))[0].match(/묘오파/g).length, 1);
});
test('관계가 하나도 없으면 만들지 않고 십성으로만 짧게 읽는다', () => {
  const { an: x, r } = pair(['', '', '甲子', ''], ['', '', '甲子', '']);
  assert.ok(!r.entry.basis.rel && !r.retention.basis.rel); assert.strictEqual(r.distance, null);
  assert.strictEqual(r.lead.length, 2, '거리감 이야기를 지어내지 않는다'); assert.match(R.explain(x, r.retention).paras[0], /찾지 못했어/); assert.match(R.explain(x, r.entry).rows[0], /없음/);
  assert.deepStrictEqual(R.readLines(x, r).length, 0);
});
test('후보만 있는 관계는 본문의 근거로 쓰지 않고, 무엇이 모자란지 적는다', () => {
  let n = 0;
  for (let i = 0; i < 1500; i++) { const x = an(any(), any()); R.lines(x).filter((l) => !l.firm).forEach((l) => { n++; assert.match(R.candidateText(l, '최애'), /후보|완성으로 읽지 않았어/); }); }
  assert.ok(n > 500);
});
test('시각을 모르면 없다고 하지 않고 미확인으로 적는다', () => {
  const { an: x, r } = pair(['丁丑', '壬寅', '辛卯', ''], ['丙戌', '丁酉', '癸丑', '']);
  items(r).forEach((it) => assert.match(R.explain(x, it, '최애').paras.join(' '), /미확인으로 뒀어/));
  assert.match(R.conditions([['최애', x]])[0], /미확인/);
});
test('암합: 월지·일지끼리이고 충·육합이 없을 때만 기준 충족', () => {
  let firm = 0;
  for (let i = 0; i < 4000; i++) {
    const x = an(any(), any());
    x.cross.filter((r) => r.kind === '암합').forEach((r) => {
      const g = R.gradeAmhap(x, r), ids = r.members.map((m) => m.id);
      const blocked = x.cross.concat(x.natalA, x.natalP).some((y) => ['지지충', '육합'].includes(y.kind) && y.members.some((m) => ids.includes(m.id)));
      const core = r.members.every((m) => ['month', 'day'].includes(m.pos));
      assert.strictEqual(g.grade, blocked ? '보류' : core ? '기준 충족' : '후보');
      if (g.grade === '기준 충족') firm++;
    });
  }
  assert.ok(firm > 10);
});
test('공망: 내 일주로 본 상대 자리만 읽고, 상대 일주로 본 내 자리는 마음으로 옮기지 않는다', () => {
  let back = 0;
  for (let i = 0; i < 2000; i++) {
    const { an: x, r } = pair(any(), any());
    x.natalA.concat(x.natalP).filter((y) => y.family === '공망').forEach((y) => assert.notStrictEqual(y.members[1].pos, 'day'));
    items(r).forEach((it) => {
      if (it.basis.gm) assert.strictEqual(it.basis.gm.gm.fromWho, 'A');
      if (it.basis.rel && it.basis.rel.family === '공망') { const t = R.explain(x, it, '최애').paras[0]; assert.match(t, /순에 들고, 이 순에서 비는 글자는/); assert.match(t, /네 원국/); }
      if (/기준으로 공망에 들어/.test(R.explain(x, it, '최애').paras.join(' '))) { back++; assert.match(R.explain(x, it, '최애').paras.join(' '), /마음이나 네 행동으로 옮겨 읽지 않았어/); }
    });
  }
  assert.ok(back > 50);
});
test('설문 문장은 세 문장 가운데 고르게 뽑히고, 지어낸 장면은 뽑히지 않는다', () => {
  const { r } = pair(['丁卯', '丙午', '甲子', ''], ['甲戌', '丙寅', '丁亥', '辛丑']);
  const n = {}; for (let i = 0; i < 3000; i++) { const s = R.drawStatement(r, () => i / 3000); n[s.code] = (n[s.code] || 0) + 1; }
  assert.deepStrictEqual(Object.values(n), [1000, 1000, 1000]);
  assert.ok(R.drawStatement(r, () => 1));
});
test('풀이가 모두에게 같은 문장으로 나오지 않는다', () => {
  const s = new Set(); for (let i = 0; i < 500; i++) s.add(pair(any(), any()).r.headline);
  assert.ok(s.size > 100, String(s.size));
});
test('차애 비교: 같은 상황에서 내가 하는 일을 견주고, 서열·점수·관계 이름이 없다', () => {
  for (let i = 0; i < 400; i++) { const p = page(any(), any(), any()), t = p.ct.paras.concat(p.ct.more).join(' '); assert.ok(p.ct.paras.length >= 3 && !/더 잘 맞|점수|순위|undefined/.test(t) && !JARGON.test(t), t); }
  const a = ['丁丑', '壬寅', '辛卯', ''], b = ['丙戌', '丁酉', '癸丑', ''], same = page(a, b, b);
  assert.match(same.ct.paras.join(' '), /거의 같아/, '같으면 억지로 반대로 만들지 않는다');
});
