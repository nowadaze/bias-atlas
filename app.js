/* 빠순사주 / BIAS ATLAS — 화면
 * 화면은 BiasEngine 의 계산 결과만 읽는다. 입력은 이 탭의 메모리(React state)에만 있다.
 * 네트워크 요청·localStorage·추적 없음.
 */
(function () {
  'use strict';
  const E = window.BiasEngine;
  const F = window.BiasFeedback;
  const IO = window.BiasIO;
  const { useState, useMemo, useRef, useEffect } = React;
  const html = htm.bind(React.createElement);
  const EK = E.EL_KEY;
  const FAMS = ['공망', '합', '형', '충', '파', '해', '암합'];
  const COLORS = { wood: '#B6FF3B', fire: '#FF5A1F', earth: '#FFE44D', metal: '#FFFFFF', water: '#3E6BFF', ink: '#F2F0EC', bg: '#09090B', mute: '#A9A69F' };

  // 가상 예제: 실존 인물·실제 생일과 무관한 가상 아티스트 두 명
  const EXAMPLE = {
    A: { name: '나', cols: ['丁卯', '丙午', '甲子', '미상'] },
    B: { name: '하제', cols: ['甲戌', '丙寅', '丁亥', '辛丑'] },
    C: { name: '윤슬', cols: ['乙酉', '己卯', '己巳', '壬申'] },
  };
  const blank = () => ({ A: { name: '', cols: ['', '', '', ''] }, B: { name: '', cols: ['', '', '', ''] }, C: { name: '', cols: ['', '', '', ''] } });
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const ROLE = { A: '나', B: '최애', C: '차애' };
  const FONT = '"Pretendard Variable",Pretendard,"Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR","Malgun Gothic",system-ui,sans-serif';
  const MC = document.createElement('canvas').getContext('2d');

  function compute(inputs) {
    const a = E.buildChart('A', inputs.A.name, inputs.A.cols);
    const b = E.buildChart('P', inputs.B.name, inputs.B.cols);
    const c = E.buildChart('P', inputs.C.name, inputs.C.cols, { required: false });
    const errors = {};
    if (!a.ok) errors.A = a.errors;
    if (!b.ok) errors.B = b.errors;
    if (!c.ok) {
      errors.C = Object.assign({}, c.errors);
      if (errors.C.day && /필수/.test(errors.C.day)) errors.C.day = '차애를 넣으려면 일주가 필요합니다. 차애 없이 보려면 차애 칸을 모두 비우세요.';
    }
    if (Object.keys(errors).length) return { errors };
    const names = { A: inputs.A.name.trim() || '나', B: inputs.B.name.trim() || '최애', C: inputs.C.name.trim() || '차애' };
    const anB = E.analyze(a.chart, b.chart, { A: names.A, P: names.B });
    const anC = c.empty ? null : E.analyze(a.chart, c.chart, { A: names.A, P: names.C });
    return { res: { anB, anC, names } };
  }

  /* ───────── 오행 기호 ───────── */
  function Sym({ el, x = 0, y = 0, s = 12, color }) {
    const k = EK[el];
    const c = color || 'var(--' + k + ')';
    const h = s / 2, w = Math.max(1.2, s / 7);
    if (k === 'wood') return html`<path d=${`M${x} ${y + h} V${y - h * 0.15} M${x} ${y + h * 0.2} L${x - h * 0.75} ${y - h * 0.75} M${x} ${y + h * 0.2} L${x + h * 0.75} ${y - h * 0.75}`} stroke=${c} strokeWidth=${w} fill="none" strokeLinecap="round" />`;
    if (k === 'fire') return html`<path d=${`M${x} ${y - h * 0.85} L${x + h * 0.85} ${y + h * 0.7} H${x - h * 0.85} Z`} fill=${c} />`;
    if (k === 'earth') return html`<rect x=${x - h * 0.65} y=${y - h * 0.65} width=${h * 1.3} height=${h * 1.3} fill=${c} />`;
    if (k === 'metal') return html`<circle cx=${x} cy=${y} r=${h * 0.62} fill="none" stroke=${c} strokeWidth=${w} />`;
    return html`<path d=${`M${x - h * 0.9} ${y} Q${x - h * 0.45} ${y - h * 0.7} ${x} ${y} T${x + h * 0.9} ${y}`} fill="none" stroke=${c} strokeWidth=${w * 1.1} strokeLinecap="round" />`;
  }
  const SymIcon = ({ el, s = 16 }) => html`<svg width=${s} height=${s} viewBox=${`${-s / 2} ${-s / 2} ${s} ${s}`} aria-hidden="true"><${Sym} el=${el} s=${s - 2} /></svg>`;

  function Defs() {
    return html`<svg width="0" height="0" style=${{ position: 'absolute' }} aria-hidden="true" focusable="false"><defs>
      ${E.ELS.map((el) => html`<pattern key=${el} id=${'p-' + EK[el]} width="9" height="9" patternUnits="userSpaceOnUse">
        <rect width="9" height="9" fill=${'var(--' + EK[el] + ')'} />
        <g opacity="0.55"><${Sym} el=${el} x=${4.5} y=${4.5} s=${6} color="#09090B" /></g>
      </pattern>`)}
      <marker id="arr" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 1 L9 5 L0 9 Z" fill="#F2F0EC" /></marker>
    </defs></svg>`;
  }

  /* ───────── 첫 화면 시그니처 오브제 ───────── */
  function Signature() {
    const blades = [];
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3, b = a + Math.PI / 6, cx = 300, cy = 372, r = 38;
      const p = (ang, rr) => [cx + rr * Math.cos(ang), cy + rr * Math.sin(ang)];
      const [x1, y1] = p(a, r), [x2, y2] = p(b, r), [qx, qy] = p(a + 0.95, r * 0.4);
      blades.push(html`<path key=${i} d=${`M${cx} ${cy} L${x1} ${y1} A${r} ${r} 0 0 1 ${x2} ${y2} Q${qx} ${qy} ${cx} ${cy}Z`} fill=${i % 2 ? '#7FB82A' : '#B6FF3B'} />`);
    }
    return html`<svg className="sig" viewBox="0 0 640 520" role="img" aria-labelledby="sig-t">
      <title id="sig-t">검은 공간에 놓인 흰 발광 구체(나), 레일 위에 놓인 코발트 구체(최애), 레일 끝에 매달려 흔들리는 주홍 구체(차애)</title>
      <defs>
        <radialGradient id="g-glow"><stop offset="0" stopColor="#fff" stopOpacity=".5" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
        <radialGradient id="g-core" cx=".42" cy=".38" r=".65"><stop offset="0" stopColor="#fff" /><stop offset=".7" stopColor="#EEEAE1" /><stop offset="1" stopColor="#C9C4B9" /></radialGradient>
        <radialGradient id="g-cob" cx=".36" cy=".3" r=".75"><stop offset="0" stopColor="#A9BCFF" /><stop offset=".45" stopColor="#3E6BFF" /><stop offset="1" stopColor="#0B1650" /></radialGradient>
        <radialGradient id="g-ver" cx=".36" cy=".3" r=".75"><stop offset="0" stopColor="#FFC0A3" /><stop offset=".5" stopColor="#FF5A1F" /><stop offset="1" stopColor="#6E1900" /></radialGradient>
        <linearGradient id="g-rail" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#55555C" /><stop offset="1" stopColor="#17171B" /></linearGradient>
        <radialGradient id="g-dot"><stop offset="0" stopColor="#fff" stopOpacity=".9" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
      </defs>
      <g stroke="#26262C" fill="none" strokeWidth="1">
        <circle cx="230" cy="260" r="205" /><circle cx="230" cy="260" r="132" strokeDasharray="3 5" />
        <path d="M14 260 H626 M230 36 V500" /><circle cx="470" cy="186" r="92" strokeDasharray="2 6" />
      </g>
      <circle cx="96" cy="112" r="22" fill="url(#g-dot)" /><circle cx="96" cy="112" r="5" fill="#fff" />
      <circle cx="604" cy="96" r="16" fill="url(#g-dot)" /><circle cx="604" cy="96" r="4" fill="#fff" />
      <rect x="150" y="249" width="450" height="22" rx="11" fill="url(#g-rail)" />
      <path d="M162 252.5 H588" stroke="#fff" strokeOpacity=".2" />
      <circle cx="230" cy="260" r="158" fill="url(#g-glow)" />
      <circle cx="230" cy="260" r="80" fill="url(#g-core)" />
      <g>
        <path d="M340 202 L352 191 H398 L386 202 Z" fill="#FFF4A6" />
        <rect x="340" y="202" width="46" height="47" fill="#FFE44D" />
        <path d="M386 202 L398 191 V238 L386 249 Z" fill="#B9A00D" />
      </g>
      <ellipse cx="470" cy="250" rx="44" ry="5" fill="#000" opacity=".7" />
      <circle cx="470" cy="186" r="63" fill="url(#g-cob)" />
      <path d="M300 271 V334" stroke="#77777E" strokeWidth="2" />
      ${blades}
      <circle cx="300" cy="372" r="5" fill="#09090B" />
      <g className="swing">
        <path d="M560 270 V376" stroke="#77777E" strokeWidth="2" />
        <circle cx="560" cy="416" r="40" fill="url(#g-ver)" />
        <path d="M530 440 L510 478 H462" stroke="#8C8A85" strokeWidth="1" fill="none" />
        <text x="462" y="472" fill="#F2F0EC" fontSize="17" fontWeight="700">차애</text>
      </g>
      <path d="M182 326 L120 458 H40" stroke="#8C8A85" strokeWidth="1" fill="none" />
      <text x="40" y="452" fill="#F2F0EC" fontSize="17" fontWeight="700">나</text>
      <path d="M512 138 L556 64 H620" stroke="#8C8A85" strokeWidth="1" fill="none" />
      <text x="620" y="58" textAnchor="end" fill="#F2F0EC" fontSize="17" fontWeight="700">최애</text>
    </svg>`;
  }

  /* ───────── 관계 선 스타일 ───────── */
  function lineStyle(r) {
    const f = r.family, k = r.kind;
    if (f === '공망') return { kind: 'gm' };
    if (f === '암합') return { kind: 'double', dash: '7 4' };
    if (f === '합') return { kind: 'double' };
    if (f === '충') return { kind: 'single', w: 3.2 };
    if (f === '형') return { kind: 'single', w: 2, dash: '9 3 2 3' };
    if (f === '파') return { kind: 'single', w: 2, dash: '11 6' };
    if (f === '해') return { kind: 'single', w: 3, dash: '0.1 6', cap: 'round' };
    return { kind: 'single', w: 2 };
  }
  function Stroke({ d, r, st, op, markerEnd, markerStart }) {
    const s = lineStyle(r);
    if (s.kind === 'double')
      return html`<g opacity=${op}><path d=${d} fill="none" stroke="#F2F0EC" strokeWidth="5" strokeDasharray=${s.dash} /><path d=${d} fill="none" stroke="#09090B" strokeWidth="1.8" strokeDasharray=${s.dash} /></g>`;
    if (s.kind === 'gm')
      return html`<path d=${d} opacity=${op} fill="none" stroke="#F2F0EC" strokeWidth="1.3" strokeDasharray="3 3" markerEnd=${markerEnd} markerStart=${markerStart} />`;
    return html`<path d=${d} opacity=${op} fill="none" stroke="#F2F0EC" strokeWidth=${s.w} strokeDasharray=${s.dash} strokeLinecap=${s.cap || 'butt'} />`;
  }
  const relLabel = (r, names) => {
    if (r.family === '공망') return '공망 · ' + names[r.gm.fromWho] + ' 기준';
    if (r.family === '충') return '× ' + r.label;
    if (r.crossComplete) return r.kind + ' ' + r.group.join('');
    return r.label;
  };
  const textW = (t, fs) => { MC.font = '700 ' + fs + 'px ' + FONT; return Math.ceil(MC.measureText(t).width) + 16; };

  /* ───────── 지도 ───────── */
  const CX = [95, 175, 255, 335];
  const LAY = {
    cross: { W: 430, H: 640, y: { A: { S: 88, B: 172 }, P: { S: 560, B: 476 } }, lab: { A: 134, P: 522 }, ch: [207, 441] },
    natal: { W: 430, H: 470, y: { S: 170, B: 262 }, lab: 218 },
  };
  const ST = 31, BR = 33;

  function bez(p, t) {
    const u = 1 - t;
    return [0, 1].map((i) => u * u * u * p[0][i] + 3 * u * u * t * p[1][i] + 3 * u * t * t * p[2][i] + t * t * t * p[3][i]);
  }
  function overlaps(a, list) {
    return list.some((b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y);
  }

  /** 라벨은 선 위에 먼저, 자리가 없으면 가까운 빈 곳에 두고 얇은 지시선으로 잇는다. */
  function placeLabels(lines, nodeBoxes, B) {
    const placed = [];
    const H = 20;
    const box = (c, w) => ({ x: c[0] - w / 2, y: c[1] - H / 2, w, h: H });
    const free = (b) => b.x >= B.x0 && b.x + b.w <= B.x1 && b.y >= B.y0 && b.y + b.h <= B.y1 && !overlaps(b, placed) && !overlaps(b, nodeBoxes);
    const ts = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82];
    const order = lines.slice().sort((p, q) => (p.r.status === '후보') - (q.r.status === '후보'));
    order.forEach((L) => {
      const w = textW(L.r.__label, 12);
      const mid = L.hub ? L.hub : bez(L.bz, 0.5);
      const cands = [];
      if (L.hub) [[0, 20], [0, -22], [0, 42], [0, -44]].forEach(([dx, dy]) => cands.push([mid[0] + dx, mid[1] + dy, mid]));
      else ts.forEach((t) => { const p = bez(L.bz, t); [0, -22, 22, -44, 44].forEach((dx) => cands.push([p[0] + dx, p[1], p])); });
      let pos = cands.find((c) => free(box(c, w)));
      if (!pos) {
        const grid = [];
        for (let y = B.y0 + H / 2; y <= B.y1 - H / 2; y += 6) for (let x = B.x0 + w / 2; x <= B.x1 - w / 2; x += 6) grid.push([x, y, mid]);
        grid.sort((p, q) => Math.hypot(p[0] - mid[0], p[1] - mid[1]) - Math.hypot(q[0] - mid[0], q[1] - mid[1]));
        pos = grid.find((c) => free(box(c, w))) || [mid[0], mid[1], mid];
      }
      const bx = box(pos, w);
      placed.push(bx);
      L.lx = pos[0]; L.ly = pos[1]; L.lw = w;
      const an = pos[2];
      const inside = an[0] >= bx.x && an[0] <= bx.x + bx.w && an[1] >= bx.y && an[1] <= bx.y + bx.h;
      L.leader = inside ? null : [an[0], an[1], Math.min(Math.max(an[0], bx.x), bx.x + bx.w), Math.min(Math.max(an[1], bx.y), bx.y + bx.h)];
    });
  }

  function buildGeometry(an, scope, rels) {
    const lines = [];
    if (scope === 'cross') {
      const Y = LAY.cross.y;
      const nodeBoxes = [];
      ['A', 'P'].forEach((w) => CX.forEach((x) => ['S', 'B'].forEach((l) => nodeBoxes.push({ x: x - 34, y: Y[w][l] - 34, w: 68, h: 68 }))));
      const gapUse = {};
      const pairCount = {}, pairIdx = {};
      const keyOf = (r) => {
        const a = r.members.find((m) => m.who === 'A'), p = r.members.find((m) => m.who === 'P');
        return a && p ? a.id + '|' + p.id : r.id;
      };
      rels.forEach((r) => { if (r.members.length === 2) { const k = keyOf(r); pairCount[k] = (pairCount[k] || 0) + 1; } });
      const anchor = (m, otherX, off) => {
        const col = E.POS.indexOf(m.pos), x = CX[col], top = m.who === 'A';
        const layer = m.layer === 'P' ? 'B' : m.layer;
        if (layer === 'B') return [[x + off, top ? Y.A.B + BR - 1 : Y.P.B - BR + 1]];
        const dir = otherX > x ? 1 : otherX < x ? -1 : 1;
        const gk = m.who + col + dir;
        const k = (gapUse[gk] = (gapUse[gk] || 0) + 1) - 1;
        const gx = x + dir * 40 + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 4;
        const ys = Y[m.who].S;
        return [[x + dir * ST, ys], [gx, ys], [gx, top ? LAY.cross.ch[0] : LAY.cross.ch[1]]];
      };
      const xOf = (m) => CX[E.POS.indexOf(m.pos)];
      rels.forEach((r) => {
        if (r.members.length === 2) {
          const k = keyOf(r);
          const i = (pairIdx[k] = (pairIdx[k] || 0) + 1) - 1;
          const off = (i - (pairCount[k] - 1) / 2) * 9;
          const ma = r.members.find((m) => m.who === 'A'), mp = r.members.find((m) => m.who === 'P');
          const a = anchor(ma, xOf(mp), off), p = anchor(mp, xOf(ma), off);
          const [ax, ay] = a[a.length - 1], [px, py] = p[p.length - 1];
          const my = (ay + py) / 2;
          let d = 'M' + a.map((q) => q.join(' ')).join(' L');
          d += ` C${ax} ${my} ${px} ${my} ${px} ${py}`;
          d += p.slice(0, -1).reverse().map((q) => ' L' + q.join(' ')).join('');
          const bz = [[ax, ay], [ax, my], [px, my], [px, py]];
          const gmTargetA = r.family === '공망' && r.members[1].who === 'A';
          lines.push({ r, d, bz, markerEnd: r.family === '공망' && !gmTargetA ? 'url(#arr)' : undefined, markerStart: gmTargetA ? 'url(#arr)' : undefined });
        } else {
          // 세 글자 이상: 허브
          const hx = r.members.reduce((s, m) => s + xOf(m), 0) / r.members.length;
          const hy = (LAY.cross.ch[0] + LAY.cross.ch[1]) / 2;
          const ds = r.members.map((m) => {
            const a = anchor(m, hx, 0);
            const [ex, ey] = a[a.length - 1];
            return 'M' + a.map((q) => q.join(' ')).join(' L') + ` C${ex} ${(ey + hy) / 2} ${hx} ${(ey + hy) / 2} ${hx} ${hy}`;
          });
          lines.push({ r, d: ds.join(' '), hub: [hx, hy] });
        }
      });
      placeLabels(lines, nodeBoxes, { x0: 2, x1: 428, y0: LAY.cross.ch[0] + 2, y1: LAY.cross.ch[1] - 2 });
    } else {
      const Y = LAY.natal.y;
      const pairIdx = {};
      const xOf = (m) => CX[E.POS.indexOf(m.pos)];
      rels.forEach((r) => {
        if (r.members.length === 2) {
          const [m1, m2] = r.members;
          const top = m1.layer === 'S' && m2.layer === 'S';
          const k = m1.id + '|' + m2.id;
          const lvl = (pairIdx[k] = (pairIdx[k] || 0) + 1) - 1;
          const x1 = xOf(m1), x2 = xOf(m2);
          const span = Math.abs(E.POS.indexOf(m1.pos) - E.POS.indexOf(m2.pos));
          const y0 = top ? Y.S - ST : Y.B + BR;
          const dy = 34 + 26 * span + lvl * 20;
          const cy = top ? y0 - dy : y0 + dy;
          const d = `M${x1} ${y0} C${x1} ${cy} ${x2} ${cy} ${x2} ${y0}`;
          const isGm = r.family === '공망';
          lines.push({ r, d, bz: [[x1, y0], [x1, cy], [x2, cy], [x2, y0]], markerEnd: isGm ? 'url(#arr)' : undefined });
        } else {
          const hx = r.members.reduce((s, m) => s + xOf(m), 0) / r.members.length;
          const hy = Y.B + BR + 150;
          const d = r.members.map((m) => { const x = xOf(m), y = Y.B + BR; return `M${x} ${y} C${x} ${(y + hy) / 2} ${hx} ${(y + hy) / 2} ${hx} ${hy}`; }).join(' ');
          lines.push({ r, d, hub: [hx, hy] });
        }
      });
      const nodeBoxes = CX.map((x) => ({ x: x - 34, y: Y.S - 34, w: 68, h: 68 })).concat(CX.map((x) => ({ x: x - 34, y: Y.B - 34, w: 68, h: 68 })));
      placeLabels(lines, nodeBoxes, { x0: 2, x1: 428, y0: 34, y1: LAY.natal.H - 4 });
    }
    return lines;
  }

  function StemTile({ n, x, y, st, onPick, names }) {
    const label = names[n.who] + ' ' + E.POS_S[n.pos] + (n.known ? ' ' + n.char + ' ' + n.info.read + ', ' + n.info.yy + n.info.el + '(' + E.EL_K[n.info.el] + ')' : ' 미상');
    const op = st === 'dim' ? 0.28 : 1;
    const key = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(); } };
    return html`<g className=${'node' + (st === 'sel' ? ' sel' : '')} tabIndex="0" role="button" aria-label=${label} aria-pressed=${st === 'sel'} onClick=${onPick} onKeyDown=${key} opacity=${op} data-node=${n.id}>
      <rect className="fr" x=${x - ST - 5} y=${y - ST - 5} width=${ST * 2 + 10} height=${ST * 2 + 10} rx="9" fill="none" stroke="#F2F0EC" strokeWidth="2" />
      ${n.known
        ? html`<rect x=${x - ST} y=${y - ST} width=${ST * 2} height=${ST * 2} rx="6" fill=${'url(#p-' + EK[n.info.el] + ')'} />
          <rect x=${x - 19} y=${y - 19} width="38" height="38" rx="4" fill="#09090B" />
          <text x=${x} y=${y + 3} textAnchor="middle" fill="#F2F0EC" fontSize="22" fontWeight="700">${n.char}</text>
          <text x=${x} y=${y + 16} textAnchor="middle" fill="#A9A69F" fontSize="10.5">${n.info.read}</text>`
        : html`<rect x=${x - ST} y=${y - ST} width=${ST * 2} height=${ST * 2} rx="6" fill="none" stroke="#6E6C67" strokeDasharray="4 4" />
          <text x=${x} y=${y + 5} textAnchor="middle" fill="#A9A69F" fontSize="13">미상</text>`}
    </g>`;
  }

  function BranchTile({ n, x, y, st, hole, onPick, names }) {
    const label = names[n.who] + ' ' + E.POS_B[n.pos] + (n.known ? ' ' + n.char + ' ' + n.info.read + ', 표면 ' + n.info.el + '(' + E.EL_K[n.info.el] + '), 지장간 ' + n.info.hidden.map((h) => h.char).join(' ') + (hole ? ', ' + hole : '') : ' 미상');
    const op = st === 'dim' ? 0.28 : 1;
    const key = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(); } };
    let wedges = null;
    if (n.known) {
      const hs = n.info.hidden;
      const others = hs.length - 1;
      const weights = hs.map((h) => (h.role === '정기' ? 0.5 : 0.5 / others));
      let a = -Math.PI / 2;
      const r1 = 20, r2 = BR - 2, tw = 0.32;
      wedges = hs.map((h, i) => {
        const a0 = a, a1 = a + weights[i] * Math.PI * 2;
        a = a1;
        const P = (ang, rr) => (x + rr * Math.cos(ang)).toFixed(2) + ' ' + (y + rr * Math.sin(ang)).toFixed(2);
        const large = a1 - a0 > Math.PI ? 1 : 0;
        const d = `M${P(a0, r1)} L${P(a0 + tw, r2)} A${r2} ${r2} 0 ${large} 1 ${P(a1 + tw, r2)} L${P(a1, r1)} A${r1} ${r1} 0 ${large} 0 ${P(a0, r1)}Z`;
        return html`<path key=${i} d=${d} fill=${'url(#p-' + EK[h.el] + ')'} stroke="#09090B" strokeWidth="1.5" />`;
      });
    }
    return html`<g className=${'node' + (st === 'sel' ? ' sel' : '')} tabIndex="0" role="button" aria-label=${label} aria-pressed=${st === 'sel'} onClick=${onPick} onKeyDown=${key} opacity=${op} data-node=${n.id}>
      <circle className="fr" cx=${x} cy=${y} r=${BR + 6} fill="none" stroke="#F2F0EC" strokeWidth="2" />
      ${n.known
        ? html`<circle cx=${x} cy=${y} r=${BR} fill="#09090B" stroke=${'var(--' + EK[n.info.el] + ')'} strokeWidth="1.5" strokeDasharray=${hole ? '3 3' : undefined} />
          ${wedges}
          <circle cx=${x} cy=${y} r="19" fill="#09090B" />
          <text x=${x} y=${y + 3} textAnchor="middle" fill="#F2F0EC" fontSize="21" fontWeight="700">${n.char}</text>
          <text x=${x} y=${y + 15.5} textAnchor="middle" fill="#A9A69F" fontSize="10.5">${n.info.read}</text>
          ${hole && html`<g><circle cx=${x + 24} cy=${y - 24} r="9.5" fill="#09090B" stroke="#F2F0EC" strokeWidth="1.3" strokeDasharray="2 2" /><circle cx=${x + 24} cy=${y - 24} r="3" fill="#F2F0EC" /></g>`}`
        : html`<circle cx=${x} cy=${y} r=${BR} fill="none" stroke="#6E6C67" strokeDasharray="4 4" />
          <text x=${x} y=${y + 5} textAnchor="middle" fill="#A9A69F" fontSize="13">미상</text>`}
    </g>`;
  }

  function AtlasMap({ an, names, scope, rels, sel, onPick }) {
    const lines = useMemo(() => {
      rels.forEach((r) => (r.__label = relLabel(r, names)));
      return buildGeometry(an, scope, rels);
    }, [an, scope, rels, names]);
    const selRel = sel && sel.type === 'rel' ? rels.find((r) => r.id === sel.id) : null;
    const relOn = (r) => {
      if (!sel) return 'n';
      if (sel.type === 'rel') return r.id === sel.id ? 'hi' : 'dim';
      return r.members.some((m) => m.id === sel.id) ? 'hi' : 'dim';
    };
    const nodeSt = (n) => {
      if (!sel) return 'n';
      if (sel.type === 'node') {
        if (n.id === sel.id) return 'sel';
        return rels.some((r) => r.members.some((m) => m.id === sel.id) && r.members.some((m) => m.id === n.id)) ? 'n' : 'dim';
      }
      return selRel && selRel.members.some((m) => m.id === n.id) ? 'sel' : 'dim';
    };
    const gmHoles = {};
    rels.filter((r) => r.family === '공망').forEach((r) => (gmHoles[r.members[1].id] = names[r.gm.fromWho] + ' 일주 기준 공망'));
    const L = scope === 'cross' ? LAY.cross : LAY.natal;
    const who = scope === 'natalA' ? 'A' : 'P';
    const nodes = scope === 'cross' ? an.nodes.A.concat(an.nodes.P) : an.nodes[who];
    const posY = (n) => (scope === 'cross' ? L.y[n.who][n.layer] : L.y[n.layer]);
    const pick = (type, id) => () => onPick(sel && sel.type === type && sel.id === id ? null : { type, id });
    const title = scope === 'cross' ? E.josa(names.A, '과', '와') + ' ' + names.P + ' 사이 관계 지도' : names[who] + ' 원국 관계 지도';
    const unknown = scope === 'cross' ? an.A.unknown.length + an.P.unknown.length : an[who].unknown.length;
    return html`<div className="mapbox">
      <svg className="map" viewBox=${`0 0 ${L.W} ${L.H}`} role="group" aria-label=${title + '. 노드를 Tab으로 고르고 Enter로 근거를 엽니다. 관계 선은 아래 목록에서도 고를 수 있습니다.'}>
        ${scope === 'cross'
          ? html`<g fill="#A9A69F" fontSize="12" textAnchor="middle">
              ${CX.map((x, i) => html`<text key=${'la' + i} x=${x} y=${L.lab.A}>${E.POS_K[E.POS[i]]}</text>`)}
              ${CX.map((x, i) => html`<text key=${'lp' + i} x=${x} y=${L.lab.P}>${E.POS_K[E.POS[i]]}</text>`)}
            </g>
            <text x="8" y="26" fill="#F2F0EC" fontSize="15" fontWeight="800">${names.A}</text>
            <text x="8" y="44" fill="#A9A69F" fontSize="11">위 · 천간 / 지지</text>
            <text x="8" y=${L.H - 26} fill="#F2F0EC" fontSize="15" fontWeight="800">${names.P}</text>
            <text x="8" y=${L.H - 10} fill="#A9A69F" fontSize="11">아래 · 지지 / 천간 (마주 보게 뒤집음)</text>
            <path d="M8 324 H18 M412 324 H422" stroke="#3A3A40" />`
          : html`<g fill="#A9A69F" fontSize="12" textAnchor="middle">${CX.map((x, i) => html`<text key=${'ln' + i} x=${x} y=${L.lab}>${E.POS_K[E.POS[i]]}</text>`)}</g>
            <text x="8" y="24" fill="#F2F0EC" fontSize="15" fontWeight="800">${names[who]} 원국</text>`}
        <g>
          ${lines.map((ln) => {
            const st = relOn(ln.r);
            const op = st === 'dim' ? 0.12 : ln.r.status === '후보' && st !== 'hi' ? 0.5 : 1;
            return html`<g key=${ln.r.id} className="rl" data-rel=${ln.r.id} onClick=${pick('rel', ln.r.id)}>
              <path d=${ln.d} fill="none" stroke="transparent" strokeWidth="14" />
              <${Stroke} d=${ln.d} r=${ln.r} op=${op} markerEnd=${ln.markerEnd} markerStart=${ln.markerStart} />
              ${ln.hub && html`<circle cx=${ln.hub[0]} cy=${ln.hub[1]} r="6" fill="#09090B" stroke="#F2F0EC" strokeWidth="2" opacity=${op} />`}
            </g>`;
          })}
        </g>
        <g>
          ${nodes.map((n) => {
            const x = CX[n.col], y = posY(n);
            const P = { key: n.id, n, x, y, st: nodeSt(n), names, onPick: pick('node', n.id) };
            return n.layer === 'S' ? html`<${StemTile} ...${P} />` : html`<${BranchTile} ...${P} hole=${gmHoles[n.id]} />`;
          })}
        </g>
        <g>
          ${lines.map((ln) => {
            const st = relOn(ln.r);
            const op = st === 'dim' ? 0.2 : ln.r.status === '후보' && st !== 'hi' ? 0.7 : 1;
            const hi = st === 'hi';
            return html`<g key=${'l' + ln.r.id} className="rl" onClick=${pick('rel', ln.r.id)} opacity=${op}>
              ${ln.leader && html`<path d=${`M${ln.leader[0]} ${ln.leader[1]} L${ln.leader[2]} ${ln.leader[3]}`} stroke="#8C8A85" strokeWidth="1" /><circle cx=${ln.leader[0]} cy=${ln.leader[1]} r="2.2" fill="#F2F0EC" />`}
              <rect x=${ln.lx - ln.lw / 2} y=${ln.ly - 10} width=${ln.lw} height="20" rx="10" fill=${hi ? '#F2F0EC' : '#09090B'} stroke="#F2F0EC" strokeWidth="1" strokeDasharray=${ln.r.status === '후보' ? '2 2' : undefined} />
              <text x=${ln.lx} y=${ln.ly + 4.2} textAnchor="middle" fontSize="12" fontWeight="700" fill=${hi ? '#09090B' : '#F2F0EC'}>${ln.r.__label}</text>
            </g>`;
          })}
        </g>
        ${!lines.length && html`<text x=${L.W / 2} y=${scope === 'cross' ? 328 : 400} textAnchor="middle" fill="#A9A69F" fontSize="14">현재 범위·필터에서 표시할 관계 없음</text>`}
      </svg>
      <p className="mapnote">${unknown ? '점선 테두리 "미상" 자리가 들어가는 관계는 그리지 않았습니다 — 없음이 아니라 미확인. ' : ''}${scope === 'cross' ? '구멍 난 타일 = 상대 일주 기준 공망에 걸린 자리, 화살표 = 공망 방향.' : '구멍 난 타일 = 본인 일주 기준 공망.'}</p>
    </div>`;
  }

  /* ───────── 범례 ───────── */
  function LineSample({ fam }) {
    const fake = { family: fam, kind: fam };
    return html`<svg width="44" height="14" viewBox="0 0 44 14" aria-hidden="true"><${Stroke} d="M2 7 H42" r=${fake} op=${1} markerEnd=${fam === '공망' ? 'url(#arr)' : undefined} /></svg>`;
  }
  function Legend({ open }) {
    const lines = [['합', '합 — 이중 실선'], ['암합', '암합 — 이중 파선'], ['충', '충 — 굵은 실선 ×'], ['형', '형 — 일점쇄선'], ['파', '파 — 긴 파선'], ['해', '해 — 점선'], ['공망', '공망 — 가는 파선 →']];
    return html`<details className="legend" open=${open}>
      <summary>범례</summary>
      <h3>글자</h3>
      <div className="lg">
        <div><svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><rect x="1" y="1" width="20" height="20" rx="3" fill="url(#p-wood)" /></svg>천간 = 사각 타일</div>
        <div><svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="10" fill="url(#p-water)" /><circle cx="11" cy="11" r="5" fill="#09090B" /></svg>지지 = 핀휠, 날개 = 지장간</div>
        <div><svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="9" fill="#09090B" stroke="#F2F0EC" strokeDasharray="2 2" /><circle cx="11" cy="11" r="3" fill="#F2F0EC" /></svg>구멍 = 공망 자리</div>
        <div><svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><rect x="1" y="5" width="20" height="12" rx="6" fill="none" stroke="#F2F0EC" strokeDasharray="2 2" /></svg>점선 라벨·흐린 선 = 후보</div>
      </div>
      <h3>오행 — 색과 기호를 함께</h3>
      <div className="lg">
        ${[['木', '라임'], ['火', '주홍'], ['土', '레몬'], ['金', '백색'], ['水', '코발트']].map(([el, c]) => html`<div key=${el}><${SymIcon} el=${el} s=${18} />${el} ${E.EL_K[el]} · ${c}</div>`)}
      </div>
      <h3>관계 선</h3>
      <div className="lg">${lines.map(([f, t]) => html`<div key=${f}><${LineSample} fam=${f} />${t}</div>`)}</div>
    </details>`;
  }

  /* ───────── 근거 패널 ───────── */
  function TenGods({ members, an, names, basis, setBasis }) {
    const dayA = E.STEMS[an.A.pillars.day.s], dayP = E.STEMS[an.P.pillars.day.s];
    const ds = basis === 'A' ? dayA : dayP;
    const seen = {};
    const uniq = members.filter((m) => m.layer !== 'P' && m.char && !seen[m.id] && (seen[m.id] = 1));
    const wl = (m) => names[m.who] + ' ' + (m.layer === 'S' ? E.POS_S[m.pos] : E.POS_B[m.pos]);
    return html`<div>
      <div className="tg" role="group" aria-label="십성 기준">
        <button type="button" aria-pressed=${basis === 'A'} onClick=${() => setBasis('A')}>${names.A} 일간 ${E.hk(dayA)} 기준</button>
        <button type="button" aria-pressed=${basis === 'P'} onClick=${() => setBasis('P')}>${names.P} 일간 ${E.hk(dayP)} 기준</button>
      </div>
      <p className="fine">관계 판정은 기준과 무관합니다. 아래 십성만 ${E.hk(ds)} 일간 기준으로 다시 계산됩니다.</p>
      ${uniq.map((m) => {
        if (m.layer === 'S') {
          const t = E.tenGod(ds, m.char), info = E.stemInfo(m.char);
          return html`<div key=${m.id} className="tgrow" style=${{ marginTop: '10px' }}>
            <b>${wl(m)} ${E.hk(m.char)}</b> — ${info.el}(${E.EL_K[info.el]})·${info.yy} · 십성 <b data-tg=${m.id}>${t.k}(${t.h})</b>
          </div>`;
        }
        const info = E.branchInfo(m.char);
        const t = E.tenGod(ds, info.main.char);
        const used = members.filter((x) => x.id === m.id && x.hidden).map((x) => x.hidden);
        return html`<div key=${m.id} style=${{ marginTop: '10px' }}>
          <b>${wl(m)} ${E.hk(m.char)}</b> — 표면 ${info.el}(${E.EL_K[info.el]})·${info.yy}(체) · 십성 <b data-tg=${m.id}>${t.k}(${t.h})</b> <span className="fine">정기 ${E.hk(info.main.char)} 기준</span>
          <details className="hidden-list" open=${used.length > 0}>
            <summary>지장간 ${info.hidden.length}개 펼치기 (채택표 v1 전체)</summary>
            <table><thead><tr><th>자리</th><th>지장간</th><th>오행·음양</th><th>십성</th></tr></thead><tbody>
              ${info.hidden.map((h) => html`<tr key=${h.char + h.role} className=${used.includes(h.char) ? 'used' : ''}><td>${h.role}</td><td>${E.hk(h.char)}${used.includes(h.char) ? ' ← 이 관계' : ''}</td><td>${h.el}(${E.EL_K[h.el]})·${h.yy}</td><td>${E.tenGod(ds, h.char).k}</td></tr>`)}
            </tbody></table>
          </details>
        </div>`;
      })}
    </div>`;
  }

  function Section({ n, t, children }) {
    return html`<div><h3><b aria-hidden="true">${n}</b>${t}</h3>${children}</div>`;
  }

  function Detail({ an, names, scope, sel, scopeRels, basis, setBasis, onPick, onClose, sheet }) {
    const ref = useRef(null);
    useEffect(() => { if (sel && sheet && ref.current) ref.current.focus(); }, [sel && sel.id, sheet]);
    if (!sel)
      return html`<div className="detail idle" aria-live="polite"><p className="dtitle">근거 패널</p><p className="hint" style=${{ marginTop: '8px' }}>지도에서 글자나 선(또는 아래 목록)을 고르면 판정 → 실제 글자 → 지장간·십성 → 공망과 겹치는 자리 → 덕질 해석 → 해석의 한계 순서로 열립니다.</p></div>`;
    const close = html`<button type="button" className="btn ghost closer" onClick=${onClose} aria-label="근거 패널 닫기">닫기</button>`;
    if (sel.type === 'rel') {
      const r = scopeRels.find((x) => x.id === sel.id);
      if (!r) return null;
      const ex = E.explainRelation(r, an, names);
      return html`<div className="detail open" role="region" aria-label="근거 패널">
        ${close}
        <p className="dtitle" tabIndex="-1" ref=${ref}>${ex.verdict.title}</p>
        <p className="meta">${ex.verdict.scope}</p>
        <${Section} n="1" t="판정">
          <dl className="kv"><dt>규칙</dt><dd>${ex.verdict.rule}</dd>${ex.verdict.note && html`<dt>메모</dt><dd>${ex.verdict.note}</dd>`}</dl>
          ${ex.verdict.chain && html`<ol className="chain" style=${{ marginTop: '8px' }}>${ex.verdict.chain.steps.map((s) => html`<li key=${s.k}><span>${s.k}</span><span>${s.v}</span></li>`)}</ol>`}
        <//>
        <${Section} n="2" t="실제 글자">
          <div className="scroll"><table><thead><tr><th>누구</th><th>기둥</th><th>층</th><th>글자</th><th>오행·음양</th></tr></thead><tbody>
            ${ex.letters.map((l, i) => html`<tr key=${i}><td>${l.who}</td><td>${l.pos}</td><td>${l.layer}</td><td>${l.char}${l.hidden ? html`<br /><span className="fine">지장간 ${l.hidden}</span>` : ''}</td><td>${l.el}</td></tr>`)}
          </tbody></table></div>
        <//>
        <${Section} n="3" t="지장간·십성"><${TenGods} members=${r.members} an=${an} names=${names} basis=${basis} setBasis=${setBasis} /><//>
        <${Section} n="4" t="공망과 겹치는 자리">
          ${ex.gmOverlap.length ? html`<ul>${ex.gmOverlap.map((t, i) => html`<li key=${i}>${t}</li>`)}</ul>` : html`<p>겹치는 공망 없음 — 이 관계의 지지 가운데 일주 기준 공망에 걸린 자리가 없습니다.</p>`}
        <//>
        <${Section} n="5" t="덕질 해석">${ex.fandom.map((t, i) => html`<p key=${i} style=${{ marginTop: i ? '6px' : 0 }}>${t}</p>`)}<//>
        <${Section} n="6" t="해석의 한계"><ul className="fine">${ex.limits.map((t, i) => html`<li key=${i}>${t}</li>`)}</ul><//>
      </div>`;
    }
    const node = an.nodes.A.concat(an.nodes.P).find((n) => n.id === sel.id);
    if (!node) return null;
    const head = names[node.who] + ' ' + (node.layer === 'S' ? E.POS_S[node.pos] : E.POS_B[node.pos]) + ' ' + (node.known ? E.hk(node.char) : '미상');
    const involved = scopeRels.filter((r) => r.members.some((m) => m.id === node.id));
    const gmSt = node.known ? E.nodeGmStatus(node, an, scope, names) : null;
    const ref1 = { id: node.id, who: node.who, pos: node.pos, layer: node.layer, char: node.char };
    return html`<div className="detail open" role="region" aria-label="근거 패널">
      ${close}
      <p className="dtitle" tabIndex="-1" ref=${ref}>${head}</p>
      <p className="meta">${{ natalA: names.A + ' 원국', natalP: names.P + ' 원국', cross: '두 명식 사이' }[scope]} · 글자 하나</p>
      ${!node.known
        ? html`<p style=${{ marginTop: '12px' }}>미상 — 출생 정보로 이 기둥을 만들지 않았습니다. 이 자리가 들어가는 관계·공망은 "없음"이 아니라 "미확인"입니다.</p>`
        : html`
        <${Section} n="1" t="판정">
          ${involved.length
            ? html`<p className="fine">이 글자가 들어간 관계 ${involved.length}건 (현재 범위, 필터와 무관)</p>${involved.map((r) => html`<button key=${r.id} type="button" className="relbtn" onClick=${() => onPick({ type: 'rel', id: r.id })}><span className="k">${relLabel(r, names)}</span> <span className="s">${r.status}${r.completion ? ' · ' + r.completion : ''}</span></button>`)}`
            : html`<p>현재 범위에서 이 글자가 들어간 관계 판정 없음.</p>`}
        <//>
        <${Section} n="2" t="실제 글자">
          <dl className="kv"><dt>누구·기둥</dt><dd>${names[node.who]} · ${E.POS_K[node.pos]} · ${node.layer === 'S' ? '천간' : '지지'}</dd><dt>글자</dt><dd>${E.hk(node.char)}</dd><dt>${node.layer === 'B' ? '표면 오행·음양' : '오행·음양'}</dt><dd>${node.info.el}(${E.EL_K[node.info.el]}) · ${node.info.yy}${node.layer === 'B' ? ' (체 기준)' : ''}</dd></dl>
        <//>
        <${Section} n="3" t="지장간·십성"><${TenGods} members=${[ref1]} an=${an} names=${names} basis=${basis} setBasis=${setBasis} /><//>
        <${Section} n="4" t="공망과 겹치는 자리"><p>${gmSt || '천간은 공망 판정 대상이 아닙니다 (공망은 지지에 걸림).'}</p><//>
        <${Section} n="5" t="덕질 해석"><p>${E.POS_K[node.pos]} ${node.layer === 'S' ? '천간' : '지지'}는 이 제품에서 "${E.posMeaning(node)}"으로 읽습니다. 글자 하나만으로는 판정하지 않고, 위 관계로만 해석합니다.</p><//>
        <${Section} n="6" t="해석의 한계"><ul className="fine"><li>자리 해석은 고전 궁위론을 단순화한 제품 관례입니다.</li><li>지장간 구성은 채택표 v1을 따릅니다.</li><li>${E.LIMITS_COMMON}</li></ul><//>`}
    </div>`;
  }

  /* ───────── 기본 판정 목록 ───────── */
  function Chain({ c }) {
    if (!c.available) return html`<p>${c.text}</p>`;
    return html`<div><p style=${{ fontWeight: 800, marginBottom: '6px' }}>${c.title}</p><ol className="chain">${c.steps.map((s) => html`<li key=${s.k}><span>${s.k}</span><span>${s.v}</span></li>`)}</ol></div>`;
  }

  function RelList({ an, names, scope, scopeRels, filters, sel, onPick }) {
    const unk = scope === 'cross' ? [['A', an.A.unknown], ['P', an.P.unknown]] : [[scope === 'natalA' ? 'A' : 'P', an[scope === 'natalA' ? 'A' : 'P'].unknown]];
    const unkTxt = unk.filter(([, u]) => u.length).map(([w, u]) => names[w] + ' ' + u.map((p) => E.POS_K[p]).join('·')).join(', ');
    const visible = FAMS.filter((f) => filters.has(f));
    return html`<div>
      ${visible.map((f) => {
        const rs = scopeRels.filter((r) => r.family === f);
        return html`<div className="fam" key=${f}>
          <h4><${LineSample} fam=${f} />${f} <span className="fine">${rs.length}건</span></h4>
          ${rs.length
            ? rs.map((r) => html`<button key=${r.id} type="button" className="relbtn" aria-pressed=${!!(sel && sel.id === r.id)} onClick=${() => onPick(sel && sel.id === r.id ? null : { type: 'rel', id: r.id })}>
                <span className="k">${relLabel(r, names)}</span> <span className="s">· ${r.status}${r.completion ? ' · 완성 여부 ' + r.completion : ''}</span><br />
                <span className="s">${r.members.map((m) => E.memberText(m, names)).join(' ↔ ')}</span>
              </button>`)
            : html`<p className="none">없음 — 알려진 기둥 기준${unkTxt ? ' · ' + unkTxt + ' 미상 관련은 미확인' : ''}</p>`}
        </div>`;
      })}
      ${!visible.length && html`<p className="none">필터가 모두 꺼져 있습니다.</p>`}
    </div>`;
  }

  function Elements({ an, names, who }) {
    const prof = an.elements[who];
    const max = Math.max(1, ...E.ELS.map((e) => Math.max(prof[e].surface.length, prof[e].hidden.length)));
    return html`<div className="box">
      <h3>${names[who]} 오행 — 겉글자와 지장간 따로</h3>
      <p className="fine" style=${{ marginBottom: '10px' }}>실선 막대 = 겉글자(천간·지지 표면), 빗금 막대 = 채택표 v1 지장간.</p>
      <div className="els">${E.ELS.map((e) => html`<div className="el" key=${e}>
        <${SymIcon} el=${e} s=${22} /><b>${e} ${E.EL_K[e]}</b>
        <div className="bars" aria-hidden="true"><div className="bar" style=${{ width: (prof[e].surface.length / max) * 100 + '%', minWidth: prof[e].surface.length ? '6px' : 0 }}></div><div className="bar h" style=${{ width: (prof[e].hidden.length / max) * 100 + '%', minWidth: prof[e].hidden.length ? '6px' : 0, display: prof[e].hidden.length ? 'block' : 'none' }}></div></div>
        <p>${E.elementStatement(prof, e)}</p>
      </div>`)}</div>
    </div>`;
  }

  /* ───────── 심층 미리보기 ───────── */
  function Deep({ res, target }) {
    const { anB, anC, names } = res;
    const rows = [
      ['겉 — 천간끼리 관계', 'surface'],
      ['자리 — 지지 관계(확정)', 'seat'],
      ['자리 — 지지 후보', 'seatCand'],
      ['속 — 지장간 암합(확정)', 'hidden'],
      ['속 — 암합 후보', 'hiddenCand'],
      ['빈자리 — 내 공망에 걸린 상대 지지', 'voidAP'],
      ['빈자리 — 상대 공망에 걸린 내 지지', 'voidPA'],
      ['겹침 — 공망 + 다른 관계가 같은 지지', 'overlap'],
      ['마찰 — 충·형·파·해(확정)', 'friction'],
    ];
    const cB = anB.signals.counts, cC = anC ? anC.signals.counts : null;
    const max = Math.max(1, ...rows.map(([, k]) => Math.max(cB[k], cC ? cC[k] : 0)));
    const contrast = anC ? E.sameKindContrast(anB, anC, names) : [];
    const an = target === 'C' && anC ? anC : anB;
    const nm = { A: names.A, P: names[target === 'C' && anC ? 'C' : 'B'] };
    const both = [['B', anB]].concat(anC ? [['C', anC]] : []);
    return html`<div className="deep" id="deep-body">
      <div className="box">
        <h3>두 사람의 차이 — ${names.B}(최애) vs ${anC ? names.C + '(차애)' : '차애 미입력'}</h3>
        <p className="fine" style=${{ marginBottom: '12px' }}>막대는 판정 건수입니다. 점수가 아니며 더하지 않습니다. 채운 막대 = 최애, 테두리 막대 = 차애.</p>
        <div className="cmp">${rows.map(([t, k]) => html`<div className="r" key=${k}><span>${t}</span><div>
          <div className="b"><span>최애</span><div><div className="fill" style=${{ width: (cB[k] / max) * 100 + '%', minWidth: cB[k] ? '4px' : 0 }}></div></div><b>${cB[k]}</b></div>
          ${cC && html`<div className="b"><span>차애</span><div><div className="fill o" style=${{ width: (cC[k] / max) * 100 + '%', minWidth: cC[k] ? '4px' : 0, display: cC[k] ? 'block' : 'none' }}></div></div><b>${cC[k]}</b></div>`}
        </div></div>`)}</div>
        <h3 style=${{ marginTop: '18px' }}>처음 눈길 · 오래 보게 되는 지점</h3>
        ${both.map(([k, a]) => {
          const n2 = { A: names.A, P: names[k] };
          const s = a.signals;
          return html`<p key=${k} style=${{ marginTop: '6px' }}><b>${ROLE[k]} ${names[k]}</b> — 처음 눈길: ${s.first ? s.first.label + ' (' + s.first.members.map((m) => E.memberText(m, n2)).join(' ↔ ') + ')' : '계산된 겉 신호 없음'}. 오래 보게 되는 지점: ${s.long ? s.long.label + ' (' + s.long.members.map((m) => E.memberText(m, n2)).join(' ↔ ') + ')' + (s.longOverlap ? ' — 공망과 같은 지지' : '') : '계산된 신호 없음'}.</p>`;
        })}
        ${anC && html`<h3 style=${{ marginTop: '18px' }}>같은 매력에도 반응이 다른 이유</h3>
          ${contrast.length
            ? html`<ul>${contrast.map((c) => html`<li key=${c.kind} style=${{ margin: '8px 0' }}><b>${c.kind}</b> — 최애: ${c.b} / 차애: ${c.c}. ${c.diff}</li>`)}</ul>`
            : html`<p>두 사람에게 공통으로 나온 관계 종류가 없습니다. 같은 매력 비교를 만들지 않습니다.</p>`}`}
        ${!anC && html`<p style=${{ marginTop: '12px' }}>차애를 넣으면 같은 관계 종류를 두 사람 사이에서 나란히 비교합니다.</p>`}
      </div>
      <div className="box">
        <h3>공망과 관계 신호가 겹치는 지점</h3>
        ${both.map(([k, a]) => {
          const n2 = { A: names.A, P: names[k] };
          return html`<div key=${k} style=${{ marginTop: '10px' }}>
            <p><b>${ROLE[k]} ${names[k]}</b></p>
            ${a.overlaps.length
              ? html`<ul>${a.overlaps.map((o) => html`<li key=${o.nodeId}>${n2[o.who]} ${E.POS_B[o.pos]} ${E.hk(o.char)} — ${n2[o.gm.gm.fromWho]} 일주 기준 순공(${o.gm.gm.sun}: ${o.gm.gm.empty.join('·')})에 걸림 + ${o.rels.map((r) => r.label + (r.status === '후보' ? '' : '(' + r.status + ')')).join(', ')}</li>`)}</ul>`
              : html`<p className="fine">겹치는 지점 없음 — 두 사람 사이에서 공망과 다른 관계가 같은 지지에 걸린 곳이 없습니다.</p>`}
          </div>`;
        })}
      </div>
      <div className="box">
        <h3>해석이 달라지는 조건 — ${ROLE[target]} ${nm.P}</h3>
        <ul className="cond">${an.conditions.map((c, i) => html`<li key=${i}>${c.text}</li>`)}</ul>
        ${!an.conditions.length && html`<p>모든 기둥이 확인됐고 표·기준에 따라 달라지는 판정이 없습니다.</p>`}
        <div className="yearbox">
          <p style=${{ fontWeight: 800 }}>별도 보기 · 연주 기준 공망</p>
          <p className="fine" style=${{ margin: '4px 0 10px' }}>기본 결과(일주 기준)와 섞지 않습니다. 위 지도·목록에는 반영되지 않습니다.</p>
          <div className="grid2">${['AtoP', 'PtoA', 'natalA', 'natalP'].map((k) => html`<${Chain} key=${k} c=${E.gmChain(an.gmYear[k], nm)} />`)}</div>
        </div>
      </div>
    </div>`;
  }

  /* ───────── 공유 카드 ───────── */
  function wrapText(ctx, text, maxW) {
    const words = text.split(' ');
    const lines = [];
    let cur = '';
    words.forEach((w) => {
      const t = cur ? cur + ' ' + w : w;
      if (ctx.measureText(t).width <= maxW) cur = t;
      else {
        if (cur) lines.push(cur);
        if (ctx.measureText(w).width > maxW) {
          let part = '';
          Array.from(w).forEach((ch) => { if (ctx.measureText(part + ch).width > maxW) { lines.push(part); part = ch; } else part += ch; });
          cur = part;
        } else cur = w;
      }
    });
    if (cur) lines.push(cur);
    return lines;
  }
  function drawCard(canvas, res) {
    const { anB, anC, names } = res;
    const W = 1080, H = 1350;
    canvas.width = W; canvas.height = H;
    const c = canvas.getContext('2d');
    c.fillStyle = COLORS.bg; c.fillRect(0, 0, W, H);
    // 반복 타일 띠 (그래픽만, 명식 정보 없음)
    const tile = (x, y, s, col) => { c.fillStyle = col; c.fillRect(x, y, s, s); c.fillStyle = COLORS.bg; c.fillRect(x + s * 0.32, y + s * 0.32, s * 0.36, s * 0.36); };
    for (let i = 0; i < 18; i++) for (let j = 0; j < 2; j++) tile(36 + i * 56, 1150 + j * 56, 48, [COLORS.wood, COLORS.wood, COLORS.water, COLORS.wood, COLORS.fire][(i * 3 + j * 2) % 5]);
    c.strokeStyle = '#26262C'; c.lineWidth = 2;
    c.beginPath(); c.arc(300, 560, 240, 0, Math.PI * 2); c.stroke();
    c.setLineDash([6, 10]); c.beginPath(); c.arc(300, 560, 160, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
    c.fillStyle = COLORS.ink; c.font = '900 168px ' + FONT; c.textBaseline = 'alphabetic';
    c.fillText('빠순사주', 60, 210);
    c.font = '700 34px ' + FONT; c.fillStyle = COLORS.mute; c.fillText('BIAS ATLAS', 66, 266);
    const pos = { A: [300, 560], B: [770, 420], C: [800, 720] };
    const styleOf = (key) => ({ ovam: 'ddash', ov: 'dash', ovpa: 'dash', day: 'double', surf: 'double', hid: 'ddash', seat: 'double', fric: 'thick', none: 'dot' }[key]);
    const link = (to, key) => {
      const [x1, y1] = pos.A, [x2, y2] = pos[to];
      const s = styleOf(key);
      c.strokeStyle = COLORS.ink; c.lineCap = 'butt';
      if (s === 'double' || s === 'ddash') {
        c.setLineDash(s === 'ddash' ? [22, 12] : []);
        c.lineWidth = 16; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
        c.strokeStyle = COLORS.bg; c.lineWidth = 6; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      } else {
        c.setLineDash(s === 'dash' ? [12, 12] : s === 'dot' ? [2, 14] : []);
        c.lineWidth = s === 'thick' ? 10 : 4; c.lineCap = s === 'dot' ? 'round' : 'butt';
        c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      }
      c.setLineDash([]);
    };
    link('B', anB.signals.tagKey);
    if (anC) link('C', anC.signals.tagKey);
    const orb = (x, y, r, stops) => { const g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r); stops.forEach(([o, col]) => g.addColorStop(o, col)); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };
    const glow = c.createRadialGradient(300, 560, 20, 300, 560, 230); glow.addColorStop(0, 'rgba(255,255,255,.5)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = glow; c.beginPath(); c.arc(300, 560, 230, 0, Math.PI * 2); c.fill();
    orb(300, 560, 110, [[0, '#ffffff'], [0.7, '#EEEAE1'], [1, '#C9C4B9']]);
    orb(770, 420, 86, [[0, '#A9BCFF'], [0.45, COLORS.water], [1, '#0B1650']]);
    if (anC) orb(800, 720, 64, [[0, '#FFC0A3'], [0.5, COLORS.fire], [1, '#6E1900']]);
    const tag = (x, y, t) => { c.fillStyle = COLORS.ink; c.font = '700 32px ' + FONT; c.textAlign = 'center'; c.fillText(t, x, y); c.textAlign = 'left'; };
    tag(300, 716, names.A);
    tag(770, 548, '최애 · ' + names.B);
    if (anC) tag(800, 826, '차애 · ' + names.C);
    const sum = E.summary(anB, anC, { Brole: '최애', Crole: '차애' }).line;
    c.font = '800 50px ' + FONT; c.fillStyle = COLORS.ink;
    const ls = wrapText(c, sum, 960).slice(0, 3);
    ls.forEach((l, i) => c.fillText(l, 60, 940 + i * 64));
    c.font = '500 26px ' + FONT; c.fillStyle = COLORS.mute;
    c.fillText('오락·자기 탐색용 · 생년월일과 명식은 담지 않았습니다', 60, 1310);
  }

  function ShareCard({ res }) {
    const [url, setUrl] = useState('');
    const [msg, setMsg] = useState('');
    const blobRef = useRef(null);
    useEffect(() => {
      const cv = document.createElement('canvas');
      drawCard(cv, res);
      setUrl(cv.toDataURL('image/png'));
      cv.toBlob((b) => (blobRef.current = b), 'image/png');
    }, [res]);
    const save = async () => {
      setMsg('');
      const cv = document.createElement('canvas');
      drawCard(cv, res);
      const blob = await new Promise((ok) => cv.toBlob(ok, 'image/png'));
      setMsg({
        saved: '저장했습니다.', declined: '저장을 취소했습니다.', busy: '저장 창이 이미 열려 있습니다. 잠시 뒤 다시 눌러 주세요.',
        requested: 'PNG 저장을 요청했습니다. 저장이 막힌 화면이라면 미리보기 이미지를 길게 누르거나 우클릭해 저장하세요.',
        blocked: '이 화면에서는 파일 저장이 막혀 있습니다. 미리보기 이미지를 길게 누르거나 우클릭해 저장하세요.',
      }[await IO.saveFile('bias-atlas-card.png', blob)]);
    };
    return html`<div className="share">
      ${url ? html`<img src=${url} alt="공유 카드 미리보기: 빠순사주 제목, 가명, 한 줄 해석, 구체 그래픽. 생년월일과 명식은 없음." />` : html`<p>카드를 그리는 중</p>`}
      <div>
        <h2 className="sumline" style=${{ fontSize: 'clamp(24px,3vw,36px)' }}>공유 카드</h2>
        <p style=${{ marginTop: '10px', maxWidth: '36em' }}>가명, 한 줄 해석, 그래픽만 담습니다. 생년월일·간지·명식은 넣지 않습니다. 가명은 위 명식 칸의 "가명"을 고치면 바뀝니다.</p>
        <div className="row" style=${{ marginTop: '16px' }}><button type="button" className="btn solid" onClick=${save}>공유 카드 PNG 저장</button></div>
        <p className="status" role="status">${msg}</p>
      </div>
    </div>`;
  }

  /* ───────── BA1 두 문항 ─────────
   * 자동 전송 없음. 답과 근거 코드만 한 줄 CSV로 내보내고, 가명·생일·명식은 넣지 않는다. */
  const readingKey = (res) => JSON.stringify([res.anB.A.pillars, res.anB.P.pillars, res.anC && res.anC.P.pillars]);
  const newRespondent = () => ({ caseId: F.newCaseId(IO.rand), seen: [] });

  function Choice({ name, legend, quote, opts, value, onChange }) {
    return html`<fieldset className="q"><legend>${legend}</legend>
      ${quote && html`<blockquote>${quote}</blockquote>`}
      <div className="opts">${opts.map(([v, t]) => html`<label key=${v}><input type="radio" name=${name} value=${v} checked=${value === v} onChange=${() => onChange(v)} /><span>${/^[1-5]$/.test(v) && html`<b>${v}</b>`}${t}</span></label>`)}</div>
    </fieldset>`;
  }

  function Survey({ res, rkey, who, onNewPerson }) {
    const [q1, setQ1] = useState('');
    const [q2, setQ2] = useState('');
    const [consent, setConsent] = useState('');
    const [msg, setMsg] = useState('');
    const [bad, setBad] = useState('');
    const out = useRef(null);
    const st = F.statementOf(E, res.anB);
    const set = (fn) => (v) => { fn(v); setMsg(''); setBad(''); };
    // 같은 풀이에 다시 답하면 같은 번호를 써서 두 번 세지 않게 한다
    let n = who.seen.indexOf(rkey) + 1;
    if (!n) n = who.seen.length + 1;
    const ready = (q1 || q2) && consent;
    const csv = ready ? F.toCSV([F.buildResponse(E, res, { caseId: who.caseId, n, q1, q2, consent })]) : '';
    const guard = () => {
      if (!ready) { setBad(!(q1 || q2) ? '두 문항 중 하나 이상 골라 주세요.' : '응답을 어디까지 써도 되는지 골라 주세요.'); return false; }
      if (!who.seen.includes(rkey)) who.seen.push(rkey);
      return true;
    };
    const copy = async () => {
      if (!guard()) return;
      setMsg((await IO.copyText(csv, out.current)) ? '응답을 복사했습니다. 아직 아무 데도 보내지 않았습니다. 운영자에게 직접 붙여 넣어 전해 주세요.' : '자동 복사가 막혀 있습니다. 아래 "내보낼 내용"의 글자를 길게 눌러 직접 복사해 주세요.');
    };
    const save = async () => {
      if (!guard()) return;
      setMsg({
        saved: '저장했습니다. 아직 아무 데도 보내지 않았습니다. 파일을 운영자에게 직접 전해 주세요.', declined: '저장을 취소했습니다.', busy: '저장 창이 이미 열려 있습니다. 잠시 뒤 다시 눌러 주세요.',
        requested: 'CSV 저장을 요청했습니다. 파일이 보이지 않으면 "응답 복사"를 쓰세요.', blocked: '이 화면에서는 파일 저장이 막혀 있습니다. "응답 복사"를 쓰세요.',
      }[await IO.saveFile('bias-atlas-response.csv', new Blob([csv], { type: 'text/csv;charset=utf-8' }))]);
    };
    return html`<div className="survey" id="survey">
      <div><h2>두 문항만 답해 주세요</h2><p className="fine" style=${{ marginTop: '4px' }}>답은 자동으로 전송되거나 저장되지 않습니다. 직접 복사하거나 파일로 저장해 전할 때만 운영자가 볼 수 있습니다.</p></div>
      <${Choice} name="q1" legend=${F.BA1.q1} opts=${F.BA1.q1opts} value=${q1} onChange=${set(setQ1)} />
      <${Choice} name="q2" legend=${F.BA1.q2} quote=${st.text} opts=${F.BA1.q2opts} value=${q2} onChange=${set(setQ2)} />
      <${Choice} name="consent" legend="이 응답을 어디까지 써도 될까요?" opts=${[['aggregate', '여러 사람의 답과 합쳐 통계로 써도 됩니다'], ['internal', '운영자가 풀이를 고칠 때만 참고해 주세요']]} value=${consent} onChange=${set(setConsent)} />
      <p className="fine">들어가는 것: 고른 답, 풀이 근거 종류(공망·합 등), 문장 번호, 규칙 버전, 무작위 응답 번호. 들어가지 않는 것: 가명, 생일, 명식.</p>
      <div className="row">
        <button type="button" className="btn solid" onClick=${copy}>응답 복사</button>
        <button type="button" className="btn" onClick=${save}>CSV로 저장</button>
        <button type="button" className="btn ghost" onClick=${onNewPerson}>명식 비우고 다른 사람이 답하기</button>
      </div>
      ${bad && html`<p className="err" role="alert">${bad}</p>`}
      <p className="status" role="status">${msg}</p>
      ${csv && html`<details><summary>내보낼 내용 보기</summary><textarea ref=${out} readOnly rows="4" aria-label="내보낼 CSV" value=${csv} /></details>`}
    </div>`;
  }

  /* ───────── 기준표 ───────── */
  function Rules() {
    const R = E.RULES, CR = E.CASE_REVIEW;
    return html`<details className="rules" id="rules">
      <summary>어떤 기준을 썼는지 — ${R.version}</summary>
      <p className="fine" style=${{ marginTop: '6px' }}>규칙표 버전 ${R.version} · ${R.date}. 계산은 순수 함수로 먼저 끝내고, 화면과 문장은 그 결과만 읽습니다.</p>
      <h3>채택 규칙</h3><ul>${R.adopted.map((t, i) => html`<li key=${i}>${t}</li>`)}</ul>
      <h3>십성·음양 기준</h3>
      <ul><li>십성은 항상 명시된 일간 기준으로 계산합니다. 근거 패널에서 "내 일간 / 상대 일간"을 바꾸면 같은 글자의 십성이 바뀝니다.</li><li>지지의 대표 십성은 정기 기준입니다. 지장간마다의 십성은 펼쳐서 봅니다.</li><li>지지 표면 음양은 체(體) 기준(子·寅·辰·午·申·戌 = 양)입니다. 십성은 정기(용) 기준이라 子·午·巳·亥는 표면 음양과 계산 음양이 다를 수 있습니다.</li></ul>
      <h3>지장간표 v1 (여기·중기·정기)</h3>
      <div className="scroll"><table><thead><tr><th>지지</th><th>표면</th><th>여기</th><th>중기</th><th>정기</th></tr></thead><tbody>
        ${E.BRANCHES.map((b) => { const h = R.hidden[b]; const g = (role) => (h.find((x) => x[1] === role) || [])[0]; return html`<tr key=${b}><td>${E.hk(b)}</td><td>${E.BRANCH_EL[E.BRANCHES.indexOf(b)]}</td><td>${g('여기') ? E.hk(g('여기')) : '—'}</td><td>${g('중기') ? E.hk(g('중기')) : '—'}</td><td>${E.hk(g('정기'))}</td></tr>`; })}
      </tbody></table></div>
      <h3>제외·보류 범위</h3><ul>${R.excluded.map((t, i) => html`<li key=${i}>${t}</li>`)}</ul>
      <h3>사례 검토 현황</h3>
      <p>읽은 문서 <b>${CR.docsRead}</b> · 서로 다른 인원 <b>${CR.distinctPeople}</b> · 체감 피드백이 붙은 인원 <b>${CR.peopleWithFeedback}</b></p>
      <p style=${{ marginTop: '6px' }}>${CR.note}</p>
      <p className="fine" style=${{ marginTop: '6px' }}>사례가 들어오면 쓸 표의 열: ${CR.schema.join(' / ')}. 사람 단위로 일부를 보류해 규칙을 고정한 뒤 따로 검토하고, "틀린 점 없음"은 자기보고로만 기록하며, 질문에서 먼저 들은 고민·직업은 맞힌 정보로 세지 않습니다. 실명·실제 생년월일시·원문 사례는 코드와 카드에 넣지 않습니다.</p>
    </details>`;
  }

  /* ───────── 입력 ───────── */
  function PersonInput({ id, data, errs, onChange, optional }) {
    const [paste, setPaste] = useState('');
    const [pErr, setPErr] = useState('');
    const role = ROLE[id];
    const fill = () => {
      const r = E.parsePaste(paste);
      if (!r.ok) return setPErr(r.error);
      setPErr('');
      onChange(Object.assign({}, data, { cols: r.cols }));
    };
    return html`<fieldset className="person">
      <legend>${role}${optional ? html`<span>선택</span>` : ''}</legend>
      <div><label htmlFor=${id + '-name'}>가명 (공유 카드에만 씀)</label><input type="text" id=${id + '-name'} value=${data.name} placeholder=${role} maxLength="16" autoComplete="off" onChange=${(e) => onChange(Object.assign({}, data, { name: e.target.value }))} /></div>
      <div className="cols">${E.POS.map((p, i) => html`<div key=${p}>
        <label htmlFor=${id + '-' + p}>${E.POS_K[p]}${p === 'day' ? ' *' : ''}</label>
        <input type="text" id=${id + '-' + p} value=${data.cols[i]} placeholder=${p === 'day' ? '필수' : '미상'} autoComplete="off" autoCapitalize="off" spellCheck="false" aria-invalid=${!!(errs && errs[p])} aria-describedby=${errs && errs[p] ? id + '-' + p + '-err' : undefined}
          onChange=${(e) => { const cols = data.cols.slice(); cols[i] = e.target.value; onChange(Object.assign({}, data, { cols })); }} />
      </div>`)}</div>
      ${errs && E.POS.filter((p) => errs[p]).map((p) => html`<p key=${p} className="err" id=${id + '-' + p + '-err'}>${E.POS_K[p]}: ${errs[p]}</p>`)}
      <div className="paste">
        <div><label htmlFor=${id + '-paste'}>한 번에 붙여넣기 (년 월 일 시)</label><input type="text" id=${id + '-paste'} value=${paste} placeholder="예: 甲子 丙寅 庚午 미상" autoComplete="off" onChange=${(e) => setPaste(e.target.value)} onKeyDown=${(e) => { if (e.key === 'Enter') { e.preventDefault(); fill(); } }} aria-describedby=${pErr ? id + '-paste-err' : undefined} /></div>
        <button type="button" className="btn ghost" onClick=${fill}>채우기</button>
      </div>
      ${pErr && html`<p className="err" id=${id + '-paste-err'}>${pErr}</p>`}
    </fieldset>`;
  }

  /* ───────── 앱 ───────── */
  function App() {
    const first = useMemo(() => compute(EXAMPLE), []);
    const [inputs, setInputs] = useState(clone(EXAMPLE));
    const [computedFrom, setComputedFrom] = useState(JSON.stringify(EXAMPLE));
    const [errors, setErrors] = useState({});
    const [res, setRes] = useState(first.res);
    const [isExample, setIsExample] = useState(true);
    const [target, setTarget] = useState('B');
    const [scope, setScope] = useState('cross');
    const [filters, setFilters] = useState(new Set(FAMS));
    const [sel, setSel] = useState(null);
    const [basis, setBasis] = useState('A');
    const [deepOpen, setDeepOpen] = useState(false);
    const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 999px)').matches);
    const lastTrigger = useRef(null);
    const [who, setWho] = useState(newRespondent);

    useEffect(() => {
      const mq = window.matchMedia('(max-width: 999px)');
      const fn = () => setNarrow(mq.matches);
      mq.addEventListener ? mq.addEventListener('change', fn) : mq.addListener(fn);
      return () => (mq.removeEventListener ? mq.removeEventListener('change', fn) : mq.removeListener(fn));
    }, []);
    useEffect(() => {
      document.body.classList.toggle('sheet-open', !!(sel && narrow));
      const onKey = (e) => { if (e.key === 'Escape' && sel) closeSel(); };
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }, [sel, narrow]);

    const pickSel = (s) => {
      if (s) lastTrigger.current = document.activeElement;
      setSel(s);
    };
    const closeSel = () => {
      setSel(null);
      const t = lastTrigger.current;
      if (t && document.contains(t) && t.focus) setTimeout(() => t.focus(), 0);
    };

    const run = (inp, example) => {
      const out = compute(inp);
      if (out.errors) {
        setErrors(out.errors);
        setTimeout(() => {
          const w = ['A', 'B', 'C'].find((k) => out.errors[k]);
          const p = E.POS.find((q) => out.errors[w][q]);
          const el = document.getElementById(w + '-' + p);
          if (el) el.focus();
        }, 0);
        return false;
      }
      setErrors({});
      setRes(out.res);
      setComputedFrom(JSON.stringify(inp));
      setIsExample(!!example);
      if (!out.res.anC && target === 'C') setTarget('B');
      setSel(null);
      return true;
    };
    const submit = (e) => {
      e.preventDefault();
      if (run(inputs, JSON.stringify(inputs) === JSON.stringify(EXAMPLE))) setTimeout(() => document.getElementById('result').scrollIntoView({ block: 'start' }), 0);
    };
    const loadExample = () => {
      const ex = clone(EXAMPLE);
      setInputs(ex);
      run(ex, true);
      setTarget('B'); setScope('cross'); setFilters(new Set(FAMS));
      setTimeout(() => { const r = document.getElementById('result'); r.scrollIntoView({ block: 'start' }); document.getElementById('sumline').focus(); }, 0);
    };
    const reset = () => {
      setInputs(blank()); setErrors({}); setRes(null); setSel(null); setDeepOpen(false); setIsExample(false); setComputedFrom('');
      setTimeout(() => { document.getElementById('input').scrollIntoView({ block: 'start' }); document.getElementById('A-year').focus(); }, 0);
    };
    const goInput = () => { document.getElementById('input').scrollIntoView({ block: 'start' }); document.getElementById('A-year').focus(); };

    const dirty = res && JSON.stringify(inputs) !== computedFrom;
    const rkey = res ? readingKey(res) : '';
    const an = res ? (target === 'C' && res.anC ? res.anC : res.anB) : null;
    const tKey = target === 'C' && res && res.anC ? 'C' : 'B';
    const names = res ? { A: res.names.A, P: res.names[tKey] } : null;
    const scopeRels = an ? an[scope] : [];
    const visRels = scopeRels.filter((r) => filters.has(r.family));
    const toggleF = (f) => { const n = new Set(filters); n.has(f) ? n.delete(f) : n.add(f); setFilters(n); };
    const summ = res ? E.summary(res.anB, res.anC, { Brole: '최애', Crole: '차애' }) : null;
    const gmChains = an ? (scope === 'cross' ? [an.gm.AtoP, an.gm.PtoA] : [scope === 'natalA' ? an.gm.natalA : an.gm.natalP]) : [];

    return html`<${React.Fragment}>
      <${Defs} />
      <header className="hero wrap">
        <div className="hero-top">
          <h1>빠순사주</h1>
          <div className="hero-key" aria-label="기호">
            <b>BIAS ATLAS</b><span>규칙표 ${E.VERSION}</span>
            <ul>${E.ELS.map((el) => html`<li key=${el}><${SymIcon} el=${el} s=${14} />${el} ${E.EL_K[el]}</li>`)}<li><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="6" fill="none" stroke="#F2F0EC" strokeDasharray="2 2" /><circle cx="7" cy="7" r="2" fill="#F2F0EC" /></svg>공망</li></ul>
          </div>
        </div>
        <div className="hero-body">
          <div>
            <h2>차애는 계속 바뀌는데,<br />최애는 왜 안 바뀔까?</h2>
            <p className="lede">나 → 최애, 나 → 차애를 나란히 놓고 처음 눈길이 간 지점과 오래 보게 되는 지점을 실제 명식 근거에 연결합니다. 궁합 총점은 없습니다.</p>
            <div className="row cta"><button type="button" className="btn solid" onClick=${loadExample}>가상 예제로 보기</button><button type="button" className="btn" onClick=${goInput}>내 명식 넣기</button></div>
            <p className="fine">오락·자기 탐색용 · 입력은 이 탭의 메모리에서만 계산 · 네트워크 전송·저장·추적 없음</p>
          </div>
          <${Signature} />
        </div>
      </header>

      <main>
        <section id="input" className="band wrap">
          <div className="sec-head">
            <h2>명식</h2>
            <p>만세력에서 확인한 간지를 <b>년 → 월 → 일 → 시</b> 순서로 넣습니다. 한글(갑자)·한자(甲子) 모두 됩니다. 일주는 필수, 모르는 기둥은 비우거나 "미상" — 출생 정보로 기둥을 만들어 내지 않습니다. 최애만 넣어도 되고 차애는 선택입니다.</p>
          </div>
          <form onSubmit=${submit} noValidate>
            <div className="people">
              ${['A', 'B', 'C'].map((k) => html`<${PersonInput} key=${k} id=${k} data=${inputs[k]} errs=${errors[k]} optional=${k === 'C'} onChange=${(d) => setInputs(Object.assign({}, inputs, { [k]: d }))} />`)}
            </div>
            <div className="row form-actions">
              <button type="submit" className="btn solid">관계 지도 그리기</button>
              <button type="button" className="btn" onClick=${loadExample}>가상 예제로 보기</button>
              <button type="button" className="btn ghost" onClick=${reset}>초기화</button>
            </div>
            ${Object.keys(errors).length > 0 && html`<p className="err" role="alert" style=${{ marginTop: '12px' }}>입력을 확인해 주세요 — ${['A', 'B', 'C'].filter((k) => errors[k]).map((k) => ROLE[k]).join(', ')} 칸에 문제가 있습니다.</p>`}
            ${dirty && html`<p className="dirty" role="status">입력이 바뀌었습니다. "관계 지도 그리기"를 누르면 다시 계산합니다. 아래 결과는 이전 입력 기준입니다.</p>`}
          </form>
        </section>

        <section id="result" className="band wrap rule" aria-labelledby="sumline">
          ${!res
            ? html`<div className="sec-head"><h2 id="sumline" tabIndex="-1">관계 지도</h2><p>명식을 넣고 "관계 지도 그리기"를 누르면 여기에 지도와 근거가 그려집니다. 계산 전에는 선을 그리지 않습니다.</p></div>`
            : html`
            <div className="res-head">
              ${isExample && html`<p className="example-tag">가상 예제 — "하제"와 "윤슬"은 실존 인물·실제 생일과 무관한 가상 아티스트입니다.</p>`}
              <h2 className="sumline" id="sumline" tabIndex="-1">${summ.line}</h2>
              <p className="evidence">${E.evidenceLine(an, names)}</p>
            </div>
            <div className="controls">
              <div className="seg" role="group" aria-label="비교 대상">
                <button type="button" aria-pressed=${tKey === 'B'} onClick=${() => { setTarget('B'); setSel(null); }}>나 → 최애<small>${res.names.B}</small></button>
                <button type="button" aria-pressed=${tKey === 'C'} disabled=${!res.anC} onClick=${() => { setTarget('C'); setSel(null); }}>나 → 차애<small>${res.anC ? res.names.C : '미입력'}</small></button>
              </div>
              <div className="tabs" role="group" aria-label="범위">
                ${[['cross', '두 사람 사이'], ['natalA', names.A + ' 원국'], ['natalP', names.P + ' 원국']].map(([k, t]) => html`<button key=${k} type="button" aria-pressed=${scope === k} onClick=${() => { setScope(k); setSel(null); }}>${t}</button>`)}
              </div>
              <div className="chips" role="group" aria-label="관계 필터">
                ${FAMS.map((f) => html`<button key=${f} type="button" className="chip" aria-pressed=${filters.has(f)} onClick=${() => toggleF(f)}>${f}<i>${scopeRels.filter((r) => r.family === f).length}</i></button>`)}
                <button type="button" className="chip" onClick=${() => setFilters(filters.size === FAMS.length ? new Set() : new Set(FAMS))}>${filters.size === FAMS.length ? '모두 끄기' : '모두 켜기'}</button>
              </div>
            </div>
            <div className="atlas">
              <${AtlasMap} an=${an} names=${names} scope=${scope} rels=${visRels} sel=${sel} onPick=${pickSel} />
              <aside className="side">
                <${Detail} an=${an} names=${names} scope=${scope} sel=${sel} scopeRels=${scopeRels} basis=${basis} setBasis=${setBasis} onPick=${pickSel} onClose=${closeSel} sheet=${narrow} />
                <${Legend} open=${!narrow} />
              </aside>
            </div>

            <div style=${{ marginTop: '36px' }}>
              <div className="sec-head"><h2>기본 판정과 근거</h2><p>지도와 같은 정보를 텍스트로 놓았습니다. 항목을 누르면 지도에서 해당 선이 강조되고 근거 패널이 열립니다.</p></div>
              <div className="grid2">
                <div className="box">
                  <h3>공망 — 일주 기준 순공</h3>
                  <div style=${{ display: 'grid', gap: '16px' }}>${gmChains.map((g, i) => html`<${Chain} key=${i} c=${E.gmChain(g, names)} />`)}</div>
                  <p className="fine" style=${{ marginTop: '10px' }}>${scope === 'cross' ? '방향마다 따로 계산합니다. 원국 공망은 "원국" 탭에서 봅니다.' : '두 사람 사이 공망은 "두 사람 사이" 탭에서 봅니다.'}</p>
                </div>
                <div className="box">
                  <h3>관계 목록 — ${{ cross: '두 사람 사이', natalA: names.A + ' 원국', natalP: names.P + ' 원국' }[scope]}</h3>
                  <${RelList} an=${an} names=${names} scope=${scope} scopeRels=${scopeRels} filters=${filters} sel=${sel} onPick=${pickSel} />
                </div>
              </div>
              <div className="grid2" style=${{ marginTop: '16px' }}>
                <${Elements} an=${an} names=${names} who="A" />
                <${Elements} an=${an} names=${names} who="P" />
              </div>
            </div>

            <div style=${{ marginTop: '36px' }}>
              <div className="deep-cta">
                <div><h2>두 사람의 차이와 겹치는 자리</h2><p className="fine" style=${{ marginTop: '4px' }}>유료 심층 리포트에 들어갈 내용을 결제 없이 미리 엽니다. 계산 근거는 위에서 이미 모두 공개됩니다.</p></div>
                <button type="button" className="btn solid" aria-expanded=${deepOpen} aria-controls="deep-body" onClick=${() => { setDeepOpen(!deepOpen); if (!deepOpen) setTimeout(() => document.getElementById('deep-body') && document.getElementById('deep-body').scrollIntoView({ block: 'start' }), 0); }}>${deepOpen ? '미리보기 닫기' : '심층 리포트 미리보기 · 결제 없음'}</button>
              </div>
              ${deepOpen && html`<${Deep} res=${res} target=${tKey} />`}
            </div>

            <div style=${{ marginTop: '36px' }} className="box">${rkey === readingKey(first.res)
              ? html`<div className="survey" id="survey"><div><h2>두 문항만 답해 주세요</h2><p style=${{ marginTop: '6px' }}>지금은 가상 예제라 답을 받지 않습니다. 내 명식으로 지도를 그리면 여기에 두 문항이 열립니다.</p></div><div className="row"><button type="button" className="btn" onClick=${goInput}>내 명식 넣기</button></div></div>`
              : html`<${Survey} key=${who.caseId + rkey} res=${res} rkey=${rkey} who=${who} onNewPerson=${() => { setWho(newRespondent()); reset(); }} />`}</div>
            <div style=${{ marginTop: '36px' }} className="box"><${ShareCard} res=${res} /></div>
          `}
        </section>

        <section className="band wrap rule"><${Rules} /></section>
      </main>
      <footer className="wrap">
        <p>빠순사주 / BIAS ATLAS · 프로토타입 · ${E.VERSION}</p>
        <p>오락·자기 탐색용입니다. 사주로 상대의 속마음, 성적 지향, 실제 교제 가능성을 판정하지 않습니다. 팬이 어떤 매력에 반응하는지 살펴보는 도구입니다.</p>
        <p>입력은 이 탭의 메모리에서만 계산합니다. 서버 전송, 브라우저 저장소, 추적을 쓰지 않습니다. 아티스트 사진·로고·생일 데이터베이스는 없습니다.</p>
      </footer>
    <//>`;
  }

  ReactDOM.createRoot(document.getElementById('root')).render(html`<${App} />`);
})();
