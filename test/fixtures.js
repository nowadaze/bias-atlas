'use strict';
// 검사 전용으로 지어낸 응답. 실제 이용자나 상담 자료가 아니다.
const F = require('../feedback.js'), R = require('../reading.js');
const ST = 'R3-RE-35';
const N = [['1', 3], ['2', 4], ['3', 11], ['4', 34], ['5', 26], ['unsure', 6]]; // 78 + 유보 6, 노출 140
function site(list, extra) {
  const rows = [];
  (list || N).forEach(([v, n]) => { for (let i = 0; i < n; i++) rows.push(Object.assign({ report_id: 'S' + rows.length, case_id: 'S' + rows.length, source: 'site', scope: 'fandom', topic: 'retention', rule_primary: 'amhap', rule_tags: '', interpretation_version: R.VERSION, question_version: 'BA1', feedback_kind: 'comparable', qualitative_code: '', q1: v, q2: null, q2_shown: 0, statement_id: ST, consent_scope: 'aggregate', review_status: 'approved', at: '2030-01-' + String(1 + (rows.length % 28)).padStart(2, '0') + 'T00:00:00Z' }, extra)); });
  return rows;
}
const legacy = (n, over) => Object.assign({ case_id: 'TC' + n, report_id: 'TC' + n + '-R1', source: 'claude_legacy', scope: 'fandom', topic: 'retention', rule_primary: 'amhap', rule_tags: 'gongmang', interpretation_version: R.VERSION, question_version: 'BA1', feedback_kind: 'comparable', qualitative_code: '', q1: '4', q2: '', statement_id: '', consent_scope: 'aggregate', review_status: 'pending', evidence_ref: 'TX1-T' + n }, over);
const csv = (rows) => F.toCSV(rows);
module.exports = { site, legacy, csv, N, ST };
