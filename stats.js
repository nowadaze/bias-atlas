/* 빠순사주 / BIAS ATLAS — 설문 통계 (서버와 화면이 함께 쓰는 순수 함수)
 * 집계 단위는 리포트 하나. 분자와 분모를 먼저 더한 뒤 한 번만 반올림한다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BiasStats = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const MIN = 20;
  const FAN = ['entry', 'retention', 'contrast', 'distance'];
  const rate = (n, d) => (d ? Math.round((n * 1000) / d) / 10 : null);
  const SCORE = ['1', '2', '3', '4', '5'];

  function q1(rows) {
    const dist = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let unsure = 0;
    rows.forEach((r) => { if (SCORE.includes(r.q1)) dist[r.q1]++; else if (r.q1 === 'unsure') unsure++; });
    const valid = SCORE.reduce((s, k) => s + dist[k], 0), agree = dist[4] + dist[5];
    return { agree, valid, rate: rate(agree, valid), unsure, answered: valid + unsure, dist };
  }
  function q2(rows) {
    const c = { yes: 0, partial: 0, no: 0, unsure: 0, skipped: 0 };
    rows.forEach((r) => { if (r.q2) c[r.q2]++; else if (r.q2_shown) c.skipped++; });
    const valid = c.yes + c.partial + c.no;
    return Object.assign(c, { valid, rate: rate(c.yes, valid), ratePartial: rate(c.partial, valid), rateNo: rate(c.no, valid) });
  }
  /** 같은 리포트가 겹치면 가장 나중의 응답 하나만 남긴다 */
  function latest(rows) {
    const m = new Map();
    rows.forEach((r) => { const o = m.get(r.report_id); if (!o || String(r.at || '') >= String(o.at || '')) m.set(r.report_id, r); });
    return Array.from(m.values());
  }
  const base = (r, version) => r.consent_scope === 'aggregate' && r.review_status === 'approved' && r.question_version === 'BA1' && r.interpretation_version === version && (r.q1 || r.q2);
  const siteRows = (rows, version) => latest(rows.filter((r) => r.source === 'site' && base(r, version)));
  const legacyRows = (rows, version) => latest(rows.filter((r) => r.source === 'claude_legacy' && r.feedback_kind === 'comparable' && r.scope === 'fandom' && FAN.includes(r.topic) && base(r, version)));

  const day = (t) => String(t || '').slice(0, 10);
  function byStatement(rows) {
    const g = {};
    rows.forEach((r) => { if (r.statement_id && (r.q2 || r.q2_shown)) (g[r.statement_id] = g[r.statement_id] || []).push(r); });
    return Object.keys(g).sort().map((id) => Object.assign({ id }, q2(g[id])));
  }

  /** 공개용. exposed: 설문을 실제로 본 리포트 수, 측정할 수 없으면 null */
  function publicSite(o) {
    const min = o.min || MIN, rows = siteRows(o.rows, o.version), t = q1(rows);
    const head = { min, version: o.version, question: 'BA1' };
    if (!t.valid) return Object.assign(head, { status: 'empty' });
    if (t.valid < min) return Object.assign(head, { status: 'collecting' });
    const days = rows.map((r) => day(r.at)).filter(Boolean).sort();
    const ok = o.exposed != null && o.exposed >= t.answered;
    return Object.assign(head, {
      status: 'open', from: days[0] || null, to: days[days.length - 1] || null, q1: t,
      response: { answered: t.answered, exposed: ok ? o.exposed : null, rate: ok ? rate(t.answered, o.exposed) : null },
      // 기준에 못 미친 문장은 번호만 알리고 건수는 내보내지 않는다
      statements: byStatement(rows).map((s) => (s.valid >= min ? Object.assign({ status: 'open' }, s) : { id: s.id, status: 'collecting' })),
    });
  }
  /** 통합. 사이트 값과 빼서 적은 쪽을 알아낼 수 없게, 공개는 출처마다 기준을 넘을 때만 한다. */
  function combined(o) {
    const site = q1(siteRows(o.rows, o.version)), legacy = q1(legacyRows(o.rows, o.version));
    const all = q1(latest(siteRows(o.rows, o.version).concat(legacyRows(o.rows, o.version))));
    return { total: all, sources: { site, claude_legacy: legacy } };
  }
  function publicCombined(o) {
    const min = o.min || MIN, c = combined(o), s = c.sources;
    if (!c.total.valid) return { status: 'empty', min };
    if (s.site.valid < min || s.claude_legacy.valid < min) return { status: 'collecting', min };
    const cut = (q) => ({ agree: q.agree, valid: q.valid, rate: q.rate });
    return { status: 'open', min, total: cut(c.total), sources: { site: cut(s.site), claude_legacy: cut(s.claude_legacy) } };
  }

  /** 운영자용: 조건으로 거른 뒤 고유 리포트만 센다 */
  function admin(rows, f) {
    f = f || {};
    const list = latest(rows.filter((r) => (!f.source || r.source === f.source) && (!f.kind || r.feedback_kind === f.kind) && (!f.version || r.interpretation_version === f.version) && (!f.statement || r.statement_id === f.statement) && (!f.topic || r.topic === f.topic) && (!f.rule || r.rule_primary === f.rule || String(r.rule_tags || '').split('|').includes(f.rule)) && (!f.from || day(r.at) >= f.from) && (!f.to || day(r.at) <= f.to)));
    const use = list.filter((r) => r.feedback_kind === 'comparable' && r.consent_scope === 'aggregate' && r.review_status === 'approved' && r.question_version === 'BA1');
    const rules = {};
    use.forEach((r) => (rules[r.rule_primary] = rules[r.rule_primary] || []).push(r));
    const qual = {};
    list.filter((r) => r.feedback_kind === 'qualitative').forEach((r) => (qual[r.qualitative_code] = (qual[r.qualitative_code] || 0) + 1));
    const n = (k, v) => list.filter((r) => r[k] === v).length;
    return { reports: list.length, kinds: { report_only: n('feedback_kind', 'report_only'), qualitative: n('feedback_kind', 'qualitative'), comparable: n('feedback_kind', 'comparable') }, status: { pending: n('review_status', 'pending'), approved: n('review_status', 'approved'), excluded: n('review_status', 'excluded') }, q1: q1(use), statements: byStatement(use), rules: Object.keys(rules).sort().map((k) => Object.assign({ rule: k }, q1(rules[k]))), qualitative: qual };
  }
  /** 순위: 같은 수면 같은 순위 */
  function rank(list) {
    const s = list.filter((x) => x.n > 0).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'ko'));
    s.forEach((x, i) => (x.rank = i && s[i - 1].n === x.n ? s[i - 1].rank : i + 1));
    return s;
  }
  return { MIN, FAN, rate, q1, q2, latest, byStatement, publicSite, combined, publicCombined, admin, rank };
});
