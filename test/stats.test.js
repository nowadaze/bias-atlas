'use strict';
const test = require('node:test'), assert = require('node:assert');
const S = require('../stats.js'), R = require('../reading.js'), X = require('./fixtures.js');
const V = R.VERSION;

test('인수 ①: 60/78 = 76.9%, 응답률 84/140 = 60.0%', () => {
  const p = S.publicSite({ rows: X.site(), version: V, exposed: 140 });
  assert.strictEqual(p.status, 'open');
  assert.deepStrictEqual([p.q1.agree, p.q1.valid, p.q1.rate, p.q1.unsure], [60, 78, 76.9, 6]);
  assert.deepStrictEqual(p.response, { answered: 84, exposed: 140, rate: 60 });
});
test('노출을 잴 수 없거나 응답보다 적으면 응답률은 집계 불가', () => {
  for (const e of [null, undefined, 83]) assert.strictEqual(S.publicSite({ rows: X.site(), version: V, exposed: e }).response.rate, null);
});
test('인수 ②: 문장별 12/20 = 60.0%, 모르겠어와 생략은 따로', () => {
  const rows = [];
  [['yes', 12], ['partial', 5], ['no', 3], ['unsure', 4], [null, 2]].forEach(([v, n]) => X.site([['4', n]], { q2: v, q2_shown: 1 }).forEach((r) => rows.push(Object.assign(r, { report_id: 'Q' + rows.length }))));
  const p = S.publicSite({ rows, version: V, exposed: 26 }), s = p.statements[0];
  assert.deepStrictEqual([s.yes, s.partial, s.no, s.unsure, s.skipped, s.valid, s.rate], [12, 5, 3, 4, 2, 20, 60]);
  assert.strictEqual(s.ratePartial, 25);
  assert.strictEqual(s.rateNo, 15);
  assert.strictEqual(p.q1.valid, 26, 'Q2는 전체 점수에 더하지 않는다');
});
test('인수 ③: 64/83 = 77.1%, 사이트 값은 그대로, 섞인 자료로 오르지 않음', () => {
  const good = [4, 4, 5, 5, 2].map((v, i) => X.legacy(i, { q1: String(v), review_status: 'approved' }));
  const noise = [
    X.legacy(20, { feedback_kind: 'qualitative', qualitative_code: 'positive', q1: '', review_status: 'approved' }),
    X.legacy(21, { scope: 'general', topic: 'career', q1: '5', review_status: 'approved' }),
    X.legacy(22, { consent_scope: 'internal', q1: '5', review_status: 'approved' }),
    X.legacy(23, { q1: '5', review_status: 'pending' }),
    X.legacy(24, { q1: '5', review_status: 'approved', interpretation_version: 'OLD' }),
    X.legacy(25, { q1: '5', review_status: 'approved', question_version: 'BA0' }),
    Object.assign({}, good[0]),
  ];
  const rows = X.site().concat(good, noise), c = S.combined({ rows, version: V });
  assert.deepStrictEqual([c.total.agree, c.total.valid, c.total.rate], [64, 83, 77.1]);
  assert.deepStrictEqual([c.sources.claude_legacy.agree, c.sources.claude_legacy.valid], [4, 5]);
  assert.strictEqual(S.publicSite({ rows, version: V, exposed: 140 }).q1.rate, 76.9);
});
test('통합 공개값: 한쪽이 기준에 못 미치면 빼서 알아낼 수 없게 전부 가린다', () => {
  const rows = X.site().concat([4, 4, 5, 5, 2].map((v, i) => X.legacy(i, { q1: String(v), review_status: 'approved' })));
  assert.deepStrictEqual(S.publicCombined({ rows, version: V }), { status: 'collecting', min: 20 });
  const many = X.site().concat(Array.from({ length: 20 }, (_, i) => X.legacy(i, { review_status: 'approved' })));
  assert.strictEqual(S.publicCombined({ rows: many, version: V }).status, 'open');
});
test('빈 통계, 19건, 20건 경계', () => {
  assert.strictEqual(S.publicSite({ rows: [], version: V, exposed: 9 }).status, 'empty');
  assert.strictEqual(S.publicSite({ rows: X.site([['unsure', 40]]), version: V, exposed: 40 }).status, 'empty');
  const p19 = S.publicSite({ rows: X.site([['4', 19]]), version: V, exposed: 40 });
  assert.strictEqual(p19.status, 'collecting');
  assert.ok(!JSON.stringify(p19).includes('19'), '건수가 새지 않는다');
  assert.strictEqual(S.publicSite({ rows: X.site([['4', 20]]), version: V, exposed: 40 }).status, 'open');
});
test('작은 문장 그룹은 번호만 알리고 건수를 내보내지 않는다', () => {
  const p = S.publicSite({ rows: X.site([['4', 30]], { q2: 'yes', q2_shown: 1 }).map((r, i) => (i < 11 ? Object.assign(r, { statement_id: 'R3-DI-01' }) : r)), version: V, exposed: 60 });
  p.statements.forEach((s) => assert.deepStrictEqual(Object.keys(s), ['id', 'status']));
});
test('같은 리포트는 마지막 응답 하나만 센다', () => {
  const a = X.site([['5', 1]])[0], b = Object.assign({}, a, { q1: '1', at: '2031-01-01' });
  assert.deepStrictEqual(S.latest([b, a]).map((r) => r.q1), ['1']);
});
test('관리자 거르기: 출처, 규칙(보조 태그 포함), 기간, 문장', () => {
  const rows = X.site().concat([X.legacy(1, { review_status: 'approved' })]);
  assert.strictEqual(S.admin(rows, { source: 'site' }).reports, 84);
  assert.strictEqual(S.admin(rows, { rule: 'gongmang' }).reports, 1);
  assert.strictEqual(S.admin(rows, { from: '2030-01-28', to: '2030-01-28' }).reports, 3);
  assert.strictEqual(S.admin(rows, { statement: X.ST }).reports, 84);
  assert.strictEqual(S.admin(rows).q1.valid, 79);
});
test('순위: 많은 순, 같은 수는 같은 순위, 0건은 빠짐', () => {
  assert.deepStrictEqual(S.rank([{ name: '나', n: 3 }, { name: '가', n: 3 }, { name: '다', n: 9 }, { name: '라', n: 0 }, { name: '마', n: 1 }]).map((x) => x.name + x.rank), ['다1', '가2', '나2', '마4']);
});
