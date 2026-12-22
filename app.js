/* 빠순사주 / BIAS ATLAS — 문 앞, 출입 명단, 풀이, 이용 안내
 * 이용자의 생일은 이 화면의 메모리에만 있고 저장소, 주소, 서버로 나가지 않는다.
 */
(function () {
  'use strict';
  const { html, Wordmark, Heart, Sym, famOf, Pick, Go, Keyhole, Stage, HanjaPair, RelMap, TOPIC, Survey, Stats, Ranking, About, Dots, Poster, data, peek, tear, born, E } = window.BA;
  const R = window.BiasReading, C = window.BiasCalendar, F = window.BiasFeedback;
  const { useState, useEffect, useMemo, useRef, useCallback, useId } = React;
  const hk = E.hk, J = (w, a, b) => E.josa(w, a, b).slice(w.length);

  /* 지어낸 예시. 실제 인물의 생일에서 만들지 않았다. */
  const EXAMPLE = { A: ['丁丑', '壬寅', '辛卯', '辛卯'], B: ['丙戌', '丁酉', '癸丑', ''], C: ['己丑', '乙亥', '戊午', ''] };
  const blank = (mode) => ({ mode, kind: 'solar', y: '', m: '', d: '', hh: '', mm: '', noTime: false, city: '서울', cols: ['', '', '', ''], pick: null, name: '', team: '', share: false });

  /* ───────── 입력 → 네 기둥 ───────── */
  function resolve(id, p) {
    if (p.mode === 'pillar') {
      const r = E.buildChart(id, id, p.cols);
      if (!r.ok) { const k = Object.keys(r.errors)[0]; return { ok: false, field: 'col' + E.POS.indexOf(k), text: k === 'day' && !p.cols[2].trim() ? '일주는 꼭 필요해. 만세력에서 확인한 두 글자를 적어 줘.' : '갑자처럼 천간과 지지 두 글자로 적어 줘. 모르면 비워 둬.' }; }
      return { ok: true, chart: r.chart, notes: [] };
    }
    const src = p.mode === 'list' ? (p.pick ? { kind: 'solar', y: p.pick.y, m: p.pick.m, d: p.pick.d, time: null, city: '서울' } : null)
      : { kind: p.kind, y: p.y, m: p.m, d: p.d, time: p.noTime || (!p.hh && !p.mm) ? null : p.hh + ':' + String(p.mm || '0').padStart(2, '0'), city: p.city };
    if (!src) return { ok: false, field: 'find', text: '이름을 고르거나, 아래에서 생일을 직접 적어 줘.' };
    if (!String(src.y).trim() || !String(src.m).trim() || !String(src.d).trim()) return { ok: false, field: !String(src.y).trim() ? 'y' : !String(src.m).trim() ? 'm' : 'd', text: '생년월일을 끝까지 적어 줘.' };
    if (p.mode === 'date' && !p.noTime && !p.hh && p.mm) return { ok: false, field: 'time', text: '몇 시인지 적거나 ‘몰라’를 눌러 줘.' };
    const r = C.toPillars(src);
    if (!r.ok) return { ok: false, field: r.field, text: r.text };
    const s = C.resolveDate(src);
    if (s.ok && Date.UTC(s.y, s.m - 1, s.d) > Date.now() + 864e5 / 2) return { ok: false, field: 'y', text: '아직 오지 않은 날짜야.' };
    const c = E.buildChart(id, id, r.cols);
    return c.ok ? { ok: true, chart: c.chart, notes: r.notes } : { ok: false, field: 'd', text: '이 날짜는 일주를 정할 수 없어. 만세력 글자를 직접 적어 줘.' };
  }
  function read(charts, extra) {
    const nm = { A: '나', P: '최애' }, nc = { A: '나', P: '차애' };
    const b = E.analyze(charts.A, charts.B, nm), c = charts.C ? E.analyze(charts.A, charts.C, nc) : null;
    const rb = R.readPair(b), rc = c ? R.readPair(c) : null;
    const st = R.drawStatement(rb, window.BiasIO.rand);
    return Object.assign({ b, c, rb, rc, nm, nc, statement: st ? st.code : null, key: data.key(16), notes: {} }, extra);
  }

  /* ───────── 머리말 ───────── */
  const isDark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };
  function Head({ route }) {
    const [dark, setDark] = useState(isDark);
    useEffect(() => {
      const f = () => setDark(isDark()), mq = matchMedia('(prefers-color-scheme: dark)'), mo = new MutationObserver(f);
      mq.addEventListener('change', f); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
      return () => { mq.removeEventListener('change', f); mo.disconnect(); };
    }, []);
    return html`<header className="head"><a className="brand" href="#door"><${Heart} /><span>BIAS ATLAS</span></a>
      <nav><a href="#ranking" aria-current=${route === 'ranking' ? 'page' : null}>순위</a><a href="#guide" aria-current=${route === 'guide' ? 'page' : null}>이용 안내</a>
      <button type="button" onClick=${() => { document.documentElement.dataset.theme = dark ? 'light' : 'dark'; }} aria-label=${dark ? '낮 화면으로 바꾸기' : '밤 화면으로 바꾸기'}>${dark ? '낮' : '밤'}</button></nav></header>`;
  }

  /* ───────── 문 앞 ───────── */
  const Door = ({ onOpen, noArt, onArtError }) => html`<main className="door">
    <h1><${Wordmark} label="빠순사주" /></h1>
    <${Keyhole} onOpen=${onOpen} noArt=${noArt} onArtError=${onArtError} />
    <div className="say"><p className="where">최애 마음속 비밀 지하 연습실</p><p className="ask">안에선 지금,<br />무슨 연습 중일까?</p>
      <button type="button" className="pill wide" onClick=${onOpen}>몰래 들여다보기 <${Go} /></button></div>
  </main>`;

  /* ───────── 출입 명단 ───────── */
  const Err = ({ id, text }) => (text ? html`<p className="err" id=${id} role="alert">${text}</p>` : null);
  function DateFields({ id, p, set, err, onDone }) {
    const eid = id + '-err', ref = { y: useRef(), m: useRef(), d: useRef(), hh: useRef(), mm: useRef() };
    const num = (k, len, next) => (e) => {
      const v = e.target.value.replace(/\D/g, '').slice(0, len);
      set({ [k]: v });
      if (v.length === len && next && ref[next].current) ref[next].current.focus();
    };
    const inp = (k, len, label, ph, next) => html`<label className=${'n n' + len}><input ref=${ref[k]} id=${id + '-' + k} value=${p[k]} inputMode="numeric" autoComplete="off" placeholder=${ph} aria-label=${label} aria-invalid=${!!(err && (err.field === k || (err.field === 'time' && (k === 'hh' || k === 'mm'))))} aria-describedby=${err ? eid : null} onChange=${num(k, len, next)} onBlur=${onDone} disabled=${(k === 'hh' || k === 'mm') && p.noTime} /></label>`;
    return html`<div className="dates">
      <div className="date">${inp('y', 4, '태어난 해', '0000', 'm')}<i>년</i>${inp('m', 2, '태어난 달', '00', 'd')}<i>월</i>${inp('d', 2, '태어난 날', '00')}<i>일</i></div>
      <${Pick} legend="달력" hide name="kind" opts=${[['solar', '양력'], ['lunar', '음력'], ['leap', '음력 윤달']]} value=${p.kind} onChange=${(v) => { set({ kind: v }); setTimeout(onDone, 0); }} />
      ${err && ['y', 'm', 'd'].includes(err.field) && html`<${Err} id=${eid} text=${err.text} />`}
      <div className=${'time' + (p.noTime ? ' off' : '')}>${inp('hh', 2, '태어난 시', '00', 'mm')}<i>시</i>${inp('mm', 2, '태어난 분', '00')}<i>분</i>
        <label className="check"><input type="checkbox" checked=${p.noTime} onChange=${(e) => set({ noTime: e.target.checked, hh: '', mm: '' })} /><span>몰라</span></label>
        <label className="city"><span className="sel"><select id=${id + '-city'} value=${p.city} onChange=${(e) => set({ city: e.target.value })} aria-label="태어난 도시">${C.CITIES.map((c) => html`<option key=${c.name} value=${c.name}>${c.name}</option>`)}</select></span><span>에서</span></label></div>
      ${err && ['time', 'city'].includes(err.field) && html`<${Err} id=${eid} text=${err.text} />`}
      <p className="fine">${p.noTime || (!p.hh && !p.mm) ? '시각을 몰라도 괜찮아. 시주만 비우고 볼게.' : p.city + '의 당시 시간대로 계산해.'}</p>
    </div>`;
  }
  const PillarFields = ({ id, p, set, err }) => html`<div className="pillars"><div>${E.POS.map((k, i) => html`<label key=${k}><span>${E.POS_K[k]}</span><input id=${id + '-col' + i} value=${p.cols[i]} maxLength="4" autoComplete="off" placeholder=${['갑자', '병인', '무오', ''][i]} aria-invalid=${!!(err && err.field === 'col' + i)} onChange=${(e) => set({ cols: p.cols.map((c, j) => (j === i ? e.target.value : c)) })} /></label>`)}</div>
    <${Err} id=${id + '-err'} text=${err && err.text} /><p className="fine">만세력에서 확인한 글자를 한글이나 한자로 적어 줘. 일주만 있어도 볼 수 있어.</p></div>`;

  function Finder({ id, p, set, idols, idolErr, err, label, onDirect }) {
    const [q, setQ] = useState(''), list = window.BiasStats.rank((idols || []).map((x) => Object.assign({}, x)));
    const key = (s) => s.normalize('NFKC').toLowerCase().replace(/\s/g, ''), all = (idols || []).slice();
    const hit = q.trim() ? all.filter((x) => key(x.name + x.team).includes(key(q))).slice(0, 8) : list.slice(0, 5);
    if (p.pick) return html`<div className="chosen"><b>${p.pick.name}</b><span>${p.pick.team ? p.pick.team + ', ' : ''}${born(p.pick)}</span><button type="button" className="txt" onClick=${() => { set({ pick: null }); setQ(''); }}>다시 고르기</button></div>`;
    return html`<div className="find">
      <input id=${id + '-find'} type="search" value=${q} placeholder="이름이나 팀" aria-label=${label + ' 이름이나 팀으로 찾기'} aria-invalid=${!!err} aria-describedby=${err ? id + '-err' : null} onChange=${(e) => setQ(e.target.value)} autoComplete="off" />
      <${Err} id=${id + '-err'} text=${err && err.text} />
      ${!q.trim() && !!hit.length && html`<p className="fine">지금 많이 고른 최애${data.live ? '' : ' (지어낸 예시)'}</p>`}
      <ul>${hit.map((x) => html`<li key=${x.id}><button type="button" onClick=${() => set({ pick: x })}>${!q.trim() && html`<i>${x.rank}</i>`}<b>${x.name}</b><span>${x.team}</span><em>${x.n ? x.n + '번' : ''}</em></button></li>`)}</ul>
      ${idolErr && html`<p className="fine">명단을 불러오지 못했어. 생일을 직접 적으면 볼 수 있어.</p>`}
      ${q.trim() && !hit.length && !idolErr && html`<p>‘${q.trim()}’${J(q.trim(), '은', '는')} 아직 명단에 없어.</p>`}
      <button type="button" className="txt" onClick=${() => onDirect(q.trim())}>${q.trim() && !hit.length ? '생일을 적고 명단에 올리기' : '명단에 없어? 직접 적기'}</button>
    </div>`;
  }
  function Person({ id, letter, title, p, set, err, idols, idolErr, onDone, onClose }) {
    const star = letter !== 'A';
    return html`<section className=${'person ' + letter.toLowerCase()} aria-labelledby=${id + '-t'}>
      <div className="ph"><h2 id=${id + '-t'}><i>${letter}</i>${title}</h2>${onClose && html`<button type="button" className="txt" onClick=${onClose}>빼기</button>`}</div>
      ${p.mode === 'list' && html`<${Finder} id=${id} p=${p} set=${set} idols=${idols} idolErr=${idolErr} err=${err} label=${title} onDirect=${(name) => set({ mode: 'date', name, noTime: true })} />`}
      ${p.mode === 'date' && html`<${DateFields} id=${id} p=${p} set=${set} err=${err} onDone=${onDone} />`}
      ${p.mode === 'pillar' && html`<${PillarFields} id=${id} p=${p} set=${set} err=${err} />`}
      ${star && p.mode === 'date' && p.kind === 'solar' && html`<div className="share">
        <label className="check"><input type="checkbox" checked=${p.share} onChange=${(e) => set({ share: e.target.checked })} /><span>명단에 올려서 다른 사람도 고를 수 있게 하기</span></label>
        ${p.share && html`<div className="names"><label><span>활동명</span><input id=${id + '-name'} value=${p.name} maxLength="30" autoComplete="off" aria-invalid=${!!(err && err.field === 'name')} onChange=${(e) => set({ name: e.target.value })} /></label><label><span>팀 (없으면 비워 둬)</span><input value=${p.team} maxLength="40" autoComplete="off" onChange=${(e) => set({ team: e.target.value })} /></label>
          ${err && err.field === 'name' && html`<${Err} id=${id + '-err'} text=${err.text} />`}
          <p className="fine">공개 활동을 하는 연예인의 공개된 생일만 올려 줘. 활동명, 팀, 생년월일이 서버에 저장되고, 운영자가 확인한 뒤 모두에게 보여. 태어난 시각과 도시, 네 정보는 보내지 않아.</p></div>`}
      </div>`}
      <p className="alt">${star && p.mode !== 'list' && html`<button type="button" className="txt" onClick=${() => set({ mode: 'list', share: false })}>명단에서 고르기</button>`}
        ${p.mode === 'pillar' ? html`<button type="button" className="txt" onClick=${() => set({ mode: 'date' })}>생일로 적기</button>` : !(p.mode === 'list') && html`<button type="button" className="txt" onClick=${() => set({ mode: 'pillar', share: false })}>만세력 글자로 적기</button>`}</p>
      ${!star && p.mode !== 'pillar' && html`<p className="fine safe">입력한 생일은 설문에 담기지 않아. 계산도 이 화면 안에서만 하고 어디에도 저장하지 않아.</p>`}
    </section>`;
  }
  function Guest({ form, setForm, onOpen, onExample, idols, idolErr, noArt, onArtError }) {
    const [errs, setErrs] = useState({});
    const set = (k) => (v) => { setForm((f) => Object.assign({}, f, { [k]: Object.assign({}, f[k], v) })); setErrs((e) => Object.assign({}, e, { [k]: null })); };
    const check = (k) => () => { const p = form[k]; if (p && p.mode === 'date' && p.y.length === 4 && p.m && p.d && document.activeElement && !/-(y|m|d|hh|mm)$/.test(document.activeElement.id)) { const r = resolve(k, p); setErrs((e) => Object.assign({}, e, { [k]: r.ok ? null : r })); } };
    // 달력 종류를 바꾸거나 칸을 벗어나면 그 자리에서 검사한다
    useEffect(() => { ['A', 'B', 'C'].forEach((k) => { const p = form[k]; if (p && p.mode === 'date' && p.y.length === 4 && p.m && p.d.length === 2) { const r = resolve(k, Object.assign({}, p, { noTime: true, hh: '', mm: '' })); if (!r.ok) setErrs((e) => Object.assign({}, e, { [k]: r })); } }); }, [form]);
    function submit(e) {
      e.preventDefault();
      const out = {}, bad = {};
      ['A', 'B', 'C'].forEach((k) => {
        if (!form[k]) return;
        const r = resolve(k, form[k]);
        if (!r.ok) bad[k] = r; else out[k] = r;
        if (r.ok && form[k].share && form[k].mode === 'date' && form[k].kind === 'solar' && !form[k].name.trim()) bad[k] = { ok: false, field: 'name', text: '명단에 올릴 활동명을 적어 줘.' };
      });
      setErrs(bad);
      const first = Object.keys(bad)[0];
      if (first) { const f = bad[first].field; setTimeout(() => { const el = document.getElementById('p' + first + '-' + (f === 'time' ? 'hh' : f)); if (el) el.focus(); }, 0); return; }
      onOpen(out);
    }
    const props = (k) => ({ id: 'p' + k, letter: k, p: form[k], set: set(k), err: errs[k], idols, idolErr, onDone: check(k) });
    return html`<main className="split guest">
      <div className="left"><${Stage} plain noArt=${noArt} onArtError=${onArtError} /></div>
      <form className="right" onSubmit=${submit} noValidate>
        <h1>오늘은 누구<br />연습을 보러 왔어?</h1>
        <p className="try"><button type="button" className="txt" onClick=${onExample}>생일 없이 예시로 먼저 보기</button></p>
        <${Person} ...${props('A')} title="나" />
        <${Person} ...${props('B')} title="최애" />
        ${form.C ? html`<${Person} ...${props('C')} title="차애" onClose=${() => { setForm((f) => Object.assign({}, f, { C: null })); setErrs((x) => Object.assign({}, x, { C: null })); }} />` : html`<button type="button" className="add" onClick=${() => setForm((f) => Object.assign({}, f, { C: blank('list') }))}>+ 차애도 같이 보기</button>`}
        <button type="submit" className="pill wide">연습실 문 열기 <${Go} d="→" /></button>
      </form></main>`;
  }

  /* ───────── 근거 ───────── */
  function Why({ an, item, nm, id }) {
    const x = useMemo(() => R.explain(an, item, nm), [an, item]);
    const used = new Set(x.cells.map((c) => c.who + c.seat));
    return html`<div className="why" id=${id}>
      <div className="calc"><p className="kind">계산</p>
        <h4>실제 기둥과 글자</h4>
        ${x.letters.map((l) => html`<p key=${l.who} className="gz"><span>${nm[l.who]}</span>${l.cols.map((c, i) => html`<b key=${i}>${c ? c.split('').map((ch, j) => html`<i key=${j} className=${used.has(l.who + (j ? E.POS_B : E.POS_S)[E.POS[i]]) || used.has(l.who + E.POS_K[E.POS[i]]) ? 'on' : ''}>${ch}</i>`) : html`<small>${E.POS_K[E.POS[i]]} 모름</small>`}</b>`)}</p>`)}
        <h4>오행, 지장간, 십성</h4>
        ${x.cells.map((c, i) => html`<div key=${i} className="cell"><p>${nm[c.who]}의 ${c.seat} <b>${c.char}</b>(${c.read})${c.el ? ', ' + c.yy + ' ' + c.el + '(' + E.EL_K[c.el] + ')' : ''}${c.layer === 'S' ? ', ' + c.ten : ''}</p>
          ${!!c.hidden.length && html`<p className="hid">${c.hidden.map((h) => html`<span key=${h.char + h.role} className=${h.used ? 'on' : ''}>${h.role} ${hk(h.char)} ${h.ten}</span>`)}</p>`}</div>`)}
        <p className="fine">십성은 모두 내 일간 ${hk(E.STEMS[an.A.pillars.day.s])} 기준이야.</p>
        <h4>성립 조건</h4><ul>${x.rule.map((t, i) => html`<li key=${i}>${t}</li>`)}</ul>
        <h4>반대되는 근거</h4><ul>${x.counter.map((t, i) => html`<li key=${i}>${t}</li>`)}</ul></div>
      <div className="mean"><p className="kind">해석</p><p>${x.fan}</p></div>
    </div>`;
  }
  function Side({ an, item, nm, letter, role, open, toggle, seen, solo }) {
    const id = useId(), ref = useRef(null);
    useEffect(() => {
      if (!item || !ref.current || !('IntersectionObserver' in window)) { if (item) seen(item.code); return undefined; }
      const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { seen(item.code); io.disconnect(); } }, { threshold: 0.6 });
      io.observe(ref.current);
      return () => io.disconnect();
    }, [item]);
    if (!item) return html`<div className="side">${!solo && html`<p className=${'tag ' + letter}><i>${letter.toUpperCase()}</i>${role}</p>`}<p className="s none">이 조합에서 확인되는 연결은 없어.</p>${an.P.unknown.length || an.A.unknown.length ? html`<p className="fine">비어 있는 기둥의 관계까지는 알 수 없어.</p>` : null}</div>`;
    const rel = item.basis.rel;
    return html`<div className="side">
      ${!solo && html`<p className=${'tag ' + letter}><i>${letter.toUpperCase()}</i>${role}</p>`}
      <p className="s" ref=${ref}>${item.text}</p>
      <p className="by"><${Sym} fam=${famOf(item)} size=${24} /><span>${rel ? R.relName(rel) + (item.basis.grade ? ' ' + item.basis.grade.grade : rel.status === '후보' ? ' 후보' : '') + (item.basis.gm && rel.family !== '공망' ? '과 공망' : '') : '이 자리에서 확인되는 연결은 없어. ' + item.basis.ten.k + J(item.basis.ten.k, '으로', '로') + ' 읽었어.'}</span></p>
      <button type="button" className="ask" aria-expanded=${open} aria-controls=${id} onClick=${toggle}>왜 이렇게 읽었어?</button>
      ${open && html`<${Why} an=${an} item=${item} nm=${nm} id=${id} />`}
    </div>`;
  }

  /* ───────── 심층 리포트 미리보기 (결제 없음) ───────── */
  function Deep({ res }) {
    const pairs = [['최애', res.b, res.nm]].concat(res.c ? [['차애', res.c, res.nc]] : []);
    const LAYER = [['겉: 천간끼리', (r) => r.members.every((m) => m.layer === 'S')], ['자리: 지지끼리', (r) => !['암합', '공망'].includes(r.family) && r.members.every((m) => m.layer === 'B')], ['속: 지장간', (r) => r.family === '암합'], ['빈자리: 공망', (r) => r.family === '공망']];
    const contrast = res.c ? E.sameKindContrast(res.b, res.c, { A: '나', B: '최애', C: '차애' }) : [];
    const list = (an, f) => { const n = {}; an.cross.filter(f).forEach((r) => { const k = r.family === '공망' ? (r.gm.fromWho === 'A' ? '내 공망' : '상대의 공망') : R.relName(r) + (r.status === '후보' ? ' 후보' : ''); n[k] = (n[k] || 0) + 1; }); return Object.keys(n).map((k) => k + (n[k] > 1 ? ' ' + n[k] + '곳' : '')).join(', ') || '없음'; };
    return html`<div className="deep">
      <table><thead><tr><th scope="col">층</th>${pairs.map(([k]) => html`<th key=${k} scope="col">${k}</th>`)}</tr></thead><tbody>${LAYER.map(([t, f]) => html`<tr key=${t}><th scope="row">${t}</th>${pairs.map(([k, an]) => html`<td key=${k}>${list(an, f)}</td>`)}</tr>`)}</tbody></table>
      ${res.c ? html`<h4>같은 매력에도 반응이 다른 이유</h4>${contrast.length ? html`<ul>${contrast.map((c) => html`<li key=${c.kind}><b>${c.kind}</b><br />최애와는 ${c.b}<br />차애와는 ${c.c}<br />${c.diff}</li>`)}</ul>` : html`<p>두 사람에게 공통으로 나온 관계가 없습니다.</p>`}` : html`<p className="fine">차애를 넣으면 같은 관계를 두 사람 사이에서 나란히 볼 수 있습니다.</p>`}
      <h4>공망과 다른 관계가 겹치는 자리</h4>
      ${pairs.map(([k, an, nm]) => html`<div key=${k}>${pairs.length > 1 && html`<p><b>${k}</b></p>`}${an.overlaps.length ? html`<ul>${an.overlaps.map((o) => html`<li key=${o.nodeId}>${nm[o.who]}의 ${E.POS_B[o.pos]} ${hk(o.char)}: ${nm[o.gm.gm.fromWho]}의 공망, ${o.rels.map((r) => r.label).join(', ')}</li>`)}</ul>` : html`<p>겹치는 자리가 없습니다.</p>`}</div>`)}
      <h4>해석이 달라지는 조건</h4>
      ${pairs.map(([k, an]) => html`<div key=${k}>${pairs.length > 1 && html`<p><b>${k}</b></p>`}${an.conditions.length ? html`<ul>${an.conditions.map((c, i) => html`<li key=${i}>${c.text}</li>`)}</ul>` : html`<p>표나 기준에 따라 달라지는 판정이 없습니다.</p>`}</div>`)}
    </div>`;
  }

  /* ───────── 풀이 ───────── */
  function Result({ res, form, survey, setSurvey, getReport, noArt, onArtError, onAgain }) {
    const { rb, rc } = res, [sel, setSel] = useState('retention'), [open, setOpen] = useState({}), [mirror, setMirror] = useState(false);
    const [who, setWho] = useState('b'), [rel, setRel] = useState({}), [view, setView] = useState('mirror'), [form2, setForm2] = useState(false), [deep, setDeep] = useState(false), [poster, setPoster] = useState(false);
    const seen = useRef(new Set()), sheet = useRef(null);
    const an = who === 'b' ? res.b : res.c, rd = who === 'b' ? rb : rc;
    const curRel = rel[who] !== undefined ? rel[who] : R.linked(rd[sel]) ? rd[sel].basis.rel : (rd.retention.basis.rel || null);
    const go = (k) => { setSel(k); setRel({}); setOpen((o) => Object.assign({}, o, { [k + 'b']: true })); setTimeout(() => { const el = document.getElementById('t-' + k); if (el) el.scrollIntoView({ behavior: window.BA.still() ? 'auto' : 'smooth', block: 'start' }); }, 0); };
    const unk = [['나', res.b.A], ['최애', res.b.P]].concat(res.c ? [['차애', res.c.P]] : []).filter((x) => x[1].unknown.length);
    const choices = useMemo(() => [{ text: rb.headline }, { text: rb.entry.text }, { text: rb.retention.text }].concat(rb.distance ? [{ text: rb.distance.text }] : [], [{ text: rb.retention.scene, scene: true }]), [rb]);
    const openSurvey = () => { setForm2(true); setTimeout(() => sheet.current && sheet.current.scrollIntoView({ behavior: window.BA.still() ? 'auto' : 'smooth', block: 'start' }), 0); };
    return html`<main className="split result">
      <div className="top">
        ${res.example && html`<p className="flag">예시 체험. 지어낸 글자로 만든 풀이야. <button type="button" className="txt" onClick=${onAgain}>내 생일로 보기</button></p>`}
        <h1>${rb.headline.split(', ').map((t, i) => html`<span key=${i}>${t}${i ? '' : ','}</span> `)}</h1>
        ${!!unk.length && html`<p className="fine">${unk.map(([n, c]) => n + '의 ' + c.unknown.map((p) => E.POS_K[p]).join('·')).join(', ')}${J(E.POS_K[unk[unk.length - 1][1].unknown.slice(-1)[0]], '은', '는')} 비워 두고 봤어.</p>`}
        ${(res.pending || []).map((n) => html`<p key=${n} className="fine" role="status">${n}</p>`)}
      </div>
      <div className="left"><${Stage} rb=${rb} rc=${rc} sel=${sel} onStation=${go} open=${mirror} onMirror=${() => setMirror(!mirror)} noArt=${noArt} onArtError=${onArtError} /></div>
      <div className="right">
        <${HanjaPair} item=${rb[sel] || rb.retention} />
        <div className="topics">${TOPIC.map((k) => html`<section key=${k} id=${'t-' + k} className=${'topic' + (rc ? ' two' : '')}><h2>${R.TOPICS[k]}</h2><div className="sides">
          <${Side} an=${res.b} item=${rb[k]} nm=${res.nm} letter="b" role="최애" solo=${!rc} open=${!!open[k + 'b']} toggle=${() => { setSel(k); setOpen((o) => Object.assign({}, o, { [k + 'b']: !o[k + 'b'] })); }} seen=${(c) => seen.current.add(c)} />
          ${rc && html`<${Side} an=${res.c} item=${rc[k]} nm=${res.nc} letter="c" role="차애" open=${!!open[k + 'c']} toggle=${() => setOpen((o) => Object.assign({}, o, { [k + 'c']: !o[k + 'c'] }))} seen=${() => {}} />`}
        </div></section>`)}</div>
        ${rc && html`<section className="block"><h2>둘을 나란히 놓으면</h2>${R.contrast(rb, rc).map((t, i) => html`<p key=${i} className="lead2">${t}</p>`)}</section>`}
        <section className="block"><h2>바닥에 그어 둔 선</h2>
          <p>두 사람의 여덟 글자와 그 사이의 관계 전부야. 거울을 누르면 마주 선 모습으로, 바닥을 누르면 위에서 본 모습으로 바뀌어.</p>
          ${rc && html`<${Pick} legend="누구와의 관계" hide name="who" cls="tabs" opts=${[['b', 'A–B 최애'], ['c', 'A–C 차애']]} value=${who} onChange=${setWho} />`}
          <${RelMap} an=${an} sel=${curRel} onSel=${(r) => setRel((o) => Object.assign({}, o, { [who]: r }))} view=${view} setView=${setView} who=${who === 'b' ? '최애' : '차애'} /></section>
        <section className="block"><h2>각자의 원국</h2>
          <p>두 사람을 잇기 전에 한 사람씩 먼저 봤어.</p>
          ${[['나', rb.natal.A]].concat([['최애', rb.natal.P]], rc ? [['차애', rc.natal.P]] : []).map(([n, x]) => html`<div key=${n} className="natal"><h3>${n}</h3><ul>${x.lines.map((l, i) => html`<li key=${i}>${l}</li>`)}</ul></div>`)}
          <details className="basisd"><summary>계산 기준</summary><ul>
            <li>연주는 입춘, 월주는 절기가 드는 시각에 바뀌어. 절기는 분 단위로 계산했어.</li><li>태어난 도시의 당시 표준시와 서머타임으로 읽고, 경도에 맞춰 시각을 보정했어.</li><li>일주는 자정에 바뀌고, 밤 11시대는 그날의 일주를 그대로 써(야자시).</li>
            ${Object.keys(res.notes).flatMap((k) => (res.notes[k] || []).map((n, i) => html`<li key=${k + i}>${{ A: '나', B: '최애', C: '차애' }[k]}: ${n.text}</li>`))}
            <li>판: ${C.VERSION}, ${E.VERSION}, ${R.VERSION}</li></ul></details></section>
        <section className="block"><h2>심층 리포트 미리보기</h2><p>유료 리포트에 들어갈 비교표를 결제 없이 먼저 열어 봤어. 근거는 위에 이미 다 있어.</p><button type="button" className="pill line" aria-expanded=${deep} onClick=${() => setDeep(!deep)}>${deep ? '미리보기 닫기' : '미리보기 열기'}</button>${deep && html`<${Deep} res=${res} />`}</section>
        <section className="block end"><p className="last">최애 마음을 훔쳐보러 왔다가, 내 마음을 들켰다.</p>
          <div className="row"><button type="button" className="pill" aria-expanded=${poster} onClick=${() => setPoster(!poster)}>${poster ? '포스터 닫기' : '포스터 만들기'}</button><button type="button" className="pill line" onClick=${onAgain}>다른 연습 보러 가기</button></div>
          ${poster && html`<${Poster} choices=${choices} />`}</section>
        <section className="block survey" ref=${sheet}><h2>연습이 끝난 뒤</h2>
          ${res.example ? html`<p>예시 풀이에는 설문을 받지 않아.</p>` : form2 || survey.phase !== 'form' || survey.q1 ? html`<${Survey} ctx=${{ statement: res.statement, seen: () => seen.current.has(res.statement), getReport }} st=${survey} setSt=${setSurvey} onSkip=${() => { setForm2(false); setSurvey({ phase: 'form' }); }} />`
            : html`<div><p>두 문항, 10초면 끝나. 건너뛰어도 풀이는 그대로야.</p><button type="button" className="pill line" onClick=${openSurvey}>내 경험과 비교하기 <${Go} d="↓" /></button></div>`}</section>
        <p className="foot">사주 해석을 바탕으로 내 덕질을 돌아보는 콘텐츠야. 상대의 마음이나 앞날을 알려 주지는 않아. <a href="#stats">전체 통계</a></p>
      </div></main>`;
  }

  /* ───────── 이용 안내 ───────── */
  function Guide() {
    const [code, setCode] = useState(''), [msg, setMsg] = useState('');
    const drop = async (e) => { e.preventDefault(); const m = /^\s*(\w+)\.([\w-]+)\s*$/.exec(code); if (!m) return setMsg('삭제 번호를 끝까지 붙여 넣어 줘.'); try { await data.withdraw({ id: m[1], token: m[2] }); setCode(''); setMsg('지웠어. 통계에서도 빠졌어.'); } catch (x) { setMsg(x.message); } };
    return html`<main className="page guide"><h1>이용 안내</h1>
      <p className="lead2">사주 해석을 바탕으로 내 덕질을 돌아보는 콘텐츠야. 지하 연습실도, 거울 속 장면도 지어낸 공간이고, 실제 연예인의 마음이나 사생활을 알려 주지 않아.</p>
      <section><h2>글씨가 세 가지인 이유</h2><p className="v1">작은 고딕은 계산이야. 누가 해도 같은 답이 나와.</p><p className="v2">굵은 고딕은 해석이야. 계산을 덕질 경험에 빗댄 문장이야.</p><p className="v3">명조는 상상이야. 지어낸 장면이라 설문에 묻지 않아.</p></section>
      <section><h2>기호 읽는 법</h2><ul className="legend">${[['합', '두 글자가 짝이 돼'], ['충', '정면으로 부딪혀'], ['암합', '속에 숨은 글자끼리 짝이 돼'], ['공망', '비어 있는 자리에 걸려'], ['형', '맞추느라 신경이 쓰여'], ['파', '이어지다 끊겨'], ['해', '조금씩 어긋나']].map(([k, t]) => html`<li key=${k}><${Sym} fam=${k} size=${32} /><b>${k}</b><span>${t}</span></li>`)}</ul></section>
      <section><h2>저장하는 것, 저장하지 않는 것</h2><p>네 생일, 태어난 시각과 도시, 명식은 이 화면 안에서만 계산하고 화면을 닫으면 사라져. 서버로 보내지 않아.</p><p>서버로 가는 건 네가 직접 고른 세 가지뿐이야. 설문에 동의하고 보낸 답, 명단에 올린 연예인의 활동명과 공개된 생일, 명단에서 누군가를 골랐다는 횟수.</p>${!data.live && html`<p className="flag">지금 이 화면은 서버 없이 열린 시연이라 아무것도 보내지 않아.</p>`}</section>
      <section><h2>최애 명단과 순위</h2><p>누구나 연예인의 이름과 생일을 올릴 수 있어. 공개 활동을 하는 사람의 공개된 생일인지 운영자가 확인한 뒤에 모두에게 보여. 연예인이 아닌 사람은 올리지 말아 줘.</p><p>순위는 최애로 고른 횟수로 매겨. <a href="#ranking">순위 보기</a></p></section>
      <section><h2>설문</h2><${About} />
        ${data.live && html`<form className="copy" onSubmit=${drop}><label><span>삭제 번호로 답 지우기</span><input id="drop-code" value=${code} autoComplete="off" onChange=${(e) => setCode(e.target.value)} /></label><button type="submit" className="pill line">지우기</button><p className="fine" role="status">${msg}</p></form>`}<p><a href="#stats">전체 통계 보기</a></p></section>
      <section><h2>글꼴과 판</h2><p className="v1">Pretendard, Hanken Grotesk, 고운바탕, Noto Serif KR. 모두 SIL 오픈 폰트 라이선스야. ${C.VERSION}, ${E.VERSION}, ${R.VERSION}, 설문 ${F.BA1.version}</p></section>
    </main>`;
  }

  /* ───────── 전체 ───────── */
  const ROUTES = ['door', 'guest', 'result', 'stats', 'ranking', 'guide'];
  const routeNow = () => { const h = location.hash.slice(1); return ROUTES.includes(h) ? h : 'door'; };
  function App() {
    const [route, setRoute] = useState(routeNow), [form, setForm] = useState({ A: blank('date'), B: blank('list'), C: null });
    const [res, setRes] = useState(null), [survey, setSurvey] = useState({ phase: 'form' }), [idols, setIdols] = useState(null), [idolErr, setIdolErr] = useState(''), [noArt, setNoArt] = useState(false);
    const rep = useRef(null), onArtError = useCallback(() => setNoArt(true), []);
    const loadIdols = useCallback(() => { setIdolErr(''); data.idols().then(setIdols).catch((e) => setIdolErr(e.message)); }, []);
    useEffect(() => { loadIdols(); const f = () => setRoute(routeNow()); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
    const view = route === 'result' && !res ? 'guest' : route;
    const first = useRef(true);
    useEffect(() => { if (first.current) { first.current = false; return; } window.scrollTo(0, 0); const h = document.querySelector('main h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } if (view === 'ranking') loadIdols(); }, [view]);
    const nav = (r) => { if (routeNow() !== r) location.hash = r; ReactDOM.flushSync(() => setRoute(r)); };

    /** 풀이 키는 필요할 때 한 번만 만든다. 실패하면 다음에 다시 시도한다. */
    const getReport = useCallback(() => {
      if (!rep.current) {
        const codes = TOPIC.map((k) => res.rb[k]).filter(Boolean).map((x) => x.code);
        rep.current = data.report({ interpretation_version: R.VERSION, statements: codes, statement_id: res.statement, has_c: !!res.rc }).catch((e) => { rep.current = null; throw e; });
      }
      return rep.current;
    }, [res]);
    function start(next) { rep.current = null; setSurvey({ phase: 'form' }); setRes(next); tear(() => nav('result')); }
    function openDoor(out) {
      const next = read({ A: out.A.chart, B: out.B.chart, C: out.C && out.C.chart }, { notes: { A: out.A.notes, B: out.B.notes, C: out.C && out.C.notes } });
      start(next);
      // 명단에서 고른 횟수와 새로 올리는 이름. 내 생일과 풀이는 함께 보내지 않는다.
      ['B', 'C'].forEach((k) => {
        const p = form[k]; if (!p) return;
        if (p.mode === 'list' && p.pick) data.pick(p.pick.id, k, next.key).catch(() => {});
        else if (p.mode === 'date' && p.kind === 'solar' && p.share) {
          const say = (t) => setRes((r) => (r && r.key === next.key ? Object.assign({}, r, { pending: (r.pending || []).concat(t) }) : r)), n = p.name.trim();
          data.addIdol({ name: n, team: p.team.trim(), y: +p.y, m: +p.m, d: +p.d, is_public: true, role: k, key: next.key })
            .then((r) => { say(r.status === 'approved' ? '‘' + n + '’' + J(n, '은', '는') + ' 이미 명단에 있어.' : data.live ? '‘' + n + '’' + J(n, '을', '를') + ' 명단에 올렸어. 확인이 끝나면 모두에게 보여.' : '‘' + n + '’' + J(n, '을', '를') + ' 이 화면의 명단에만 넣었어. 시연이라 서버에는 저장하지 않았어.'); if (r.status === 'approved') data.pick(r.id, k, next.key).catch(() => {}); loadIdols(); })
            .catch((e) => say('명단에 올리지 못했어. ' + e.message));
        }
      });
    }
    const example = () => { const mk = (k) => E.buildChart(k, k, EXAMPLE[k]).chart; start(read({ A: mk('A'), B: mk('B'), C: mk('C') }, { example: true })); };
    const again = () => nav('guest');
    const choose = (x) => { setForm((f) => Object.assign({}, f, { B: Object.assign(blank('list'), { pick: x }) })); nav('guest'); };
    const art = { noArt, onArtError };
    return html`<div className=${'app at-' + view}><${Dots} /><${Head} route=${view} />
      ${view === 'door' && html`<${Door} ...${art} onOpen=${() => peek(() => nav('guest'))} />`}
      ${view === 'guest' && html`<${Guest} ...${art} form=${form} setForm=${setForm} onOpen=${openDoor} onExample=${example} idols=${idols} idolErr=${idolErr} />`}
      ${view === 'result' && html`<${Result} key=${res.key} ...${art} res=${res} form=${form} survey=${survey} setSurvey=${setSurvey} getReport=${getReport} onAgain=${again} />`}
      ${view === 'stats' && html`<${Stats} />`}
      ${view === 'ranking' && html`<${Ranking} idols=${idols} err=${idolErr} onReload=${loadIdols} onChoose=${choose} />`}
      ${view === 'guide' && html`<${Guide} />`}
      ${['stats', 'ranking', 'guide'].includes(view) && html`<p className="backto"><button type="button" className="pill line" onClick=${() => nav(res ? 'result' : 'guest')}>${res ? '내 풀이로 돌아가기' : '연습 보러 가기'}</button></p>`}
    </div>`;
  }
  ReactDOM.createRoot(document.getElementById('root')).render(html`<${App} />`);
})();
