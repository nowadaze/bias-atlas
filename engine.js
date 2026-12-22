/* 빠순사주 / BIAS ATLAS — 계산 엔진
 * 순수 함수만 둔다. 화면과 설명 문장은 이 파일의 계산 결과만 읽는다.
 * 네트워크·저장소·추적 없음. 입력은 호출한 쪽 메모리에서만 다룬다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BiasEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ───────── 기본 글자표 ───────── */
  const STEMS = '甲乙丙丁戊己庚辛壬癸'.split('');
  const STEM_K = '갑을병정무기경신임계'.split('');
  const BRANCHES = '子丑寅卯辰巳午未申酉戌亥'.split('');
  const BRANCH_K = '자축인묘진사오미신유술해'.split('');
  const ELS = ['木', '火', '土', '金', '水'];
  const EL_K = { 木: '목', 火: '화', 土: '토', 金: '금', 水: '수' };
  const EL_KEY = { 木: 'wood', 火: 'fire', 土: 'earth', 金: 'metal', 水: 'water' };
  const STEM_EL = ['木', '木', '火', '火', '土', '土', '金', '金', '水', '水'];
  const BRANCH_EL = ['水', '土', '木', '木', '土', '火', '火', '土', '金', '金', '土', '水'];
  const POS = ['year', 'month', 'day', 'hour'];
  const POS_K = { year: '년주', month: '월주', day: '일주', hour: '시주' };
  const POS_S = { year: '년간', month: '월간', day: '일간', hour: '시간' };
  const POS_B = { year: '년지', month: '월지', day: '일지', hour: '시지' };

  const READ = {};
  STEMS.forEach((c, i) => (READ[c] = STEM_K[i]));
  BRANCHES.forEach((c, i) => (READ[c] = BRANCH_K[i]));
  const hk = (c) => (READ[c] ? c + '(' + READ[c] + ')' : c);
  const hkPair = (s) => s + '(' + s.split('').map((c) => READ[c] || '').join('') + ')';
  /** 받침 여부로 조사를 고른다. 문자열 안 마지막 한글 음절 기준. */
  function josa(word, withB, noB) {
    const chars = Array.from(String(word));
    for (let i = chars.length - 1; i >= 0; i--) {
      const c = chars[i].charCodeAt(0);
      if (c >= 0xac00 && c <= 0xd7a3) return word + ((c - 0xac00) % 28 ? withB : noB);
    }
    return word + withB;
  }

  /* ───────── 규칙표 (버전 고정) ───────── */
  const VERSION = 'BA-RULES v1.0.0';
  const RULES = {
    version: VERSION,
    date: '2026-12',
    // 지장간: 여기·중기·정기 3분 간이표. 이 표가 화면의 모든 지장간 표기의 출처다.
    hidden: {
      子: [['壬', '여기'], ['癸', '정기']],
      丑: [['癸', '여기'], ['辛', '중기'], ['己', '정기']],
      寅: [['戊', '여기'], ['丙', '중기'], ['甲', '정기']],
      卯: [['甲', '여기'], ['乙', '정기']],
      辰: [['乙', '여기'], ['癸', '중기'], ['戊', '정기']],
      巳: [['戊', '여기'], ['庚', '중기'], ['丙', '정기']],
      午: [['丙', '여기'], ['己', '중기'], ['丁', '정기']],
      未: [['丁', '여기'], ['乙', '중기'], ['己', '정기']],
      申: [['戊', '여기'], ['壬', '중기'], ['庚', '정기']],
      酉: [['庚', '여기'], ['辛', '정기']],
      戌: [['辛', '여기'], ['丁', '중기'], ['戊', '정기']],
      亥: [['戊', '여기'], ['甲', '중기'], ['壬', '정기']],
    },
    stemCombine: [['甲', '己', '土'], ['乙', '庚', '金'], ['丙', '辛', '水'], ['丁', '壬', '木'], ['戊', '癸', '火']],
    stemClash: [['甲', '庚'], ['乙', '辛'], ['丙', '壬'], ['丁', '癸']],
    sixCombine: [['子', '丑'], ['寅', '亥'], ['卯', '戌'], ['辰', '酉'], ['巳', '申'], ['午', '未']],
    triCombine: [
      { g: ['申', '子', '辰'], wang: '子', el: '水' },
      { g: ['亥', '卯', '未'], wang: '卯', el: '木' },
      { g: ['寅', '午', '戌'], wang: '午', el: '火' },
      { g: ['巳', '酉', '丑'], wang: '酉', el: '金' },
    ],
    dirCombine: [
      { g: ['寅', '卯', '辰'], el: '木' },
      { g: ['巳', '午', '未'], el: '火' },
      { g: ['申', '酉', '戌'], el: '金' },
      { g: ['亥', '子', '丑'], el: '水' },
    ],
    clash: [['子', '午'], ['丑', '未'], ['寅', '申'], ['卯', '酉'], ['辰', '戌'], ['巳', '亥']],
    punishTriple: [
      { g: ['寅', '巳', '申'], name: '무은지형(無恩之刑)' },
      { g: ['丑', '戌', '未'], name: '지세지형(持勢之刑)' },
    ],
    punishPair: [['子', '卯']],
    selfPunish: ['辰', '午', '酉', '亥'],
    breakR: [['子', '酉'], ['丑', '辰'], ['寅', '亥'], ['卯', '午'], ['巳', '申'], ['未', '戌']],
    harm: [['子', '未'], ['丑', '午'], ['寅', '巳'], ['卯', '辰'], ['申', '亥'], ['酉', '戌']],
    hiddenCombine: [
      { pair: ['寅', '丑'], stems: ['甲', '己'] },
      { pair: ['卯', '申'], stems: ['乙', '庚'] },
      { pair: ['午', '亥'], stems: ['丁', '壬'] },
    ],
    gongmang: '각자의 일주 기준 순공(旬空). 연주 기준은 별도 보기에서만 계산.',
    adopted: [
      '천간오합 5쌍: 甲己·乙庚·丙辛·丁壬·戊癸. 합 성립만 판정하고 합화(化)는 판정하지 않음.',
      '천간충 4쌍: 甲庚·乙辛·丙壬·丁癸.',
      '지지 육합 6쌍: 子丑·寅亥·卯戌·辰酉·巳申·午未. 합화는 판정하지 않음.',
      '삼합 4국: 申子辰·亥卯未·寅午戌·巳酉丑. 세 글자가 모두 있어야 완성. 왕지(子·午·卯·酉)를 포함한 두 글자만 "반합 후보"로 표기.',
      '방합 4방: 寅卯辰·巳午未·申酉戌·亥子丑. 세 글자가 모두 있어야 완성. 부분 조합은 표기하지 않음.',
      '지지충 6쌍: 子午·丑未·寅申·卯酉·辰戌·巳亥.',
      '삼형: 寅巳申·丑戌未는 세 글자가 모두 있어야 완성. 두 글자는 "삼형 부분 · 후보".',
      '상형: 子卯 (두 글자로 성립).',
      '자형: 辰·午·酉·亥 가운데 같은 글자가 같은 범위의 서로 다른 두 자리에 있을 때.',
      '파 6쌍: 子酉·丑辰·寅亥·卯午·巳申·未戌.',
      '해 6쌍: 子未·丑午·寅巳·卯辰·申亥·酉戌.',
      '지장간↔지장간 암합: 검토 목록 寅丑(甲己)·卯申(乙庚)·午亥(丁壬) 세 쌍만 확정.',
      '천간↔지장간 암합: 위치 조건이 정해지지 않아 모두 "후보". 범위는 두 명식 사이의 일간 ↔ 상대 지지 지장간.',
      '두 명식 사이에는 같은 규칙표를 "나의 글자 1개 × 상대 글자 1개"에 적용한다. 이는 제품이 채택한 비교 방식이다.',
      '세 글자 조합의 교차 완성: 두 명식 글자를 합쳐야만 세 글자가 갖춰질 때. 한쪽 원국 안에서 이미 완성되면 교차 결과로 다시 쓰지 않음.',
      '한 쌍에 여러 관계가 겹치면 각각 남긴다. 충·파·해는 서로 상쇄하지 않는다.',
      '미상 기둥이 필요한 판단은 "미확인"으로 둔다. 없음과 구별한다.',
    ],
    excluded: [
      '합화(化) 성립 판단 — 월령·투간 등 조건이 필요해 v1에서 보류',
      '방합 두 글자 부분 조합',
      '삼합 생지+고지(왕지 없는) 두 글자 조합',
      '원진(怨嗔)·귀문(鬼門)',
      '검토 목록 밖의 지지 간 암합 (예: 子巳, 巳酉 등) — 자동 확정하지 않음',
      '천간↔지장간 암합의 위치 조건 — 정해지지 않아 확정 판정 없음',
      '공망 해소(충·합으로 풀림) 판단, 같은 오행 전체 소거',
      '연주 기준 공망을 기본 결과에 섞는 것 — 별도 보기로만 제공',
      '대운·세운·신살 전반',
    ],
  };

  const pairIn = (list, a, b) => list.find((p) => (p[0] === a && p[1] === b) || (p[0] === b && p[1] === a));

  /* ───────── 60갑자 ───────── */
  const GAPJA = [];
  for (let i = 0; i < 60; i++) GAPJA.push({ s: i % 10, b: i % 12, name: STEMS[i % 10] + BRANCHES[i % 12] });
  const gapjaIndex = (s, b) => GAPJA.findIndex((g) => g.s === s && g.b === b);
  const pillarName = (p) => STEMS[p.s] + BRANCHES[p.b];

  /* ───────── 입력 해석 ───────── */
  const UNKNOWN = new Set(['미상', '모름', '?', '？', '-', '—', '–', 'x', 'X', '미정', '없음']);
  const LABEL_TOKENS = new Set(['년', '연', '월', '일', '시', '년주', '연주', '월주', '일주', '시주']);

  function parsePillar(raw) {
    let s = String(raw == null ? '' : raw).replace(/\s+/g, '');
    if (!s || UNKNOWN.has(s)) return { ok: true, unknown: true };
    if (s.length === 3 && /[년연월일시주]$/.test(s)) s = s.slice(0, 2);
    const chars = Array.from(s);
    if (chars.length !== 2) return { ok: false, error: '간지는 천간+지지 두 글자로 넣어 주세요. 예: 甲子 또는 갑자. 모르면 "미상".' };
    let si = STEMS.indexOf(chars[0]);
    if (si < 0) si = STEM_K.indexOf(chars[0]);
    let bi = BRANCHES.indexOf(chars[1]);
    if (bi < 0) bi = BRANCH_K.indexOf(chars[1]);
    if (si < 0) return { ok: false, error: '첫 글자 "' + chars[0] + '"는 천간이 아닙니다. 갑·을·병·정·무·기·경·신·임·계 중 하나여야 합니다.' };
    if (bi < 0) return { ok: false, error: '둘째 글자 "' + chars[1] + '"는 지지가 아닙니다. 자·축·인·묘·진·사·오·미·신·유·술·해 중 하나여야 합니다.' };
    if (si % 2 !== bi % 2) {
      return {
        ok: false,
        error: STEMS[si] + BRANCHES[bi] + '(' + STEM_K[si] + BRANCH_K[bi] + ')은 60갑자에 없는 조합입니다. 양간(甲丙戊庚壬)은 양지(子寅辰午申戌), 음간은 음지와만 짝을 이룹니다.',
      };
    }
    return { ok: true, s: si, b: bi, idx: gapjaIndex(si, bi) };
  }

  function parsePaste(text) {
    let t = String(text || '').replace(/[,，/|·:：;\n\t]+/g, ' ').trim();
    if (!t) return { ok: false, error: '붙여 넣을 내용이 비어 있습니다.' };
    let tokens = t.split(/\s+/).filter((x) => !LABEL_TOKENS.has(x));
    if (tokens.length === 1) {
      const ch = Array.from(tokens[0]);
      if (ch.length === 8) tokens = [0, 2, 4, 6].map((i) => ch[i] + ch[i + 1]);
    }
    if (tokens.length !== 4) {
      return { ok: false, error: '네 기둥을 년→월→일→시 순서로 넣어 주세요 (지금 ' + tokens.length + '개). 모르는 기둥은 "미상"이라고 쓰세요.' };
    }
    return { ok: true, cols: tokens.map((x) => (UNKNOWN.has(x) ? '미상' : x)) };
  }

  /** cols: [년, 월, 일, 시] 문자열. 일주 필수. */
  function buildChart(id, name, cols, opts) {
    const required = !opts || opts.required !== false;
    const errors = {};
    const pillars = {};
    POS.forEach((pos, i) => {
      const r = parsePillar(cols[i]);
      if (!r.ok) errors[pos] = r.error;
      else pillars[pos] = r.unknown ? null : { s: r.s, b: r.b, idx: r.idx };
    });
    const allEmpty = cols.every((c) => !String(c || '').trim());
    if (!required && allEmpty) return { ok: true, empty: true };
    if (!errors.day && !pillars.day) errors.day = '일주는 필수입니다. 만세력에서 확인한 일주를 넣어 주세요.';
    if (Object.keys(errors).length) return { ok: false, errors };
    const chart = { id, name: name || id, pillars };
    chart.unknown = POS.filter((p) => !pillars[p]);
    return { ok: true, chart };
  }

  /* ───────── 글자 정보 ───────── */
  function stemInfo(c) {
    const i = STEMS.indexOf(c);
    return { char: c, read: STEM_K[i], el: STEM_EL[i], yy: i % 2 === 0 ? '양' : '음' };
  }
  function branchInfo(c) {
    const i = BRANCHES.indexOf(c);
    const hidden = RULES.hidden[c].map(([s, role]) => Object.assign(stemInfo(s), { role }));
    return {
      char: c,
      read: BRANCH_K[i],
      el: BRANCH_EL[i],
      yy: i % 2 === 0 ? '양' : '음', // 체(體) 기준 표면 음양
      hidden,
      main: hidden.find((h) => h.role === '정기'),
    };
  }

  /* ───────── 십성 ───────── */
  const TEN = [
    ['비견', '比肩', '겁재', '劫財'],
    ['식신', '食神', '상관', '傷官'],
    ['편재', '偏財', '정재', '正財'],
    ['편관', '偏官', '정관', '正官'],
    ['편인', '偏印', '정인', '正印'],
  ];
  /** dayStem 기준 target 천간의 십성. 반드시 명시된 일간을 넣는다. */
  function tenGod(dayStem, target) {
    const d = STEMS.indexOf(dayStem);
    const t = STEMS.indexOf(target);
    if (d < 0 || t < 0) throw new Error('tenGod: 천간이 아님');
    const rel = (Math.floor(t / 2) - Math.floor(d / 2) + 5) % 5;
    const same = d % 2 === t % 2;
    const row = TEN[rel];
    return same ? { k: row[0], h: row[1] } : { k: row[2], h: row[3] };
  }

  /* ───────── 노드 ───────── */
  function nodesOf(chart, who) {
    const out = [];
    POS.forEach((pos, ci) => {
      const p = chart.pillars[pos];
      ['S', 'B'].forEach((layer) => {
        const n = { id: who + '-' + pos + '-' + layer, who, pos, col: ci, layer, known: !!p };
        if (p) {
          n.char = layer === 'S' ? STEMS[p.s] : BRANCHES[p.b];
          n.info = layer === 'S' ? stemInfo(n.char) : branchInfo(n.char);
        }
        out.push(n);
      });
    });
    return out;
  }
  const nodeLabel = (n, names) => (names ? names[n.who] + ' ' : '') + (n.layer === 'S' ? POS_S[n.pos] : POS_B[n.pos]);

  /* ───────── 관계 판정 ───────── */
  function mk(scope, family, kind, status, members, extra) {
    const id = scope + ':' + kind + ':' + members.map((m) => m.id + (m.hidden ? '/' + m.hidden : '')).join('|');
    return Object.assign({ id, scope, family, kind, status, members }, extra || {});
  }
  const ref = (n, hidden) => (hidden ? { id: n.id, who: n.who, pos: n.pos, layer: n.layer, char: n.char, hidden: hidden.char, hiddenRole: hidden.role } : { id: n.id, who: n.who, pos: n.pos, layer: n.layer, char: n.char });

  /** 두 글자 쌍에 대한 독립 규칙들. 여러 개가 동시에 나올 수 있고 서로 지우지 않는다. */
  function pairRules(scope, n1, n2) {
    const out = [];
    const a = n1.char, b = n2.char;
    if (n1.layer === 'S' && n2.layer === 'S') {
      const c = pairIn(RULES.stemCombine, a, b);
      if (c) out.push(mk(scope, '합', '천간합', '성립', [ref(n1), ref(n2)], { hanja: '天干合', label: '천간합', rule: 'R-S-HAP ' + a + b, note: '합 성립. 합화하면 ' + c[2] + '이지만 v1은 합화를 판정하지 않음.' }));
      if (pairIn(RULES.stemClash, a, b)) out.push(mk(scope, '충', '천간충', '성립', [ref(n1), ref(n2)], { hanja: '天干沖', label: '천간충', rule: 'R-S-CHUNG ' + a + b }));
    }
    if (n1.layer === 'B' && n2.layer === 'B') {
      if (pairIn(RULES.sixCombine, a, b)) out.push(mk(scope, '합', '육합', '성립', [ref(n1), ref(n2)], { hanja: '六合', label: '육합', rule: 'R-B-6HAP ' + a + b, note: '합 성립. 합화는 판정하지 않음.' }));
      if (pairIn(RULES.clash, a, b)) out.push(mk(scope, '충', '지지충', '성립', [ref(n1), ref(n2)], { hanja: '地支沖', label: '충', rule: 'R-B-CHUNG ' + a + b }));
      if (pairIn(RULES.breakR, a, b)) out.push(mk(scope, '파', '파', '성립', [ref(n1), ref(n2)], { hanja: '破', label: '파', rule: 'R-B-PA ' + a + b }));
      if (pairIn(RULES.harm, a, b)) out.push(mk(scope, '해', '해', '성립', [ref(n1), ref(n2)], { hanja: '害', label: '해', rule: 'R-B-HAE ' + a + b }));
      if (pairIn(RULES.punishPair, a, b)) out.push(mk(scope, '형', '상형', '성립', [ref(n1), ref(n2)], { hanja: '相刑', label: '형 子卯', rule: 'R-B-HYEONG 子卯', note: '무례지형(無禮之刑). 두 글자로 성립.' }));
      if (a === b && RULES.selfPunish.includes(a)) out.push(mk(scope, '형', '자형', '성립', [ref(n1), ref(n2)], { hanja: '自刑', label: '자형', rule: 'R-B-JAHYEONG ' + a, note: '辰·午·酉·亥 중 같은 글자가 같은 범위의 서로 다른 두 자리에 있음.' }));
      const hc = RULES.hiddenCombine.find((h) => (h.pair[0] === a && h.pair[1] === b) || (h.pair[0] === b && h.pair[1] === a));
      if (hc) {
        const sa = n1.info.hidden.find((h) => hc.stems.includes(h.char));
        const sb = n2.info.hidden.find((h) => hc.stems.includes(h.char) && h.char !== sa.char);
        out.push(mk(scope, '암합', '암합', '성립', [ref(n1, sa), ref(n2, sb)], { hanja: '暗合', label: '암합 ' + sa.char + sb.char, rule: 'R-AM ' + hc.pair.join(''), note: '지장간↔지장간. 검토 목록 ' + hc.pair.join('') + '(' + hc.stems.join('') + ')에 있어 확정.', stems: [sa.char, sb.char] }));
      }
    }
    return out;
  }

  const branchNodes = (nodes) => nodes.filter((n) => n.layer === 'B' && n.known);
  const stemNodes = (nodes) => nodes.filter((n) => n.layer === 'S' && n.known);

  /** 세 글자 조합 (삼합·방합·삼형) — 완성과 부분을 구별 */
  const GROUPS = [].concat(
    RULES.triCombine.map((g) => ({ type: '삼합', family: '합', g: g.g, wang: g.wang, el: g.el, hanja: '三合' })),
    RULES.dirCombine.map((g) => ({ type: '방합', family: '합', g: g.g, el: g.el, hanja: '方合' })),
    RULES.punishTriple.map((g) => ({ type: '삼형', family: '형', g: g.g, name: g.name, hanja: '三刑' }))
  );
  const partialOK = (G, c1, c2) => {
    if (c1 === c2) return false;
    if (!G.g.includes(c1) || !G.g.includes(c2)) return false;
    if (G.type === '삼합') return c1 === G.wang || c2 === G.wang;
    if (G.type === '삼형') return true;
    return false; // 방합 부분은 v1에서 표기하지 않음
  };
  const groupLabel = (G) => G.g.join('');

  function groupNatal(scope, nodes, hasUnknown) {
    const out = [];
    const bn = branchNodes(nodes);
    const set = new Set(bn.map((n) => n.char));
    GROUPS.forEach((G) => {
      const present = G.g.filter((c) => set.has(c));
      if (present.length === 3) {
        const mem = bn.filter((n) => G.g.includes(n.char)).map((n) => ref(n));
        out.push(mk(scope, G.family, G.type, '완성', mem, { hanja: G.hanja, label: G.type + ' ' + groupLabel(G), group: G.g, rule: 'R-G-' + G.type + ' ' + groupLabel(G), note: G.type === '삼형' ? G.name + ' 세 글자 완성.' : groupLabel(G) + ' ' + G.el + '국(局) 세 글자 완성. 합화는 판정하지 않음.' }));
        return;
      }
      for (let i = 0; i < bn.length; i++)
        for (let j = i + 1; j < bn.length; j++) {
          if (!partialOK(G, bn[i].char, bn[j].char)) continue;
          const missing = G.g.filter((c) => !set.has(c));
          out.push(mk(scope, G.family, G.type === '삼합' ? '반합' : '삼형 부분', '후보', [ref(bn[i]), ref(bn[j])], {
            hanja: G.type === '삼합' ? '半合' : '三刑',
            label: G.type === '삼합' ? '반합 후보' : '형 후보',
            group: G.g,
            missing,
            completion: hasUnknown ? '미확인' : '미완성',
            rule: 'R-G-' + G.type + '-PART ' + groupLabel(G),
            note: (G.type === '삼합' ? groupLabel(G) + ' 삼합의 왕지 포함 두 글자. ' : G.name + ' 가운데 두 글자. ') + '완성 아님 — 없는 글자: ' + missing.map(hk).join('·') + '.',
          }));
        }
    });
    return out;
  }

  function groupCross(nodesA, nodesP, unknownA, unknownP) {
    const out = [];
    const bA = branchNodes(nodesA), bP = branchNodes(nodesP);
    const sA = new Set(bA.map((n) => n.char)), sP = new Set(bP.map((n) => n.char));
    GROUPS.forEach((G) => {
      const aloneA = G.g.every((c) => sA.has(c));
      const aloneP = G.g.every((c) => sP.has(c));
      if (aloneA || aloneP) return; // 한쪽 원국에서 이미 완성 → 교차로 재사용하지 않음
      const union = G.g.every((c) => sA.has(c) || sP.has(c));
      if (union) {
        const mem = bA.concat(bP).filter((n) => G.g.includes(n.char)).map((n) => ref(n));
        out.push(mk('cross', G.family, G.type, '완성', mem, { hanja: G.hanja, label: G.type + ' ' + groupLabel(G) + ' 교차', group: G.g, crossComplete: true, rule: 'R-G-' + G.type + '-X ' + groupLabel(G), note: '두 명식 글자를 합쳐야만 세 글자가 갖춰짐 (교차 완성, 제품 채택 비교 방식).' + (G.type === '삼형' ? '' : ' 합화는 판정하지 않음.') }));
        return;
      }
      bA.forEach((a) =>
        bP.forEach((p) => {
          if (!partialOK(G, a.char, p.char)) return;
          const missing = G.g.filter((c) => !sA.has(c) && !sP.has(c));
          out.push(mk('cross', G.family, G.type === '삼합' ? '반합' : '삼형 부분', '후보', [ref(a), ref(p)], {
            hanja: G.type === '삼합' ? '半合' : '三刑',
            label: G.type === '삼합' ? '반합 후보' : '형 후보',
            group: G.g,
            missing,
            completion: unknownA || unknownP ? '미확인' : '미완성',
            rule: 'R-G-' + G.type + '-PART-X ' + groupLabel(G),
            note: (G.type === '삼합' ? groupLabel(G) + ' 삼합의 왕지 포함 두 글자. ' : G.name + ' 가운데 두 글자. ') + '완성 아님 — 두 명식 어디에도 없는 글자: ' + missing.map(hk).join('·') + '.',
          }));
        })
      );
    });
    return out;
  }

  function natalRelations(chart, who) {
    const nodes = nodesOf(chart, who);
    const scope = who === 'A' ? 'natalA' : 'natalP';
    const out = [];
    const st = stemNodes(nodes), br = branchNodes(nodes);
    for (let i = 0; i < st.length; i++) for (let j = i + 1; j < st.length; j++) out.push.apply(out, pairRules(scope, st[i], st[j]));
    for (let i = 0; i < br.length; i++) for (let j = i + 1; j < br.length; j++) out.push.apply(out, pairRules(scope, br[i], br[j]));
    out.push.apply(out, groupNatal(scope, nodes, chart.unknown.length > 0));
    return out;
  }

  function crossRelations(A, P) {
    const nA = nodesOf(A, 'A'), nP = nodesOf(P, 'P');
    const out = [];
    stemNodes(nA).forEach((a) => stemNodes(nP).forEach((p) => out.push.apply(out, pairRules('cross', a, p))));
    branchNodes(nA).forEach((a) => branchNodes(nP).forEach((p) => out.push.apply(out, pairRules('cross', a, p))));
    out.push.apply(out, groupCross(nA, nP, A.unknown.length > 0, P.unknown.length > 0));
    // 천간↔지장간: 위치 조건 미정 → 후보. 범위: 일간 ↔ 상대 지지 지장간.
    [[nA, nP], [nP, nA]].forEach(([own, other]) => {
      const day = own.find((n) => n.pos === 'day' && n.layer === 'S');
      branchNodes(other).forEach((b) => {
        b.info.hidden.forEach((h) => {
          const c = pairIn(RULES.stemCombine, day.char, h.char);
          if (!c) return;
          const mem = day.who === 'A' ? [ref(day), ref(b, h)] : [ref(b, h), ref(day)];
          out.push(mk('cross', '암합', '천간-지장간', '후보', mem, { hanja: '暗合', label: '암합 후보', rule: 'R-AM-SH ' + day.char + h.char, stems: [day.char, h.char], note: '천간↔지장간 조합(' + hk(day.char) + '–' + hk(b.char) + '의 ' + h.role + ' ' + hk(h.char) + '). 허용 위치 조건이 정해지지 않아 후보로만 둠.' }));
        });
      });
    });
    return out;
  }

  /* ───────── 공망 ───────── */
  function sunGong(p) {
    const idx = gapjaIndex(p.s, p.b);
    const start = idx - (idx % 10);
    return {
      basisName: pillarName(p),
      sun: GAPJA[start].name + '순',
      sunK: STEM_K[GAPJA[start].s] + BRANCH_K[GAPJA[start].b] + '순',
      empty: [BRANCHES[(start + 10) % 12], BRANCHES[(start + 11) % 12]],
    };
  }
  const BASIS_LABEL = { day: '일주 기준', year: '연주 기준' };

  /** from 의 basis 기둥으로 순공을 잡고, to 의 지지에서 실제 걸린 자리를 찾는다. */
  function gongmang(from, fromWho, to, toWho, basis) {
    basis = basis || 'day';
    const bp = from.pillars[basis];
    if (!bp) return { basis, available: false, fromWho, toWho, reason: (basis === 'day' ? '일주' : '연주') + ' 미상' };
    const sg = sunGong(bp);
    const self = from === to;
    const seats = POS.filter((pos) => !(self && pos === basis)).map((pos) => {
      const p = to.pillars[pos];
      if (!p) return { pos, status: 'unknown' };
      const c = BRANCHES[p.b];
      return { pos, char: c, status: sg.empty.includes(c) ? 'hit' : 'clear' };
    });
    return Object.assign({ basis, basisLabel: BASIS_LABEL[basis], available: true, fromWho, toWho, self, seats }, sg);
  }

  function gmRelations(gm, scope) {
    if (!gm.available) return [];
    return gm.seats
      .filter((s) => s.status === 'hit')
      .map((s) => {
        const basisNode = { id: gm.fromWho + '-' + gm.basis + '-B', who: gm.fromWho, pos: gm.basis, layer: 'P', char: gm.basisName };
        const target = { id: gm.toWho + '-' + s.pos + '-B', who: gm.toWho, pos: s.pos, layer: 'B', char: s.char };
        return mk(scope, '공망', '공망', '성립', [basisNode, target], { hanja: '空亡', label: '공망', gm, dir: gm.fromWho + '→' + gm.toWho, rule: 'R-GM-' + gm.basis.toUpperCase() + ' ' + gm.sun });
      });
  }

  /* ───────── 오행 분포 (겉글자와 지장간 분리) ───────── */
  function elementProfile(chart) {
    const prof = { unknown: chart.unknown.slice() };
    ELS.forEach((e) => (prof[e] = { surface: [], hidden: [] }));
    POS.forEach((pos) => {
      const p = chart.pillars[pos];
      if (!p) return;
      const s = STEMS[p.s], b = BRANCHES[p.b];
      prof[STEM_EL[p.s]].surface.push({ pos, layer: 'S', char: s });
      prof[BRANCH_EL[p.b]].surface.push({ pos, layer: 'B', char: b });
      branchInfo(b).hidden.forEach((h) => prof[h.el].hidden.push({ pos, branch: b, stem: h.char, role: h.role }));
    });
    return prof;
  }
  /** 회귀 방지: 겉글자에 없다고 지장간에도 없다고 쓰지 않는다. 미상 기둥이 있으면 없다고 확정하지 않는다. */
  function elementStatement(prof, el) {
    const s = prof[el].surface.length, h = prof[el].hidden.length;
    const hl = prof[el].hidden.map((x) => hk(x.branch) + '의 ' + x.role + ' ' + hk(x.stem)).join(', ');
    const unk = prof.unknown.map((p) => POS_K[p]).join('·');
    if (s > 0) return '겉글자 ' + s + '개' + (h ? ' · 지장간 ' + h + '개' : ' · 지장간 0개');
    if (h > 0) return '겉글자에는 없음 · 지장간에는 있음 (' + hl + ')';
    if (prof.unknown.length) return '알려진 기둥의 겉글자·지장간에는 없음 · ' + unk + ' 미상이라 없다고 확정하지 않음';
    return '겉글자와 채택 지장간표 모두에 없음';
  }

  /* ───────── 겹침: 같은 지지에 공망 + 다른 관계 ───────── */
  function overlapsFor(rels) {
    const gms = rels.filter((r) => r.family === '공망');
    const others = rels.filter((r) => r.family !== '공망');
    const out = [];
    gms.forEach((g) => {
      const t = g.members[1];
      const rs = others.filter((r) => r.members.some((m) => m.id === t.id));
      if (rs.length) out.push({ nodeId: t.id, who: t.who, pos: t.pos, char: t.char, gm: g, rels: rs });
    });
    return out;
  }

  /* ───────── 덕질 해석용 신호 정리 ───────── */
  // 문장을 고치면 TAG_SET 도 올린다. 설문의 statement_id(TAG1-OVAM 등)가 같은 문장만 가리켜야 한다.
  const TAG_SET = 'TAG1';
  const TAGS = {
    ovam: '내 빈자리에 숨은 합으로 앉은 사람',
    ov: '내 빈자리(공망)에 앉은 사람',
    ovpa: '그쪽 빈자리에 내가 앉게 되는 사람',
    day: '첫눈에 결이 맞물린 사람',
    surf: '겉에서 먼저 맞물린 사람',
    hid: '안 보이는 데서 묶인 사람',
    seat: '곁에 두면 편한 자리의 사람',
    fric: '부딪혀서 눈에 띈 사람',
    none: '계산된 신호가 적은 사람',
  };
  const isSurface = (r) => r.members.every((m) => m.layer === 'S');
  function signals(an) {
    const c = an.cross.filter((r) => r.family !== '공망');
    const gm = an.cross.filter((r) => r.family === '공망');
    const daySS = (r) => r.members.some((m) => m.who === 'A' && m.pos === 'day' && m.layer === 'S') && r.members.some((m) => m.who === 'P' && m.pos === 'day' && m.layer === 'S');
    const dayAny = (r) => r.members.some((m) => m.pos === 'day' && m.layer === 'S');
    const surface = c.filter(isSurface);
    const surfHap = surface.filter((r) => r.kind === '천간합');
    const seat = c.filter((r) => !isSurface(r) && r.family !== '암합');
    const hidden = c.filter((r) => r.family === '암합');
    const friction = c.filter((r) => ['충', '형', '파', '해'].includes(r.family) && r.status !== '후보');
    const bondSeat = seat.filter((r) => r.family === '합' && r.status !== '후보');
    const ov = an.overlaps;
    const ovAP = ov.filter((o) => o.gm.gm.fromWho === 'A');
    const ovPA = ov.filter((o) => o.gm.gm.fromWho === 'P');
    const ovAm = ovAP.filter((o) => o.rels.some((r) => r.kind === '암합'));
    let tagKey = 'none';
    if (ovAm.length) tagKey = 'ovam';
    else if (ovAP.length) tagKey = 'ov';
    else if (ovPA.length) tagKey = 'ovpa';
    else if (surfHap.some(daySS)) tagKey = 'day';
    else if (surfHap.length) tagKey = 'surf';
    else if (hidden.some((r) => r.status === '성립')) tagKey = 'hid';
    else if (bondSeat.length) tagKey = 'seat';
    else if (friction.length) tagKey = 'fric';
    const tag = TAGS[tagKey];

    // 처음 눈길이 간 지점
    let first = surfHap.find(daySS) || surfHap.find(dayAny) || surfHap[0] || surface.find((r) => r.kind === '천간충') || bondSeat.find((r) => r.members.some((m) => m.pos === 'year' || m.pos === 'month')) || null;
    // 오래 보게 되는 지점
    let long = null, longOverlap = null;
    if (ov.length) {
      longOverlap = ovAm[0] || ovAP[0] || ov[0];
      long = longOverlap.rels.find((r) => r.kind === '암합') || longOverlap.rels[0];
    } else long = hidden.find((r) => r.status === '성립') || bondSeat.find((r) => r.status === '완성') || bondSeat[0] || null;
    return {
      tag, tagKey, first, long, longOverlap,
      counts: {
        surface: surface.length,
        seat: seat.filter((r) => r.status !== '후보').length,
        seatCand: seat.filter((r) => r.status === '후보').length,
        hidden: hidden.filter((r) => r.status === '성립').length,
        hiddenCand: hidden.filter((r) => r.status === '후보').length,
        voidAP: gm.filter((r) => r.gm.fromWho === 'A').length,
        voidPA: gm.filter((r) => r.gm.fromWho === 'P').length,
        friction: friction.length,
        overlap: ov.length,
      },
    };
  }

  /* ───────── 전체 분석 ───────── */
  function analyze(A, P, names) {
    names = names || { A: '나', P: '상대' };
    const natalA = natalRelations(A, 'A');
    const natalP = natalRelations(P, 'P');
    const cross = crossRelations(A, P);
    const gm = {
      natalA: gongmang(A, 'A', A, 'A', 'day'),
      natalP: gongmang(P, 'P', P, 'P', 'day'),
      AtoP: gongmang(A, 'A', P, 'P', 'day'),
      PtoA: gongmang(P, 'P', A, 'A', 'day'),
    };
    const gmYear = {
      natalA: gongmang(A, 'A', A, 'A', 'year'),
      natalP: gongmang(P, 'P', P, 'P', 'year'),
      AtoP: gongmang(A, 'A', P, 'P', 'year'),
      PtoA: gongmang(P, 'P', A, 'A', 'year'),
    };
    const rels = {
      natalA: natalA.concat(gmRelations(gm.natalA, 'natalA')),
      natalP: natalP.concat(gmRelations(gm.natalP, 'natalP')),
      cross: cross.concat(gmRelations(gm.AtoP, 'cross'), gmRelations(gm.PtoA, 'cross')),
    };
    const an = {
      version: VERSION,
      A, P,
      nodes: { A: nodesOf(A, 'A'), P: nodesOf(P, 'P') },
      natalA: rels.natalA,
      natalP: rels.natalP,
      cross: rels.cross,
      gm, gmYear,
      elements: { A: elementProfile(A), P: elementProfile(P) },
    };
    an.overlaps = overlapsFor(an.cross);
    an.overlapsNatal = { A: overlapsFor(an.natalA), P: overlapsFor(an.natalP) };
    an.signals = signals(an);
    an.conditions = conditions(an, names);
    return an;
  }

  /* ───────── 해석이 달라지는 조건 ───────── */
  function conditions(an, nm) {
    const out = [];
    // 1) 미상 기둥
    ['A', 'P'].forEach((w) => {
      const ch = an[w];
      if (!ch.unknown.length) return;
      const where = ch.unknown.map((p) => POS_B[p]).join('·');
      out.push({ type: 'unknown', who: w, text: nm[w] + '의 ' + ch.unknown.map((p) => POS_K[p]).join('·') + ' 미상 — 그 자리가 들어가는 관계는 판정하지 않았고, 결과에서 "없음"이 아니라 "미확인"입니다.' });
      const other = w === 'A' ? an.gm.PtoA : an.gm.AtoP;
      if (other.available) out.push({ type: 'unknown-gm', who: w, text: nm[w] + '의 ' + where + '가 ' + other.empty.map(hk).join('·') + ' 가운데 하나라면 ' + nm[w === 'A' ? 'P' : 'A'] + ' 일주(' + other.basisName + ') 기준 공망에 걸립니다.' });
      const own = w === 'A' ? an.gm.natalA : an.gm.natalP;
      if (own.available) out.push({ type: 'unknown-gm', who: w, text: nm[w] + '의 ' + where + '가 ' + own.empty.map(hk).join('·') + ' 가운데 하나라면 ' + nm[w] + ' 원국 공망(일주 ' + own.basisName + ' 기준)에 걸립니다.' });
    });
    an.cross.concat(an.natalA, an.natalP).filter((r) => r.completion === '미확인' && r.missing && r.missing.length === 1).forEach((r) => {
      out.push({ type: 'complete-if', rel: r.id, text: r.group.join('') + (r.kind === '반합' ? ' 삼합' : ' 삼형') + ': 미상 기둥에 ' + josa(hk(r.missing[0]), '이', '가') + ' 있으면 완성, 없으면 지금처럼 후보. 현재 판정은 "후보 · 완성 여부 미확인".' });
    });
    // 2) 지장간표 의존
    an.cross.filter((r) => r.kind === '천간-지장간').forEach((r) => {
      const m = r.members.find((x) => x.hidden);
      if (m.hiddenRole !== '정기') out.push({ type: 'table', rel: r.id, text: hk(m.char) + '의 ' + m.hiddenRole + ' ' + hk(m.hidden) + '에 기대는 후보입니다. ' + m.hiddenRole + '를 표기하지 않는 지장간표를 쓰면 이 후보는 사라집니다.' });
    });
    ['A', 'P'].forEach((w) => {
      const prof = an.elements[w];
      ELS.forEach((e) => {
        if (prof[e].surface.length === 0 && prof[e].hidden.length > 0 && prof[e].hidden.every((h) => h.role !== '정기')) {
          out.push({ type: 'table', who: w, text: nm[w] + '의 ' + e + '(' + EL_K[e] + ')는 겉글자에 없고 ' + prof[e].hidden.map((h) => hk(h.branch) + '의 ' + h.role + ' ' + hk(h.stem)).join(', ') + '로만 있습니다. 이 자리를 비워 두는 지장간표를 쓰면 "지장간에도 없음"으로 바뀝니다.' });
        }
      });
    });
    // 3) 합과 합화
    const haps = an.cross.filter((r) => r.family === '합' && r.status !== '후보');
    if (haps.length) out.push({ type: 'hwa', text: '두 사람 사이 합 ' + haps.length + '건은 "합 성립"까지만 판정했습니다. 합화(化)는 월령·투간 등 조건이 필요해 v1에서 보류합니다.' });
    return out;
  }

  /* ───────── 설명 문장 (계산 결과만 읽는다) ───────── */
  const POS_MEANING = {
    year: '멀리서 먼저 보이는 면',
    month: '활동·일상의 틀',
    'day-S': '본인의 결',
    'day-B': '가까이 있을 때 보이는 면',
    hour: '오래 볼수록 드러나는 면',
  };
  const posMeaning = (m) => (m.pos === 'day' ? POS_MEANING['day-' + (m.layer === 'S' ? 'S' : 'B')] : POS_MEANING[m.pos]);

  const FANDOM = {
    천간합: '드러난 글자끼리 합으로 맞물립니다. 이 제품은 이것을 "처음 눈길이 간 지점"으로 읽습니다.',
    천간충: '드러난 글자끼리 맞부딪칩니다. 낯섦과 긴장이 시선을 끄는 지점으로 읽습니다.',
    육합: '지지끼리 짝을 이룹니다. 무리 없이 붙어 있는 편안한 자리로 읽습니다.',
    삼합: '세 글자가 모여 한 흐름(局)을 이룹니다. 함께 놓일 때 그림이 완성되는 지점으로 읽습니다.',
    방합: '같은 계절의 세 글자가 모입니다. 같은 분위기로 묶이는 지점으로 읽습니다.',
    반합: '흐름의 일부만 맞습니다. 완성이 아니므로 "가능성이 걸린 지점" 정도로만 읽습니다.',
    지지충: '자리끼리 맞부딪칩니다. 자극과 긴장으로 눈에 띄는 지점으로 읽습니다.',
    삼형: '세 글자가 모두 모인 형입니다. 마찰과 조정이 큰 지점으로 읽습니다.',
    '삼형 부분': '형의 일부만 있습니다. 완성이 아니므로 신경이 쓰일 수 있는 지점 정도로만 읽습니다.',
    상형: '서로 거슬리게 하는 형입니다. 신경이 쓰이는 지점으로 읽습니다.',
    자형: '같은 글자가 겹쳐 스스로를 조이는 형입니다. 비슷해서 오히려 신경 쓰이는 지점으로 읽습니다.',
    파: '어긋나는 관계입니다. 기대와 다른 반응이 나오는 지점으로 읽습니다.',
    해: '미묘하게 엇갈리는 관계입니다. 설명하기 어려운 거슬림으로 읽습니다.',
    암합: '겉글자에는 보이지 않는 지장간끼리 합을 이룹니다. 이유를 말로 설명하기 어려운 끌림, "오래 보게 되는 지점"으로 읽습니다.',
    '천간-지장간': '한쪽의 드러난 글자가 상대의 숨은 글자와 합을 이룰 수 있는 조합입니다. 위치 조건이 정해지지 않아 해석을 붙이지 않고 후보로만 둡니다.',
    공망: '일주 기준으로 비어 있는 자리에 상대의 글자가 앉습니다. 공망은 "없음"이 아니라 "비어 있음"의 표지라서, 채워지지 않는 자리를 계속 바라보는 감각으로 읽습니다.',
  };

  const LIMITS_COMMON = '오락·자기 탐색용입니다. 상대의 속마음, 성적 지향, 실제 교제 가능성을 판정하지 않습니다.';
  function limitsFor(r) {
    const out = [];
    if (r.family === '합') out.push('합 성립과 합화(化)는 별개입니다. v1은 합화를 판정하지 않습니다.');
    if (r.status === '후보') out.push('후보는 완성이 아닙니다.' + (r.completion === '미확인' ? ' 미상 기둥 때문에 완성 여부를 확인할 수 없습니다.' : r.completion === '미완성' ? ' 모든 기둥이 확인된 상태에서 완성 글자가 없습니다.' : ''));
    if (r.family === '공망') out.push('일주 기준 순공만 씁니다. 연주 기준은 결과가 다를 수 있어 별도 보기로만 둡니다. 충·합 하나로 공망이 풀렸다고 보지 않습니다.');
    if (r.kind === '암합') out.push('지지 간 암합은 검토 목록 세 쌍(寅丑·卯申·午亥)만 확정합니다. 지장간 구성은 채택표 v1을 따릅니다.');
    if (r.kind === '천간-지장간') out.push('허용 위치 조건이 정해지지 않은 조합이라 확정 판정이 없습니다.');
    if (r.scope === 'cross') out.push('원국 규칙을 두 명식 사이에 적용한 것은 제품이 채택한 비교 방식입니다.');
    out.push('자리 해석(년주=멀리서 보이는 면 등)은 고전 궁위론을 단순화한 제품 관례입니다.');
    out.push(LIMITS_COMMON);
    return out;
  }

  function memberText(m, names) {
    if (m.layer === 'P') return names[m.who] + ' ' + POS_K[m.pos] + ' ' + hkPair(m.char);
    const base = names[m.who] + ' ' + (m.layer === 'S' ? POS_S[m.pos] : POS_B[m.pos]) + ' ' + hk(m.char);
    return m.hidden ? base + '의 ' + m.hiddenRole + ' ' + hk(m.hidden) : base;
  }

  function gmChain(gm, names) {
    if (!gm.available) return { basisLabel: BASIS_LABEL[gm.basis], available: false, text: BASIS_LABEL[gm.basis] + ': ' + names[gm.fromWho] + ' ' + gm.reason + '으로 계산할 수 없음' };
    const seatTxt = gm.seats.map((s) => {
      const where = names[gm.toWho] + ' ' + POS_B[s.pos];
      if (s.status === 'unknown') return { pos: s.pos, status: s.status, text: where + ' 미상 → 미확인' };
      return { pos: s.pos, status: s.status, text: where + ' ' + hk(s.char) + (s.status === 'hit' ? ' → 걸림' : ' → 해당 없음') };
    });
    const hits = gm.seats.filter((s) => s.status === 'hit');
    const unk = gm.seats.filter((s) => s.status === 'unknown');
    const verdict = hits.length
      ? hits.map((s) => names[gm.toWho] + ' ' + POS_B[s.pos] + ' ' + hk(s.char)).join(', ') + '에 걸림' + (unk.length ? ' · ' + unk.map((s) => POS_B[s.pos]).join('·') + ' 미확인' : '')
      : unk.length
      ? '알려진 자리에는 걸린 곳 없음 · ' + unk.map((s) => POS_B[s.pos]).join('·') + ' 미확인'
      : '걸린 자리 없음 (확인된 자리 전체)';
    return {
      basisLabel: gm.basisLabel,
      available: true,
      title: gm.basisLabel + ' 순공 · ' + names[gm.fromWho] + (gm.self ? ' 원국' : ' → ' + names[gm.toWho]),
      steps: [
        { k: '기준 간지', v: hkPair(gm.basisName) + ' — ' + names[gm.fromWho] + ' ' + (gm.basis === 'day' ? '일주' : '연주') },
        { k: '순', v: gm.sun + ' (' + gm.sunK + ')' },
        { k: '공망 두 글자', v: gm.empty.map(hk).join(' · ') },
        { k: '실제 걸린 자리', v: verdict },
      ],
      seats: seatTxt,
      verdict: gm.basisLabel + ': ' + verdict,
    };
  }

  /** 관계 상세: 판정 → 실제 글자 → 지장간·십성 → 공망과 겹치는 자리 → 덕질 해석 → 해석의 한계 */
  function explainRelation(r, an, names) {
    const scopeK = { natalA: names.A + ' 원국', natalP: names.P + ' 원국', cross: '두 명식 사이' }[r.scope];
    const verdict = {
      title: r.kind === '공망' ? '공망(空亡) · ' + r.gm.basisLabel + ' · ' + names[r.gm.fromWho] + (r.gm.self ? ' 원국' : ' → ' + names[r.gm.toWho]) : r.kind + (r.hanja ? '(' + r.hanja + ')' : '') + ' · ' + r.status + (r.completion ? ' · 완성 여부 ' + r.completion : ''),
      scope: scopeK,
      rule: r.rule + ' · ' + VERSION,
      note: r.note || '',
    };
    if (r.kind === '공망') verdict.chain = gmChain(r.gm, names);
    const letters = r.members.map((m) => {
      if (m.layer === 'P') return { who: names[m.who], pos: POS_K[m.pos], layer: '기둥(공망 기준)', char: hkPair(m.char), el: '—' };
      const info = m.layer === 'S' ? stemInfo(m.char) : branchInfo(m.char);
      return { who: names[m.who], pos: POS_K[m.pos], layer: m.layer === 'S' ? '천간' : '지지', char: hk(m.char), el: info.el + '(' + EL_K[info.el] + ') · ' + info.yy + (m.layer === 'B' ? ' (표면)' : ''), hidden: m.hidden ? m.hiddenRole + ' ' + hk(m.hidden) : '' };
    });
    // 공망과 겹치는 자리 (같은 지지일 때만)
    const gmRels = an[r.scope].filter((x) => x.family === '공망');
    const gmOverlap = [];
    if (r.family !== '공망') {
      r.members.filter((m) => m.layer === 'B').forEach((m) => {
        gmRels.filter((g) => g.members[1].id === m.id).forEach((g) => gmOverlap.push(memberText(m, names) + ' — ' + names[g.gm.fromWho] + ' ' + g.gm.basisLabel + ' 순공(' + g.gm.sun + ': ' + g.gm.empty.join('·') + ')에 걸림'));
      });
    } else {
      const t = r.members[1];
      an[r.scope].filter((x) => x.family !== '공망' && x.members.some((m) => m.id === t.id)).forEach((x) => gmOverlap.push('같은 지지 ' + memberText(t, names) + '에 ' + x.label + (x.status === '후보' ? '' : ' (' + x.status + ')') + '도 걸림'));
    }
    // 덕질 해석
    const fandom = [];
    const base = FANDOM[r.kind] || '';
    if (r.family === '공망') {
      fandom.push(names[r.gm.toWho] + '의 ' + POS_B[r.members[1].pos] + ' — ' + posMeaning(r.members[1]) + ' — 가 ' + names[r.gm.fromWho] + ' 쪽에서 비어 있는 자리입니다. ' + base);
    } else {
      const seats = r.members.filter((m) => m.layer !== 'P').map((m) => names[m.who] + ' ' + (m.layer === 'S' ? POS_S[m.pos] : POS_B[m.pos]) + '(' + posMeaning(m) + ')');
      fandom.push(seats.join(' ↔ ') + '. ' + base);
    }
    if (gmOverlap.length && r.family !== '공망') fandom.push('같은 지지에서 공망과 이 관계가 함께 걸립니다. 이 제품은 이런 겹침을 "오래 보게 되는 지점"의 가장 강한 근거로 둡니다.');
    if (gmOverlap.length && r.family === '공망') fandom.push('비어 있는 자리에 다른 관계 신호가 함께 걸려 있어, 이 자리가 지도에서 가장 밀도가 높은 곳입니다.');
    return { verdict, letters, gmOverlap, fandom, limits: limitsFor(r) };
  }

  /** 노드 상세에 쓰는 공망 상태 (현재 범위 기준) */
  function nodeGmStatus(node, an, scope, names) {
    if (node.layer !== 'B') return null;
    let gm;
    if (scope === 'cross') gm = node.who === 'P' ? an.gm.AtoP : an.gm.PtoA;
    else gm = scope === 'natalA' ? an.gm.natalA : an.gm.natalP;
    if (!gm.available) return gm.basisLabel + ': 계산 불가';
    if (gm.self && node.pos === gm.basis) return gm.basisLabel + ': 기준 기둥 자신 — 자기 일지는 자기 순공에 걸리지 않음';
    const seat = gm.seats.find((s) => s.pos === node.pos);
    if (!seat) return null;
    const who = names[gm.fromWho] + (gm.self ? ' 원국' : '');
    if (seat.status === 'unknown') return gm.basisLabel + '(' + who + ', ' + gm.sun + '): 미상 → 미확인';
    return gm.basisLabel + '(' + who + ', ' + gm.sun + ' · ' + gm.empty.join('·') + '): ' + (seat.status === 'hit' ? '걸림' : '해당 없음');
  }

  /* ───────── 요약 ───────── */
  function evidenceLine(an, names) {
    const s = an.signals;
    const parts = [];
    if (s.longOverlap) {
      const o = s.longOverlap;
      const g = o.gm.gm;
      parts.push(names[g.fromWho] + ' 일주(' + hkPair(g.basisName) + ') 기준 공망 ' + g.empty.join('·') + '에 ' + names[g.toWho] + ' ' + POS_B[o.pos] + ' ' + josa(hk(o.char), '이', '가') + ' 걸리고, 같은 글자에 ' + o.rels.map((r) => r.label).join(' · ') + ' 신호가 함께 겹칩니다');
    } else if (s.long) parts.push('오래 보게 되는 지점: ' + s.long.label + ' (' + s.long.members.map((m) => memberText(m, names)).join(' ↔ ') + ')');
    if (s.first) parts.push('처음 눈길: ' + s.first.label + ' (' + s.first.members.map((m) => memberText(m, names)).join(' ↔ ') + ')');
    if (!parts.length) parts.push('알려진 기둥 기준으로 두 사람 사이 판정 신호가 적습니다');
    return parts.join('. ') + '.';
  }

  /** 같은 매력(같은 관계 종류)에도 반응이 다른 이유 */
  function sameKindContrast(anB, anC, names) {
    const kinds = ['천간합', '육합', '삼합', '반합', '암합', '지지충', '파', '해', '상형'];
    const out = [];
    kinds.forEach((k) => {
      const rb = anB.cross.filter((r) => r.kind === k), rc = anC.cross.filter((r) => r.kind === k);
      if (!rb.length || !rc.length) return;
      const ovB = rb.filter((r) => anB.overlaps.some((o) => o.rels.includes(r)));
      const ovC = rc.filter((r) => anC.overlaps.some((o) => o.rels.includes(r)));
      const seats = (rs, nm) => rs.map((r) => r.members.map((m) => memberText(m, nm)).join(' ↔ ')).join(' / ');
      let diff;
      if (ovB.length && !ovC.length) diff = names.B + ' 쪽은 공망이 걸린 지지와 겹치고, ' + names.C + ' 쪽은 겹치지 않습니다.';
      else if (ovC.length && !ovB.length) diff = names.C + ' 쪽은 공망이 걸린 지지와 겹치고, ' + names.B + ' 쪽은 겹치지 않습니다.';
      else diff = '공망과의 겹침은 같고, 자리가 다릅니다.';
      out.push({ kind: k, b: seats(rb, { A: names.A, P: names.B }), c: seats(rc, { A: names.A, P: names.C }), diff });
    });
    return out;
  }

  function summary(anB, anC, names) {
    const tB = anB.signals.tag;
    if (!anC) return { line: names.Brole + '는 ' + tB + '.', short: tB };
    const tC = anC.signals.tag;
    return { line: names.Brole + '는 ' + tB + ', ' + names.Crole + '는 ' + tC + '.', short: tB + ' / ' + tC };
  }

  /* ───────── 사례 처리 현황 (이 프로토타입에 들어온 실제 사례) ───────── */
  const CASE_REVIEW = {
    docsRead: 0,
    distinctPeople: 0,
    peopleWithFeedback: 0,
    note: '이 대화와 작업 폴더에서 열린 사주 사례 문서가 없었습니다. 첨부는 시각 참고 이미지 3장뿐입니다. 아래 예제는 모두 가상 데이터이며 문장 규칙은 사례에서 승격하지 않았습니다.',
    schema: ['익명 ID', '명식 근거', '적용 규칙과 판정', '풀이 문장 유형', '맞았다고 한 지점', '빗나간 점', '확인 불가', '질문에서 먼저 주어진 정보인지'],
    rows: [],
  };

  return {
    VERSION, RULES, STEMS, STEM_K, BRANCHES, BRANCH_K, ELS, EL_K, EL_KEY, STEM_EL, BRANCH_EL, POS, POS_K, POS_S, POS_B, GAPJA,
    hk, hkPair, josa, parsePillar, parsePaste, buildChart, stemInfo, branchInfo, tenGod, nodesOf, nodeLabel,
    natalRelations, crossRelations, sunGong, gongmang, gmChain, elementProfile, elementStatement,
    analyze, explainRelation, nodeGmStatus, memberText, posMeaning, evidenceLine, sameKindContrast, summary,
    FANDOM, LIMITS_COMMON, CASE_REVIEW, TAG_SET, TAGS, pillarName,
  };
});
