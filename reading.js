/* 빠순사주 / BIAS ATLAS — 풀이
 * engine.js(BA-RULES)의 확정된 판정은 그대로 두고, 어떤 글자가 어느 자리에서 만났는지에 따라 phrases.js 의 글을 골라 엮는다.
 * 본문(paras)에는 쉬운 말만, 근거(detail)에는 글자·자리·판정·한계를 쓴다.
 * 서버도 이 파일로 문장 번호와 주 규칙을 확인한다. 순수 함수만 둔다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'), require('./phrases.js'));
  else root.BiasReading = factory(root.BiasEngine, root.BiasPhrases);
})(typeof self !== 'undefined' ? self : this, function (E, T) {
  'use strict';
  const VERSION = 'BA-READ-v3.0.0';
  const TOPICS = { entry: '처음 눈이 간 이유', retention: '계속 돌아보는 장면', distance: '거리감이 생기는 지점' };
  const RULE_K = { gongmang: '공망', amhap: '암합', hap: '합', hyeong: '형', chung: '충', pa: '파', hae: '해', other: '십성' };
  const RULE_OF = { 공망: 'gongmang', 암합: 'amhap', 합: 'hap', 형: 'hyeong', 충: 'chung', 파: 'pa', 해: 'hae' };
  const TEN = Object.keys(T.N), SEATS = ['Y', 'M', 'D', 'H'], GROUPS = ['비겁', '식상', '재성', '관성', '인성'], ROUGH = ['충', '형', '파', '해'];
  const groupOf = (ten) => GROUPS[Math.floor(TEN.indexOf(ten) / 2)];
  const S = { year: 'Y', month: 'M', day: 'D', hour: 'H' }, WEIGHT = { day: 3, month: 2, year: 1, hour: 1 };
  const uniq = (l) => Array.from(new Set(l));

  /* ───────── 말 만들기 ───────── */
  const batchim = (w) => { const c = w.charCodeAt(w.length - 1); return c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 : 0; };
  /** 앞말의 받침에 맞는 조사만 돌려준다 */
  const J = (w, a, b) => (batchim(w) ? a : b);
  const JOSA = { 이: ['이', '가'], 을: ['을', '를'], 은: ['은', '는'], 과: ['과', '와'], 이야: ['이야', '야'], 이라: ['이라', '라'], 이라서: ['이라서', '라서'], 이라는: ['이라는', '라는'], 이고: ['이고', '고'], 이면: ['이면', '면'], 이나: ['이나', '나'], 으로: ['으로', '로'] };
  const josa = (w, j) => { w = w.replace(/\([^)]*\)$/, ''); return j === '으로' && batchim(w) === 8 ? '로' : J(w, JOSA[j][0], JOSA[j][1]); };
  const js = (w, j) => w + josa(w, j);
  /** '{it을}' 같은 자리에 낱말과 조사를 채운다 */
  const fill = (text, o) => text.replace(/\{([a-z]+)([가-힣]*)\}/g, (_, k, j) => {
    return j ? js(o[k], j) : o[k];
  });
  const firstLine = (p) => { const m = p.match(/^.*?[.?!](?=\s|$)/); return m ? m[0] : p; };

  /* ───────── 설문에 쓰는 문장 번호 ─────────
   * 번호는 표의 차례로 정해진다(열 가지 × 네 자리, 다섯 관계 × 다섯 갈래). 뜻이 바뀌면 VERSION 을 올린다.
   * 같은 문장도 근거가 다를 수 있어서, 서버에는 '번호.주규칙.보조규칙…' 모양으로 보낸다. */
  const BY_CODE = {}, CODE = {};
  (function () {
    const n = { EN: 0, RE: 0, DI: 0 };
    const add = (p, key, topic, text) => { const code = 'R3-' + p + '-' + String(++n[p]).padStart(2, '0'); CODE[key] = code; BY_CODE[code] = { code, key, topic, text }; };
    TEN.forEach((t) => add('EN', 'EN-' + t, 'entry', T.HOOK[t].t));
    TEN.forEach((t) => SEATS.forEach((s) => add('RE', 'RE-' + t + '-' + s, 'retention', T.MOTIF[t][s].t)));
    ['충', '형', '파', '해', '공망'].forEach((r) => GROUPS.forEach((g) => add('DI', 'DI-' + r + '-' + g, 'distance', T.STEP[r][g].t)));
  })();
  function statement(ref) {
    const m = /^(R3-(?:EN|RE|DI)-\d\d)((?:\.[a-z]+){0,7})$/.exec(String(ref || ''));
    if (!m || !Object.prototype.hasOwnProperty.call(BY_CODE, m[1])) return null;
    const rules = m[2].split('.').filter(Boolean);
    if (rules.some((r) => !Object.prototype.hasOwnProperty.call(RULE_K, r)) || uniq(rules).length !== rules.length) return null;
    return Object.assign({}, BY_CODE[m[1]], { rule: rules[0] || null, tags: rules.slice(1) });
  }

  /* ───────── 원국 먼저: 월령·통근·투간 ───────── */
  const PRODUCE = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
  function natal(chart, who) {
    const day = E.stemInfo(E.STEMS[chart.pillars.day.s]);
    const known = E.POS.filter((p) => chart.pillars[p]);
    const helps = (el) => el === day.el || PRODUCE[el] === day.el;
    const out = { who, day, unknown: chart.unknown.slice(), roots: [], out: [], month: null };
    known.forEach((p) => {
      const b = E.branchInfo(E.BRANCHES[chart.pillars[p].b]);
      if (p === 'month') out.month = { char: b.char, main: b.main.char, el: b.main.el, helps: helps(b.main.el), ten: E.tenGod(day.char, b.main.char).k };
      b.hidden.forEach((h) => {
        if (h.el === day.el) out.roots.push({ pos: p, char: b.char, stem: h.char, role: h.role });
        known.forEach((q) => { if (E.STEMS[chart.pillars[q].s] === h.char && !(q === 'day')) out.out.push({ from: p, char: b.char, stem: h.char, at: q, role: h.role }); });
      });
    });
    const t = [], hk = E.hk;
    t.push(out.month ? '월지 ' + hk(out.month.char) + '의 정기 ' + hk(out.month.main) + J(E.stemInfo(out.month.main).read, '은', '는') + ' 일간 ' + hk(day.char) + '에게 ' + out.month.ten + '. ' + (out.month.helps ? '월령이 일간을 돕는 쪽이야.' : '월령이 일간을 돕는 쪽은 아니야.') : '월주를 몰라 월령은 판단하지 않았어.');
    t.push(out.roots.length ? '일간은 ' + out.roots.map((r) => E.POS_B[r.pos] + ' ' + hk(r.char) + ' 속 ' + hk(r.stem)).join(', ') + '에 뿌리가 있어.' : (out.unknown.length ? '알려진 자리에서는 일간의 뿌리(통근)를 찾지 못했어.' : '일간의 뿌리(통근)가 없어.'));
    t.push(out.out.length ? '지장간이 천간에 드러난(투간) 글자는 ' + uniq(out.out.map((o) => E.POS_S[o.at] + ' ' + hk(o.stem))).join(', ') + '.' : '지장간에서 천간으로 드러난 글자는 ' + (out.unknown.length ? '알려진 자리에는 ' : '') + '없어.');
    out.lines = t;
    return out;
  }

  /* ───────── 암합 단계: 후보 / 기준 충족 / 보류 ───────── */
  const CORE_POS = ['month', 'day'];
  function gradeAmhap(an, r) {
    if (r.kind !== '암합') return { grade: '후보', why: '드러난 천간과 지장간 사이의 조합이야. 자리 기준이 정해지지 않아 후보로만 둬.' };
    const block = [];
    r.members.forEach((m) => {
      an.cross.concat(m.who === 'A' ? an.natalA : an.natalP).forEach((x) => {
        if (x === r || x.status === '후보' || !x.members.some((n) => n.id === m.id)) return;
        if (x.kind === '지지충' || x.kind === '육합') block.push(x);
      });
    });
    if (block.length) return { grade: '보류', block, why: '같은 자리에 ' + uniq(block.map((x) => (x.kind === '지지충' ? '충' : x.kind))).join('·') + '이 함께 걸려 있어. 어느 쪽이 먼저인지 정하지 않고 보류했어.' };
    return r.members.every((m) => CORE_POS.includes(m.pos)) ? { grade: '기준 충족', why: '두 글자가 모두 월지나 일지에 있고, 같은 자리에 충이나 육합이 없어.' } : { grade: '후보', why: '글자는 맞지만 월지·일지끼리가 아니라서 후보로 둬.' };
  }

  /* ───────── 두 명식 사이의 선 ─────────
   * 같은 글자끼리의 같은 관계는 자리가 여럿이어도 한 줄이다. 자리 수를 세기로 읽지 않는다. */
  const mem = (r, who) => r.members.find((m) => m.who === who);
  const charAt = (an, who, layer, pos) => { const p = (who === 'A' ? an.A : an.P).pillars[pos]; return p ? (layer === 'S' ? E.STEMS[p.s] : E.BRANCHES[p.b]) : null; };
  const relName = (r) => (r.kind === '천간-지장간' ? '암합(천간과 지장간)' : r.kind === '지지충' ? '충' : r.kind);
  const seat = (m) => (m.layer === 'P' ? E.POS_K : m.layer === 'S' ? E.POS_S : E.POS_B)[m.pos];
  const heavy = (l) => l.slice().sort((x, y) => WEIGHT[y] - WEIGHT[x])[0];
  function lines(an) {
    if (an._lines) return an._lines;
    const map = new Map();
    an.cross.forEach((r) => {
      if (r.family === '공망' && r.gm.fromWho !== 'A') return;
      const a = mem(r, 'A'), p = mem(r, 'P');
      const key = r.group && r.status === '완성' ? r.id : [r.kind, r.family === '공망' ? '' : a.char + (a.hidden || ''), p.char + (p.hidden || ''), (r.group || []).join('')].join('|');
      if (!map.has(key)) map.set(key, { id: key, kind: r.kind, family: r.family, status: r.status, group: r.group, missing: r.missing, completion: r.completion, gm: r.gm, rels: [] });
      map.get(key).rels.push(r);
    });
    an._lines = Array.from(map.values()).map((l) => {
      ['A', 'P'].forEach((w) => {
        const ms = [].concat.apply([], l.rels.map((r) => r.members.filter((m) => m.who === w)));
        const seats = E.POS.filter((p) => ms.some((m) => m.pos === p));
        const main = ms.find((m) => m.pos === heavy(seats));
        l[w] = { who: w, layer: main.layer, char: main.char, hidden: main.hidden, role: main.hiddenRole, pos: main.pos, seats, ids: uniq(ms.map((m) => m.id)), chars: uniq(ms.map((m) => m.char)) };
      });
      l.grade = l.family === '암합' ? l.rels.map((r) => gradeAmhap(an, r)).sort((x, y) => ['기준 충족', '후보', '보류'].indexOf(x.grade) - ['기준 충족', '후보', '보류'].indexOf(y.grade))[0] : null;
      l.firm = l.status !== '후보';
      return l;
    });
    return an._lines;
  }
  const lineOf = (an, r) => lines(an).find((l) => l.rels.includes(r));
  const byWeight = (l) => l.map((r, i) => [r, i, mem(r, 'A') && mem(r, 'P') ? WEIGHT[mem(r, 'A').pos] + WEIGHT[mem(r, 'P').pos] : 0]).sort((x, y) => y[2] - x[2] || x[1] - y[1]).map((x) => x[0]);

  const tenA = (an, stem) => E.tenGod(E.STEMS[an.A.pillars.day.s], stem).k;
  const mainOf = (c) => E.branchInfo(c).main.char;
  /** 관계에서 실제로 쓴 천간(드러난 글자, 암합의 지장간, 아니면 정기) */
  const used = (m) => m.hidden || (m.layer === 'S' ? m.char : mainOf(m.char));
  const point = (an, m) => ({ who: m.who, layer: m.layer, pos: m.pos, char: m.char, stem: used(m), role: m.hiddenRole || (m.layer === 'B' && !m.hidden ? '정기' : m.role || null), ten: tenA(an, used(m)), seat: S[m.pos] });

  /* ───────── 고르기 ───────── */
  const has = (r, who, pos) => r.members.some((m) => m.who === who && m.pos === pos);
  function chooseEntry(an) {
    const c = byWeight(an.cross), hap = c.filter((r) => r.kind === '천간합'), chung = c.filter((r) => r.kind === '천간충');
    const dd = (r) => has(r, 'A', 'day') && has(r, 'P', 'day'), mine = (r) => has(r, 'A', 'day');
    let r;
    if ((r = hap.find(dd))) return { rel: r, how: 'hapDay' };
    if ((r = chung.find(dd))) return { rel: r, how: 'chungDay' };
    if ((r = hap.find(mine))) return { rel: r, how: 'hap' };
    if ((r = chung.find(mine))) return { rel: r, how: 'chung' };
    if ((r = hap.find((x) => has(x, 'P', 'day')))) return { rel: r, how: 'side' };
    return { rel: null, how: 'none' };
  }
  function chooseRetention(an) {
    const c = byWeight(an.cross), am = c.filter((r) => r.kind === '암합').map((r) => ({ r, g: gradeAmhap(an, r) }));
    const ov = an.overlaps.filter((o) => o.gm.gm.fromWho === 'A');
    const gmOf = (r) => { const o = ov.find((x) => x.rels.includes(r)); return o ? o.gm : null; };
    const HAP = ['육합', '삼합', '방합'];
    let x, r;
    if ((x = am.find((y) => y.g.grade !== '보류' && gmOf(y.r)))) return { rel: x.r, grade: x.g, gm: gmOf(x.r) };
    if ((r = c.find((y) => HAP.includes(y.kind) && y.status !== '후보' && gmOf(y)))) return { rel: r, gm: gmOf(r) };
    if ((x = am.find((y) => y.g.grade === '기준 충족'))) return { rel: x.r, grade: x.g };
    if ((r = c.find((y) => y.kind === '육합' && has(y, 'A', 'day') && has(y, 'P', 'day')))) return { rel: r };
    if ((r = c.find((y) => y.kind === '삼합' && y.status === '완성') || c.find((y) => y.kind === '방합' && y.status === '완성'))) return { rel: r };
    if ((r = c.find((y) => y.kind === '육합'))) return { rel: r };
    if ((x = am.find((y) => y.g.grade === '후보'))) return { rel: x.r, grade: x.g };
    return { rel: null };
  }
  function chooseDistance(an, re) {
    // 앞에서 이미 '합'으로 읽은 바로 그 두 글자는 뒤로 미룬다
    const key = (r) => r.members.map((m) => m.id).sort().join(), k0 = re.rel ? key(re.rel) : '';
    const c = byWeight(an.cross).sort((x, y) => (key(x) === k0) - (key(y) === k0));
    const over = (g) => { const o = an.overlaps.find((x) => x.gm === g); return o ? o.rels.filter((r) => ROUGH.includes(r.family) && r.status !== '후보').length : 0; };
    const gms = c.filter((r) => r.family === '공망' && r.gm.fromWho === 'A' && r !== re.gm).sort((x, y) => WEIGHT[y.members[1].pos] - WEIGHT[x.members[1].pos] || over(y) - over(x));
    return c.find((r) => r.kind === '지지충' && has(r, 'A', 'day') && has(r, 'P', 'day')) || c.find((r) => r.kind === '지지충') || c.find((r) => r.family === '형' && r.status !== '후보') || gms[0] || c.find((r) => r.family === '해') || c.find((r) => r.family === '파') || null;
  }

  /* ───────── 이 관계와 글자를 나눠 쓰는 다른 선 ───────── */
  const shares = (l, ids) => l.A.ids.concat(l.P.ids).some((id) => ids.includes(id));
  const around = (an, line, ids) => lines(an).filter((l) => l !== line && l.firm && shares(l, ids));
  const seatsOf = (l, w) => l[w].seats.map((p) => S[p]);

  /* ───────── 본문 엮기 ───────── */
  const base = (key, topic, rule, tags, o) => Object.assign({}, BY_CODE[CODE[key]], { topic, rule, tags: uniq(tags.filter((t) => t && t !== rule)) }, o);
  const refOf = (it) => [it.code, it.rule].concat(it.tags).join('.');

  function entryOf(an, re, page) {
    const b = chooseEntry(an), l = b.rel && lineOf(an, b.rel);
    const p = b.rel ? point(an, mem(b.rel, 'P')) : point(an, { who: 'P', layer: 'S', pos: 'day', char: charAt(an, 'P', 'S', 'day') });
    const a = b.rel ? point(an, mem(b.rel, 'A')) : null, h = T.HOOK[p.ten];
    const aSeat = a && a.seat;
    const frame = b.how === 'hap' || b.how === 'chung' ? T.FRAME[b.how][p.seat] : b.how === 'side' ? T.FRAME.side[aSeat] : T.FRAME[b.how];
    // 두 번째 발견은 처음 걸린 자리, 계속 돌아보는 자리와 겹치지 않는 지지의 중심에서 가져온다
    const free = ['month', 'day', 'year', 'hour'].filter((q) => an.P.pillars[q]), rePos = re.rel ? mem(re.rel, 'P').pos : free[0];
    const pos = free.find((q) => q !== p.pos && q !== rePos) || free.find((q) => q !== rePos) || free[0];
    const sec = point(an, { who: 'P', layer: 'B', pos, char: charAt(an, 'P', 'B', pos) });
    const pair = T.PAIR[groupOf(p.ten)][groupOf(sec.ten)], o = { e: h.h };
    const paras = [], notes = {};
    page.once('frame' + frame);
    if (page.once('hook' + p.ten)) { paras.push(frame + ' ' + h.p); } else paras.push(frame, fill(T.SAME.entry, o));
    if (page.once('second' + sec.ten)) { notes.second = paras.length; paras.push(T.SECOND[sec.ten]); }
    if (b.rel && page.once('pair' + pair)) { notes.pair = paras.length; paras.push(pair); }
    const rule = b.rel ? RULE_OF[b.rel.family] : 'other';
    return base('EN-' + p.ten, 'entry', rule, [], { h: h.h, q: h.q, paras, notes, basis: { rel: b.rel, line: l, how: b.how, a, p, second: sec } });
  }

  /** 그 사람의 이 글자가 천간에도 드러나 있는가 */
  const shown = (an, who, stem) => E.POS.filter((q) => charAt(an, who, 'S', q) === stem);

  function retentionOf(an, re, en, page, skip) {
    const r = re.rel, l = r && lineOf(an, r);
    const base0 = ['month', 'day'].find((q) => an.P.pillars[q]), baseA = ['month', 'day'].find((q) => an.A.pillars[q]);
    let mp = r && mem(r, 'P'), ma = r && mem(r, 'A');
    if (r && r.members.length > 2) { mp = r.members.filter((m) => m.who === 'P').sort((x, y) => WEIGHT[y.pos] - WEIGHT[x.pos])[0]; ma = r.members.filter((m) => m.who === 'A').sort((x, y) => WEIGHT[y.pos] - WEIGHT[x.pos])[0]; }
    const p = point(an, mp || { who: 'P', layer: 'B', pos: base0, char: charAt(an, 'P', 'B', base0) });
    const a = point(an, ma || { who: 'A', layer: 'B', pos: baseA, char: charAt(an, 'A', 'B', baseA) });
    const key = p.ten + '-' + p.seat, m = T.MOTIF[p.ten][p.seat], o = { it: m.it, n: T.N[p.ten], e: en.h };
    const weak = !r || (re.grade && re.grade.grade !== '기준 충족'), paras = [], notes = {};
    const fresh = page.once('motif' + key);
    paras.push(fresh ? m.p : fill(T.SAME.retention, o));
    // 근거가 약하면 바라는 마음까지 길게 넘겨짚지 않는다
    if (r) {
      const need = [0, 1].find((i) => page.once('need' + a.ten + i));
      if (need != null) { notes.need = paras.length; paras.push(fill(T.NEED[a.ten][need], o)); }
    }
    const out = shown(an, 'P', p.stem), same = en.basis.p.ten === p.ten;
    const diff = same ? 'same' : out.length ? 'early' : 'late';
    const tie = !r ? 'none' : re.grade && re.grade.grade !== '기준 충족' ? 'weak' : T.TIE[r.kind] ? r.kind : null;
    const third = [], put = (k, t) => { notes[k] = paras.length; third.push(t); };
    if (r) { const v = [0, 1].find((i) => page.once('diff' + diff + i)); if (v != null) put('diff', fill(T.DIFF[diff][v], o)); }
    // 세 글자가 모이거나 근거가 약할 때는 그 이야기를, 아니면 내 쪽 자리 이야기를 붙인다
    const rich = re.gm || (r && around(an, l, r.members.map((x) => x.id)).some((x) => ROUGH.includes(x.family) && x.P.ids.includes('P-' + p.pos + '-B')));
    if (tie && tie !== '육합' && page.once('tie' + tie)) put('tie', T.TIE[tie]);
    else if (third.length && !rich) { /* 겹친 것이 없으면 여기서 멈춘다 */ }
    else if (r && page.once('mine' + a.seat)) put('mine', T.MINE[a.seat]);
    else if (tie && page.once('tie' + tie)) put('tie', T.TIE[tie]);
    if (third.length) paras.push(third.join(' '));
    if (!weak && page.once('sour' + p.ten)) { notes.sour = paras.length; paras.push(T.SOUR[p.ten]); }
    // 같은 글자에 걸린 다른 결
    const adds = [], ids = r ? r.members.map((x) => x.id) : [];
    const rough = !r ? [] : around(an, l, ids).filter((x) => ROUGH.includes(x.family) && x !== skip).map((x) => ({ x, both: x.P.ids.some((i) => ids.includes(i)) && x.A.ids.some((i) => ids.includes(i)), onP: x.P.ids.includes('P-' + p.pos + '-B') })).sort((x, y) => y.both - x.both || y.onP - x.onP);
    const rgh = rough.find((x) => (x.both || x.onP) && !(skip && skip.family === x.x.family && !x.both));
    if (rgh) {
      const s = S[rgh.x.A.pos];
      if (page.once('add' + rgh.x.family + s)) { adds.push({ line: rgh.x, seat: s, at: paras.length, both: rgh.both }); paras.push(T.ADD[rgh.x.family][s]); }
    }
    if (re.gm && page.once('void' + p.seat)) { notes.gm = paras.length; paras.push(T.VOID[p.seat]); }
    const rule = r ? RULE_OF[r.family] : 'other';
    return base('RE-' + key, 'retention', rule, [re.gm && 'gongmang'].concat(adds.map((x) => RULE_OF[x.line.family])), { h: m.h, it: m.it, q: m.q, scene: m.scene, paras, notes, adds, basis: { rel: r, line: l, grade: re.grade || null, gm: re.gm || null, a, p, out, diff: r ? diff : null, fresh } });
  }

  /** 공망에 든 글자와 같은 갈래의 매력을 그 사람의 다른 자리에서도 볼 수 있는가 */
  function stayGm(an, l, p) {
    const spots = [];
    E.POS.forEach((q) => { if (!an.P.pillars[q]) return; const b = charAt(an, 'P', 'B', q), s = charAt(an, 'P', 'S', q); if (!l.P.seats.includes(q) && groupOf(tenA(an, mainOf(b))) === groupOf(p.ten)) spots.push({ pos: q, layer: 'B', char: b }); if (groupOf(tenA(an, s)) === groupOf(p.ten)) spots.push({ pos: q, layer: 'S', char: s }); });
    const spot = spots.find((x) => S[x.pos] !== p.seat) || null;
    return { how: spot ? 'else' : 'only', spot };
  }
  function distanceOf(an, r, retention, page, extra) {
    if (!r) return null;
    const l = lineOf(an, r), fam = r.family, gm = fam === '공망', paras = [], notes = {}, adds = [];
    const p = point(an, mem(r, 'P')), a = gm ? null : point(an, mem(r, 'A'));
    let g = groupOf(p.ten), left = null;
    if (gm) { // 비워 두는 쪽: 중심이 아닌 지장간 가운데 드러난 글자 → 중기 → 여기
      const rest = E.branchInfo(p.char).hidden.filter((h) => h.role !== '정기');
      const pick = rest.find((h) => shown(an, 'P', h.char).length) || rest.find((h) => h.role === '중기') || rest[0];
      left = { stem: pick.char, role: pick.role, ten: tenA(an, pick.char), out: shown(an, 'P', pick.char) };
      g = groupOf(left.ten);
    }
    const st = T.STEP[fam][g], o = { n: T.N[p.ten], it: retention.it };
    const fresh = page.once('step' + fam + g);
    if (extra && !fresh) { // 같은 갈래를 이미 읽었으면 자리 쪽 장면을 앞에 둔다
      const s = gm ? p.seat : a.seat, x = T.AGAIN[fam][s], neu = page.once('again' + fam + s);
      return base('DI-' + fam + '-' + g, 'distance', RULE_OF[fam], [], { text: x.t, h: x.h, q: '왜 ' + fill('{h}', { h: qt(x.h, '을') }) + ' 거리감이 생기는 때로 봤을까?', paras: neu ? [x.p] : [T.SEEN], notes, adds, alt: 'again', basis: { rel: r, line: l, gm: gm ? r : null, a, p, left, stay: gm ? stayGm(an, l, p) : null, group: g } });
    }
    const open = page.once('open' + fam + p.seat);
    const was = gm ? fill(T.PULL, o) : T.WAS[p.ten];
    if (open) paras.push(T.OPEN[fam][p.seat] + ' ' + (page.once((gm ? 'pull' : 'was') + p.ten) ? was : ''));
    if (fresh) { notes.step = paras.length; paras.push(st.p); } else paras.push(T.SAME.distance);
    // 내 쪽 글자가 어느 자리인가에 따라 표가 나는 데가 달라진다
    if (!gm && page.once('at' + fam + a.seat)) { notes.at = paras.length; paras.push(T.AT[fam][a.seat]); }
    const near = around(an, l, gm ? l.P.ids : l.A.ids.concat(l.P.ids));
    // 같은 글자에 함께 걸린 형·충·파·해는 내 자리마다 다르게 읽는다
    near.filter((x) => ROUGH.includes(x.family) && x.P.ids.some((i) => l.P.ids.includes(i))).sort((x, y) => WEIGHT[y.A.pos] - WEIGHT[x.A.pos]).forEach((x) => {
      const list = [];
      seatsOf(x, 'A').sort((u, v) => 'DHMY'.indexOf(u) - 'DHMY'.indexOf(v)).forEach((s) => { if (adds.length < 3 && page.once('add' + x.family + s)) { adds.push({ line: x, seat: s, at: paras.length }); list.push(T.ADD[x.family][s]); } });
      // 두 장면이 길면 문단을 나눈다. 문단 번호는 첫 장면을 가리킨다.
      if (list.length > 1 && list.join('').length > 110) adds.slice(-list.length).forEach((x, i) => { x.at = paras.length; paras.push(list[i]); });
      else if (list.length) paras.push(list.join(' '));
    });
    let stay = null;
    if (gm) {
      stay = stayGm(an, l, p);
      const spot = stay.spot;
      if (page.once('else' + (spot ? S[spot.pos] : ''))) { notes.stay = paras.length; paras.push(fill(T.ELSE[spot ? 'yes' : 'no'], Object.assign({ w: spot ? T.LOOK[S[spot.pos]] : '' }, o))); }
    } else {
      const tie = near.filter((x) => x.family === '합' && x.kind !== '천간합');
      const onA = tie.find((x) => x.A.ids.some((i) => l.A.ids.includes(i)) && !x.P.ids.some((i) => l.P.ids.includes(i))), onP = tie.find((x) => x.P.ids.some((i) => l.P.ids.includes(i)) && !x.A.ids.some((i) => l.A.ids.includes(i)));
      if (onA) { const q = point(an, Object.assign({ hiddenRole: null }, onA.P)); stay = { how: 'A', line: onA, p: q }; if (page.once('stayA' + q.seat)) { notes.stay = paras.length; paras.push(fill(T.STAY.A[q.seat], { m: T.M[q.ten], d: fam === '충' ? '낯선 버전을 듣다가도' : '한 걸음 물러난 날에도' })); } }
      else if (onP) { const s = S[heavy(onP.A.seats)]; stay = { how: 'P', line: onP, seat: s }; if (page.once('stayP' + s)) { notes.stay = paras.length; paras.push(T.STAY.P[s]); } }
      else if (retention.basis.rel && page.once('rest')) { stay = { how: 'rest' }; notes.stay = paras.length; paras.push(fill(T.STAY.rest, o)); }
    }
    const tags = adds.filter((x) => !x.self).map((x) => RULE_OF[x.line.family]).concat(stay && stay.line ? ['hap'] : []);
    return base('DI-' + fam + '-' + g, 'distance', RULE_OF[fam], tags, { h: st.h, q: st.q, paras: paras.map((x) => x.trim()), notes, adds, basis: { rel: r, line: l, gm: gm ? r : null, a, p, left, stay, group: g } });
  }

  /** 한 화면에서 같은 문단이 두 번 나오지 않게 한다 */
  const newPage = (from) => { const s = new Set(from); return { once: (k) => (s.has(k) ? false : (s.add(k), true)), copy: () => newPage(s) }; };

  /** 한 사람 읽기. page 를 넘기면 앞사람에게 쓴 문단을 다시 쓰지 않는다. */
  function readPair(an, page) {
    page = page || newPage();
    const re = chooseRetention(an), di = chooseDistance(an, re);
    const entry = entryOf(an, re, page), retention = retentionOf(an, re, entry, page, di && lineOf(an, di)), distance = distanceOf(an, di, retention, page);
    const how = entry.basis.p.ten === retention.basis.p.ten ? 'same' : { hapDay: 'hap', hap: 'hap', side: 'side', chung: 'chung', chungDay: 'chung', none: 'none' }[entry.basis.how];
    const a = retention.basis.a, lead = [T.CORE[a.ten], T.FEED[retention.basis.p.ten]];
    if (distance) lead.push(T.TRIP[distance.basis.rel.family]);
    [entry, retention, distance].forEach((it) => { if (it) { it.ref = refOf(it); it.name = it.h; } });
    return { an, entry, retention, distance, headline: fill(T.TITLE[how], { h: entry.h, r: retention.h }), lead, natal: { A: natal(an.A, 'A'), P: natal(an.P, 'P') } };
  }
  const linked = (it) => !!(it && it.basis.rel);

  /* ───────── 둘을 나란히 ───────── */
  const SIT = (rb, rc) => { const f = [rb, rc].map((r) => r.distance && r.distance.basis.rel.family); return f.includes('충') ? 'change' : f.includes('공망') || f.includes('해') ? 'why' : 'same'; };
  function situation(k, rb, rc, full) {
    const s = T.SITUATION[k], b = rb.retention.basis.p.ten, c = rc.retention.basis.p.ten;
    const cell = (t, x) => s[x] + ' ' + s.by[t], why = full ? (t) => ' ' + T.FOR[t] : () => '';
    return b === c ? { key: k, same: true, paras: [s.lead + ' ' + T.SAME.pair + ' ' + s.by[b] + why(b)] } : { key: k, same: false, paras: full ? [s.lead, cell(b, 'b') + why(b), cell(c, 'c') + why(c)] : [s.lead + ' ' + cell(b, 'b') + ' ' + cell(c, 'c')] };
  }
  function contrast(rb, rc) {
    const first = SIT(rb, rc), b = rb.retention.basis, c = rc.retention.basis;
    const fb = rb.distance ? rb.distance.basis.rel.family : 'none', fc = rc.distance ? rc.distance.basis.rel.family : 'none';
    const paras = [], B = T.BACK;
    const back = fb === fc ? '물러서는 모양은 비슷해. 둘 다 ' + B[fb][1] + '.' : '물러서는 데도 달라. 최애 쪽은 ' + B[fb][0] + ', 차애 쪽은 ' + B[fc][1] + '.';
    paras.push((b.p.ten === c.p.ten ? '두 사람 다 ' + T.WHEN[b.p.ten] + ' 마음이 깊어져. ' : '최애한테서는 ' + T.WHEN[b.p.ten] + ' 마음이 깊어지고, 차애한테서는 ' + T.WHEN[c.p.ten] + ' 깊어져. ') + back);
    const month = rb.natal.A.month, common = b.a.ten === c.a.ten ? b.a.ten : month ? month.ten : b.a.ten;
    paras.push(T.COMMON[common]);
    const more = ['same', 'quiet', 'stage', 'why', 'change'].filter((k) => k !== first).slice(0, 2);
    const near = b.p.ten === c.p.ten && fb === fc;
    return { situation: first, paras: situation(first, rb, rc, true).paras.concat(paras), more: more.map((k) => situation(k, rb, rc, false).paras[0]), common, near, detail: contrastDetail(rb, rc, common) };
  }

  /* ───────── 선 하나 읽기(바닥에 그어 둔 선) ───────── */
  /** page: 화면에 이미 나온 문단. 여기 없는 문단만 꺼낸다. */
  function readLine(an, line, reading, page) {
    const hit = ['entry', 'retention', 'distance'].map((k) => reading[k]).find((it) => it && it.basis.line === line);
    if (hit) return hit;
    page = page || newPage();
    const fam = line.family, r = byWeight(line.rels)[0], notes = {}, adds = [], paras = [];
    if (fam === '공망' || ROUGH.includes(fam) && line.A.layer === 'B') return Object.assign(distanceOf(an, r, reading.retention, page, true), { extra: true });
    const p = point(an, r.members.length > 2 ? r.members.filter((m) => m.who === 'P').sort((x, y) => WEIGHT[y.pos] - WEIGHT[x.pos])[0] : mem(r, 'P'));
    const a = point(an, r.members.length > 2 ? r.members.filter((m) => m.who === 'A').sort((x, y) => WEIGHT[y.pos] - WEIGHT[x.pos])[0] : mem(r, 'A'));
    if (line.A.layer === 'S' && line.P.layer === 'S') {
      const first = page.once('hook' + p.ten), neu = first || page.once('hook2' + p.ten), h = first ? T.HOOK[p.ten] : T.HOOK2[p.ten], how = a.pos === 'day' ? (p.pos === 'day' ? { 합: 'hapDay', 충: 'chungDay' }[fam] : { 합: 'hap', 충: 'chung' }[fam]) : p.pos === 'day' && fam === '합' ? 'side' : 'beside';
      const f = how === 'beside' ? T.SIDE[fam][a.seat] : how === 'side' ? T.FRAME.side[a.seat] : T.FRAME[how][p.seat] || T.FRAME[how];
      return base('EN-' + p.ten, 'entry', RULE_OF[fam], [], { text: h.t, h: h.h, q: h.q || '왜 여기서는 ' + qt(h.h, '을') + ' 봤을까?', paras: how === 'beside' ? [neu ? h.p : T.SEEN].concat(page.once('side' + fam + a.seat) ? [f] : []) : [(page.once('frame' + f) ? f + ' ' : '') + (neu ? h.p : T.SEEN)], notes, adds, alt: first ? null : 'hook', extra: true, basis: { rel: r, line, how, a, p } });
    }
    const m = T.MOTIF[p.ten][p.seat], weak = line.grade && line.grade.grade !== '기준 충족';
    const gm = lines(an).find((x) => x.family === '공망' && x.P.ids.some((i) => line.P.ids.includes(i)));
    const first = page.once('motif' + p.ten + '-' + p.seat), w = first ? null : T.WANT[a.ten], neu = first || page.once('want' + a.ten);
    paras.push(first ? m.p : neu ? w.p : T.SEEN);
    const mine = [page.once('mine' + a.seat) && T.MINE[a.seat], weak && page.once('tieweak') && T.TIE.weak].filter(Boolean);
    if (weak && mine.includes(T.TIE.weak)) notes.tie = paras.length;
    if (mine.length) paras.push(mine.join(' '));
    around(an, line, line.P.ids).filter((x) => ROUGH.includes(x.family)).slice(0, 1).forEach((x) => { const s = S[heavy(x.A.seats)]; if (!page.once('add' + x.family + s)) return; adds.push({ line: x, seat: s, at: paras.length }); paras.push(T.ADD[x.family][s]); });
    if (gm && page.once('void' + p.seat)) { notes.gm = paras.length; paras.push(T.VOID[p.seat]); }
    return base('RE-' + p.ten + '-' + p.seat, 'retention', RULE_OF[fam], [], Object.assign(first ? { h: m.h, q: m.q } : { text: w.t, h: w.h, q: '왜 여기서는 ' + qt(w.h, '을') + ' 읽었을까?', alt: 'want' }, { it: m.it, scene: m.scene, paras, notes, adds, extra: true, basis: { rel: r, line, grade: line.grade, gm: gm ? gm.rels[0] : null, a, p, out: shown(an, 'P', p.stem) } }));
  }
  /** 성립한 선을 차례로 읽는다. 위에서 이미 읽은 선은 그 풀이를 그대로 가져온다. */
  const readLines = (an, reading, page) => { page = page ? page.copy() : newPage(); return lines(an).filter((l) => l.firm).map((l) => ({ line: l, it: readLine(an, l, reading, page), at: plainSeats(l) })); };
  /** 자리 이름을 쉬운 말로 */
  const plainSeats = (line) => ({ a: line.family === '공망' ? '나 전체' : uniq(line.A.seats).map((q) => T.WHERE.A[S[q]]).join(', '), p: uniq(line.P.seats).map((q) => T.WHERE.P[S[q]]).join(', ') });

  /* ═════════ 여기부터 ‘더 자세한 설명’ ═════════ */
  const isStem = (c) => E.STEMS.includes(c), info = (c) => (isStem(c) ? E.stemInfo(c) : E.branchInfo(c));
  const rd = (c) => info(c).read, nm1 = (c) => rd(c) + E.EL_K[info(c).el];
  /** 갑목(甲)은 */
  const lt = (c, j) => nm1(c) + '(' + c + ')' + (j ? josa(nm1(c), j) : '');
  /** ‘뜻’으로 */
  const qt = (t, j) => '‘' + t + '’' + (j ? josa(t, j) : '');
  const sense = (t, j) => qt(T.SENSE[t], j), place = (w, s, j) => qt(T.PLACE[w][s], j);
  const PAIRS = { 천간합: 'stemCombine', 천간충: 'stemClash', 육합: 'sixCombine', 지지충: 'clash', 파: 'breakR', 해: 'harm', 상형: 'punishPair' };
  const SUFFIX = { 천간합: '합', 천간충: '충', 육합: ' 육합', 지지충: '충', 파: '파', 해: '해', 상형: ' 상형', 자형: ' 자형', 암합: ' 암합' };
  function comboName(l) {
    const a = l.A.char, b = l.P.char;
    if (l.group) return l.group.map(rd).join('') + ' ' + l.kind;
    if (l.kind === '암합') return E.RULES.hiddenCombine.find((h) => h.pair.includes(a) && h.pair.includes(b)).pair.map(rd).join('') + SUFFIX.암합;
    if (l.kind === '자형') return rd(a) + rd(b) + SUFFIX.자형;
    const t = E.RULES[PAIRS[l.kind]].find((x) => (x[0] === a && x[1] === b) || (x[0] === b && x[1] === a));
    return t.slice(0, 2).map(rd).join('') + SUFFIX[l.kind];
  }
  const hapName = (x, y) => { const t = E.RULES.stemCombine.find((c) => c.includes(x) && c.includes(y)); return rd(t[0]) + rd(t[1]) + '합'; };
  const andList = (l) => (l.length > 1 ? js(l.slice(0, -1).join(', '), '과') + ' ' + l[l.length - 1] : l[0]);
  const seatList = (g) => andList(g.seats.map((q) => (g.layer === 'S' ? E.POS_S : E.POS_B)[q]));
  /** '네 일지와 시지의 묘목(卯)은 각각 최애의 월지 유금(酉)과 묘유충을 이뤄.' */
  function lineText(l, nm) {
    if (l.group) {
      const by = (w) => andList(uniq(l.rels[0].members.filter((m) => m.who === w).map((m) => m.char)).map((c) => lt(c)));
      const last = uniq(l.rels[0].members.filter((m) => m.who === 'P').map((m) => m.char)).slice(-1)[0];
      return '네 지지의 ' + by('A') + '에 ' + nm + '의 ' + by('P') + josa(nm1(last), '을') + ' 합쳐야 ' + comboName(l) + ' 세 글자가 다 모여.';
    }
    const many = l.A.seats.length > 1 || l.P.seats.length > 1;
    return '네 ' + seatList(l.A) + (l.A.seats.length > 1 ? '의' : '') + ' ' + lt(l.A.char, '은') + ' ' + (many ? '각각 ' : '') + nm + '의 ' + seatList(l.P) + (l.P.seats.length > 1 ? '의' : '') + ' ' + lt(l.P.char, '과') + ' ' + js(comboName(l), '을') + ' 이뤄.';
  }
  const quote = (it, i) => '“' + firstLine(it.paras[i]) + '”';

  /** 원국 안에서 그 천간이 드러났는지, 뿌리가 있는지 */
  function footing(an, who, stem) {
    const ch = who === 'A' ? an.A : an.P, el = E.stemInfo(stem).el;
    return { out: shown(an, who, stem), roots: E.POS.filter((q) => ch.pillars[q] && E.branchInfo(charAt(an, who, 'B', q)).hidden.some((h) => h.el === el)), unk: ch.unknown.length ? '알려진 자리에서는 ' : '' };
  }
  const ownTen = (an, who, stem) => E.tenGod(E.STEMS[(who === 'A' ? an.A : an.P).pillars.day.s], stem).k;
  function hoursNote(an, nm) {
    const l = [['네 ', an.A], [nm + '의 ', an.P]].filter((x) => x[1].unknown.length).map((x) => x[0] + x[1].unknown.map((q) => E.POS_K[q]).join('·'));
    return l.length ? js(l.join(', '), '을') + ' 몰라서 그 자리에 걸린 관계는 미확인으로 뒀어. 없다는 뜻은 아니야.' : '';
  }

  /** 관계마다 무엇을 봤는가 */
  const LENS = {
    지지충: '충은 두 글자가 서로 다른 방향을 요구하는 관계로 봤어.', 상형: '두 글자만으로 성립하는 형이야. 맞춰 가느라 자꾸 기준을 세우고 확인하게 되는 관계로 봤어.', 자형: '같은 글자가 양쪽에 있어서 생기는 형이야. 남보다 스스로를 들볶는 쪽에 가까운 관계로 봤어.', 삼형: '세 글자가 다 모여야 하는 형인데, 두 명식을 합쳐서 다 모였어. 좋아하면서도 기준을 세우고 확인하게 되는 관계로 봤어.',
    파: '파는 잘 이어지던 것이 어느 한 대목에서 끊기는 관계로 봤어.', 해: '해는 큰 사건이 없어도 기대가 살짝 어긋나서 뒤늦게 남는 관계로 봤어.',
  };

  /** 공망 검산: 일주 → 순 → 비는 두 지지 → 실제 자리 */
  function gmText(rel, nm, an) {
    const g = rel.gm, t = rel.members[1], own = an.gm.natalA.seats.filter((s) => s.status === 'hit');
    return '너는 ' + rd(g.basisName[0]) + rd(g.basisName[1]) + '일주(' + g.basisName + ')라 ' + g.sunK + '에 들고, 이 순에서 비는 글자는 ' + rd(g.empty[0]) + '(' + g.empty[0] + ')' + josa(rd(g.empty[0]), '과') + ' ' + rd(g.empty[1]) + '(' + g.empty[1] + ')' + josa(rd(g.empty[1]), '이야') + '. '
      + (own.length ? '네 원국의 ' + own.map((s) => E.POS_B[s.pos] + ' ' + lt(s.char)).join(', ') + '도 여기 걸리지만 그건 네 원국 안의 일이야. ' : '네 원국' + (an.A.unknown.length ? '의 알려진 자리' : '') + '에는 이 두 글자가 없어. ')
      + '여기서 본 건 ' + nm + '의 ' + E.POS_B[t.pos] + '에 있는 ' + lt(t.char, '이') + ' 네 기준의 공망에 들어온 경우야.';
  }
  const gmLines = (rel, nm) => E.gmChain(rel.gm, nm).steps.map((s) => s.k + ': ' + s.v);

  /* 같은 자리에 걸린 다른 관계와, 그것이 본문의 어느 대목을 바꿨는지 */
  const POS_OF = { Y: 'year', M: 'month', D: 'day', H: 'hour' };
  function overlapText(an, it, nm) {
    const out = [], b = it.basis, l = b.line, seen = new Set([l]), groups = new Map();
    (it.adds || []).filter((x) => !x.self).forEach((x) => { if (!groups.has(x.line)) groups.set(x.line, []); groups.get(x.line).push(x); });
    groups.forEach((list, x) => {
      seen.add(x);
      if (list[0].both) return out.push('같은 두 글자 사이에 ' + js(comboName(x), '이') + ' 같이 있어. 어느 한쪽을 지우지 않고, 자주 찾게 되는 마음은 앞의 관계에서, 본문의 ' + quote(it, list[0].at) + ' 대목은 이쪽에서 가져왔어.');
      out.push(lineText(x, nm) + ' ' + list.map((y) => E.POS_B[POS_OF[y.seat]] + ' 쪽은 ' + place('A', y.seat)).join(', ') + josa(T.PLACE.A[list[list.length - 1].seat], '으로') + ' 보고, 본문의 ' + quote(it, list[0].at) + ' 대목에 넣었어.');
    });
    const st = b.stay;
    if (st && st.line) {
      seen.add(st.line);
      const kind = relName(b.rel), who = st.how === 'A' ? '같은 ' + lt(l.A.char, '이') + ' ' + nm + '의 ' + seatList(st.line.P) + ' ' + lt(st.line.P.char, '과') : '같은 ' + lt(l.P.char, '이') + ' 네 ' + seatList(st.line.A) + ' ' + lt(st.line.A.char, '과');
      out.push('그런데 ' + who + '는 ' + js(comboName(st.line), '을') + ' 이뤄. 그래서 멀어지는 이야기로 끝내지 않고, ' + quote(it, it.notes.stay != null ? it.notes.stay : it.paras.length - 1) + '로 시작하는 문단을 붙였어. 합이 있다고 ' + js(kind, '이') + ' 풀렸다고 보지 않았고, ' + js(kind, '이') + ' 있다고 합을 지우지도 않았어.');
    }
    if (b.gm && it.topic === 'retention') out.push(gmText(b.gm, nm, an) + ' 그래서 자꾸 보면서도 끝까지 묻지는 않는 마음을 ' + quote(it, it.notes.gm != null ? it.notes.gm : it.paras.length - 1) + ' 대목에 넣었어. 공망이라고 이 글자나 그 안의 지장간을 지우지 않았고, 합이 있다고 공망이 풀렸다고 보지도 않았어.');
    // 본문에는 쓰지 않았지만 같은 글자에 걸려 있는 것
    const ids = l.family === '공망' ? l.P.ids : l.A.ids.concat(l.P.ids);
    const rest = lines(an).filter((x) => !seen.has(x) && x.firm && x.family !== '공망' && shares(x, ids));
    if (rest.length) out.push('같은 글자에 ' + rest.map((x) => (x.group ? comboName(x) : '네 ' + seatList(x.A) + ' ' + rd(x.A.char) + '–' + nm + ' ' + seatList(x.P) + ' ' + rd(x.P.char) + '의 ' + relName(x))).join(', ') + '도 있어. 이 글에서는 앞의 관계를 먼저 읽었고, 나머지는 ‘바닥에 그어 둔 선’에서 따로 읽을 수 있어.');
    return out;
  }

  /** 해석을 좁힌 이유 */
  function limitText(an, it, nm, other) {
    const out = [], b = it.basis, l = b.line, one = [], f = b.rel && b.rel.family;
    if (l && l.A.layer === 'B' && f !== '공망' && !l.group) {
      const same = E.POS.filter((q) => charAt(an, 'A', 'B', q) === l.P.char);
      if (same.length) one.push('네 원국에도 ' + andList(same.map((q) => E.POS_B[q])) + '에 ' + lt(l.P.char, '이') + ' 있어서, 이 조합이 ' + nm + '에게만 느끼는 매력이라고 할 수는 없어.');
      const o = other && other.an && lines(other.an).find((x) => x.kind === l.kind && !x.group && x.A.char === l.A.char && x.P.char === l.P.char);
      if (o) one.push(other.name + '에게도 ' + seatList(o.P) + '에 ' + lt(o.P.char, '이') + ' 있어서 같은 ' + js(comboName(o), '이') + ' 걸려' + (o.grade ? '. 판정 단계는 ' + qt(o.grade.grade, '이야') : '') + '. ' + (S[o.P.pos] !== b.p.seat ? nm + ' 쪽은 ' + place('P', b.p.seat) + '에, ' + other.name + ' 쪽은 ' + place('P', S[o.P.pos]) + '에 무게를 두고 다르게 읽었어.' : '자리까지 같아서 이 부분은 두 사람을 비슷하게 읽었어.'));
    }
    const back = an.gm.PtoA.available ? an.gm.PtoA.seats.filter((s) => s.status === 'hit') : [];
    if (it.topic !== 'entry' && b.a && b.a.layer === 'B') {
      const hit = back.filter((s) => (l ? l.A.seats.includes(s.pos) : s.pos === b.a.pos)), g = an.gm.PtoA;
      if (hit.length) one.push('네 ' + andList(hit.map((s) => E.POS_B[s.pos])) + (hit.length > 1 ? '의 ' : ' ') + lt(hit[0].char, '은') + ' ' + nm + '의 ' + rd(g.basisName[0]) + rd(g.basisName[1]) + '일주(' + g.basisName + ') 기준으로 공망에 들어. 이건 ' + nm + '의 일주로 대조한 결과라서, ' + nm + '의 마음이나 네 행동으로 옮겨 읽지 않았어.');
    }
    if (l && l.P.layer === 'B') {
      const nat = an.natalP.filter((x) => x.family !== '공망' && x.status !== '후보' && x.members.some((m) => l.P.ids.includes(m.id))).slice(0, 2);
      if (nat.length) one.push(nm + '의 원국 안에도 ' + nat.map((x) => x.members.map((m) => E.POS_B[m.pos] + ' ' + rd(m.char)).join('–') + ' ' + relName(x)).join(', ') + josa(relName(nat[nat.length - 1]), '이') + ' 있어. ' + nm + ' 자신의 구성이라 네 반응으로 읽지는 않았어.');
    }
    if (one.length) out.push(one.join(' '));
    const two = [], h = hoursNote(an, nm);
    if (f === '합' || f === '암합') two.push('합이 되는지까지만 봤고, 다른 오행으로 바뀌는지(합화)는 판단하지 않았어.');
    if (h) two.push(h);
    if (it.alt) two.push({ hook: '위에서 이미 읽은 글자라 같은 십성의 다른 장면을 골랐어.', want: nm + '의 같은 글자는 위에서 읽었으니, 여기서는 네 쪽 ' + (b.a ? js(b.a.ten, '이') : '글자가') + ' 바라는 걸 앞에 뒀어.', again: '같은 갈래의 어긋남은 위에서 읽었으니, 여기서는 ' + (f === '공망' ? nm + '의 ' : '네 쪽 ') + '자리에서 드러나는 장면을 앞에 뒀어.' }[it.alt]);
    two.push(it.alt ? '이런 순간이 잘 떠오르지 않는다면, 이 대목은 네 경험과 다를 수 있어.' : '네가 ' + (it.topic === 'distance' ? T.UNLIKE[f][b.group] : T.UNLIKE[it.topic][b.p.ten]) + ', 이 대목은 네 경험과 다를 수 있어.');
    out.push(two.join(' '));
    return out;
  }

  function explainEntry(an, it, nm, byDay) {
    const { rel, line: l, p, a, second: sec } = it.basis, out = [];
    if (rel) out.push(lineText(l, nm) + ' 둘 다 겉으로 드러난 천간이라 첫인상 쪽에 뒀어. ' + byDay + lt(p.char, '은') + ' ' + js(p.ten, '이야') + '.' + (a.pos === 'day' ? '' : ' 네 쪽 글자가 일간이 아니고 ' + js(E.POS_S[a.pos], '이라서') + ', 네가 직접 찾아갔다기보다 곁에서 걸린 쪽으로 읽었어.'));
    else out.push('네 천간과 ' + nm + '의 천간 사이에는 첫인상을 읽을 만한 합이나 충이 없었어. 그래서 관계 대신 두 일간만 놓고 봤어. ' + byDay + nm + '의 일간 ' + lt(p.char, '은') + ' ' + js(p.ten, '이야') + '.');
    const f = footing(an, 'P', p.stem);
    out.push(js(p.ten, '은') + ' 여러 뜻이 있는데 이번에는 ' + sense(p.ten) + '에 주목했어. 자리는 ' + js(E.POS_S[p.pos], '이라서') + ' ' + (p.pos === 'day' ? '그 사람 본인의 첫인상으로' : place('P', p.seat, '으로')) + ' 봤고. ' + nm + '의 원국 안에서 이 글자는 ' + (f.roots.length ? E.POS_B[f.roots[0]] + (f.roots.length > 1 ? ' 등 ' + f.roots.length + '곳' : '') + '에 같은 오행이 있어서 뿌리를 둬.' : f.unk + '뿌리를 찾지 못했어. 그래서 오래 붙잡는 힘까지는 맡기지 않고 첫인상으로만 썼어.'));
    if (sec && it.notes.second != null) out.push('이름까지 찾아보게 한 두 번째 발견은 ' + nm + '의 ' + E.POS_B[sec.pos] + ' ' + lt(sec.char) + '에서 가져왔어. 중심에 있는 ' + lt(sec.stem, '이') + ' ' + js(sec.ten, '이라') + ' ' + sense(sec.ten, '으로') + ' 읽었고.' + (it.notes.pair != null ? ' 같은 팀에서 유독 이 사람이었던 이유는 ' + js(p.ten, '과') + ' ' + js(sec.ten, '이') + ' 한 사람에게 같이 있다는 데서 찾았어.' : ''));
    return out;
  }
  function explainRetention(an, it, nm, byDay) {
    const { rel, line: l, p, a, grade, out: outs, diff } = it.basis, out = [];
    if (!rel) out.push('네 지지와 ' + nm + '의 지지 사이에서 확정할 수 있는 합이나 암합을 찾지 못했어. 그래서 관계 대신 ' + nm + '의 ' + E.POS_B[p.pos] + ' ' + lt(p.char) + '의 중심에 있는 ' + lt(p.stem, '을') + ' 봤어. ' + byDay + js(p.ten, '이라') + ' ' + sense(p.ten, '으로') + ' 읽었고, 근거가 얇아서 글도 짧게 끝냈어.');
    else {
      const core = (x) => (x.role === '정기' ? '의 중심에는 ' : ' 속 ' + x.role + '에는 ');
      if (rel.kind === '암합') out.push('네 ' + E.POS_B[a.pos] + ' ' + lt(a.char) + core(a) + lt(a.stem, '이') + ' 있고, ' + nm + '의 ' + E.POS_B[p.pos] + ' ' + lt(p.char) + core(p) + lt(p.stem, '이') + ' 있어. ' + byDay + lt(a.stem, '은') + ' ' + a.ten + ', ' + lt(p.stem, '은') + ' ' + js(p.ten, '이야') + '. 이 두 글자가 안에서 ' + js(hapName(a.stem, p.stem), '을') + ' 이루는 게 여기서 본 ' + comboName(l) + '의 근거야. 판정 단계는 ' + qt(grade.grade, '이야') + '. ' + grade.why);
      else out.push(lineText(l, nm) + ' ' + byDay + lt(a.char) + '의 중심인 ' + lt(a.stem, '은') + ' ' + a.ten + ', ' + lt(p.char) + '의 중심인 ' + lt(p.stem, '은') + ' ' + js(p.ten, '이야') + '.');
      out.push((a.ten === p.ten ? js(a.ten, '은') + ' ' + sense(a.ten, '으로') + ' 봤어. 양쪽이 같은 걸 가리켜서 한 가지로 모아 읽었고. ' : a.ten + '의 여러 뜻 중에서는 ' + sense(a.ten) + '에, ' + p.ten + '에서는 ' + sense(p.ten) + '에 주목했어. ') + '네 쪽은 ' + js(E.POS_B[a.pos], '이라서') + ' ' + place('A', a.seat, '으로') + ' 봤고, ' + nm + ' 쪽은 ' + js(E.POS_B[p.pos], '이라서') + ' ' + place('P', p.seat, '으로') + ' 봤어. 네가 바라는 건 앞쪽에서, 그 사람에게서 붙잡히는 건 뒤쪽에서 가져온 거야.');
    }
    const own = ownTen(an, 'P', p.stem), el = E.stemInfo(p.stem).el, mo = an.P.pillars.month && E.branchInfo(charAt(an, 'P', 'B', 'month'));
    out.push(lt(p.stem, '은') + ' ' + nm + '의 ' + (outs.length ? js(E.POS_S[outs[0]], '으로') + ' 드러나 있어. ' : '천간에 드러나 있지 않아. ')
      + (diff === 'late' ? '첫인상에서 본 글자와도 달라서, 처음부터 보였다기보다 여러 번 본 뒤에 알아보는 매력으로 뒀어. ' : diff === 'early' ? '그래서 처음부터 조금은 보였지만 첫인상에 가려졌던 매력으로 뒀어. ' : diff === 'same' ? '첫인상에서 본 것과 같은 ' + js(p.ten, '이라') + ' 처음과 지금이 이어진다고 봤어. ' : '')
      + (mo ? (p.pos === 'month' && p.role === '정기' ? '월지의 중심이라 ' + nm + '의 원국에서도 힘을 받는 글자야. ' : '월지 ' + lt(mo.char, '은') + ' 이 글자를 ' + (mo.main.el === el || PRODUCE[mo.main.el] === el ? '받쳐 주는 쪽이야. ' : '받쳐 주는 쪽은 아니야. ')) : '')
      + nm + ' 자신의 일간으로 보면 이 글자는 ' + js(own, '이야') + '.' + (own === p.ten ? '' : ' 그건 ' + nm + '의 원국 안에서 맡은 역할이고, ' + js(p.ten, '은') + ' 네가 느끼는 매력 쪽이라 섞지 않았어.'));
    return out;
  }
  function explainVoid(an, it, nm, byDay) {
    const { rel, p, left, stay } = it.basis, hid = E.branchInfo(p.char).hidden, out = [gmText(rel, nm, an)];
    out.push(lt(p.char) + ' 안에는 ' + byDay + hid.map((h) => tenA(an, h.char) + '인 ' + lt(h.char)).join(', ') + josa(nm1(hid[hid.length - 1].char), '이') + ' 있어. 중심인 ' + lt(p.stem) + '에서는 ' + sense(p.ten, '을') + ' 자꾸 돌아가게 하는 쪽으로, ' + lt(left.stem) + '에서는 ' + sense(left.ten, '을') + ' 끝까지 확인하지 않고 남겨 두는 쪽으로 읽었어. '
      + (left.out.length ? lt(left.stem, '은') + ' ' + nm + '의 ' + E.POS_S[left.out[0]] + '에도 드러나 있어서 골랐어.' : '중심 말고는 천간에 드러난 글자가 없어서, 그다음 자리인 ' + js(left.role, '을') + ' 골랐어.') + ' 공망이라고 이 글자의 오행이나 지장간을 지운 건 아니야.');
    out.push('자리는 ' + js(E.POS_B[p.pos], '이라서') + ' ' + place('P', p.seat, '으로') + ' 봤어. 거기에 공망이 겹치니, 끌리는 마음과 다 알았다는 확신 사이에 간격을 두고 읽은 거야. 같은 갈래(' + groupOf(p.ten) + ')의 글자가 ' + (stay.spot ? nm + '의 ' + (stay.spot.layer === 'S' ? E.POS_S : E.POS_B)[stay.spot.pos] + ' ' + lt(stay.spot.char) + '에도 있어서, 이 매력이 비어 있다고까지는 읽지 않았어.' : (an.P.unknown.length ? '알려진 ' : '') + '다른 자리에는 없어서, 드물게 만나는 매력으로 읽었어.'));
    return out;
  }
  function explainRough(an, it, nm, byDay) {
    const { line: l, p, a } = it.basis;
    return [
      lineText(l, nm) + ' ' + byDay + lt(a.char) + '의 중심인 ' + lt(a.stem, '은') + ' ' + a.ten + ', ' + lt(p.char) + '의 중심인 ' + lt(p.stem, '은') + ' ' + js(p.ten, '이야') + '.' + (!l.group && l.A.seats.length * l.P.seats.length > 1 ? ' 걸린 자리가 여럿이라고 더 세다고 보지는 않았어.' : ''),
      LENS[l.kind] + ' ' + (a.ten === p.ten ? '이번에는 양쪽 다 ' + sense(a.ten, '을') + ' 가리켜서, 같은 걸 두고 바라는 정도가 갈리는 이야기로 썼어.' : '네 쪽의 ' + sense(a.ten, '과') + ' ' + nm + '에게서 기대하던 ' + sense(p.ten, '이') + ' 여기서 엇갈려.') + ' ' + nm + ' 쪽은 ' + js(E.POS_B[p.pos], '이라서') + ' ' + place('P', p.seat, '이') + ' 달라지는 때로, 네 쪽은 ' + js(seatList(l.A), '이라서') + ' ' + uniq(l.A.seats.map((q) => place('A', S[q]))).join(', ') + '에서 일어나는 일로 읽었어.',
    ];
  }

  /** ‘더 자세한 설명’ 하나. { q, paras, table, rows } — other: 함께 넣은 다른 한 사람 { an, name } */
  function explain(an, it, nm, other) {
    nm = nm || '최애';
    const l = it.basis.line, byDay = '네 일간 ' + lt(E.STEMS[an.A.pillars.day.s], '을') + ' 기준으로 ';
    const f = it.topic === 'entry' ? explainEntry : it.topic === 'retention' ? explainRetention : l.family === '공망' ? explainVoid : explainRough;
    const paras = f(an, it, nm, byDay).concat(l ? overlapText(an, it, nm) : [], limitText(an, it, nm, other));
    return { q: it.q, paras: paras.map((x) => x.trim()), table: table(an, it), rows: facts(an, it, nm) };
  }

  /** 계산표: 실제로 쓴 글자의 지장간·십성. 상대 글자는 자기 일간 기준과 내 일간 기준을 나눠 적는다. */
  function table(an, it) {
    const b = it.basis, l = b.line, list = [];
    const add = (who, layer, pos, stem) => { const c = charAt(an, who, layer, pos); if (c && !list.some((x) => x.who === who && x.layer === layer && x.char === c)) list.push({ who, layer, pos, char: c, stem }); };
    if (l && l.group) l.rels[0].members.forEach((m) => add(m.who, m.layer, m.pos, used(m)));
    else { if (b.a) add('A', b.a.layer, b.a.pos, b.a.stem); add('P', b.p.layer, b.p.pos, b.p.stem); }
    if (b.second && it.notes.second != null) add('P', 'B', b.second.pos, b.second.stem);
    (it.adds || []).forEach((x) => { if (x.line.A.layer === 'B') add('A', 'B', x.line.A.pos); });
    if (b.stay && b.stay.line) { add('A', 'B', b.stay.line.A.pos); add('P', 'B', b.stay.line.P.pos); }
    return list.map((x) => {
      const i = x.layer === 'S' ? E.stemInfo(x.char) : E.branchInfo(x.char);
      const seats = E.POS.filter((q) => charAt(an, x.who, x.layer, q) === x.char).map((q) => (x.layer === 'S' ? E.POS_S : E.POS_B)[q]);
      const cell = (c, role) => ({ role, char: c, name: nm1(c), yy: E.stemInfo(c).yy, own: x.layer === 'S' && x.pos === 'day' ? '일간' : ownTen(an, x.who, c), mine: x.who === 'A' && x.layer === 'S' && x.pos === 'day' ? '기준' : tenA(an, c), out: shown(an, x.who, c).map((q) => E.POS_S[q]), used: c === x.stem });
      return { who: x.who, layer: x.layer, char: x.char, name: nm1(x.char), yy: i.yy, seats, cells: x.layer === 'S' ? [cell(x.char, '천간')] : ['여기', '중기', '정기'].map((role) => { const h = i.hidden.find((y) => y.role === role); return h ? cell(h.char, role) : { role, char: null }; }) };
    });
  }
  /** 성립 조건과 규칙 번호 */
  function facts(an, it, nm) {
    const b = it.basis, l = b.line, out = [], names = { A: '나', P: nm };
    if (!l) out.push('이 자리에서 두 명식을 잇는 성립 관계: 없음. 십성으로만 읽음.');
    else {
      l.rels.forEach((r) => { if (r.family !== '공망') out.push(r.members.map((m) => names[m.who] + ' ' + seat(m) + ' ' + E.hk(m.char) + (m.hidden ? '의 ' + m.hiddenRole + ' ' + E.hk(m.hidden) : '')).join(', ') + ' — ' + relName(r) + ', ' + r.status + (r.kind === '암합' ? ' · ' + gradeAmhap(an, r).grade : '') + ' · ' + r.rule); });
      if (b.gm) out.push.apply(out, gmLines(b.gm, names));
    }
    lines(an).filter((x) => !x.firm && x.kind !== '천간-지장간' && l && shares(x, l.A.ids.concat(l.P.ids))).forEach((x) => out.push('완성되지 않은 후보: ' + candidateText(x, nm)));
    return out;
  }
  const candidateText = (x, nm) => x.kind === '천간-지장간'
    ? (x.A.layer === 'S' ? '네 일간 ' + lt(x.A.char, '과') + ' ' + nm + '의 ' + seatList(x.P) + ' ' + lt(x.P.char) + ' 속 ' + lt(x.P.hidden) : nm + '의 일간 ' + lt(x.P.char, '과') + ' 네 ' + seatList(x.A) + ' ' + lt(x.A.char) + ' 속 ' + lt(x.A.hidden)) + '. 오합의 짝은 맞지만 드러난 글자와 속에 든 글자 사이야. 자리 기준이 정해지지 않아 후보로만 둬.'
    : '네 ' + seatList(x.A) + ' ' + lt(x.A.char, '과') + ' ' + nm + '의 ' + seatList(x.P) + ' ' + lt(x.P.char, '은') + ' ' + x.group.map(rd).join('') + ' ' + (x.kind === '반합' ? '삼합' : '삼형') + '의 일부야. ' + x.missing.map((c) => lt(c)).join(', ') + josa(nm1(x.missing[x.missing.length - 1]), '이') + ' ' + (x.completion === '미확인' ? '확인되지 않아서' : '두 명식 어디에도 없어서') + ' 완성으로 읽지 않았어.';

  function contrastDetail(rb, rc, common) {
    const b = rb.retention.basis, c = rc.retention.basis, out = [];
    const say = (nm, r) => {
      const x = r.retention.basis, d = r.distance && r.distance.basis;
      return nm + ' 쪽에서 계속 돌아보게 하는 글자는 ' + E.POS_B[x.p.pos] + ' ' + lt(x.p.char) + ' 속 ' + lt(x.p.stem, '이고') + ', 네 일간 기준으로 ' + js(x.p.ten, '이야') + '. ' + (x.rel ? '관계는 ' + relName(x.rel) + (x.grade ? '(' + x.grade.grade + ')' : '') : '확정된 관계는 없어서 십성으로만 읽었어') + '. 물러서는 쪽은 ' + (d ? E.POS_B[d.p.pos] + '에 걸린 ' + js(relName(d.rel), '이야') : '걸리는 관계가 없었어') + '.';
    };
    out.push(say('최애', rb) + ' ' + say('차애', rc));
    out.push(b.p.ten === c.p.ten ? '두 사람에게서 가져온 십성이 같아서, 같은 상황에서 네가 하는 일도 거의 같다고 썼어. 억지로 반대로 만들지 않았어.' : '그래서 같은 상황에서 ' + sense(b.p.ten, '과') + ' ' + sense(c.p.ten, '이') + ' 각각 어떤 행동으로 나올지 나란히 놓았어.');
    out.push((b.a.ten === c.a.ten ? '공통점은 두 관계에서 모두 네 쪽 글자가 ' + js(common, '이라는') + ' 데서 가져왔어.' : '두 관계에 쓰인 네 글자가 서로 달라서, 공통점은 네 ' + (rb.natal.A.month ? '월지의 중심(' + common + ')' : '글자(' + common + ')') + '에서 가져왔어.') + ' 순위나 점수, 누가 더 잘 맞는지는 만들지 않아.');
    return out;
  }

  /* ───────── 심층 비교표에 쓰는 요약 ───────── */
  /** 차애가 없을 때: 한 사람 앞에서 내가 하는 일 */
  const alone = (rb) => ['same', 'quiet', 'stage'].map((k) => T.ALONE[k] + ' ' + T.SITUATION[k].by[rb.retention.basis.p.ten]);
  const short = (g) => g.seats.map((q) => (g.layer === 'S' ? E.POS_S : E.POS_B)[q]).join('·');
  const brief = (l) => (l.family === '공망' ? '내 공망 ' + rd(l.P.char) + '(' + short(l.P) + ')' : l.kind === '천간-지장간' ? '천간과 지장간 후보(' + short(l.A) + '–' + short(l.P) + ')' : l.firm ? comboName(l) + '(' + (l.group ? '세 글자' : short(l.A) + '–' + short(l.P)) + ')' + (l.grade ? ' ' + l.grade.grade : '') : l.group.map(rd).join('') + ' ' + l.kind + ' 후보(' + short(l.A) + '–' + short(l.P) + ')');
  const LAYER = [['겉: 천간끼리', (l) => l.A.layer === 'S' && l.P.layer === 'S'], ['자리: 지지끼리', (l) => l.family !== '암합' && l.family !== '공망' && l.A.layer === 'B' && l.P.layer === 'B'], ['속: 지장간', (l) => l.family === '암합'], ['빈자리: 공망', (l) => l.family === '공망']];
  const layers = (an) => LAYER.map(([t, f]) => ({ t, list: uniq(lines(an).filter(f).map(brief)) }));
  /** 두 사람에게 같은 종류의 관계가 있을 때, 자리가 어떻게 다른지 */
  function kinds(anB, anC) {
    const gmHit = (an, l) => an.gm.AtoP.seats.concat().some((s) => s.status === 'hit' && l.P.seats.includes(s.pos)) || (an.gm.PtoA.available && an.gm.PtoA.seats.some((s) => s.status === 'hit' && l.A.seats.includes(s.pos)));
    return ['천간합', '천간충', '육합', '삼합', '반합', '암합', '지지충', '파', '해', '상형', '자형'].map((k) => {
      const b = lines(anB).filter((l) => l.kind === k), c = lines(anC).filter((l) => l.kind === k);
      if (!b.length || !c.length) return null;
      const say = (l, nm) => (l.group && l.firm ? comboName(l) : '네 ' + seatList(l.A) + ' ' + rd(l.A.char) + ', ' + nm + ' ' + seatList(l.P) + ' ' + rd(l.P.char)), ov = [b.some((l) => l.P.layer === 'B' && gmHit(anB, l)), c.some((l) => l.P.layer === 'B' && gmHit(anC, l))];
      return { kind: k === '지지충' ? '충' : k + (k === '반합' ? ' 후보' : ''), b: b.map((l) => say(l, '최애')).join(' / '), c: c.map((l) => say(l, '차애')).join(' / '), diff: ov[0] === ov[1] ? '자리가 달라.' : (ov[0] ? '최애' : '차애') + ' 쪽만 공망에 든 글자와 겹쳐.' };
    }).filter(Boolean);
  }
  /** 공망에 든 글자마다, 같은 글자에 걸린 관계를 자리를 모아 한 번씩만 적는다 */
  function voids(an, nm) {
    const out = [];
    [['AtoP', 'P', '네'], ['PtoA', 'A', nm + '의']].forEach(([k, w, by]) => {
      const g = an.gm[k]; if (!g.available) return;
      uniq(g.seats.filter((s) => s.status === 'hit').map((s) => s.char)).forEach((c) => {
        const seats = g.seats.filter((s) => s.status === 'hit' && s.char === c).map((s) => s.pos), ids = seats.map((q) => w + '-' + q + '-B');
        const rel = lines(an).filter((l) => l.family !== '공망' && shares(l, ids)), firm = rel.filter((l) => l.firm), cand = rel.filter((l) => !l.firm);
        out.push((w === 'A' ? '네 ' : nm + '의 ') + andList(seats.map((q) => E.POS_B[q])) + (seats.length > 1 ? '의 ' : ' ') + lt(c, '은') + ' ' + by + ' 일주(' + g.basisName + ') 기준으로 공망이야. ' + (firm.length ? firm.map((l) => lineText(l, nm)).join(' ') : '같은 글자에 걸린 다른 성립 관계는 없어.') + (cand.length ? ' 완성되지 않은 후보는 ' + cand.length + '개.' : ''));
      });
    });
    return out;
  }

  /** 해석이 달라지는 조건. 같은 조건은 두 사람을 묶어 한 번만 적는다. pairs: [[이름, an], …] */
  function conditions(pairs) {
    const out = [], both = (f) => uniq([].concat.apply([], pairs.map(([nm, an]) => f(nm, an)))), me = pairs[0][1].A;
    const unk = [['너', me]].concat(pairs.map(([nm, an]) => [nm, an.P])).filter((x) => x[1].unknown.length);
    if (unk.length) out.push(js(unk.map(([w, ch]) => (w === '너' ? '네 ' : w + '의 ') + ch.unknown.map((q) => E.POS_K[q]).join('·')).join(', '), '을') + ' 몰라서 그 자리가 들어가는 관계는 ‘없음’으로 적지 않고 ‘미확인’으로 남겨 뒀어.');
    const wide = (g) => js(rd(g.empty[0]), '이나') + ' ' + js(rd(g.empty[1]), '이면');
    pairs.forEach(([nm, an]) => { if (an.P.unknown.length && an.gm.AtoP.available) out.push(nm + '의 ' + an.P.unknown.map((q) => E.POS_B[q]).join('·') + josa(E.POS_B[an.P.unknown.slice(-1)[0]], '이') + ' ' + wide(an.gm.AtoP) + ' 네 일주 기준 공망에 하나가 더 걸려.' + (an.gm.natalP.available ? ' ' + wide(an.gm.natalP) + ' ' + nm + ' 자기 원국의 공망이야.' : '')); });
    pairs.forEach(([nm, an]) => {
      const m = new Map(); an.cross.concat(an.natalA, an.natalP).filter((r) => r.completion === '미확인' && r.missing && r.missing.length === 1).forEach((r) => m.set(r.group.map(rd).join('') + ' ' + (r.kind === '반합' ? '삼합' : '삼형'), r.missing[0]));
      if (m.size) out.push(nm + ' 쪽에서 아직 후보인 관계. 모르는 기둥에 ' + Array.from(m).map(([k, c]) => js(rd(c) + '(' + c + ')', '이') + ' 있으면 ' + js(k, '이')).join(', ') + ' 완성돼.');
    });
    const st = both((nm, an) => an.cross.filter((r) => r.kind === '천간-지장간').map((r) => r.members.find((x) => x.hidden)).filter((m) => m.hiddenRole !== '정기').map((m) => rd(m.char) + '(' + m.char + ')의 ' + m.hiddenRole + ' ' + rd(m.hidden) + '(' + m.hidden + ')'));
    if (st.length) out.push(st.join(', ') + '에 기댄 후보는 이 글자를 적지 않는 지장간표를 쓰면 사라져.');
    const el = both((nm, an) => ['A', 'P'].map((w) => [w, E.ELS || Object.keys(an.elements[w])]).reduce((l, [w, els]) => l.concat(els.filter((e) => { const p = an.elements[w][e]; return p.surface.length === 0 && p.hidden.length > 0 && p.hidden.every((h) => h.role !== '정기'); }).map((e) => (w === 'A' ? '네 ' : nm + '의 ') + E.EL_K[e] + '(' + e + ')')), []));
    if (el.length) out.push(js(el.join(', '), '은') + ' 겉글자에 없고 지장간의 여기나 중기에만 있어. 지장간표가 다르면 아예 없는 걸로 바뀔 수 있어.');
    if (pairs.some(([, an]) => an.cross.some((r) => r.family === '합' && r.status !== '후보'))) out.push('합은 성립하는지까지만 봤어. 다른 오행으로 바뀌는지(합화)는 판정하지 않았어.');
    return out;
  }

  /** 설문 2번 문장: 최애 풀이의 행동 문장 가운데 하나를 똑같은 확률로 뽑는다. 뽑은 뒤에는 바꾸지 않는다. */
  function drawStatement(reading, rand) {
    const list = ['entry', 'retention', 'distance'].map((k) => reading[k]).filter(Boolean);
    return list.length ? list[Math.min(list.length - 1, Math.floor(rand() * list.length))] : null;
  }

  return { VERSION, TOPICS, RULE_K, STATEMENTS: BY_CODE, CODE, NODIST: T.NODIST, COLS: T.COLS, statement, natal, gradeAmhap, lines, readPair, readLine, readLines, newPage, explain, contrast, alone, layers, kinds, voids, conditions, lineText, candidateText, plainSeats, drawStatement, linked, seat, seatList, relName, comboName, fill };
});
