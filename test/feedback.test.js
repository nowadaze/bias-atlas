// node --test test/feedback.test.js  — 모든 행은 지어낸 코드다. 실제 상담 자료를 넣지 않는다.
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../engine.js');
const F = require('../feedback.js');

const base = { case_id: 'ZZ01', report_id: 'ZZ01-R01', source: 'claude_legacy', scope: 'general', topic: 'other', rule_primary: 'hap', rule_tags: 'chung|pa', interpretation_version: 'unknown', question_version: 'unknown', feedback_kind: 'report_only', qualitative_code: '', q1: '', q2: '', statement_id: '', consent_scope: 'aggregate', review_status: 'pending', evidence_ref: 'X01-T002' };
const row = (o) => Object.assign({}, base, o);
const ba1 = (o) => row(Object.assign({ source: 'app', scope: 'fandom', topic: 'retention', question_version: 'BA1', feedback_kind: 'comparable', q1: '4', review_status: 'approved' }, o));
const cols = (r) => F.checkRow(r).map((b) => b.col);
const an = (a, b) => {
  const A = E.buildChart('A', '나', a), P = E.buildChart('P', '상대', b);
  return E.analyze(A.chart, P.chart, { A: '나', P: '상대' });
};

test('헤더는 정해진 17개 열과 순서', () => {
  assert.equal(F.HEADER.join(','), 'case_id,report_id,source,scope,topic,rule_primary,rule_tags,interpretation_version,question_version,feedback_kind,qualitative_code,q1,q2,statement_id,consent_scope,review_status,evidence_ref');
});

test('BA1 문항과 척도 고정', () => {
  assert.equal(F.BA1.q1, '오늘 풀이가 내 덕질 경험과 얼마나 맞았어?');
  assert.equal(F.BA1.q2, '이 문장은 어때?');
  assert.deepEqual(F.BA1.q1opts.map((o) => o[0]), ['1', '2', '3', '4', '5', 'unsure']);
  assert.deepEqual(F.BA1.q2opts.map((o) => o[0]), ['yes', 'partial', 'no', 'unsure']);
});

test('행 검사: 코드·공란 규칙', () => {
  assert.deepEqual(cols(base), []);
  assert.deepEqual(cols(row({ rule_primary: 'magic' })), ['rule_primary']);
  assert.deepEqual(cols(row({ rule_tags: 'hap|chung' })), ['rule_tags']);
  assert.deepEqual(cols(row({ topic: 'constructor' })), ['topic']);
  assert.deepEqual(cols(row({ consent_scope: '' })), ['consent_scope']);
  assert.deepEqual(cols(row({ q1: '5' })), ['q1']);
  assert.deepEqual(cols(row({ feedback_kind: 'qualitative' })), ['qualitative_code']);
  assert.deepEqual(cols(row({ report_id: 'YY09-R01' })), ['report_id']);
  assert.deepEqual(cols(row({ evidence_ref: '상담 원문' })), ['evidence_ref']);
});

test('BA1이 아니면 직접 응답으로 받지 않고, q2에는 문장 코드가 있어야 한다', () => {
  assert.deepEqual(cols(ba1({})), []);
  assert.deepEqual(cols(ba1({ question_version: 'unknown' })), ['question_version']);
  assert.deepEqual(cols(ba1({ q1: '별 다섯' })), ['q1']);
  assert.deepEqual(cols(ba1({ q2: 'yes' })), ['statement_id']);
  assert.deepEqual(cols(ba1({ q1: '' })), ['q1']);
});

test('CSV: 따옴표·쉼표·BOM·CRLF 왕복', () => {
  const p = F.parseCSV('\uFEFFa,"b,""c"""\r\n1,2\r\n');
  assert.deepEqual(p.rows, [['a', 'b,"c"'], ['1', '2']]);
  const out = F.importText(F.toCSV([base]).replace(/\n/g, '\r\n'), []);
  assert.deepEqual(out.added, [base]);
  assert.ok(F.importText('"열림', []).fatal);
  assert.ok(F.importText('a,b,c\n1,2,3', []).fatal);
  assert.ok(F.importText(F.toCSV([]), []).fatal);
});

test('가져오기: 여러 응답 이어 붙이기, 중복, 동의 누락, 상태 초기화', () => {
  const t = F.toCSV([base]) + F.toCSV([row({ report_id: 'ZZ01-R02', review_status: 'approved' })]) + F.toCSV([base, row({ report_id: 'ZZ01-R01', topic: 'career' }), row({ report_id: 'ZZ01-R03', consent_scope: '' })]);
  const o = F.importText(t, []);
  assert.deepEqual(o.added.map((r) => r.report_id), ['ZZ01-R01', 'ZZ01-R02']);
  assert.deepEqual(o.rejected.map((x) => x.kind), ['dup', 'dup', 'consent']);
  assert.notEqual(o.rejected[0].items[0].why, o.rejected[1].items[0].why);
  assert.equal(o.reset, 1);
  assert.ok(o.added.every((r) => r.review_status === 'pending'));
  assert.equal(F.importText(t, [], { keepStatus: true }).added[1].review_status, 'approved');
  assert.equal(F.importText(F.toCSV([base]), o.added).added.length, 0);
});

