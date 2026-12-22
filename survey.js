/* 빠순사주 / BIAS ATLAS — 연습이 끝난 뒤의 두 문항, 통계, 최애 순위 */
(function () {
  'use strict';
  const { html, Pick, Go, data, E } = window.BA;
  const F = window.BiasFeedback, R = window.BiasReading, S = window.BiasStats;
  const { useState, useEffect, useRef } = React;
  const Q = F.BA1;

  /* ───────── 인쇄 견본: 칸 하나의 점이 촘촘할수록 큰 점수 ───────── */
  const DOT = [0, 1.1, 1.6, 2.15, 2.75, 4];
  const Dots = () => html`<svg width="0" height="0" className="defs" aria-hidden="true"><defs>${[1, 2, 3, 4, 5].map((n) => html`<pattern key=${n} id=${'dot' + n} width="6.5" height="6.5" patternUnits="userSpaceOnUse">${n === 5 ? html`<rect width="6.5" height="6.5" fill="var(--pink)" />` : html`<circle cx="3.25" cy="3.25" r=${DOT[n]} fill="var(--pink)" />`}</pattern>`)}<pattern id="dotu" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 6L6 0" stroke="var(--soft)" strokeWidth=".7" /></pattern></defs></svg>`;
  const Patch = ({ n }) => html`<svg className="patch" viewBox="0 0 52 52" aria-hidden="true"><rect width="52" height="52" fill=${'url(#dot' + n + ')'} /></svg>`;
  const Cross = ({ cls }) => html`<svg className=${'cross ' + (cls || '')} viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="5" /><path d="M10 0V20M0 10H20" /></svg>`;

  const About = () => html`<dl className="about">
    <dt>목적</dt><dd>풀이 문장이 실제 덕질 경험과 맞는지 살펴보고 문장을 다듬는 데 써.</dd>
    <dt>보내는 것</dt><dd>고른 답, 풀이 버전, 주제와 근거와 문장의 번호, 설문을 본 시각과 답한 시각, 무작위로 만든 풀이 번호. 생일, 이름, 명식은 들어가지 않아.</dd>
    <dt>보유 기간</dt><dd>보낸 날부터 1년. 지나면 지워.</dd>
    <dt>공개 범위</dt><dd>여러 명의 답을 합한 숫자만 공개해. 유효한 답이 ${S.MIN}건보다 적으면 숫자를 보여 주지 않아.</dd>
    <dt>철회</dt><dd>보낸 뒤 ‘답변 삭제’를 누르거나, 삭제 번호를 적어 뒀다가 이용 안내에서 지울 수 있어. 지운 풀이에는 다시 답을 받지 않아.</dd>
  </dl>`;

  /** ctx: { statement(코드), seen(그 문장이 화면에 나왔는가), example, getReport() } — 화면을 오가도 고른 답은 부모가 갖고 있다 */
  function Survey({ ctx, st, setSt, onSkip }) {
    const live = data.live, stm = ctx.statement && ctx.seen() ? R.statement(ctx.statement) : null;
    const [more, setMore] = useState(false), done = useRef(null);
    const up = (v) => setSt((o) => Object.assign({}, o, v));
    useEffect(() => { ctx.getReport().then((r) => data.exposure(r)).catch(() => {}); }, []);
    useEffect(() => { if (st.phase === 'sent' && done.current) done.current.focus(); }, [st.phase]);
    const answered = st.q1 != null || st.q2 != null, ready = answered && st.agree && st.phase !== 'sending';
    async function send() {
      if (!ready) return up({ err: !answered ? '먼저 하나를 골라 줘.' : '통계에 사용하는 데 동의해야 보낼 수 있어. 원하지 않으면 건너뛰어도 괜찮아.' });
      up({ phase: 'sending', err: '' });
      try {
        const r = await ctx.getReport();
        await data.answer(r, { consent: true, question_version: Q.version, q1: st.q1, q2: stm ? st.q2 : null, q2_shown: !!stm });
        up({ phase: 'sent', code: r.id + '.' + r.token, kept: { q1: st.q1, q2: stm ? st.q2 : null } });
      } catch (e) { up({ phase: 'form', err: e.message }); }
    }
    async function drop() {
      up({ phase: 'sending', err: '' });
      try { await data.withdraw(await ctx.getReport()); setSt({ phase: 'gone' }); } catch (e) { up({ phase: 'sent', err: e.message }); }
    }
    if (st.phase === 'gone') return html`<div className="sheet"><p className="big" role="status">답을 지웠어.</p><p>이 풀이의 답은 통계에서 빠졌고, 다시 살아나지 않아.</p></div>`;
    if (st.phase === 'sent') return html`<div className="sheet">
      <p className="big" tabIndex="-1" ref=${done} role="status">${live ? '고마워. 잘 받았어.' : '시연이라 보내지는 않았어.'}</p>
      <p>${live ? '마음이 바뀌면 여기서 고치거나 지울 수 있어.' : '서버가 연결되면 여기서 답이 저장돼. 지금은 이 화면 안에만 있어.'}</p>
      ${st.err && html`<p className="err" role="alert">${st.err}</p>`}
      <div className="row"><button type="button" className="pill line" onClick=${() => up({ phase: 'form' })}>답변 수정</button><button type="button" className="pill line" onClick=${drop}>답변 삭제</button><a className="pill line" href="#stats">전체 통계</a></div>
      ${live && html`<${Copy} label="삭제 번호" value=${st.code} note="이 화면을 닫은 뒤에도 지우고 싶다면 적어 둬. 서버는 이 번호가 누구 것인지 몰라." />`}
    </div>`;
    return html`<div className="sheet">
      <${Cross} cls="tl" /><${Cross} cls="tr" />
      ${!live && html`<p className="flag">로컬 시연. 답은 서버로 가지 않아.</p>`}
      <fieldset className="q1"><legend>${Q.q1}</legend>
        <div className="scale">${Q.q1opts.map(([v, t]) => html`<label key=${v}><input type="radio" name="q1" value=${v} checked=${st.q1 === v} onChange=${() => up({ q1: v, err: '' })} /><${Patch} n=${+v} /><b>${v}</b><span>${t}</span></label>`)}</div>
        <label className="outside"><input type="radio" name="q1" value="unsure" checked=${st.q1 === 'unsure'} onChange=${() => up({ q1: 'unsure', err: '' })} /><span>${Q.q1unsure}</span></label>
      </fieldset>
      ${stm && html`<div className="q2"><blockquote>${stm.text}</blockquote>
        <${Pick} legend=${Q.q2} name="q2" opts=${Q.q2opts} value=${st.q2} onChange=${(v) => up({ q2: v, err: '' })} />
        ${st.q2 && html`<button type="button" className="txt" onClick=${() => up({ q2: null })}>이 문항은 비워 두기</button>`}
      </div>`}
      <div className="agree"><label className="check"><input type="checkbox" checked=${!!st.agree} onChange=${(e) => up({ agree: e.target.checked, err: '' })} /><span>응답을 통계에 사용하는 데 동의해</span></label><button type="button" className="txt" aria-expanded=${more} onClick=${() => setMore(!more)}>자세히</button></div>
      ${more && html`<${About} />`}
      ${st.err && html`<p className="err" role="alert">${st.err}</p>`}
      <div className="row"><button type="button" className="pill" disabled=${st.phase === 'sending'} onClick=${send}>${st.phase === 'sending' ? '보내는 중' : '응답 보내기'}</button><button type="button" className="txt" onClick=${() => (st.kept ? up(Object.assign({ phase: 'sent', err: '' }, st.kept)) : onSkip())}>${st.kept ? '고치지 않고 두기' : '건너뛰기'}</button></div>
    </div>`;
  }

  function Copy({ label, value, note }) {
    const f = useRef(null), [msg, setMsg] = useState('');
    return html`<div className="copy"><label><span>${label}</span><input ref=${f} readOnly value=${value} onFocus=${(e) => e.target.select()} /></label><button type="button" className="pill line" onClick=${async () => setMsg((await window.BiasIO.copyText(value, f.current)) ? '복사했어.' : '글자를 골라 뒀어. 직접 복사해 줘.')}>복사</button><p className="fine" role="status">${msg || note}</p></div>`;
  }

  /* ───────── 통계 ───────── */
  const date = (d) => (d ? d.replace(/-/g, '. ') + '.' : '');
  function Dist({ t }) {
    const rows = Q.q1opts.map(([v, label]) => ({ v, label, n: t.dist[v], f: 'url(#dot' + v + ')' })).concat({ v: '', label: Q.q1unsure, n: t.unsure, f: 'url(#dotu)', out: true });
    const max = Math.max(...rows.map((r) => r.n)), cells = max <= 120, PER = 20;
    return html`<div className="dist">
      ${rows.map((r) => html`<div key=${r.label} className=${'d' + (r.out ? ' out' : '')}><span className="dl"><b>${r.v}</b>${r.label}</span>
        ${cells ? html`<svg viewBox=${'0 0 ' + PER * 13 + ' ' + Math.max(1, Math.ceil(r.n / PER)) * 13} aria-hidden="true">${Array.from({ length: r.n }, (_, i) => html`<rect key=${i} x=${(i % PER) * 13} y=${Math.floor(i / PER) * 13} width="13" height="13" fill=${r.f} />`)}</svg>` : html`<span className="bar"><i style=${{ width: (r.n / max) * 100 + '%' }}></i></span>`}
        <span className="dn">${r.n}건</span></div>`)}
      <p className="fine">${cells ? '한 칸이 응답 한 건이야. 점이 촘촘할수록 높은 점수.' : '막대는 같은 눈금으로 그렸어. 오른쪽 숫자가 실제 건수야.'}</p>
    </div>`;
  }
  const Pct = ({ v }) => html`<span className="pct">${v.toFixed(1)}<i>%</i></span>`;
  function SiteStats({ s }) {
    if (s.status === 'empty') return html`<p className="big">아직 응답이 없어</p>`;
    if (s.status === 'collecting') return html`<div><p className="big">응답을 모으고 있어</p><p>점수로 답한 응답이 ${s.min}건 모이면 공개할게.</p></div>`;
    const t = s.q1;
    return html`<div className="site">
      <div className="lead"><${Pct} v=${t.rate} />
        <dl><dt>4·5점 / 1~5점 응답</dt><dd>${t.agree}건 / ${t.valid}건</dd><dt>아직 모르겠어</dt><dd>${t.unsure}건, 비율에서 제외</dd>${s.from && html`<${React.Fragment}><dt>기간</dt><dd>${s.from === s.to ? date(s.from) : date(s.from) + ' – ' + date(s.to)}</dd><//>`}<dt>설문 응답률</dt><dd>${s.response.rate == null ? '집계 불가' : s.response.rate.toFixed(1) + '% (' + s.response.answered + '건 / 설문을 본 풀이 ' + s.response.exposed + '건)'}</dd></dl></div>
      <p className="ask">“${Q.q1}”</p>
      <${Dist} t=${t} />
      ${!!s.statements.length && html`<div className="stm"><h2>문장마다 받은 답</h2><p className="fine">맞아 ÷ (맞아 + 일부만 맞아 + 달라). 위의 비율에는 더하지 않아. 문장에 공감했다는 뜻이고, 근거로 쓴 사주 규칙이 옳다는 뜻은 아니야.</p>
        ${s.statements.map((x) => { const m = R.statement(x.id); return html`<div key=${x.id} className="st"><p>${m ? m.text : x.id}</p>${x.status === 'open' ? html`<${React.Fragment}><${Pct} v=${x.rate} /><p className="nums">맞아 ${x.yes}건, 일부만 맞아 ${x.partial}건(${x.ratePartial.toFixed(1)}%), 달라 ${x.no}건(${x.rateNo.toFixed(1)}%)<br />모르겠어 ${x.unsure}건, 답하지 않음 ${x.skipped}건</p><//>` : html`<p className="nums">응답을 모으고 있어</p>`}</div>`; })}</div>`}
      <p className="basis">자발적으로 답한 이용자의 체감입니다. 집계 단위는 사람이 아니라 풀이 한 건이고, 지금 쓰는 풀이 버전(${s.version})의 응답만 셌어. 답한 사람들만의 결과라 모든 이용자를 대표하지 않아.</p>
    </div>`;
  }
  function Stats() {
    const [res, setRes] = useState(undefined), [tab, setTab] = useState('site'), [err, setErr] = useState('');
    const load = () => { setErr(''); setRes(undefined); data.stats().then(setRes).catch((e) => setErr(e.message)); };
    useEffect(load, []);
    const c = res && res.combined;
    return html`<main className="page stats">
      ${res && res.sample && html`<p className="flag">가상 응답 예시. 실제 이용자의 답이 아니야.</p>`}
      <h1>내 경험과<br />맞았다는 응답</h1>
      ${err && html`<div><p className="big">통계를 불러오지 못했어</p><button type="button" className="pill line" onClick=${load}>다시 불러오기</button></div>`}
      ${res === undefined && !err && html`<p role="status">불러오는 중</p>`}
      ${res === null && html`<div className="empty"><p className="big">아직 연결된 응답이 없어</p><p>이 화면은 서버 없이 열린 시연이라 다른 사람의 답을 볼 수 없어. 서버를 연결하면 실제 응답만 여기에 나와.</p><button type="button" className="pill line" onClick=${() => setRes(data.sampleStats())}>가상 응답으로 모양 보기</button></div>`}
      ${res && html`<div><${Pick} legend="자료" hide name="tab" cls="tabs" opts=${[['site', '사이트 설문'], ['combined', '통합']]} value=${tab} onChange=${setTab} />
        ${tab === 'site' ? html`<${SiteStats} s=${res.site} />` : html`<div className="site">
          ${c.status === 'open' ? html`<div className="lead"><${Pct} v=${c.total.rate} /><dl><dt>4·5점 / 1~5점 응답</dt><dd>${c.total.agree}건 / ${c.total.valid}건</dd>${Object.keys(c.sources).map((k) => html`<${React.Fragment} key=${k}><dt>${F.L.source[k]}</dt><dd>${c.sources[k].agree}건 / ${c.sources[k].valid}건</dd><//>`)}</dl></div>` : html`<p className="big">${c.status === 'empty' ? '아직 응답이 없어' : '응답을 모으고 있어'}</p>`}
          <p className="basis">이전 Claude 상담 가운데 같은 질문에 직접 답했고, 통계 활용에 동의했고, 검수를 마친 것만 사이트 설문과 합쳐. 두 출처가 모두 ${c.min}건을 넘어야 공개해.</p></div>`}
      </div>`}
    </main>`;
  }

  /* ───────── 최애 순위 ───────── */
  const born = (x) => x.y + '. ' + x.m + '. ' + x.d + '.';
  function Ranking({ idols, err, onReload, onChoose }) {
    const [by, setBy] = useState('n'), [flag, setFlag] = useState(''), [msg, setMsg] = useState('');
    const list = S.rank((idols || []).map((x) => ({ id: x.id, name: x.name, team: x.team, n: x[by] || 0, src: x })));
    const size = (r) => 'clamp(' + [30, 27, 25][r - 1] + 'px, ' + [11, 8.4, 7][r - 1] + 'vw, ' + [92, 66, 52][r - 1] + 'px)';
    return html`<main className="page ranking">
      ${!data.live && html`<p className="flag">지어낸 이름과 횟수야. 서버를 연결하면 실제로 고른 최애가 나와.</p>`}
      <h1>지금 많이<br />고른 최애</h1>
      <${Pick} legend="기간" hide name="by" cls="tabs" opts=${[['n', '전체'], ['week', '최근 7일']]} value=${by} onChange=${setBy} />
      ${err && html`<div><p className="big">순위를 불러오지 못했어</p><button type="button" className="pill line" onClick=${onReload}>다시 불러오기</button></div>`}
      ${idols && !list.length && html`<p className="big">아직 고른 사람이 없어</p>`}
      <ol className="charts">${list.slice(0, 100).map((x) => html`<li key=${x.id} className=${x.rank <= 3 ? 'hi' : ''}><button type="button" onClick=${() => onChoose(x.src)} aria-label=${x.rank + '위 ' + x.name + (x.team ? ', ' + x.team : '') + ', ' + x.n + '번. 이 사람으로 보기'}>
        <i>${x.rank}</i><b style=${x.rank <= 3 ? { fontSize: size(x.rank) } : null}>${x.name}</b><span>${x.team}</span><em>${x.n}번</em></button></li>`)}</ol>
      <p className="basis">최애로 골라 풀이를 연 횟수야. 사람 수가 아니고, 차애로 고른 횟수는 넣지 않았어. 누가 골랐는지는 저장하지 않아.</p>
      ${!!list.length && html`<details className="flagit"><summary>생일이 틀렸거나 내려야 할 이름이 있어?</summary><div className="row"><span className="sel"><select aria-label="알릴 이름" value=${flag} onChange=${(e) => setFlag(e.target.value)}><option value="">이름 고르기</option>${(idols || []).map((x) => html`<option key=${x.id} value=${x.id}>${x.name}${x.team ? ', ' + x.team : ''} (${born(x)})</option>`)}</select></span><button type="button" className="pill line" disabled=${!flag} onClick=${() => data.flagIdol(flag).then(() => { setMsg('알려 줘서 고마워. 운영자가 확인할게.'); setFlag(''); }).catch((e) => setMsg(e.message))}>알리기</button></div><p role="status" className="fine">${msg}</p></details>`}
    </main>`;
  }

  Object.assign(window.BA, { Survey, Stats, SiteStats, Ranking, About, Copy, Dots, Dist, Pct, Cross, born });
})();
