// node --test test/engine.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../engine.js');

const chart = (id, cols) => {
  const r = E.buildChart(id, id, cols);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r.chart;
};
const NAMES = { A: '나', P: '상대' };

test('① 甲子 일주 → 甲子순, 戌·亥 순공', () => {
  const g = E.sunGong({ s: 0, b: 0 });
  assert.equal(g.sun, '甲子순');
  assert.deepEqual(g.empty, ['戌', '亥']);
});

test('① 60갑자 전체: 일주 기준으로 자기 일지가 공망이 되는 경우 없음', () => {
  let count = 0;
  E.GAPJA.forEach((g) => {
    const sg = E.sunGong({ s: g.s, b: g.b });
    assert.ok(!sg.empty.includes(E.BRANCHES[g.b]), g.name + ' 자기 일지가 공망');
    assert.equal(sg.empty.length, 2);
    // 원국 공망 계산에서도 일지 자리는 검사 대상에서 빠진다
    const c = chart('A', ['', '', g.name, '']);
    const gm = E.gongmang(c, 'A', c, 'A', 'day');
    assert.ok(!gm.seats.some((s) => s.pos === 'day'));
    count++;
  });
  assert.equal(count, 60);
});

test('② A 일주 甲子·월지 午, B 일지 亥: A→B 공망과 午亥 암합(丁壬)이 같은 B 지지에 연결, 역방향은 별도', () => {
  const A = chart('A', ['丁卯', '丙午', '甲子', '미상']);
  const B = chart('P', ['甲戌', '丙寅', '丁亥', '辛丑']);
  const an = E.analyze(A, B);
  const gmAB = an.cross.filter((r) => r.family === '공망' && r.gm.fromWho === 'A');
  const hitDay = gmAB.find((r) => r.members[1].id === 'P-day-B');
  assert.ok(hitDay, 'A→B 공망이 B 일지 亥에 걸려야 함');
  assert.equal(hitDay.members[1].char, '亥');
  assert.equal(hitDay.gm.basis, 'day');
  const am = an.cross.find((r) => r.kind === '암합' && r.members.some((m) => m.id === 'A-month-B') && r.members.some((m) => m.id === 'P-day-B'));
  assert.ok(am, '午亥 암합 존재');
  assert.deepEqual(am.stems.slice().sort(), ['丁', '壬'].sort());
  const ov = an.overlaps.find((o) => o.nodeId === 'P-day-B');
  assert.ok(ov && ov.rels.includes(am), '같은 B 지지(亥)에서 공망과 암합 겹침');
  // 역방향: B 일주 丁亥 → 甲申순 → 午·未. 별도 계산.
  assert.equal(an.gm.PtoA.sun, '甲申순');
  assert.deepEqual(an.gm.PtoA.empty, ['午', '未']);
  assert.notDeepEqual(an.gm.PtoA.empty, an.gm.AtoP.empty);
  const ba = an.cross.filter((r) => r.family === '공망' && r.gm.fromWho === 'P');
  assert.deepEqual(ba.map((r) => r.members[1].id), ['A-month-B']);
  // 시주 미상은 미확인
  assert.equal(an.gm.PtoA.seats.find((s) => s.pos === 'hour').status, 'unknown');
});

test('③ 같은 丁: 甲 일간에 상관, 乙 일간에 식신', () => {
  assert.equal(E.tenGod('甲', '丁').k, '상관');
  assert.equal(E.tenGod('乙', '丁').k, '식신');
  assert.equal(E.tenGod('甲', '庚').k, '편관');
  assert.equal(E.tenGod('甲', '辛').k, '정관');
  assert.equal(E.tenGod('甲', '癸').k, '정인');
  assert.equal(E.tenGod('丙', '丙').k, '비견');
  assert.equal(E.tenGod('丙', '丁').k, '겁재');
});

test('④ A 원국 子午충은 A–B 교차 결과에 섞이지 않음', () => {
  const A = chart('A', ['丁卯', '丙午', '甲子', '']);
  const B = chart('P', ['甲戌', '丙寅', '丁亥', '辛丑']);
  const an = E.analyze(A, B);
  const natalChung = an.natalA.find((r) => r.kind === '지지충' && r.members.map((m) => m.char).sort().join('') === ['午', '子'].sort().join(''));
  assert.ok(natalChung, 'A 원국에 子午충 있음');
  assert.ok(natalChung.members.every((m) => m.who === 'A'));
  an.cross.filter((r) => r.family !== '공망').forEach((r) => {
    assert.ok(r.members.some((m) => m.who === 'A') && r.members.some((m) => m.who === 'P'), r.id + ' 교차 관계는 양쪽 글자를 모두 가져야 함');
  });
  assert.ok(!an.cross.some((r) => r.id === natalChung.id));
  assert.ok(!an.cross.some((r) => r.kind === '지지충' && r.members.every((m) => m.who === 'A')));
});

