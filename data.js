/* 빠순사주 / BIAS ATLAS — 데이터 연결
 * config.js 에 API 주소가 있으면 서버에 묻고, 없으면 이 화면의 메모리 안에서만 도는 시연을 쓴다.
 * 이용자의 생일과 명식을 받는 함수는 없다. 이름과 생일을 보내는 것은 '최애 명단에 올리기'(addIdol) 하나뿐이고, 연예인의 공개된 정보에만 쓴다.
 */
(function () {
  'use strict';
  const S = window.BiasStats, R = window.BiasReading, C = window.BiasCalendar;
  const key = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join('');

  function remote(base) {
    async function call(method, url, body, token) {
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 12000);
      let r;
      try {
        r = await fetch(base + url, { method, signal: ctl.signal, credentials: 'omit', headers: Object.assign({}, body ? { 'Content-Type': 'application/json' } : {}, token ? { Authorization: 'Bearer ' + token } : {}), body: body ? JSON.stringify(body) : undefined });
      } catch (e) { throw Object.assign(new Error('연결이 끊겼어. 고른 답은 그대로 있으니 다시 보내 줘.'), { code: 'network' }); } finally { clearTimeout(t); }
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error(j.message || '서버가 답하지 않아. 잠시 뒤 다시 해 줘.'), { code: j.error, status: r.status });
      return j;
    }
    return {
      live: true,
      idols: () => call('GET', '/idols').then((j) => j.idols),
      addIdol: (v) => call('POST', '/idols', v),
      flagIdol: (id) => call('POST', '/idols/' + encodeURIComponent(id) + '/flag', {}),
      pick: (id, role, k) => call('POST', '/picks', { id, role, key: k }),
      report: (v) => call('POST', '/reports', v),
      exposure: (r) => call('POST', '/reports/' + r.id + '/exposure', {}, r.token),
      answer: (r, v) => call('PUT', '/reports/' + r.id + '/response', v, r.token),
      withdraw: (r) => call('DELETE', '/reports/' + r.id + '/response', null, r.token),
      stats: () => call('GET', '/stats'),
      admin: (token) => ({
        overview: () => call('GET', '/admin/overview', null, token),
        import: (csv, commit) => call('POST', '/admin/import', { csv, commit }, token),
        row: (id, review_status) => call('PATCH', '/admin/rows/' + encodeURIComponent(id), { review_status }, token),
        settings: (v) => call('PUT', '/admin/settings', v, token),
        idol: (id, status) => call('PATCH', '/admin/idols/' + encodeURIComponent(id), { status }, token),
        addIdol: (v) => call('POST', '/admin/idols', v, token),
      }),
    };
  }

  /* 시연용으로 지어낸 이름과 날짜, 횟수. 실제 인물이 아니다. */
  const FAKE = [
    ['새벽두시', '막차', 2001, 4, 17, 128, 31], ['모서리', '막차', 2000, 11, 8, 97, 40], ['종이비행기', '', 1999, 7, 23, 64, 9],
    ['초록불', '횡단보도', 2002, 9, 2, 64, 12], ['유리창', '막차', 2003, 1, 29, 41, 11], ['앙코르', '횡단보도', 1998, 5, 5, 22, 7], ['리모컨', '', 2004, 12, 11, 9, 2],
  ].map(([name, team, y, m, d, n, week], i) => ({ id: 'demo' + i, name, team, y, m, d, n, week }));

  /** 시연: 새로 고치면 모두 사라진다. 전체 이용자의 자료인 것처럼 보여 주지 않는다. */
  function demo() {
    const idols = FAKE.map((x) => Object.assign({}, x)), picks = new Set(), reports = new Map(), pending = [];
    const later = (v) => new Promise((ok) => setTimeout(() => ok(v), 120));
    const own = (r) => { const o = reports.get(r.id); if (!o || o.token !== r.token) throw new Error('이 응답을 바꿀 권한이 없어.'); return o; };
    return {
      live: false, FAKE,
      idols: () => later(idols.map((x) => Object.assign({}, x))),
      addIdol: (v) => {
        const d = C.resolveDate({ kind: 'solar', y: v.y, m: v.m, d: v.d });
        if (!d.ok) return Promise.reject(new Error(d.text));
        const same = idols.find((x) => x.name === v.name && x.y === +v.y && x.m === +v.m && x.d === +v.d);
        if (same) return later({ id: same.id, status: 'approved' });
        const x = { id: 'mine' + pending.length, name: v.name, team: v.team || '', y: +v.y, m: +v.m, d: +v.d, n: 0, week: 0, mine: true };
        pending.push(x); idols.push(x);
        return later({ id: x.id, status: 'pending' });
      },
      flagIdol: () => later({ ok: true }),
      pick: (id, role, k) => { const x = idols.find((i) => i.id === id); if (x && role === 'B' && !picks.has(k + role)) { picks.add(k + role); x.n++; x.week++; } return later({ ok: true }); },
      report: () => { const r = { id: 'D' + key(9), token: key(16) }; reports.set(r.id, { token: r.token }); return later(r); },
      exposure: (r) => { own(r).seen = true; return later({ ok: true }); },
      answer: (r, v) => { const o = own(r); if (o.closed) return Promise.reject(new Error('이미 삭제한 응답이야.')); o.answer = v; return later({ ok: true }); },
      withdraw: (r) => { const o = own(r); o.answer = null; o.closed = true; return later({ ok: true }); },
      stats: () => later(null),
    };
  }

  /** 서버 없이 여는 관리자 화면. 붙여 넣은 자료는 이 창의 메모리에만 있다. */
  function localAdmin() {
    const F = window.BiasFeedback, gone = new Set(), log = [];
    let rows = [], min = S.MIN, idols = FAKE.slice(0, 2).map((x) => Object.assign({ status: 'approved', flags: 0 }, x)).concat([Object.assign({}, FAKE[2], { status: 'pending', flags: 0, n: 3 })]);
    const now = () => new Date().toISOString();
    return {
      overview: async () => ({ min_public: min, version: R.VERSION, exposed: null, withdrawn: gone.size, rows: rows.map((r) => Object.assign({}, r)), idols: idols.map((x) => Object.assign({}, x)), imports: log.slice().reverse() }),
      import: async (csv, commit) => {
        const p = F.plan(csv, rows, gone);
        if (p.fatal || !commit) return { plan: p, committed: false };
        p.withdraw.forEach((w) => { gone.add(w.id); rows = rows.filter((r) => r.report_id !== w.id); });
        rows = rows.concat(p.add.map((r) => Object.assign({}, r, { at: now() })));
        log.push({ id: log.length + 1, at: now(), read_n: p.read, added: p.add.length, duplicate: p.duplicate.length, held: p.held.length, excluded: p.excluded.length, withdrawn: p.withdraw.length });
        return { plan: p, committed: true };
      },
      row: async (id, st) => { rows = rows.map((r) => (r.report_id === id ? Object.assign({}, r, { review_status: st }) : r)); return { ok: true }; },
      settings: async (v) => { const n = +v.min_public; if (!Number.isInteger(n) || n < 5 || n > 10000) throw new Error('공개 최소 건수는 5부터 10000 사이의 정수입니다.'); min = n; return { ok: true }; },
      idol: async (id, status) => { idols = idols.map((x) => (x.id === id ? Object.assign({}, x, { status, flags: 0 }) : x)); return { ok: true }; },
      addIdol: async (v) => { const d = C.resolveDate({ kind: 'solar', y: v.y, m: v.m, d: v.d }); if (!d.ok) throw new Error(d.text); if (!v.name.trim()) throw new Error('활동명을 적어 주세요.'); idols = [{ id: 'l' + idols.length, name: v.name, team: v.team, y: d.y, m: d.m, d: d.d, status: 'approved', flags: 0, n: 0 }].concat(idols); return { status: 'approved' }; },
    };
  }

  /** 통계 화면의 모양을 보여 주는 가상 응답. 실제 응답과 섞지 않는다. */
  function sampleStats() {
    const rows = [], q2 = [['yes', 12], ['partial', 5], ['no', 3], ['unsure', 4], [null, 2]].flatMap(([v, n]) => Array(n).fill(v));
    [['1', 3], ['2', 4], ['3', 11], ['4', 34], ['5', 26], ['unsure', 6]].forEach(([v, n]) => { for (let i = 0; i < n; i++) rows.push({ report_id: 'x' + rows.length, source: 'site', consent_scope: 'aggregate', review_status: 'approved', question_version: 'BA1', interpretation_version: R.VERSION, q1: v }); });
    rows.forEach((r, i) => { if (i < q2.length) Object.assign(r, { statement_id: 'R2-RE-05', q2: q2[i], q2_shown: 1 }); else r.statement_id = null; });
    return { sample: true, site: S.publicSite({ rows, exposed: 140, version: R.VERSION }), combined: { status: 'collecting', min: S.MIN } };
  }

  const api = window.BA_CONFIG && window.BA_CONFIG.api;
  window.BA.data = Object.assign(api ? remote(api) : demo(), { key, sampleStats, remote, localAdmin });
})();
