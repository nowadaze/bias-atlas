/* 빠순사주 / BIAS ATLAS — BA1 설문과 상담 자료 검수
 * 순수 함수만 둔다. 이름·생일·명식·원문은 받지도 내보내지도 않고, 정해진 코드만 다룬다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BiasFeedback = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const HEADER = 'case_id,report_id,source,scope,topic,rule_primary,rule_tags,interpretation_version,question_version,feedback_kind,qualitative_code,q1,q2,statement_id,consent_scope,review_status,evidence_ref'.split(',');

  /* 코드 → 화면 이름. 여기 없는 코드는 반입하지 않는다. */
  const L = {
    source: { claude_legacy: '기존 상담', app: '앱 설문' },
    scope: { fandom: '덕질', general: '일반 상담', unknown: '불명' },
    topic: { entry: '입덕', retention: '지속', contrast: '취향 차이', distance: '거리감', family: '가족', relationship: '관계', career: '직업·진로', other: '기타' },
    rule: { gongmang: '공망', amhap: '암합', hap: '합', hyeong: '형', chung: '충', pa: '파', hae: '해', other: '기타 근거', unknown: '불명' },
    feedback_kind: { report_only: '반응 없음', qualitative: '자유 반응', comparable: 'BA1 직접 응답' },
    qualitative_code: { positive: '긍정', mixed: '섞임', negative: '부정', unclear: '판단 어려움' },
    consent_scope: { aggregate: '통계 활용 동의', internal: '내부 검토만' },
    review_status: { pending: '대기', approved: '승인', hold: '보류', rejected: '제외' },
  };

  /* BA1: 질문과 척도를 바꾸면 비교할 수 없다. 바꿀 때는 새 버전 코드를 쓴다. */
  const BA1 = {
    version: 'BA1',
    q1: '오늘 풀이가 내 덕질 경험과 얼마나 맞았어?',
    q1opts: [['1', '전혀 안 맞아'], ['2', '별로 안 맞아'], ['3', '반반이야'], ['4', '꽤 맞아'], ['5', '정말 잘 맞아'], ['unsure', '잘 모르겠어']],
    q2: '이 문장은 어때?',
    q2opts: [['yes', '맞아'], ['partial', '일부만 맞아'], ['no', '안 맞아'], ['unsure', '잘 모르겠어']],
  };

  const ID = /^[A-Za-z0-9][A-Za-z0-9-]{0,31}$/;
  const CODE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$/;
  const REF = /^[A-Za-z0-9]+(-[A-Za-z0-9]+)*$/;
  const MIN_PEOPLE = 10; // 이보다 적으면 비율을 내지 않는다 (제품에서 정한 값)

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
  const esc = (v) => (/[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v);
  const toCSV = (rows) => [HEADER.join(',')].concat(rows.map((r) => HEADER.map((h) => esc(r[h] || '')).join(','))).join('\n') + '\n';

  /* ───────── 행 검사: 문제가 있는 열 이름만 돌려준다 (값은 되비추지 않는다) ───────── */
  const has = (map, v) => Object.prototype.hasOwnProperty.call(map, v);
  function checkRow(r) {
    const bad = [];
    const need = (ok, col, why) => { if (!ok) bad.push({ col, why }); };
    need(ID.test(r.case_id), 'case_id', '비식별 코드 형식이 아님');
    need(ID.test(r.report_id) && r.report_id.startsWith(r.case_id + '-'), 'report_id', 'case_id로 시작하는 비식별 코드가 아님');
    ['source', 'scope', 'topic', 'feedback_kind', 'consent_scope', 'review_status'].forEach((k) => need(has(L[k], r[k]), k, r[k] ? '지정한 코드가 아님' : '비어 있음'));
    need(has(L.rule, r.rule_primary), 'rule_primary', r.rule_primary ? '지정한 코드가 아님' : '비어 있음');
    const tags = r.rule_tags ? r.rule_tags.split('|') : [];
    need(tags.every((t) => has(L.rule, t)), 'rule_tags', '지정한 코드가 아님');
    need(new Set(tags).size === tags.length && !tags.includes(r.rule_primary), 'rule_tags', '같은 근거가 중복됨');
    need(CODE.test(r.interpretation_version), 'interpretation_version', '버전 코드가 아님');
    need(CODE.test(r.question_version), 'question_version', '버전 코드가 아님');
    need(REF.test(r.evidence_ref) && r.evidence_ref.length <= 48, 'evidence_ref', '익명 참조 코드 형식이 아님');
    if (r.feedback_kind === 'qualitative') need(has(L.qualitative_code, r.qualitative_code), 'qualitative_code', '자유 반응 코드가 필요함');
    else need(!r.qualitative_code, 'qualitative_code', '자유 반응이 아니면 비워야 함');
    if (r.feedback_kind === 'comparable') {
      need(r.question_version === 'BA1', 'question_version', 'BA1 문항이 아니면 직접 응답으로 비교할 수 없음');
      need(!!(r.q1 || r.q2), 'q1', 'q1과 q2가 모두 비어 있음');
      need(!r.q1 || BA1.q1opts.some((o) => o[0] === r.q1), 'q1', '1~5 또는 unsure가 아님');
      need(!r.q2 || BA1.q2opts.some((o) => o[0] === r.q2), 'q2', '지정한 답이 아님');
      need(r.q2 ? CODE.test(r.statement_id) : !r.statement_id, 'statement_id', 'q2와 문장 코드는 함께 있거나 함께 비어야 함');
    } else ['q1', 'q2', 'statement_id'].forEach((k) => need(!r[k], k, 'BA1 직접 응답이 아니면 비워야 함'));
    return bad;
  }

  const sameContent = (a, b) => HEADER.every((h) => h === 'review_status' || a[h] === b[h]);

  /** text 를 읽어 existing 뒤에 붙일 행을 고른다. 여러 응답을 이어 붙여 헤더가 반복돼도 읽는다. */
  function importText(text, existing, opts) {
    const keep = !!(opts && opts.keepStatus);
    const out = { fatal: '', added: [], rejected: [], reset: 0 };
    const p = parseCSV(text);
    if (p.broken) return Object.assign(out, { fatal: '따옴표가 닫히지 않아 읽을 수 없습니다.' });
    if (!p.rows.length) return Object.assign(out, { fatal: '내용이 비어 있습니다.' });
    const isHead = (r) => r.length === HEADER.length && r.every((x, i) => x === HEADER[i]);
    if (!isHead(p.rows[0])) return Object.assign(out, { fatal: '첫 줄이 정해진 17개 열 이름과 다릅니다. 헤더까지 함께 넣어 주세요.' });
    const byId = {};
    existing.forEach((r) => (byId[r.report_id] = r));
    let n = 0;
    p.rows.forEach((cells) => {
      if (isHead(cells)) return;
      n++;
      const reject = (kind, items, id) => out.rejected.push({ n, kind, id: id || '', items });
      if (cells.length !== HEADER.length) return reject('format', [{ col: '열 개수', why: '17개가 아님' }]);
      const r = {};
      HEADER.forEach((h, i) => (r[h] = cells[i]));
      const bad = checkRow(r);
      const id = ID.test(r.report_id) ? r.report_id : '';
      if (bad.length) return reject(bad.some((b) => b.col === 'consent_scope') ? 'consent' : 'format', bad, id);
      const old = byId[r.report_id];
      if (old) return reject('dup', [{ col: 'report_id', why: sameContent(old, r) ? '이미 들어온 리포트' : '같은 번호로 내용이 다른 리포트가 이미 있음. 바꾸려면 기존 행을 먼저 지우세요' }], id);
      if (!keep && r.review_status !== 'pending') (r.review_status = 'pending'), out.reset++;
      byId[r.report_id] = r;
      out.added.push(r);
    });
    if (!n) out.fatal = '헤더만 있고 자료 행이 없습니다.';
    return out;
  }

  /* ───────── 검수 경고 ───────── */
  function turns(ref) {
    const m = /^([A-Za-z0-9]+)-T(\d+)(?:-F(\d+))?$/.exec(ref);
    return m ? { doc: m[1], t: +m[2], f: m[3] ? +m[3] : null } : null;
  }
  /** report_id → 경고 목록. 자동으로 고치지 않고 사람이 원본에서 확인할 점만 알린다. */
  function flags(rows) {
    const out = {};
    rows.forEach((r) => {
      const list = [];
      const a = turns(r.evidence_ref);
      const twins = !a ? [] : rows.filter((o) => {
        const b = turns(o.evidence_ref);
        return o !== r && b && b.doc === a.doc && ['case_id', 'topic', 'rule_primary', 'rule_tags'].every((k) => o[k] === r[k]);
      });
      if (twins.length) list.push({ code: 'dup', text: '중복일 수 있음 (' + twins.map((o) => o.report_id).join(', ') + '): 같은 대화, 같은 주제, 같은 근거입니다. 정정본이나 후속 설명이면 하나만 승인하세요.' });
      if (a && a.f != null) {
        const mid = rows.filter((o) => { const b = turns(o.evidence_ref); return o !== r && b && b.doc === a.doc && b.t > a.t && b.t < a.f; });
        if (mid.length) list.push({ code: 'attr', text: '반응 연결 확인 (' + mid.map((o) => o.report_id).join(', ') + '): 이 풀이와 반응 사이에 다른 풀이가 있습니다. 어느 풀이에 대한 반응인지 확인하세요.' });
      }
      if (r.feedback_kind === 'comparable' && r.scope !== 'fandom') list.push({ code: 'scope', text: 'BA1은 덕질 경험을 묻는 문항인데 덕질 상담으로 분류되지 않았습니다. 집계에서 빠집니다.' });
      if (/\d{6,}/.test([r.case_id, r.report_id, r.evidence_ref].join(' '))) list.push({ code: 'digits', text: '코드에 긴 숫자가 있습니다. 생일이나 연락처가 아닌지 확인하세요.' });
      if (list.length) out[r.report_id] = list;
    });
    return out;
  }

  /* ───────── 집계: 승인 + 통계 활용 동의만 ───────── */
  const people = (rows) => new Set(rows.map((r) => r.case_id)).size;
  const count = (rows, k) => rows.reduce((m, r) => ((m[r[k]] = (m[r[k]] || 0) + 1), m), {});
  const usable = (rows) => rows.filter((r) => r.review_status === 'approved' && r.consent_scope === 'aggregate');
  function stats(rows) {
    const ok = usable(rows);
    const cmp = ok.filter((r) => r.feedback_kind === 'comparable' && r.scope === 'fandom' && r.question_version === 'BA1');
    const q1 = cmp.filter((r) => r.q1), q2 = cmp.filter((r) => r.q2);
    const dist = (rs, k) => ({ n: rs.length, people: people(rs), showRate: people(rs) >= MIN_PEOPLE, by: count(rs, k) });
    const st = {};
    q2.forEach((r) => (st[r.statement_id] = st[r.statement_id] || []).push(r));
    return {
      reports: ok.length, people: people(ok),
      byRule: count(ok, 'rule_primary'),
      qualitative: count(ok.filter((r) => r.feedback_kind === 'qualitative'), 'qualitative_code'),
      q1: dist(q1, 'q1'),
      q2: Object.keys(st).sort().map((id) => Object.assign({ id }, dist(st[id], 'q2'))),
    };
  }

  /* ───────── 앱 설문 → 한 행 ───────── */
  const FAM = { 공망: 'gongmang', 암합: 'amhap', 합: 'hap', 형: 'hyeong', 충: 'chung', 파: 'pa', 해: 'hae' };
  const TAG_RULE = { ovam: 'gongmang', ov: 'gongmang', ovpa: 'gongmang', day: 'hap', surf: 'hap', hid: 'amhap', seat: 'hap', none: 'other' };
  /** 근거 코드는 답을 받기 전, 계산 결과만으로 정한다. */
  function basisOf(anB, anC) {
    const firm = (an) => (an ? an.cross.filter((r) => r.status !== '후보') : []);
    const key = anB.signals.tagKey;
    const primary = key === 'fric' ? FAM[firm(anB).find((r) => ['충', '형', '파', '해'].includes(r.family)).family] : TAG_RULE[key];
    const seen = new Set(firm(anB).concat(firm(anC)).map((r) => FAM[r.family]));
    return { primary, tags: Object.values(FAM).filter((c) => seen.has(c) && c !== primary) };
  }
  const LETTERS = 'BCDFGHJKMNPQRSTVWXZ';
  /** 무작위 코드. 이름·생일·명식에서 만들지 않는다. */
  function newCaseId(rand) {
    let s = '';
    for (let i = 0; i < 8; i++) s += LETTERS[Math.floor(rand() * LETTERS.length)];
    return 'BA' + s;
  }
  const statementOf = (E, anB) => ({ id: E.TAG_SET + '-' + anB.signals.tagKey.toUpperCase(), text: '최애는 ' + anB.signals.tag + '.' });
  function statementText(E, id) {
    const m = /^([A-Z0-9]+)-([A-Z]+)$/.exec(id);
    const tag = m && m[1] === E.TAG_SET && has(E.TAGS, m[2].toLowerCase()) ? E.TAGS[m[2].toLowerCase()] : '';
    return tag ? '최애는 ' + tag + '.' : '';
  }
  function buildResponse(E, res, o) {
    const b = basisOf(res.anB, res.anC);
    const no = String(o.n).padStart(2, '0');
    const r = {
      case_id: o.caseId, report_id: o.caseId + '-R' + no, source: 'app', scope: 'fandom',
      topic: res.anC ? 'contrast' : 'retention',
      rule_primary: b.primary, rule_tags: b.tags.join('|'),
      interpretation_version: E.VERSION.replace(/\s+/g, '-'), question_version: BA1.version,
      feedback_kind: 'comparable', qualitative_code: '', q1: o.q1 || '', q2: o.q2 || '',
      statement_id: o.q2 ? statementOf(E, res.anB).id : '',
      consent_scope: o.consent, review_status: 'pending', evidence_ref: 'APP-' + o.caseId + '-R' + no,
    };
    const bad = checkRow(r);
    if (bad.length) throw new Error('응답 행 오류: ' + bad.map((x) => x.col).join(', '));
    return r;
  }

  return { HEADER, L, BA1, MIN_PEOPLE, parseCSV, toCSV, checkRow, importText, flags, usable, stats, people, basisOf, newCaseId, statementOf, statementText, buildResponse };
});