test('거절 사유에 원래 셀 값을 되비추지 않는다', () => {
  const o = F.importText(F.toCSV([row({ case_id: '홍길동', report_id: '홍길동-1', evidence_ref: '비밀 사연' })]), []);
  assert.equal(o.added.length, 0);
  assert.ok(!/홍길동|비밀/.test(JSON.stringify(o.rejected)));
});

test('검수 경고: 같은 대화·주제·근거 중복, 사이에 다른 풀이가 낀 반응', () => {
  const f = F.flags([
    row({ evidence_ref: 'X01-T002' }),
    row({ report_id: 'ZZ01-R02', evidence_ref: 'X01-T005-F020', feedback_kind: 'qualitative', qualitative_code: 'unclear' }),
    row({ report_id: 'ZZ01-R03', evidence_ref: 'X01-T010', topic: 'career' }),
    row({ case_id: 'ZZ02', report_id: 'ZZ02-R01', evidence_ref: 'X02-T002' }),
  ]);
  assert.deepEqual(f['ZZ01-R01'].map((x) => x.code), ['dup']);
  assert.deepEqual(f['ZZ01-R02'].map((x) => x.code), ['dup', 'attr']);
  assert.ok(!f['ZZ01-R03'] && !f['ZZ02-R01']);
});

test('집계: 승인·통계 동의·덕질·BA1만, 사람이 적으면 비율을 내지 않는다', () => {
  const many = (n) => Array.from({ length: n }, (_, i) => ba1({ case_id: 'P' + i, report_id: 'P' + i + '-R01' }));
  const noise = [
    ba1({ case_id: 'N1', report_id: 'N1-R01', review_status: 'pending' }),
    ba1({ case_id: 'N2', report_id: 'N2-R01', consent_scope: 'internal' }),
    ba1({ case_id: 'N3', report_id: 'N3-R01', scope: 'general' }),
    row({ case_id: 'N4', report_id: 'N4-R01', feedback_kind: 'qualitative', qualitative_code: 'positive', review_status: 'approved' }),
  ];
  const a = F.stats(many(9).concat(noise));
  assert.equal(a.q1.n, 9);
  assert.equal(a.q1.showRate, false);
  assert.deepEqual(a.qualitative, { positive: 1 });
  assert.equal(F.stats(many(10)).q1.showRate, true);
  // 한 사람이 열 번 답해도 열 명이 아니다
  assert.equal(F.stats(Array.from({ length: 10 }, (_, i) => ba1({ report_id: 'ZZ01-R' + i }))).q1.showRate, false);
});

test('앱 응답 행: 규칙에 맞고, 가명·명식이 들어가지 않는다', () => {
  let n = 0;
  E.GAPJA.forEach((g, i) => {
    const h = E.GAPJA[(i * 7 + 13) % 60], m = E.GAPJA[(i * 11 + 5) % 60];
    const anB = an(['', m.name, g.name, ''], [m.name, '', h.name, '']);
    const r = F.buildResponse(E, { anB, anC: null, names: { A: '비밀가명', B: '비밀최애' } }, { caseId: F.newCaseId(Math.random), n: 1, q1: '3', q2: 'partial', consent: 'internal' });
    assert.deepEqual(F.checkRow(r), []);
    assert.equal(r.review_status, 'pending');
    assert.ok(/^[\x20-\x7e]*$/.test(Object.values(r).join('')), '코드 외 글자가 섞임');
    assert.equal(F.statementText(E, r.statement_id), '최애는 ' + anB.signals.tag + '.');
    n++;
  });
  assert.equal(n, 60);
});

test('주 근거는 계산 결과의 요약 문장에서 정해지고 답과 무관하다', () => {
  const anB = an(['丁卯', '丙午', '甲子', '미상'], ['甲戌', '丙寅', '丁亥', '辛丑']);
  const mk = (q1) => F.buildResponse(E, { anB, anC: null }, { caseId: 'BAXXXXXXXX', n: 1, q1, q2: '', consent: 'aggregate' });
  assert.equal(anB.signals.tagKey, 'ovam');
  assert.equal(mk('1').rule_primary, 'gongmang');
  assert.ok(mk('1').rule_tags.split('|').includes('amhap'));
  assert.equal(mk('5').rule_tags, mk('1').rule_tags);
  assert.equal(mk('5').statement_id, '');
});