test('④ 寅巳 두 글자만 있으면 寅巳申 삼형 완성으로 표시하지 않음', () => {
  const C = chart('A', ['甲寅', '辛巳', '甲子', '丙子']);
  const rels = E.natalRelations(C, 'A');
  assert.ok(!rels.some((r) => r.kind === '삼형' && r.status === '완성'));
  const part = rels.find((r) => r.kind === '삼형 부분');
  assert.ok(part && part.status === '후보' && part.completion === '미완성');
  assert.deepEqual(part.missing, ['申']);
  // 같은 쌍 寅巳 의 해(害)는 따로 남는다
  assert.ok(rels.some((r) => r.kind === '해' && r.members.map((m) => m.char).sort().join('') === ['寅', '巳'].sort().join('')));
  // 시주 미상이면 완성 여부 미확인
  const C2 = chart('A', ['甲寅', '辛巳', '甲子', '미상']);
  const p2 = E.natalRelations(C2, 'A').find((r) => r.kind === '삼형 부분');
  assert.equal(p2.completion, '미확인');
});

test('④ 寅巳申 세 글자가 모두 있으면 완성, 교차는 양쪽이 합쳐야만 완성', () => {
  const full = E.natalRelations(chart('A', ['甲寅', '辛巳', '庚申', '']), 'A');
  assert.ok(full.some((r) => r.kind === '삼형' && r.status === '완성'));
  const A = chart('A', ['甲寅', '辛巳', '甲子', '丙子']);
  const P = chart('P', ['庚申', '庚辰', '甲子', '丙子']);
  const an = E.analyze(A, P);
  const x = an.cross.find((r) => r.kind === '삼형' && r.status === '완성');
  assert.ok(x && x.crossComplete);
  assert.ok(!an.natalA.some((r) => r.kind === '삼형' && r.status === '완성'));
});

test('④ 시주 미상으로 없는 정보 생성 금지', () => {
  const A = chart('A', ['丁卯', '丙午', '甲子', '미상']);
  const B = chart('P', ['甲戌', '丙寅', '丁亥', '']);
  const an = E.analyze(A, B);
  const all = an.natalA.concat(an.natalP, an.cross);
  assert.ok(!all.some((r) => r.members.some((m) => m.pos === 'hour')), '미상 시주가 관계에 등장하면 안 됨');
  assert.ok(an.nodes.A.filter((n) => n.pos === 'hour').every((n) => !n.known && !n.char));
  assert.equal(an.gm.AtoP.seats.find((s) => s.pos === 'hour').status, 'unknown');
  const ch = E.gmChain(an.gm.AtoP, NAMES);
  assert.match(ch.steps[3].v, /미확인/);
});

test('한 쌍에 여러 관계가 겹치면 각각 남김: 巳申 = 육합 + 파 + 삼형 후보', () => {
  const rels = E.natalRelations(chart('A', ['乙酉', '己卯', '己巳', '壬申']), 'A');
  const ks = rels.filter((r) => r.members.length === 2 && r.members.map((m) => m.char).sort().join('') === ['巳', '申'].sort().join('')).map((r) => r.kind).sort();
  assert.deepEqual(ks, ['파', '삼형 부분', '육합'].sort());
  // 寅亥: 육합과 파가 서로 지우지 않음
  const r2 = E.natalRelations(chart('A', ['甲戌', '丙寅', '丁亥', '辛丑']), 'A');
  const k2 = r2.filter((r) => r.members.map((m) => m.char).sort().join('') === ['寅', '亥'].sort().join('')).map((r) => r.kind).sort();
  assert.deepEqual(k2, ['육합', '파'].sort());
});

test('암합: 지지 간은 검토 목록 3쌍만 확정, 천간↔지장간은 후보', () => {
  // 子巳(癸戊)는 목록 밖 → 확정 안 함
  const r = E.natalRelations(chart('A', ['甲子', '辛巳', '甲子', '']), 'A');
  assert.ok(!r.some((x) => x.family === '암합'));
  const an = E.analyze(chart('A', ['丁卯', '丙午', '甲子', '']), chart('P', ['甲戌', '丙寅', '丁亥', '辛丑']));
  an.cross.filter((x) => x.kind === '천간-지장간').forEach((x) => assert.equal(x.status, '후보'));
  an.cross.filter((x) => x.kind === '암합').forEach((x) => {
    const pair = x.members.map((m) => m.char).sort().join('');
    assert.ok(['寅丑', '卯申', '午亥'].map((p) => p.split('').sort().join('')).includes(pair));
  });
});

test('암합 없는 결과', () => {
  const an = E.analyze(chart('A', ['', '', '甲子', '']), chart('P', ['', '', '甲子', '']));
  assert.equal(an.cross.filter((r) => r.family === '암합').length, 0);
});

