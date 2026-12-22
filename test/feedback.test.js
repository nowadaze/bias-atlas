'use strict';
const test = require('node:test'), assert = require('node:assert');
const F = require('../feedback.js'), X = require('./fixtures.js');
const none = new Set();

test('열 순서는 17개로 고정', () => {
  assert.strictEqual(F.HEADER.join(','), 'case_id,report_id,source,scope,topic,rule_primary,rule_tags,interpretation_version,question_version,feedback_kind,qualitative_code,q1,q2,statement_id,consent_scope,review_status,evidence_ref');
  assert.strictEqual(F.toCSV([]), F.HEADER.join(',') + '\n');
});
test('BA1 문항과 보기 문구', () => {
  assert.strictEqual(F.BA1.q1, '오늘 풀이가 내 덕질 경험과 얼마나 맞았어?');
  assert.deepStrictEqual(F.BA1.q1opts.map((o) => o[1]), ['전혀 안 맞아', '별로 안 맞아', '반반이야', '꽤 맞아', '정말 잘 맞아']);
  assert.strictEqual(F.BA1.q2, '이 문장은 어때?');
  assert.deepStrictEqual(F.BA1.q2opts.map((o) => o[1]), ['맞아', '일부만 맞아', '달라', '모르겠어']);
});
test('반입은 무조건 pending으로 시작한다', () => {
  const p = F.plan(X.csv([X.legacy(1, { review_status: 'approved' })]), [], none);
  assert.strictEqual(p.add[0].review_status, 'pending');
});
test('다시 올려도 늘지 않고, 내용이 다르면 보류한다', () => {
  const first = F.plan(X.csv([X.legacy(1), X.legacy(2)]), [], none);
  const again = F.plan(X.csv([X.legacy(1), X.legacy(2, { q1: '5' })]), first.add, none);
  assert.deepStrictEqual([again.add.length, again.duplicate.length, again.held.length], [0, 1, 1]);
  const inFile = F.plan(X.csv([X.legacy(1), X.legacy(1)]), [], none);
  assert.deepStrictEqual([inFile.add.length, inFile.duplicate.length], [1, 1]);
});
test('동의 불명은 보류, 철회는 제거 목록, 철회된 번호는 다시 못 들어온다', () => {
  const p = F.plan(X.csv([X.legacy(1, { consent_scope: 'unknown' }), X.legacy(2, { consent_scope: '' }), X.legacy(3, { consent_scope: 'withdrawn' }), X.legacy(4)]), [], new Set(['TC4-R1']));
  assert.deepStrictEqual([p.add.length, p.held.length, p.withdraw.length, p.excluded.length], [0, 2, 1, 1]);
});
test('사이트 출처라고 적힌 행은 받지 않는다', () => {
  assert.match(F.plan(X.csv([X.legacy(1, { source: 'site' })]), [], none).excluded[0].why, /서버/);
});
test('자유 반응을 점수로 바꿔 넣은 행은 제외한다', () => {
  const p = F.plan(X.csv([X.legacy(1, { feedback_kind: 'qualitative', qualitative_code: 'positive', q1: '5' }), X.legacy(2, { q1: '6' }), X.legacy(3, { q2: 'yes' }), X.legacy(4, { question_version: 'BA0' })]), [], none);
  assert.strictEqual(p.excluded.length, 4);
});
test('제외 사유에 원래 값을 되비추지 않는다', () => {
  const p = F.plan(X.csv([X.legacy(1, { case_id: '홍길동 19991231' })]), [], none);
  assert.ok(!JSON.stringify(p).includes('홍길동') && !JSON.stringify(p).includes('19991231'));
});
test('헤더가 다르거나, 따옴표가 안 닫혔거나, 비어 있으면 통째로 멈춘다', () => {
  assert.ok(F.plan('a,b\n1,2', [], none).fatal);
  assert.ok(F.plan(F.HEADER.join(',') + '\n"x', [], none).fatal);
  assert.ok(F.plan('', [], none).fatal);
  assert.ok(F.plan(F.HEADER.join(','), [], none).fatal);
});
test('BOM, CRLF, 따옴표가 있는 CSV를 읽는다', () => {
  const t = '\uFEFF' + X.csv([X.legacy(1)]).replace(/\n/g, '\r\n').replace('TC1,', '"TC1",');
  assert.strictEqual(F.plan(t, [], none).add.length, 1);
});
test('수식으로 읽히는 글자를 막는다', () => {
  assert.match(F.toCSV([X.legacy(1, { case_id: '=1+1' })]), /'=1\+1/);
});
test('검수 경고: 중복 의심과 반응 연결', () => {
  const f = F.flags([X.legacy(1, { case_id: 'A', evidence_ref: 'D1-T2-F9' }), X.legacy(2, { case_id: 'A', evidence_ref: 'D1-T5' })]);
  assert.strictEqual(f['TC1-R1'].length, 2);
});
