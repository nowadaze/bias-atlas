/* 빠순사주 / BIAS ATLAS — 관리자 화면
 * 서버가 있으면 관리자 암호로 접속하고, 없으면 붙여 넣은 자료를 이 창의 메모리에서만 다룬다.
 */
(function () {
  'use strict';
  const { html, Heart, Pick, data, Dots, Dist, Pct } = window.BA;
  const F = window.BiasFeedback, S = window.BiasStats, R = window.BiasReading, IO = window.BiasIO;
  const { useState, useEffect, useMemo, useCallback, useRef } = React;
  const L = F.L, val = (k, v) => (L[k] && L[k][v]) || v || '';
  const say = { saved: '저장했습니다.', declined: '저장을 취소했습니다.', busy: '잠시 뒤 다시 눌러 주세요.', requested: '저장을 요청했습니다. 막혀 있으면 복사 단추를 쓰세요.', blocked: '여기서는 파일로 저장할 수 없습니다. 복사 단추를 쓰세요.' };
  const Sel = ({ label, map, value, onChange, all }) => html`<label>${label}<select value=${value} onChange=${(e) => onChange(e.target.value)}><option value="">${all || '전체'}</option>${Object.keys(map).map((k) => html`<option key=${k} value=${k}>${map[k]}</option>`)}</select></label>`;
  const Num = ({ n, t }) => html`<div><b>${n}</b>${t}</div>`;

  function Import({ api, reload, rows }) {
    const [csv, setCsv] = useState(''), [plan, setPlan] = useState(null), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), field = useRef(null);
    const run = async (text, commit) => {
      setBusy(true); setMsg('');
      try { const r = await api.import(text, commit); setPlan(r.plan); if (r.committed) { setMsg(r.plan.add.length + '건을 ‘대기’로 넣었습니다. 사례함에서 승인하기 전에는 집계에 들어가지 않습니다.'); setPlan(null); setCsv(''); reload(); } } catch (e) { setMsg(e.message); }
      setBusy(false);
    };
    const file = async (f) => { if (!f) return; const t = await f.text(); setCsv(t); run(t, false); };
    const bad = plan ? [].concat(plan.duplicate.map((x) => ['중복', x]), plan.held.map((x) => ['보류', x]), plan.excluded.map((x) => ['제외', x]), plan.withdraw.map((x) => ['철회', x])) : [];
    const legacy = rows.filter((r) => r.source === 'claude_legacy');
    return html`<section>
      ${!legacy.length && html`<p className="flag">기존 자료 연결 대기. 아직 가져온 상담 자료가 없습니다.</p>`}
      <h2>상담 자료 가져오기</h2>
      <p>17개 열로 된 UTF-8 CSV만 받습니다. 이름, 생일, 명식, 대화 원문은 넣지 마세요.</p>
      <div className="row"><label className="pill line">CSV 파일 고르기<input type="file" id="csv-file" accept=".csv,text/csv" className="sr" onChange=${(e) => { file(e.target.files[0]); e.target.value = ''; }} /></label>
        <button type="button" className="pill line" onClick=${async () => setMsg(say[await IO.saveFile('bias_atlas_template.csv', new Blob(['\uFEFF' + F.toCSV([])], { type: 'text/csv' }))])}>빈 양식 받기</button>
        <button type="button" className="txt" onClick=${async () => setMsg((await IO.copyText(F.toCSV([]), field.current)) ? '열 이름을 복사했습니다.' : '복사가 막혀 있습니다.')}>열 이름 복사</button></div>
      <h3><label htmlFor="csv">또는 붙여 넣기</label></h3>
      <textarea id="csv" ref=${field} value=${csv} spellCheck="false" onChange=${(e) => { setCsv(e.target.value); setPlan(null); }}></textarea>
      <div className="row"><button type="button" className="pill" disabled=${busy || !csv.trim()} onClick=${() => run(csv, false)}>미리보기</button></div>
      <p role="status" className="fine" id="import-msg">${msg}</p>
      ${plan && plan.fatal && html`<p className="err" role="alert">${plan.fatal}</p>`}
      ${plan && !plan.fatal && html`<div id="plan"><div className="counts"><${Num} n=${plan.read} t="읽은 행" /><${Num} n=${plan.add.length} t="넣을 수 있음" /><${Num} n=${plan.duplicate.length} t="중복" /><${Num} n=${plan.held.length} t="보류" /><${Num} n=${plan.excluded.length} t="제외" /><${Num} n=${plan.withdraw.length} t="철회" /></div>
        ${!!bad.length && html`<div className="scroll" tabIndex="0"><table><thead><tr><th>행</th><th>구분</th><th>리포트</th><th>이유</th></tr></thead><tbody>${bad.map(([k, x], i) => html`<tr key=${i}><td>${x.n}</td><td>${k}</td><td>${x.id || '코드 형식 아님'}</td><td className="w">${x.why}</td></tr>`)}</tbody></table></div>`}
        <div className="row"><button type="button" className="pill" id="commit" disabled=${busy || !(plan.add.length + plan.withdraw.length)} onClick=${() => run(csv, true)}>${plan.withdraw.length ? '가져오고 철회 반영' : plan.add.length + '건 가져오기'}</button><p className="fine">모두 ‘대기’ 상태로 들어갑니다.</p></div></div>`}
    </section>`;
  }

  function Cases({ api, rows, reload }) {
    const [f, setF] = useState({ source: '', kind: '', status: '' }), [msg, setMsg] = useState('');
    const list = rows.filter((r) => (!f.source || r.source === f.source) && (!f.kind || r.feedback_kind === f.kind) && (!f.status || r.review_status === f.status));
    const flags = useMemo(() => F.flags(rows.filter((r) => r.source === 'claude_legacy')), [rows]);
    const set = async (id, st) => { setMsg(''); try { await api.row(id, st); await reload(); } catch (e) { setMsg(e.message); } };
    const out = () => F.toCSV(rows.filter((r) => r.source === 'claude_legacy'));
    return html`<section><h2>사례함</h2>
      <p>과거 상담과 사이트 응답을 출처를 붙인 채 함께 봅니다. 경고는 자동으로 고치지 않습니다. 원본을 확인한 뒤 상태를 정하세요.</p>
      <div className="filters"><${Sel} label="출처" map=${L.source} value=${f.source} onChange=${(v) => setF({ ...f, source: v })} /><${Sel} label="자료 종류" map=${L.feedback_kind} value=${f.kind} onChange=${(v) => setF({ ...f, kind: v })} /><${Sel} label="검수 상태" map=${L.review_status} value=${f.status} onChange=${(v) => setF({ ...f, status: v })} /></div>
      <p role="status" className="err">${msg}</p>
      ${!list.length ? html`<p className="big">보여 줄 자료가 없습니다.</p>` : html`<div className="scroll" tabIndex="0"><table><thead><tr><th>상태</th><th>리포트</th><th>출처</th><th>종류</th><th>주제</th><th>주 규칙</th><th>반응</th><th>동의</th><th>확인할 점</th></tr></thead><tbody>${list.slice(0, 300).map((r) => html`<tr key=${r.source + r.report_id}>
        <td><select aria-label=${r.report_id + ' 상태'} className=${'st-' + r.review_status} value=${r.review_status} onChange=${(e) => set(r.report_id, e.target.value)}>${Object.keys(L.review_status).filter((k) => r.source !== 'site' || k !== 'pending').map((k) => html`<option key=${k} value=${k}>${L.review_status[k]}</option>`)}</select></td>
        <td>${r.source === 'site' ? r.report_id.slice(0, 7) + '…' : r.report_id}</td><td>${val('source', r.source)}</td><td>${val('feedback_kind', r.feedback_kind)}</td><td>${val('scope', r.scope)}, ${val('topic', r.topic)}</td><td>${val('rule', r.rule_primary)}</td>
        <td>${r.feedback_kind === 'qualitative' ? val('qualitative_code', r.qualitative_code) : r.feedback_kind === 'comparable' ? [r.q1 && (r.q1 === 'unsure' ? '모르겠어' : r.q1 + '점'), r.q2 && F.BA1.q2opts.find((o) => o[0] === r.q2)[1]].filter(Boolean).join(', ') : '없음'}</td><td>${val('consent_scope', r.consent_scope)}</td>
        <td className="w">${(flags[r.report_id] || []).map((t, i) => html`<p key=${i} className="warn">${t}</p>`)}</td></tr>`)}</tbody></table></div>${list.length > 300 ? html`<p className="fine">앞의 300건만 보입니다. 조건으로 좁혀 보세요.</p>` : null}`}
      <div className="row"><button type="button" className="pill line" disabled=${!rows.some((r) => r.source === 'claude_legacy')} onClick=${async () => setMsg(say[await IO.saveFile('bias_atlas_cases.csv', new Blob(['\uFEFF' + out()], { type: 'text/csv' }))])}>상담 자료 CSV로 받기</button></div>
    </section>`;
  }

  function Numbers({ o }) {
    const [f, setF] = useState({ source: 'site' }), up = (k) => (v) => setF({ ...f, [k]: v });
    const st = S.admin(o.rows, f), c = S.combined({ rows: o.rows, version: o.version }), uniq = (k) => Object.fromEntries([...new Set(o.rows.map((r) => r[k]).filter(Boolean))].sort().map((x) => [x, x]));
    const Line = ({ q }) => (q.valid ? q.rate.toFixed(1) + '% (' + q.agree + '/' + q.valid + ')' : '응답 없음');
    return html`<section><h2>응답 분포</h2>
      <p>같은 풀이는 한 번만 셉니다. 비율에는 같은 설문으로 답했고, 통계 활용에 동의했고, 승인된 응답만 넣습니다.</p>
      <div className="filters"><${Sel} label="출처" map=${L.source} value=${f.source || ''} onChange=${up('source')} /><${Sel} label="자료 종류" map=${L.feedback_kind} value=${f.kind || ''} onChange=${up('kind')} /><${Sel} label="해석 버전" map=${uniq('interpretation_version')} value=${f.version || ''} onChange=${up('version')} /><${Sel} label="문장" map=${uniq('statement_id')} value=${f.statement || ''} onChange=${up('statement')} /><${Sel} label="주제" map=${L.topic} value=${f.topic || ''} onChange=${up('topic')} /><${Sel} label="규칙(보조 포함)" map=${L.rule} value=${f.rule || ''} onChange=${up('rule')} />
        <label>시작일<input type="date" value=${f.from || ''} onChange=${(e) => up('from')(e.target.value)} /></label><label>끝일<input type="date" value=${f.to || ''} onChange=${(e) => up('to')(e.target.value)} /></label></div>
      <div className="counts" id="kinds"><${Num} n=${st.reports} t="리포트" /><${Num} n=${st.kinds.report_only} t="풀이만" /><${Num} n=${st.kinds.qualitative} t="자유 반응" /><${Num} n=${st.kinds.comparable} t="같은 설문" /><${Num} n=${st.status.pending} t="검수 대기" /></div>
      ${st.q1.answered ? html`<div className="lead"><${Pct} v=${st.q1.rate || 0} /><dl><dt>4·5점 / 1~5점</dt><dd>${st.q1.agree} / ${st.q1.valid}</dd><dt>판단 유보</dt><dd>${st.q1.unsure}</dd>${f.source === 'site' && html`<${React.Fragment}><dt>설문을 본 풀이</dt><dd>${o.exposed == null ? '집계 불가' : o.exposed + ' (현재 버전 전체)'}</dd><//>`}</dl></div>${st.q1.valid < o.min_public && html`<p className="flag">공개 기준 ${o.min_public}건에 못 미치는 표본입니다. 밖에 인용하지 마세요.</p>`}<${Dist} t=${st.q1} />` : html`<p className="big">조건에 맞는 점수 응답이 없습니다.</p>`}
      ${!!st.rules.length && html`<div><h3>주 규칙별</h3><p className="fine">문장에 공감했다는 뜻이며, 그 규칙이 효과가 있다는 근거는 아닙니다.</p><div className="scroll" tabIndex="0"><table><thead><tr><th>규칙</th><th className="r">4·5점</th><th className="r">1~5점</th><th className="r">비율</th><th className="r">유보</th></tr></thead><tbody>${st.rules.map((r) => html`<tr key=${r.rule}><td>${val('rule', r.rule)}</td><td className="r">${r.agree}</td><td className="r">${r.valid}</td><td className="r">${r.rate == null ? '없음' : r.rate.toFixed(1) + '%'}</td><td className="r">${r.unsure}</td></tr>`)}</tbody></table></div></div>`}
      ${!!st.statements.length && html`<div><h3>문장별</h3><div className="scroll" tabIndex="0"><table><thead><tr><th>문장</th><th className="r">맞아</th><th className="r">일부</th><th className="r">달라</th><th className="r">일치율</th><th className="r">모르겠어</th><th className="r">생략</th></tr></thead><tbody>${st.statements.map((x) => { const m = R.statement(x.id); return html`<tr key=${x.id}><td className="w">${x.id}<br />${m ? m.text : '현재 표에 없는 문장'}</td><td className="r">${x.yes}</td><td className="r">${x.partial}</td><td className="r">${x.no}</td><td className="r">${x.rate == null ? '없음' : x.rate.toFixed(1) + '%'}</td><td className="r">${x.unsure}</td><td className="r">${x.skipped}</td></tr>`; })}</tbody></table></div></div>`}
      ${!!Object.keys(st.qualitative).length && html`<div><h3>자유 반응</h3><p>${Object.keys(st.qualitative).map((k) => val('qualitative_code', k) + ' ' + st.qualitative[k] + '건').join(', ')}. 점수로 바꾸지 않습니다.</p></div>`}
      <h2>통합</h2><p>같은 질문, 같은 척도, 같은 해석 버전(${o.version})의 덕질 응답만 합칩니다.</p>
      <div className="scroll" tabIndex="0"><table id="combined"><tbody><tr><th>사이트 설문</th><td className="r"><${Line} q=${c.sources.site} /></td></tr><tr><th>Claude 상담</th><td className="r"><${Line} q=${c.sources.claude_legacy} /></td></tr><tr><th>통합</th><td className="r"><b><${Line} q=${c.total} /></b></td></tr></tbody></table></div>
      <p className="fine">공개 화면의 통합값은 두 출처가 모두 ${o.min_public}건을 넘어야 보입니다.</p>
    </section>`;
  }

  function Idols({ api, idols, reload }) {
    const [v, setV] = useState({ name: '', team: '', y: '', m: '', d: '' }), [msg, setMsg] = useState('');
    const act = async (fn, ok) => { setMsg(''); try { await fn(); setMsg(ok); await reload(); return true; } catch (e) { setMsg(e.message); return false; } };
    const inp = (k, l, w) => html`<label>${l}<input type="text" id=${'idol-' + k} value=${v[k]} inputMode=${w ? 'numeric' : null} onChange=${(e) => setV({ ...v, [k]: e.target.value })} autoComplete="off" /></label>`;
    return html`<section><h2>최애 명단</h2>
      <p>이용자가 올린 이름은 승인해야 공개됩니다. 공개 활동을 하는 사람인지, 생일이 공식적으로 알려진 것인지 확인하세요. 일반인이거나 비공개 정보면 제외하세요. 제외한 이름은 다시 올라와도 보이지 않습니다.</p>
      <p role="status" className="fine">${msg}</p>
      <div className="scroll" tabIndex="0"><table id="idols"><thead><tr><th>상태</th><th>활동명</th><th>팀</th><th>생년월일</th><th className="r">고른 횟수</th><th className="r">알림</th><th></th></tr></thead><tbody>${idols.map((x) => html`<tr key=${x.id}><td className=${'st-' + x.status}>${L.review_status[x.status]}</td><td>${x.name}</td><td>${x.team}</td><td>${x.y}. ${x.m}. ${x.d}.</td><td className="r">${x.n || 0}</td><td className="r">${x.flags || 0}</td><td className="mini">${x.status !== 'approved' && html`<button type="button" className="pill" onClick=${() => act(() => api.idol(x.id, 'approved'), x.name + ' 승인')}>승인</button> `}${x.status !== 'excluded' && html`<button type="button" className="pill line" onClick=${() => act(() => api.idol(x.id, 'excluded'), x.name + ' 제외')}>제외</button>`}${x.flags ? html` <button type="button" className="txt" onClick=${() => act(() => api.idol(x.id, x.status), '알림을 지웠습니다.')}>알림 지우기</button>` : ''}</td></tr>`)}</tbody></table></div>
      <h3>직접 올리기</h3><form onSubmit=${async (e) => { e.preventDefault(); if (await act(() => api.addIdol(v), v.name + ' 추가')) setV({ name: '', team: '', y: '', m: '', d: '' }); }}><div className="filters">${inp('name', '활동명')}${inp('team', '팀')}${inp('y', '년', 1)}${inp('m', '월', 1)}${inp('d', '일', 1)}</div><div className="row"><button type="submit" className="pill line">명단에 추가</button></div></form>
    </section>`;
  }

  function Settings({ api, o, reload }) {
    const [n, setN] = useState(o.min_public), [msg, setMsg] = useState('');
    return html`<section><h2>공개 기준</h2><p>1~5점 응답이 이 건수보다 적은 묶음은 공개 화면에서 ‘응답을 모으고 있어’로만 보입니다.</p>
      <div className="row"><label>최소 건수 <input type="number" id="min" min="5" value=${n} onChange=${(e) => setN(e.target.value)} style=${{ width: '6em' }} /></label><button type="button" className="pill line" onClick=${async () => { try { await api.settings({ min_public: +n }); setMsg('바꿨습니다.'); reload(); } catch (e) { setMsg(e.message); } }}>저장</button></div><p role="status" className="fine">${msg}</p>
      <h2>가져온 기록</h2>${o.imports.length ? html`<div className="scroll" tabIndex="0"><table><thead><tr><th>때</th><th className="r">읽음</th><th className="r">추가</th><th className="r">중복</th><th className="r">보류</th><th className="r">제외</th><th className="r">철회</th></tr></thead><tbody>${o.imports.map((x) => html`<tr key=${x.id}><td>${new Date(x.at).toLocaleString('ko-KR')}</td>${['read_n', 'added', 'duplicate', 'held', 'excluded', 'withdrawn'].map((k) => html`<td key=${k} className="r">${x[k]}</td>`)}</tr>`)}</tbody></table></div>` : html`<p>아직 없습니다.</p>`}
    </section>`;
  }

  const TABS = [['import', '가져오기'], ['cases', '사례함'], ['numbers', '통계'], ['idols', '최애 명단'], ['settings', '설정']];
  function Admin() {
    const [token, setToken] = useState(''), [api, setApi] = useState(() => (data.live ? null : data.localAdmin())), [o, setO] = useState(null), [tab, setTab] = useState('import'), [err, setErr] = useState('');
    const reload = useCallback(async () => { if (api) setO(await api.overview()); }, [api]);
    useEffect(() => { reload().catch((e) => { setErr(e.message); if (data.live) setApi(null); }); }, [reload]);
    return html`<div><${Dots} /><header className="head"><a className="brand" href=${data.live ? '/' : 'index.html'}><${Heart} /><span>BIAS ATLAS</span></a></header>
      <main className="adm">${!data.live && html`<p className="flag">로컬 시연. 넣은 자료는 이 창의 메모리에만 있고, 새로 고치면 사라집니다. 명단의 이름은 지어낸 것입니다.</p>`}
        <h1>관리자</h1>
        ${!api && html`<form onSubmit=${(e) => { e.preventDefault(); setErr(''); setApi(data.admin(token.trim())); }}><div className="row"><label>관리자 암호 <input type="password" id="token" value=${token} onChange=${(e) => setToken(e.target.value)} autoComplete="off" /></label><button type="submit" className="pill">들어가기</button></div><p className="fine">암호는 저장하지 않습니다. 새로 고치면 다시 물어봅니다.</p></form>`}
        ${err && html`<p className="err" role="alert">${err}</p>`}
        ${api && o && html`<div><${Pick} legend="화면" hide name="tab" cls="tabs" opts=${TABS.map(([k, t]) => [k, k === 'idols' && o.idols.some((x) => x.status === 'pending') ? t + ' ' + o.idols.filter((x) => x.status === 'pending').length : t])} value=${tab} onChange=${setTab} />
          ${tab === 'import' && html`<${Import} api=${api} reload=${reload} rows=${o.rows} />`}${tab === 'cases' && html`<${Cases} api=${api} rows=${o.rows} reload=${reload} />`}${tab === 'numbers' && html`<${Numbers} o=${o} />`}${tab === 'idols' && html`<${Idols} api=${api} idols=${o.idols} reload=${reload} />`}${tab === 'settings' && html`<${Settings} api=${api} o=${o} reload=${reload} />`}</div>`}
      </main></div>`;
  }
  ReactDOM.createRoot(document.getElementById('root')).render(html`<${Admin} />`);
})();
