'use strict';
const test = require('node:test'), assert = require('node:assert');
const C = require('../calendar.js');
const p = (o) => C.toPillars(Object.assign({ kind: 'solar', time: null, city: '서울' }, o));
test('기준값: 일주, 입춘 경계, 시각 미상', () => {
  assert.strictEqual(p({ y: 2000, m: 1, d: 1 }).cols[2], '戊午');
  const a = p({ y: 2000, m: 2, d: 4, time: '20:00' }), b = p({ y: 2000, m: 2, d: 4, time: '23:00' });
  assert.strictEqual(a.cols[0], '己卯'); assert.strictEqual(b.cols[0], '庚辰');
  const u = p({ y: 2000, m: 2, d: 4 });
  assert.deepStrictEqual([u.cols[0], u.cols[1], u.cols[3]], ['', '', '']);
  assert.ok(u.notes.length);
});
test('음력과 윤달', () => {
  assert.strictEqual(p({ kind: 'lunar', y: 2020, m: 4, d: 1 }).ok, true);
  assert.strictEqual(C.leapMonthOf(2020), 4);
  assert.strictEqual(p({ kind: 'leap', y: 2020, m: 4, d: 1 }).ok, true);
  assert.strictEqual(p({ kind: 'leap', y: 2020, m: 5, d: 1 }).ok, false);
  assert.notStrictEqual(p({ kind: 'lunar', y: 2020, m: 4, d: 1 }).cols[2], p({ kind: 'leap', y: 2020, m: 4, d: 1 }).cols[2]);
});
test('잘못된 날짜는 어느 칸인지 알려 준다', () => {
  assert.strictEqual(p({ y: 2001, m: 13, d: 1 }).field, 'm');
  assert.strictEqual(p({ y: 2001, m: 2, d: 29 }).field, 'd');
  assert.strictEqual(p({ y: 1700, m: 2, d: 2 }).field, 'y');
  assert.strictEqual(p({ y: 2001, m: 2, d: 2, time: '25:00' }).field, 'time');
});
test('서머타임으로 없던 시각은 받지 않는다', () => {
  assert.strictEqual(p({ y: 1987, m: 5, d: 10, time: '02:30' }).ok, false);
});