test('회귀①: 일주 기준 공망 문장에 다른 기준이 섞이지 않음', () => {
  const A = chart('A', ['丁卯', '丙午', '甲子', '']);
  const B = chart('P', ['甲戌', '丙寅', '丁亥', '辛丑']);
  const an = E.analyze(A, B);
  const dayTexts = [];
  ['natalA', 'natalP', 'AtoP', 'PtoA'].forEach((k) => {
    const c = E.gmChain(an.gm[k], NAMES);
    dayTexts.push(c.title, c.verdict, ...c.steps.map((s) => s.k + s.v));
  });
  an.cross.concat(an.natalA, an.natalP).filter((r) => r.family === '공망').forEach((r) => {
    const ex = E.explainRelation(r, an, NAMES);
    dayTexts.push(ex.verdict.title, ...ex.verdict.chain.steps.map((s) => s.v), ...ex.gmOverlap, ...ex.limits.filter((l) => !l.includes('별도 보기')));
  });
  dayTexts.forEach((t) => assert.ok(!/연주 기준/.test(t), '일주 기준 문단에 연주 기준이 섞임: ' + t));
  assert.ok(dayTexts.filter((t) => /기준/.test(t)).every((t) => !/연주/.test(t)));
  const yearTexts = [];
  ['natalA', 'AtoP', 'PtoA'].forEach((k) => {
    const c = E.gmChain(an.gmYear[k], NAMES);
    yearTexts.push(c.title, c.verdict);
  });
  yearTexts.forEach((t) => assert.ok(!/일주 기준/.test(t), '연주 별도 보기에 일주 기준이 섞임: ' + t));
});

test('회귀②: 겉글자에 없는 오행을 지장간에도 없다고 쓰지 않음 (무작위 2000개 명식)', () => {
  // 고정 사례: 丁卯 丙午 甲子 미상 → 土는 午의 중기 己로만 존재
  const A = chart('A', ['丁卯', '丙午', '甲子', '']);
  const p = E.elementProfile(A);
  const earth = E.elementStatement(p, '土');
  assert.match(earth, /지장간에는 있음/);
  assert.match(earth, /午\(오\)의 중기 己\(기\)/);
  const metal = E.elementStatement(p, '金');
  assert.match(metal, /확정하지 않음/);
  // 무작위
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let i = 0; i < 2000; i++) {
    const cols = [0, 1, 2, 3].map((k) => (k !== 2 && rnd() < 0.2 ? '' : E.GAPJA[Math.floor(rnd() * 60)].name));
    const c = chart('A', cols);
    const pr = E.elementProfile(c);
    E.ELS.forEach((el) => {
      const st = E.elementStatement(pr, el);
      if (pr[el].hidden.length > 0) assert.ok(!/지장간[에]?[도]? ?없|지장간표 모두에 없/.test(st), cols.join(' ') + ' ' + el + ': ' + st);
      if (pr.unknown.length > 0) assert.ok(!/모두에 없음/.test(st));
    });
  }
});

test('입력: 한글·한자 소화, 60갑자 외 조합 오류, 미상, 붙여넣기 순서', () => {
  assert.equal(E.parsePillar('갑자').idx, 0);
  assert.equal(E.parsePillar('甲子').idx, 0);
  assert.equal(E.parsePillar('신유').s, 7); // 첫 글자 신=辛
  assert.equal(E.parsePillar('경신').b, 8); // 둘째 글자 신=申
  assert.ok(E.parsePillar('미상').unknown);
  const bad = E.parsePillar('甲丑');
  assert.equal(bad.ok, false);
  assert.match(bad.error, /60갑자에 없는 조합/);
  assert.equal(E.parsePillar('가나').ok, false);
  const p = E.parsePaste('丁卯 丙午 甲子 미상');
  assert.deepEqual(p.cols, ['丁卯', '丙午', '甲子', '미상']);
  assert.deepEqual(E.parsePaste('정묘병오갑자경오').cols, ['정묘', '병오', '갑자', '경오']);
  assert.equal(E.parsePaste('丁卯 丙午 甲子').ok, false);
  const noDay = E.buildChart('A', '나', ['丁卯', '丙午', '', '']);
  assert.equal(noDay.ok, false);
  assert.match(noDay.errors.day, /일주는 필수/);
  assert.ok(E.buildChart('C', '차애', ['', '', '', ''], { required: false }).empty);
});

test('예제 요약은 계산 결과에서만 나옴', () => {
  const A = chart('A', ['丁卯', '丙午', '甲子', '']);
  const B = chart('P', ['甲戌', '丙寅', '丁亥', '辛丑']);
  const C = chart('P', ['乙酉', '己卯', '己巳', '壬申']);
  const aB = E.analyze(A, B), aC = E.analyze(A, C);
  assert.equal(aB.signals.tagKey, 'ovam');
  assert.equal(aC.signals.tagKey, 'day');
  assert.equal(aC.overlaps.length, 0);
  const s = E.summary(aB, aC, { Brole: '최애', Crole: '차애' });
  assert.match(s.line, /최애는 .*, 차애는 /);
  const ct = E.sameKindContrast(aB, aC, { A: '나', B: '최애', C: '차애' });
  const am = ct.find((x) => x.kind === '암합');
  assert.ok(am && /최애 쪽은 공망이 걸린 지지와 겹치고/.test(am.diff));
});
