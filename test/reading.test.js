'use strict';
const test = require('node:test'), assert = require('node:assert');
const E = require('../engine.js'), R = require('../reading.js');
const chart = (id, c) => { const r = E.buildChart(id, id, c); assert.ok(r.ok, JSON.stringify(r)); return r.chart; };
const pair = (a, b) => { const an = E.analyze(chart('A', a), chart('P', b), { A: '나', P: '최애' }); return { an, r: R.readPair(an) }; };
const rnd = (() => { let s = 7; return (n) => (s = (s * 16807) % 2147483647) % n; })();
const any = () => { const c = [0, 1, 2, 3].map(() => E.pillarName(E.GAPJA[rnd(60)])); if (rnd(2)) c[3] = ''; return c; };

test('문장 번호는 겹치지 않고 주제·규칙이 정해져 있다', () => {
  const l = Object.values(R.STATEMENTS);
  assert.strictEqual(new Set(l.map((s) => s.code)).size, l.length);
  assert.strictEqual(new Set(l.map((s) => s.text)).size, l.length, '같은 문장이 두 번호를 갖지 않는다');
  l.forEach((s) => { assert.ok(R.TOPICS[s.topic] && R.RULE_K[s.rule] && s.why, s.code); if (s.topic === 'retention') assert.ok(s.scene, s.code); });
  assert.strictEqual(R.statement('__proto__'), null);
});
test('설문 문장에는 상대의 속마음, 예언, 점수가 없다', () => {
  Object.values(R.STATEMENTS).forEach((s) => assert.ok(!/운명|전생|확률|퍼센트|너를 좋아|그 사람도 널|될 거야|하게 될|완벽/.test(s.text + s.why + (s.scene || '')), s.code));
});
test('관계가 없으면 없다고 하고 십성으로만 읽는다', () => {
  const { an, r } = pair(['', '', '甲子', ''], ['', '', '甲子', '']);
  assert.strictEqual(r.entry.basis.rel, undefined);
  assert.strictEqual(r.distance, null);
  assert.match(R.explain(an, r.entry).rule[0], /확인되지 않았어/);
});
test('무작위 3,000쌍: 근거로 든 관계가 실제 계산에 있고, 문장마다 다섯 단계가 채워진다', () => {
  for (let i = 0; i < 3000; i++) {
    const { an, r } = pair(any(), any());
    ['entry', 'retention', 'distance'].forEach((k) => {
      const it = r[k]; if (!it) return assert.strictEqual(k, 'distance');
      assert.strictEqual(it.topic, k);
      if (it.basis.rel) assert.ok(an.cross.includes(it.basis.rel));
      const x = R.explain(an, it);
      assert.ok(x.cells.length >= 1 && x.rule.length && x.counter.length && x.fan);
      const all = JSON.stringify([x.rule, x.counter, r.natal.A.lines, r.headline]);
      assert.ok(!/undefined|null|\(\)|NaN/.test(all), all);
    });
  }
});
test('암합: 월지·일지끼리이고 충·육합이 없을 때만 기준 충족', () => {
  let firm = 0;
  for (let i = 0; i < 4000; i++) {
    const { an } = pair(any(), any());
    an.cross.filter((r) => r.kind === '암합').forEach((r) => {
      const g = R.gradeAmhap(an, r), ids = r.members.map((m) => m.id);
      const blocked = an.cross.concat(an.natalA, an.natalP).some((x) => ['지지충', '육합'].includes(x.kind) && x.members.some((m) => ids.includes(m.id)));
      const core = r.members.every((m) => ['month', 'day'].includes(m.pos));
      assert.strictEqual(g.grade, blocked ? '보류' : core ? '기준 충족' : '후보');
      if (g.grade === '기준 충족') firm++;
    });
  }
  assert.ok(firm > 10);
});
test('공망은 자기 일지를 공망으로 치지 않고, 내 원국과 상대 자리를 나눠 적는다', () => {
  for (let i = 0; i < 1500; i++) {
    const { an, r } = pair(any(), any());
    an.natalA.concat(an.natalP).filter((x) => x.family === '공망').forEach((x) => assert.notStrictEqual(x.members[1].pos, 'day'));
    if (r.distance && r.distance.rule === 'gongmang') assert.match(R.explain(an, r.distance).rule.join(), /따로 세는 자리/);
  }
});
test('설문 문장은 세 문장 가운데 고르게 뽑히고, 상상한 장면은 뽑히지 않는다', () => {
  const { r } = pair(['丁卯', '丙午', '甲子', ''], ['甲戌', '丙寅', '丁亥', '辛丑']);
  const n = {}; for (let i = 0; i < 3000; i++) { const s = R.drawStatement(r, () => i / 3000); n[s.code] = (n[s.code] || 0) + 1; }
  assert.deepStrictEqual(Object.values(n), [1000, 1000, 1000]);
  assert.ok(R.drawStatement(r, () => 1));
});
test('풀이가 모두에게 같은 문장으로 나오지 않는다', () => {
  const s = new Set(); for (let i = 0; i < 500; i++) s.add(pair(any(), any()).r.headline);
  assert.ok(s.size > 100, String(s.size));
});
test('차애 비교에 서열이나 점수가 없다', () => {
  for (let i = 0; i < 300; i++) { const a = any(); const t = R.contrast(pair(a, any()).r, pair(a, any()).r).join(' '); assert.ok(t && !/더 잘|점수|순위|이겨|undefined/.test(t), t); }
});
