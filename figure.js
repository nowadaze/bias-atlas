/* 빠순사주 / BIAS ATLAS — 거울과 바닥, 관계도, 큰 한자 한 쌍
 * 선이 만나고 갈라지는 모양은 모두 계산된 관계에서 나온다. 관계가 없으면 선이 만나지 않는다.
 */
(function () {
  'use strict';
  const { html, ART, Sym, SYM, famOf, RoomDrawing, E } = window.BA;
  const R = window.BiasReading;
  const { useState, useEffect, useLayoutEffect, useRef, useId } = React;
  const TOPIC = Object.keys(R.TOPICS);
  const n1 = (x) => Math.round(x * 10) / 10;

  /* ───────── 바닥 투시 ───────── */
  const VX = 184, VY = 130, FLOOR = 168; // 소실점과 거울 아랫선
  const px = (u, y) => VX + u * 0.65 * (y - VY);
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  /** 접점에서 선이 움직이는 모양 [내 선, 상대 선, 머무는가] */
  const MEET = { 합: [-0.045, 0.045, 1], 충: [0.1, -0.1, 0], 형: [-0.03, 0.03, 0], 파: [-0.05, 0.05, 0], 해: [-0.12, 0.05, 0], 암합: [-0.25, 0.25, 1], 공망: [-0.32, 0.02, 1] };
  function lane(base, side, stops) {
    return (y) => {
      let u = base;
      stops.forEach((s) => {
        if (!s.fam) return;
        const m = MEET[s.fam], t = Math.abs(y - s.y) / s.w;
        const b = m[2] ? 1 - smooth(0.3, 1.15, t) : t < 1 ? (1 + Math.cos(Math.PI * t)) / 2 : 0;
        u += ((side === 'A' ? m[0] : side === 'C' ? -m[1] : m[1]) - base) * b;
      });
      return u;
    };
  }
  /** 가까울수록 굵어지는 테이프. dash: 원근에 맞춘 점선, skip: 비워 둘 구간 */
  function ribbon(u, y0, y1, half, o) {
    o = o || {};
    const at = (y) => [px(u(y) + (o.shift || 0), y), y];
    const segs = [];
    let cur = [], run = 0, on = true, prev = null;
    for (let y = y0; y <= y1 + 0.01; y += 1.5) {
      const p = at(y), q = at(Math.min(y1, y + 0.75)), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const w = half * (y - VY), nx = (-(q[1] - p[1]) / l) * w, ny = ((q[0] - p[0]) / l) * w;
      if (prev) run += Math.hypot(p[0] - prev[0], p[1] - prev[1]) / (y - VY);
      prev = p;
      const gap = (o.skip || []).some((s) => Math.abs(y - s.y) < s.r);
      const want = !gap && (!o.dash || run % (o.dash[0] + o.dash[1]) < o.dash[0]);
      if (want) cur.push([p[0] + nx, p[1] + ny, p[0] - nx, p[1] - ny]);
      if ((!want || y + 1.5 > y1) && cur.length > 1) { segs.push(cur); }
      if (!want) cur = [];
      on = want;
    }
    return segs.map((s) => 'M' + s.map((p) => n1(p[0]) + ' ' + n1(p[1])).join('L') + 'L' + s.slice().reverse().map((p) => n1(p[2]) + ' ' + n1(p[3])).join('L') + 'Z').join('');
  }
  const Grid = ({ H }) => {
    let d = '';
    for (let u = -4; u <= 4.01; u += 0.25) d += 'M' + n1(px(u, FLOOR)) + ' ' + FLOOR + 'L' + n1(px(u, H)) + ' ' + H;
    for (let z = 1; z < 9; z += 0.36) { const y = VY + (H - VY) / z; if (y >= FLOOR) d += 'M0 ' + n1(y) + 'H390'; }
    return html`<path className="grid" d=${d} />`;
  };

  /** 거울과 바닥. rb: 최애 풀이, rc: 차애 풀이(없으면 null) */
  function Stage({ rb, rc, sel, onStation, open, onMirror, noArt, onArtError, plain }) {
    const id = 'st' + useId().replace(/\W/g, ''), box = useRef(null);
    const [H, setH] = useState(505);
    useLayoutEffect(() => {
      const fit = () => { const r = box.current && box.current.getBoundingClientRect(); if (r && r.width) setH(Math.max(400, Math.min(720, Math.round((390 * r.height) / r.width)))); };
      fit();
      const ro = new ResizeObserver(fit); ro.observe(box.current);
      return () => ro.disconnect();
    }, []);
    const ys = [0.17, 0.435, 0.71].map((f) => FLOOR + f * (H - FLOOR)), ws = [34, 40, 46].map((w) => (w * (H - FLOOR)) / 300);
    const stops = (r) => TOPIC.map((k, i) => ({ k, y: ys[i], w: ws[i], fam: r && R.linked(r[k]) ? r[k].basis.rel.family : null }));
    const sb = stops(rb), sc = stops(rc);
    const holes = (s) => s.filter((x) => x.fam === '공망' || x.fam === '파').map((x) => ({ y: x.y, r: x.fam === '공망' ? 13 : 5 }));
    const uA = rc ? () => 0 : lane(-0.42, 'A', sb), uB = lane(rc ? 0.5 : 0.42, 'B', sb), uC = lane(-0.5, 'C', sc);
    const imgW = plain ? Math.max(420, (H - 6) / (ART.ratio * (1 - ART.mirrorTop))) : 406, imgY = 12 - ART.mirrorTop * imgW * ART.ratio, imgX = plain ? 195 - ART.body[0] * imgW : VX - ART.tape[0] * imgW;
    const scene = rb && rb.retention.scene;
    return html`<div className=${'stage' + (plain ? ' plain' : '')} data-stage ref=${box}>
      <svg viewBox=${'0 0 390 ' + H} preserveAspectRatio="xMidYMin slice" aria-hidden="true">
        <defs>
          <linearGradient id=${id + 'g'} x1="0" y1=${FLOOR + 14} x2="0" y2=${FLOOR + (H - FLOOR) * 0.46} gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#000" /></linearGradient>
          <mask id=${id + 'm'} maskUnits="userSpaceOnUse" x="-10" y="0" width="410" height=${H}><rect x="-10" width="410" height=${H} fill=${'url(#' + id + 'g)'} /></mask>
        </defs>
        ${!plain && html`<${Grid} H=${H} />`}
        <g mask=${plain ? null : 'url(#' + id + 'm)'}>
          ${noArt ? html`<g transform="translate(-8 -76)"><${RoomDrawing} /></g>` : html`<image className="art" href=${ART.src} x=${imgX} y=${imgY} width=${imgW} height=${imgW * ART.ratio} preserveAspectRatio="none" onError=${onArtError} />`}
          ${!plain && html`<${Grid} H=${H} />`}
        </g>
        ${!plain && html`<g>
          ${rc && html`<g className="lane c"><path d=${ribbon(uC, FLOOR + 6, H + 4, 0.0065, { shift: -0.02, skip: holes(sc) })} /><path d=${ribbon(uC, FLOOR + 6, H + 4, 0.0065, { shift: 0.02, skip: holes(sc) })} /></g>`}
          <path className="lane a" d=${ribbon(uA, FLOOR + 6, H + 4, 0.0125)} />
          <path className="lane b" d=${ribbon(uB, FLOOR + 6, H + 4, 0.0135, { dash: [0.12, 0.055], skip: holes(sb) })} />
        </g>`}
      </svg>
      ${!plain && html`<${React.Fragment}>
        <button type="button" className="mirror" aria-expanded=${open} onClick=${onMirror} style=${{ height: (FLOOR / H) * 100 + '%' }}>
          ${open ? html`<span className="fog"><small>상상으로 쓴 장면</small><q>${scene}</q></span>` : html`<span className="tip">거울을 한 번 더 눌러 봐</span>`}
        </button>
        ${TOPIC.map((k, i) => html`<button type="button" key=${k} className=${'station' + (sb[i].fam || (rc && sc[i].fam) ? '' : ' empty')} aria-pressed=${sel === k} onClick=${() => onStation(k)} style=${{ left: (VX / 390) * 100 + '%', top: (ys[i] / H) * 100 + '%' }}>
          <span className="marks">${rc && html`<i className=${'c' + (sc[i].fam ? '' : ' none')}>${sc[i].fam && html`<${Sym} fam=${sc[i].fam} size=${26} />`}</i>`}<i className=${'b' + (sb[i].fam ? '' : ' none')}>${sb[i].fam && html`<${Sym} fam=${sb[i].fam} size=${rc ? 26 : 30} />`}</i></span>
          <b>${R.TOPICS[k]}</b>${[['c', rc], ['b', rb]].map(([w, r]) => r && html`<small key=${w} className=${w + (rc ? ' side' : '')}><span className="sr">${rc ? (w === 'b' ? '최애, ' : '차애, ') : ''}</span>${r[k] ? r[k].h : '걸리는 데 없음'}</small>`)}
        </button>`)}
        <span className="who a" style=${{ left: (px(uA(H - 16), H - 16) / 390) * 100 + '%' }}><b>A</b> 나</span>
        <span className="who b" style=${{ left: (px(uB(H - 16), H - 16) / 390) * 100 + '%' }}><b>B</b> 최애</span>
        ${rc && html`<span className="who c" style=${{ left: (px(uC(H - 16), H - 16) / 390) * 100 + '%' }}><b>C</b> 차애</span>`}
      <//>`}
    </div>`;
  }

  /* ───────── 큰 한자 한 쌍 (‘더 자세한 설명’ 안에서만) ───────── */
  function pairOf(item, an) {
    const b = item.basis, m = b.rel ? b.rel.members : [b.a || { who: 'A', layer: 'S', pos: 'day', char: E.STEMS[an.A.pillars.day.s] }, b.p];
    if (b.rel && b.rel.family === '공망') { const g = b.rel.gm; return [{ who: g.fromWho, char: g.basisName[1], pos: 'day', layer: 'B' }, m[1]]; }
    return [m.find((x) => x.who === 'A') || m[0], m.find((x) => x.who === 'P') || m[1]];
  }
  const FAN = [[-1, 'var(--fan1)'], [-0.82, 'var(--fan1)'], [-0.64, 'var(--fan2)'], [-0.47, 'var(--fan2)'], [-0.31, 'var(--fan2)'], [-0.16, 'var(--fan1)'], [0.16, 'var(--fan4)'], [0.31, 'var(--fan3)'], [0.47, 'var(--fan3)'], [0.64, 'var(--fan3)'], [0.82, 'var(--fan4)'], [1, 'var(--fan4)']];
  function HanjaPair({ item, an, who }) {
    const pair = pairOf(item, an), read = (m) => (m.layer === 'S' ? E.stemInfo(m.char) : E.branchInfo(m.char)).read;
    const nm = { A: '나', P: who || '최애' };
    return html`<figure className="pair">
      <svg viewBox="0 0 390 190" role="img" aria-label=${pair.map((m) => nm[m.who] + '의 ' + R.seat(m) + ' ' + read(m)).join(', ')}>
        ${pair.map((m, i) => { const x = i ? 292 : 98; return html`<g key=${i} className="fan">${FAN.map(([d, c], j) => html`<text key=${j} x=${x + d * 17} y="156" style=${{ fill: c }}>${m.char}</text>`)}<text x=${x} y="156" className="core">${m.char}</text></g>`; })}
      </svg>
      <figcaption>${pair.map((m, i) => html`<span key=${i}><b>${read(m)}</b>${nm[m.who]}의 ${R.seat(m)}</span>`)}</figcaption>
    </figure>`;
  }

  /* ───────── 관계도: 거울(정면도) / 바닥(평면도) ───────── */
  const HM = 384;
  function place(who, layer, ci, view) {
    if (view === 'mirror') return { x: 56 + ci * 93, y: who === 'P' ? (layer === 'S' ? 62 : 126) : layer === 'S' ? 330 : 266, s: 1 };
    const y = [74, 142, 224, 322][ci], half = 74 + (y - 74) * 0.46, u = layer === 'S' ? 0.86 : 0.4;
    return { x: 195 + (who === 'A' ? -u : u) * half, y, s: 0.72 + ((y - 74) / 248) * 0.42 };
  }
  const DASH = { 합: null, 충: null, 형: null, 파: '10 7', 해: '3 5', 암합: '7 6 1 6', 공망: '1 6' };
  /** line: 고른 선(R.lines 의 한 줄). letters: 설명을 펼쳐서 글자와 판정명을 보여도 되는가 */
  function RelMap({ an, lines, line, name, letters, view, setView, who }) {
    const rels = [].concat.apply([], lines.map((l) => l.rels)), mine = line ? line.rels : [];
    const nm = { A: '나', P: who || '최애' };
    const ci = (m) => E.POS.indexOf(m.pos), at = (m) => place(m.who, m.layer === 'P' ? 'B' : m.layer, ci(m), view);
    const on = new Set([].concat.apply([], mine.map((r) => r.members.map((m) => m.who + m.pos + (m.layer === 'P' ? 'B' : m.layer)))));
    const draw = (r, cls) => {
      const p = r.members.map(at);
      if (p.length === 2) return html`<path key=${r.id} className=${cls} d=${'M' + p.map((q) => n1(q.x) + ' ' + n1(q.y)).join('L')} style=${{ strokeDasharray: cls === 'hot' ? DASH[r.family] : null }} />`;
      const c = { x: p.reduce((s, q) => s + q.x, 0) / p.length, y: p.reduce((s, q) => s + q.y, 0) / p.length };
      return html`<path key=${r.id} className=${cls} d=${p.map((q) => 'M' + n1(q.x) + ' ' + n1(q.y) + 'L' + n1(c.x) + ' ' + n1(c.y)).join('')} />`;
    };
    // 매듭이 자리 이름을 가리면 선을 따라 조금 옮긴다
    const capAt = (i) => (view === 'mirror' ? { x: 56 + i * 93, y: 197 } : { x: 195, y: place('A', 'S', i, view).y }), hides = (x, y) => [0, 1, 2, 3].some((i) => Math.abs(x - capAt(i).x) < 44 && Math.abs(y - capAt(i).y) < 27);
    const knots = mine.map((r) => { const p = r.members.map(at), c = (f) => (p.length === 2 ? { x: p[0].x + (p[1].x - p[0].x) * f, y: p[0].y + (p[1].y - p[0].y) * f } : { x: p.reduce((s, q) => s + q.x, 0) / p.length, y: p.reduce((s, q) => s + q.y, 0) / p.length }), best = [0.5, 0.42, 0.58, 0.36, 0.64, 0.3, 0.7].map(c).find((q) => !hides(q.x, q.y)) || c(0.5); return { id: r.id, x: best.x, y: best.y }; });
    const nodes = [];
    [['P', an.P], ['A', an.A]].forEach(([w, ch]) => E.POS.forEach((pos, i) => ['S', 'B'].forEach((l) => {
      const pl = ch.pillars[pos];
      nodes.push({ id: w + pos + l, w, l, i, pos, char: pl ? (l === 'S' ? E.STEMS[pl.s] : E.BRANCHES[pl.b]) : null });
    })));
    const cap = (p) => (letters ? E.POS_K[p] : R.COLS[{ year: 'Y', month: 'M', day: 'D', hour: 'H' }[p]]);
    const say = line ? (letters ? R.lineText(line, nm.P) : name + '. ' + R.plainSeats(line).a + '와 ' + R.plainSeats(line).p + '을 잇는 선') : '고른 선 없음';
    return html`<div className="relmap">
      <div className="views" role="group" aria-label="보는 방향">
        <button type="button" aria-pressed=${view === 'mirror'} onClick=${() => setView('mirror')}>거울 <small>마주 선 모습</small></button>
        <button type="button" aria-pressed=${view === 'floor'} onClick=${() => setView('floor')}>바닥 <small>위에서 본 모습</small></button>
      </div>
      <svg viewBox=${'0 0 390 ' + HM} className=${'map ' + view + (letters ? ' letters' : '')} role="img" aria-label=${say}>
        <g key=${view} className="paper">${view === 'mirror'
          ? html`<g onClick=${() => setView('floor')}><path className="grid" d=${'M0 196H390' + [0, 1, 2, 3].map((i) => 'M' + (56 + i * 93) + ' 24V372').join('')} /></g>`
          : html`<g onClick=${() => setView('mirror')}><path className="grid" d=${(() => { let d = ''; for (let u = -3; u <= 3; u += 0.25) d += 'M' + n1(195 + u * 58) + ' 40L' + n1(195 + u * 224) + ' ' + HM; for (let z = 1; z < 9; z += 0.5) d += 'M0 ' + n1(0 + HM / z) + 'H390'; return d; })()} /><path className="track a" d=${'M' + E.POS.map((_, i) => { const p = place('A', 'B', i, view); return n1(p.x) + ' ' + p.y; }).join('L')} /><path className="track b" d=${'M' + E.POS.map((_, i) => { const p = place('P', 'B', i, view); return n1(p.x) + ' ' + p.y; }).join('L')} /></g>`}
          ${rels.filter((r) => !mine.includes(r)).map((r) => draw(r, 'cool'))}
          ${mine.map((r) => draw(r, 'hot'))}
        </g>
        ${nodes.map((n) => { const p = place(n.w, n.l, n.i, view); return html`<g key=${n.id} className=${'nd ' + (n.w === 'A' ? 'a' : 'b') + (on.has(n.id) ? ' on' : '')} style=${{ transform: 'translate(' + n1(p.x) + 'px,' + p.y + 'px) scale(' + n1(p.s * 10) / 10 + ')' }}>
          ${!n.char ? html`<text className="q" y="6">모름</text>` : letters ? html`<${React.Fragment}><circle r="21" /><text className="hj" y="10">${n.char}</text><//>` : html`<circle className="dot" r=${on.has(n.id) ? 11 : 6} />`}</g>`; })}
        ${knots.map((k) => html`<g key=${k.id} className="knot" transform=${'translate(' + n1(k.x - 17) + ' ' + n1(k.y - 17) + ')'}><rect width="34" height="34" rx="17" /><g transform="translate(1 1)" className="sym">${SYM[line.family]}</g></g>`)}
        ${view === 'mirror' ? html`<g className="cap">${E.POS.map((p, i) => html`<text key=${p} x=${56 + i * 93} y="201">${cap(p)}</text>`)}<text x="6" y="16" className="l">B ${nm.P}</text><text x="6" y="380" className="l">A 나</text></g>`
          : html`<g className="cap">${E.POS.map((p, i) => html`<text key=${p} x="195" y=${place('A', 'S', i, view).y + 4}>${cap(p)}</text>`)}<text x="6" y="16" className="l">A 나</text><text x="384" y="16" className="r">B ${nm.P}</text></g>`}
      </svg>
    </div>`;
  }

  Object.assign(window.BA, { Stage, HanjaPair, RelMap, pairOf, TOPIC });
})();
