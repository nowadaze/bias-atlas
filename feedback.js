/* 빠순사주 / BIAS ATLAS — 설문 문항과 상담 자료 반입 규칙
 * 순수 함수만 둔다. 이름·생일·명식·원문은 받지도 내보내지도 않고, 정해진 코드만 다룬다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BiasFeedback = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const HEADER = 'case_id,report_id,source,scope,topic,rule_primary,rule_tags,interpretation_version,question_version,feedback_kind,qualitative_code,q1,q2,statement_id,consent_scope,review_status,evidence_ref'.split(',');

  const L = {
    source: { claude_legacy: 'Claude 상담', site: '사이트 설문' },
    scope: { fandom: '덕질', general: '일반 상담', unknown: '불명' },
    topic: { entry: '입덕', retention: '지속', contrast: '최애와 차애', distance: '거리감', family: '가족', relationship: '관계', career: '직업', other: '기타' },
    rule: { gongmang: '공망', amhap: '암합', hap: '합', hyeong: '형', chung: '충', pa: '파', hae: '해', other: '기타 근거', unknown: '불명' },
    feedback_kind: { report_only: '풀이만', qualitative: '자유 반응', comparable: '같은 설문' },
    qualitative_code: { positive: '긍정', mixed: '섞임', negative: '부정', unclear: '판단 어려움' },
    consent_scope: { aggregate: '통계 활용', internal: '내부 검토만', unknown: '불명', withdrawn: '철회' },
    review_status: { pending: '대기', approved: '승인', excluded: '제외' },
  };
  /* BA1: 질문이나 척도를 바꾸면 비교할 수 없다. 바꿀 때는 새 버전 코드를 쓴다. */
  const BA1 = {
    version: 'BA1',
    q1: '오늘 풀이가 내 덕질 경험과 얼마나 맞았어?',
    q1opts: [['1', '전혀 안 맞아'], ['2', '별로 안 맞아'], ['3', '반반이야'], ['4', '꽤 맞아'], ['5', '정말 잘 맞아']],
    q1unsure: '아직 모르겠어',
    q2: '이 문장은 어때?',
    q2opts: [['yes', '맞아'], ['partial', '일부만 맞아'], ['no', '달라'], ['unsure', '모르겠어']],
  };
  const Q1 = ['1', '2', '3', '4', '5', 'unsure'], Q2 = BA1.q2opts.map((o) => o[0]);
  const ID = /^[A-Za-z0-9][A-Za-z0-9-]{0,31}$/, CODE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$/, REF = /^[A-Za-z0-9]+(-[A-Za-z0-9]+)*$/;

  /* ───────── CSV ───────── */
  function parseCSV(text) {
    const rows = [];
    let row = [], cell = '', q = false;
    const t = String(text).replace(/^\uFEFF/, '');
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (q) {
        if (c === '"' && t[i + 1] === '"') (cell += '"'), i++;
        else if (c === '"') q = false;
        else cell += c;
      } else if (c === '"' && cell === '') q = true;
      else if (c === ',') row.push(cell), (cell = '');
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && t[i + 1] === '\n') i++;
        row.push(cell); rows.push(row); row = []; cell = '';
      } else cell += c;
    }
    if (cell !== '' || row.length) row.push(cell), rows.push(row);
    return { rows: rows.map((r) => r.map((x) => x.trim())).filter((r) => r.some((x) => x !== '')), broken: q };
  }
  // 표 계산 프로그램이 수식으로 읽는 글자로 시작하면 막는다
  const esc = (v) => { const s = /^[=+\-@\t]/.test(v) ? "'" + v : v; return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const toCSV = (rows, header) => [(header || HEADER).join(',')].concat(rows.map((r) => (header || HEADER).map((h) => esc(String(r[h] == null ? '' : r[h]))).join(','))).join('\n') + '\n';

  /* ───────── 행 검사: 문제가 있는 열 이름과 이유만 돌려준다 (값은 되비추지 않는다) ───────── */
  const has = (map, v) => Object.prototype.hasOwnProperty.call(map, v);
  function checkRow(r) {
    const bad = [];
    const need = (ok, col, why) => { if (!ok) bad.push({ col, why }); };
    need(ID.test(r.case_id), 'case_id', '비식별 코드 형식이 아님');
    need(ID.test(r.report_id), 'report_id', '비식별 코드 형식이 아님');
    ['scope', 'topic', 'feedback_kind'].forEach((k) => need(has(L[k], r[k]), k, r[k] ? '지정한 코드가 아님' : '비어 있음'));
    need(has(L.rule, r.rule_primary), 'rule_primary', r.rule_primary ? '지정한 코드가 아님' : '비어 있음');
    const tags = r.rule_tags ? r.rule_tags.split('|') : [];
    need(tags.every((t) => has(L.rule, t)), 'rule_tags', '지정한 코드가 아님');
    need(new Set(tags).size === tags.length && !tags.includes(r.rule_primary), 'rule_tags', '같은 근거가 중복됨');
    need(CODE.test(r.interpretation_version), 'interpretation_version', '버전 코드가 아님');
    need(CODE.test(r.question_version), 'question_version', '버전 코드가 아님');
    need(REF.test(r.evidence_ref) && r.evidence_ref.length <= 48, 'evidence_ref', '익명 위치 코드 형식이 아님');
    if (r.feedback_kind === 'qualitative') need(has(L.qualitative_code, r.qualitative_code), 'qualitative_code', '자유 반응 코드가 필요함');
    else need(!r.qualitative_code, 'qualitative_code', '자유 반응이 아니면 비워야 함');
    if (r.feedback_kind === 'comparable') {
      need(r.question_version === 'BA1', 'question_version', 'BA1 문항이 아니면 같은 설문으로 볼 수 없음');
      need(!!(r.q1 || r.q2), 'q1', 'q1과 q2가 모두 비어 있음');
      need(!r.q1 || Q1.includes(r.q1), 'q1', '1~5 또는 unsure가 아님');
      need(!r.q2 || Q2.includes(r.q2), 'q2', '지정한 답이 아님');
      need(r.q2 ? CODE.test(r.statement_id) : !r.statement_id || CODE.test(r.statement_id), 'statement_id', 'q2에는 문장 코드가 필요함');
    } else ['q1', 'q2', 'statement_id'].forEach((k) => need(!r[k], k, '같은 설문의 응답이 아니면 비워야 함'));
    return bad;
  }
  const CONTENT = HEADER.filter((h) => h !== 'review_status');
  const sameContent = (a, b) => CONTENT.every((h) => String(a[h] || '') === String(b[h] || ''));

  /** 반입 계획만 세운다. existing: 이미 있는 행, closed: 철회된 report_id 모음(Set) */
  function plan(text, existing, closed) {
    const out = { fatal: '', read: 0, add: [], duplicate: [], held: [], excluded: [], withdraw: [] };
    const p = parseCSV(text);
    const isHead = (r) => r.length === HEADER.length && r.every((x, i) => x === HEADER[i]);
    if (p.broken) return Object.assign(out, { fatal: '따옴표가 닫히지 않아 읽을 수 없습니다.' });
    if (!p.rows.length) return Object.assign(out, { fatal: '내용이 비어 있습니다.' });
    if (!isHead(p.rows[0])) return Object.assign(out, { fatal: '첫 줄이 정해진 17개 열 이름과 다릅니다. 헤더까지 함께 넣어 주세요.' });
    const byId = new Map(existing.map((r) => [r.report_id, r]));
    const gone = closed || new Set();
    p.rows.forEach((cells) => {
      if (isHead(cells)) return;
      const n = ++out.read;
      if (cells.length !== HEADER.length) return out.excluded.push({ n, id: '', why: '열이 17개가 아님' });
      const r = {};
      HEADER.forEach((h, i) => (r[h] = cells[i]));
      const id = ID.test(r.report_id) ? r.report_id : '';
      if (r.source === 'site') return out.excluded.push({ n, id, why: 'source: 사이트 응답은 서버가 직접 모은 것만 인정함' });
      if (r.source !== 'claude_legacy') return out.excluded.push({ n, id, why: 'source: 지정한 코드가 아님' });
      if (r.consent_scope === 'withdrawn') return id ? out.withdraw.push({ n, id, why: '철회한 리포트' }) : out.excluded.push({ n, id, why: 'report_id: 비식별 코드 형식이 아님' });
      if (!r.consent_scope || r.consent_scope === 'unknown') return out.held.push({ n, id, why: '동의 범위가 분명하지 않음' });
      if (!has(L.consent_scope, r.consent_scope)) return out.excluded.push({ n, id, why: 'consent_scope: 지정한 코드가 아님' });
      const bad = checkRow(r);
      if (bad.length) return out.excluded.push({ n, id, why: bad.map((b) => b.col + ': ' + b.why).join(' / ') });
      if (gone.has(id)) return out.excluded.push({ n, id, why: '이미 철회된 리포트라 다시 넣을 수 없음' });
      const old = byId.get(id);
      if (old) return sameContent(old, r) ? out.duplicate.push({ n, id, why: '이미 들어온 리포트' }) : out.held.push({ n, id, why: '같은 번호로 내용이 다른 리포트가 이미 있음' });
      r.review_status = 'pending';
      byId.set(id, r);
      out.add.push(r);
    });
    if (!out.read) out.fatal = '헤더만 있고 자료 행이 없습니다.';
    return out;
  }

  /* ───────── 검수 경고: 자동으로 고치지 않고 원본에서 확인할 점만 알린다 ───────── */
  function turns(ref) {
    const m = /^([A-Za-z0-9]+)-T(\d+)(?:-F(\d+))?$/.exec(ref || '');
    return m ? { doc: m[1], t: +m[2], f: m[3] ? +m[3] : null } : null;
  }
  function flags(rows) {
    const out = {};
    rows.forEach((r) => {
      const list = [], a = turns(r.evidence_ref);
      const near = (o) => { const b = turns(o.evidence_ref); return o !== r && a && b && b.doc === a.doc ? b : null; };
      const twins = rows.filter((o) => near(o) && ['case_id', 'topic', 'rule_primary', 'rule_tags'].every((k) => o[k] === r[k]));
      if (twins.length) list.push('중복일 수 있음 (' + twins.map((o) => o.report_id).join(', ') + '): 같은 대화, 같은 주제, 같은 근거입니다. 정정본이나 후속 설명이면 하나만 승인하세요.');
      if (a && a.f != null) {
        const mid = rows.filter((o) => { const b = near(o); return b && b.t > a.t && b.t < a.f; });
        if (mid.length) list.push('반응 연결 확인 (' + mid.map((o) => o.report_id).join(', ') + '): 이 풀이와 반응 사이에 다른 풀이가 있습니다. 어느 풀이에 대한 반응인지 확인하세요.');
      }
      if (r.feedback_kind === 'comparable' && r.scope !== 'fandom') list.push('덕질 풀이로 분류되지 않아 통합 집계에서 빠집니다.');
      if (/\d{6,}/.test([r.case_id, r.report_id, r.evidence_ref].join(' '))) list.push('코드에 긴 숫자가 있습니다. 생일이나 연락처가 아닌지 확인하세요.');
      if (list.length) out[r.report_id] = list;
    });
    return out;
  }
  return { HEADER, L, BA1, Q1, Q2, parseCSV, toCSV, checkRow, plan, flags, sameContent };
});
