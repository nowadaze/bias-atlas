/* 빠순사주 / BIAS ATLAS — 관리자: 상담 자료와 BA1 응답 검수
 * 자료는 이 탭의 메모리에만 있다. 새로고침하면 사라지므로 검수 파일로 저장해야 한다.
 */
(function () {
  'use strict';
  const E = window.BiasEngine, F = window.BiasFeedback, IO = window.BiasIO, L = F.L;
  const { useState, useRef, useEffect } = React;
  const html = htm.bind(React.createElement);
  const FILTERS = [['all', '전체'], ['flag', '확인할 점 있음'], ['pending', '대기'], ['approved', '승인'], ['hold', '보류'], ['rejected', '제외']];
  const KIND = { dup: '중복', consent: '동의 불명', format: '형식 오류' };
  const label = (opts, v) => (opts.find((o) => o[0] === v) || [])[1] || v;
  const tagsOf = (r) => (r.rule_tags ? r.rule_tags.split('|').map((t) => L.rule[t]).join(', ') : '없음');

  function Bars({ data, order, names }) {
    const max = Math.max(1, ...order.map((k) => data.by[k] || 0));
    return html`<div role="list">${order.map((k) => {
      const c = data.by[k] || 0;
      return html`<div className="bar" role="listitem" key=${k}><span>${names(k)}</span><span aria-hidden="true"><i style=${{ width: (c / max) * 100 + '%' }} /></span><span>${c}건${data.showRate ? ' · ' + Math.round((c / data.n) * 100) + '%' : ''}</span></div>`;
    })}</div>`;
  }
  const RateNote = ({ d }) => html`<p className="fine">${d.n}건, ${d.people}명${d.showRate ? '' : ' · 비율은 ' + F.MIN_PEOPLE + '명부터 표시합니다'}</p>`;

  function Stats({ rows }) {
    const s = F.stats(rows);
    const rules = Object.keys(L.rule).filter((k) => s.byRule[k]);
    const quals = Object.keys(L.qualitative_code);
    return html`<section aria-labelledby="h-stats">
      <h2 id="h-stats">집계</h2>
      <p className="fine">승인했고 통계 활용에 동의한 자료만 셉니다. 지금 ${s.reports}건, ${s.people}명입니다. 자유 반응은 질문이 달라 BA1 답과 합치지 않습니다.</p>
      ${s.reports > 0 && html`<div className="grid2">
        <div><h3>${F.BA1.q1}</h3>${s.q1.n ? html`<${Bars} data=${s.q1} order=${F.BA1.q1opts.map((o) => o[0])} names=${(k) => label(F.BA1.q1opts, k)} /><${RateNote} d=${s.q1} />` : html`<p>BA1 직접 응답이 아직 없습니다.</p>`}</div>
        <div><h3>${F.BA1.q2}</h3>${s.q2.length ? s.q2.map((q) => html`<div key=${q.id}><p style=${{ marginBottom: '6px' }}>${F.statementText(E, q.id) || '지금 버전에 없는 문장'} <span className="fine">${q.id}</span></p><${Bars} data=${q} order=${F.BA1.q2opts.map((o) => o[0])} names=${(k) => label(F.BA1.q2opts, k)} /><${RateNote} d=${q} /></div>`) : html`<p>문장별 응답이 아직 없습니다.</p>`}</div>
        <div><h3>풀이의 주 근거</h3><${Bars} data=${{ by: s.byRule }} order=${rules} names=${(k) => L.rule[k]} /></div>
        <div><h3>자유 반응</h3>${Object.keys(s.qualitative).length ? html`<${Bars} data=${{ by: s.qualitative }} order=${quals} names=${(k) => L.qualitative_code[k]} />` : html`<p>승인한 자유 반응이 없습니다.</p>`}</div>
      </div>`}
    </section>`;
  }

  function Item({ r, flags, onStatus, onDelete }) {
    const [sure, setSure] = useState(false);
    const st = r.statement_id && F.statementText(E, r.statement_id);
    const reaction = r.feedback_kind === 'comparable'
      ? [r.q1 && '1번 ' + label(F.BA1.q1opts, r.q1), r.q2 && '2번 ' + label(F.BA1.q2opts, r.q2)].filter(Boolean).join(' · ')
      : L.feedback_kind[r.feedback_kind] + (r.qualitative_code ? ' · ' + L.qualitative_code[r.qualitative_code] : '');
    return html`<li className="item" data-id=${r.report_id}>
      <h3>${r.report_id}<span>${L.scope[r.scope]} · ${L.topic[r.topic]} · ${L.source[r.source]}</span></h3>
      <dl className="facts">
        <dt>주 근거</dt><dd>${L.rule[r.rule_primary]}</dd>
        <dt>함께 쓴 근거</dt><dd>${tagsOf(r)}</dd>
        <dt>반응</dt><dd>${reaction}</dd>
        ${r.statement_id && html`<dt>보여 준 문장</dt><dd>${st || r.statement_id + ' (지금 버전에 없는 문장)'}</dd>`}
        <dt>동의</dt><dd>${L.consent_scope[r.consent_scope]}</dd>
        <dt>원본 위치</dt><dd>${r.evidence_ref}</dd>
        <dt>버전</dt><dd>해석 ${r.interpretation_version} · 문항 ${r.question_version}</dd>
      </dl>
      ${flags && html`<div>${flags.map((f) => html`<p className="flag" key=${f.code}>${f.text}</p>`)}</div>`}
      <div className="act">
        <div className="set" role="group" aria-label=${r.report_id + ' 검수 상태'}>${Object.keys(L.review_status).map((k) => html`<button key=${k} type="button" className=${k} aria-pressed=${r.review_status === k} onClick=${() => onStatus(k)}>${L.review_status[k]}</button>`)}</div>
        <button type="button" className="del" onBlur=${() => setSure(false)} onClick=${() => (sure ? onDelete() : setSure(true))}>${sure ? '한 번 더 누르면 지웁니다' : '목록에서 지우기'}</button>
      </div>
    </li>`;
  }

  function Import({ rows, onAdd }) {
    const [text, setText] = useState('');
    const [keep, setKeep] = useState(false);
    const [rep, setRep] = useState(null);
    const run = (t) => {
      const out = F.importText(t, rows, { keepStatus: keep });
      setRep(out);
      if (out.added.length) onAdd(out.added);
      if (!out.fatal && !out.rejected.length) setText('');
    };
    const pick = async (e) => {
      const f = e.target.files[0];
      e.target.value = '';
      if (!f) return;
      if (f.size > 2e6) return setRep({ fatal: '파일이 2MB보다 큽니다. 응답 CSV가 맞는지 확인하세요.', added: [], rejected: [] });
      const t = await f.text();
      run(t);
    };
    const kinds = rep ? Object.keys(KIND).map((k) => [KIND[k], rep.rejected.filter((x) => x.kind === k).length]).filter((x) => x[1]) : [];
    return html`<section aria-labelledby="h-in">
      <h2 id="h-in">CSV 가져오기</h2>
      <div><label className="lab" htmlFor="csv">헤더까지 포함해 붙여 넣기</label>
        <textarea id="csv" rows="5" value=${text} spellCheck="false" autoComplete="off" placeholder="case_id,report_id,source,…" onChange=${(e) => setText(e.target.value)} /></div>
      <label className="check"><input type="checkbox" id="keep" checked=${keep} onChange=${(e) => setKeep(e.target.checked)} /><span>이 화면에서 저장한 검수 파일입니다 (승인·보류·제외 표시를 그대로 불러오기)</span></label>
      <div className="row">
        <button type="button" className="btn solid" onClick=${() => run(text)}>붙여 넣은 내용 가져오기</button>
        <span className="btn file">CSV 파일 열기<input type="file" id="file" accept=".csv,text/csv" aria-label="CSV 파일 열기" onChange=${pick} /></span>
      </div>
      <div role="status">${rep && html`<div className="report">
        ${rep.fatal ? html`<p className="err">${rep.fatal}</p>` : html`
          <p><b>${rep.added.length}건을 가져왔습니다.</b>${rep.rejected.length ? ' ' + rep.rejected.length + '건은 넣지 않았습니다 (' + kinds.map((k) => k[0] + ' ' + k[1]).join(', ') + ').' : ''}${rep.reset ? ' ' + rep.reset + '건은 검수 상태를 대기로 바꿔 넣었습니다.' : ''}</p>
          ${rep.rejected.length > 0 && html`<ul>${rep.rejected.map((x, i) => html`<li key=${i}><b>자료 ${x.n}번째 행${x.id ? ' ' + x.id : ''}</b> — ${x.items.map((b) => b.col + ': ' + b.why).join(' / ')}</li>`)}</ul>`}`}
      </div>`}</div>
    </section>`;
  }

  function Export({ rows, dirty, onSaved }) {
    const [msg, setMsg] = useState('');
    const box = useRef(null);
    const csv = F.toCSV(rows);
    useEffect(() => { if (dirty) setMsg(''); }, [dirty]);
    const save = async () => {
      const r = await IO.saveFile('bias_atlas_reviewed.csv', new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      setMsg({ saved: '저장했습니다.', declined: '저장을 취소했습니다.', busy: '저장 창이 이미 열려 있습니다. 잠시 뒤 다시 눌러 주세요.', requested: '저장을 요청했습니다. 파일이 생겼는지 확인하세요. 없으면 "CSV 복사"를 쓰세요.', blocked: '이 화면에서는 파일 저장이 막혀 있습니다. "CSV 복사"를 쓰세요.' }[r]);
      if (r === 'saved' || r === 'requested') onSaved(csv);
    };
    const copy = async () => {
      const ok = await IO.copyText(csv, box.current);
      setMsg(ok ? '복사했습니다. 파일이나 메모에 붙여 넣어 보관하세요.' : '자동 복사가 막혀 있습니다. 아래 내용을 펼쳐 직접 복사하세요.');
      if (ok) onSaved(csv);
    };
    return html`<section aria-labelledby="h-out">
      <h2 id="h-out">검수 파일 저장</h2>
      <p>이 화면은 자료를 보관하지 않습니다. 새로고침하거나 닫기 전에 저장하세요. 저장한 파일을 다시 열면 이어서 검수할 수 있습니다.</p>
      ${dirty && html`<p className="unsaved">저장하지 않은 변경이 있습니다.</p>`}
      <div className="row"><button type="button" className="btn solid" onClick=${save}>검수 파일 저장</button><button type="button" className="btn" onClick=${copy}>CSV 복사</button></div>
      <p role="status">${msg}</p>
      <details><summary>CSV 내용 보기</summary><textarea ref=${box} readOnly rows="6" aria-label="검수 CSV" value=${csv} /></details>
    </section>`;
  }

  function App() {
    const [rows, setRows] = useState([]);
    const [filter, setFilter] = useState('all');
    const [saved, setSaved] = useState(F.toCSV([]));
    const flags = F.flags(rows);
    const dirty = F.toCSV(rows) !== saved;
    useEffect(() => {
      if (!dirty) return undefined;
      const fn = (e) => { e.preventDefault(); e.returnValue = ''; };
      window.addEventListener('beforeunload', fn);
      return () => window.removeEventListener('beforeunload', fn);
    }, [dirty]);
    const match = (r, f) => f === 'all' || (f === 'flag' ? !!flags[r.report_id] : r.review_status === f);
    const shown = rows.filter((r) => match(r, filter));
    const people = F.people(rows);
    return html`<main className="wrap">
      <header><h1>응답 검수</h1><p className="lede">상담 기록과 두 문항 응답을 CSV로 받아 한 건씩 확인합니다. 자료는 이 화면에만 있고 어디에도 전송하지 않습니다. 이름, 생일, 명식, 상담 원문은 넣지 마세요.</p></header>
      <${Import} rows=${rows} onAdd=${(add) => { setRows(rows.concat(add)); setFilter('all'); }} />
      ${rows.length > 0 && html`<${React.Fragment}>
        <section aria-labelledby="h-list">
          <h2 id="h-list">검수 목록</h2>
          <dl className="nums">
            <div><dt>리포트</dt><dd>${rows.length}</dd></div><div><dt>사람</dt><dd>${people}</dd></div>
            <div><dt>확인할 점</dt><dd>${Object.keys(flags).length}</dd></div><div><dt>대기</dt><dd>${rows.filter((r) => r.review_status === 'pending').length}</dd></div>
          </dl>
          <div><p>승인하기 전에 원본에서 확인하세요.</p><ul className="guide"><li>통계 활용은 상담받은 당사자가 직접 동의했습니다.</li><li>정정본이나 후속 설명을 따로 센 것이 아닙니다.</li><li>반응은 바로 이 풀이에 대한 답입니다.</li></ul></div>
          <div className="chips" role="group" aria-label="목록 거르기">${FILTERS.map(([k, t]) => html`<button key=${k} type="button" aria-pressed=${filter === k} onClick=${() => setFilter(k)}>${t} ${rows.filter((r) => match(r, k)).length}</button>`)}</div>
          ${shown.length ? html`<ul>${shown.map((r) => html`<${Item} key=${r.report_id} r=${r} flags=${flags[r.report_id]}
            onStatus=${(k) => setRows(rows.map((x) => (x === r ? Object.assign({}, r, { review_status: k }) : x)))}
            onDelete=${() => setRows(rows.filter((x) => x !== r))} />`)}</ul>` : html`<p>여기에 해당하는 자료가 없습니다.</p>`}
        </section>
        <${Stats} rows=${rows} />
      <//>`}
      ${(rows.length > 0 || dirty) && html`<${Export} rows=${rows} dirty=${dirty} onSaved=${setSaved} />`}
    </main>`;
  }

  ReactDOM.createRoot(document.getElementById('root')).render(html`<${App} />`);
})();
