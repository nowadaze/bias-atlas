/* 빠순사주 / BIAS ATLAS — 워드마크, 열쇠구멍, 관계 기호처럼 여러 화면이 함께 쓰는 조각 */
(function () {
  'use strict';
  const WORDMARK = 'M274.3 5C271.9 5.4 269.9 6.4 268.4 8C265.3 11.1 264.6 14.6 265.5 21.8C266.2 27.8 266.2 28.7 265.5 42.8C265.3 45.4 264.9 53.2 264.6 60C263.7 76.2 263.7 76.3 263.3 77.4C263 78.6 262.6 78.4 261.7 76.6C260.1 73.4 258.9 72.2 254.6 69.2C249.8 65.8 247.6 63.2 243.9 55.8C241 50.1 237.7 41.1 237.7 39C237.7 37.7 238.7 33.3 240.1 28.2C241.4 23.9 241.8 22.2 242 19.9C242.5 14.3 239.5 9.8 234.3 8.4C233 8 230.2 8.1 228.8 8.4C225 9.5 221.8 12.5 220.7 16.3C220.1 18.1 220.1 18.5 220 24.9C219.9 29.7 219.9 31.2 219.8 32C217.9 43.9 213 57.3 207.3 66C204.9 69.6 203.8 70.7 200 73.3C196.3 75.9 194.6 77.4 193.4 79.1C189.9 84 190.5 90.7 194.8 94.3C198.3 97.3 203.1 97.8 207.3 95.7C210.8 94 213.3 91.2 217.2 84.7C218.1 83.2 219.7 80.7 220.7 79.1C223.5 74.8 224.9 72.5 226.7 69.2C228 67 228.7 67.2 230.5 70.2C231.5 71.7 232.9 74.1 234.3 76.3C234.9 77.1 236.1 79 237 80.5C241.9 88.8 244.7 91.3 249.6 91.8C253.7 92.3 257.4 90.4 260.6 86.3C261.8 84.7 262.1 84.6 262.3 85.1C262.5 85.6 262.4 86.8 261.7 90.5C260.2 97.4 261 101 264.5 103.8C266.3 105.3 268 105.8 270.6 105.8C273.7 105.8 275.9 104.9 278.1 102.8C281.2 99.6 281.8 96.4 280.8 88.5C280.4 85 280.3 81.2 280.5 77C280.8 69.9 281.2 63.1 281.3 62.7C281.6 61.5 282.1 61.2 284.2 61.1C286.5 61 287.7 60.7 289.1 60C294.8 57.1 296.2 49.5 291.8 45.3C290.1 43.7 288.3 43 285.5 42.9C283.9 42.9 283.2 42.7 282.9 42.3C282.4 41.7 282.3 41.5 282.6 36.9C283 29 283.2 27.6 284.3 22.8C285.2 18.4 285.6 15.8 285.5 14C285.2 9.8 282.5 6.4 278.6 5.2C277.7 5 275.1 4.8 274.3 5M92 5.4C87.4 6.3 84.4 9.6 83.5 14.4C83 17.3 82.8 17.4 80.8 15.1C78.8 12.7 76.5 11.7 73.5 11.8C70.2 12 67.7 13.5 65.6 16.4C64.3 18.4 63.8 18.4 62.7 16.5C60.8 13.2 58.1 11.7 54.5 11.8C51 12 48.2 13.7 46.3 17C45 19.1 44.6 19.1 43.6 17C41.7 13.4 38.9 11.7 35.1 11.8C31.8 12 29.3 13.5 27.2 16.4C25.9 18.4 25.4 18.4 24.3 16.5C23.1 14.4 21.7 13.1 19.8 12.4C14.5 10.4 8.6 13.5 7 19.3C6.6 20.7 6.6 24.8 7 28.4C7.3 30.4 7.3 31.5 7.4 34C7.4 37.4 7.4 37.7 6.7 51.5C5.9 67.7 5.8 68.2 4.8 74C3.6 81.6 3.7 83.8 5.6 86.4C6.6 87.8 8.1 88.9 9.8 89.4C10.8 89.7 10.8 89.7 21.9 89.7C34.4 89.7 33.5 89.8 35.4 88.9C37.6 87.8 39.2 86.1 40.3 83.4C41.2 81.1 41.2 80.6 40.9 76.6C40.2 69.6 40.2 68.9 41.1 52.6C41.9 35.6 42.1 34 42.8 30.5C43.8 25.5 44.7 24.6 45.4 28.2C45.6 29.9 45.7 30.8 45.8 33.9C45.8 37.3 45.8 37.8 45 52.5C44.2 68.8 44.1 69.5 42.7 76.5C42 80.4 41.9 80.9 42.4 82.7C43.3 86.3 45.2 88.4 48.2 89.4C49.1 89.7 49.1 89.7 60.3 89.7C71.3 89.7 71.3 89.7 72.2 89.5C75.4 88.6 77.9 86.1 78.8 82.7C79.3 81.2 79.3 78.7 79 73.9C78.7 68.5 78.7 67.6 79.5 51.8C80.4 33.9 80.5 33.3 81.8 27.6C82.6 23.8 83.1 22.8 83.7 24.2C84.5 26.1 84.5 30.6 83.5 47.5C83.4 49.4 83.3 51.9 83.2 53.1C83 57.8 82 76.4 81.8 78.4C81.5 82.9 81.3 84.6 80.1 89.8C78.6 96.8 79.1 100 82 103C87.3 108.1 96.4 105.4 98.5 98C99.2 95.8 99.2 93.4 98.5 88.1C98.1 85.1 98 81 98.2 77C98.6 68.5 98.9 63.1 99 62.6C99.4 61.6 99.8 61.3 101.7 61C104.3 60.6 106.1 59.8 107.8 58C112.8 52.8 110.3 44.3 103.3 43.1C103 43.1 102.4 43 102 42.9C100.9 42.7 100.3 42.2 100.1 41.2C100.1 40.7 100.4 34.1 100.7 30.9C100.9 28.2 101.2 26 101.9 23C103.2 17.2 103.4 14.8 103 12.5C101.9 7.6 97 4.4 92 5.4M153.3 5.9C149.9 6.4 146.7 8.8 145.2 11.8C144.7 12.9 144.4 13.8 143.9 16.1C142.7 21 142 22.5 139.6 24.6C137.1 26.7 135.1 27.7 131.1 28.6C125.8 29.8 124.6 30.2 122.8 31.4C118.5 34.2 116.7 39.8 118.6 44.4C119 45.4 119.7 46.5 120.8 47.6C122.4 49.4 122.3 49.7 119.6 50.2C116.4 50.9 113.9 52.5 112.2 55C109.3 59.5 110.5 65.4 114.7 68.3C116.2 69.2 117.7 69.7 120.1 69.9C123.4 70.2 123.4 70.4 120.9 72.1C118 74.2 116.6 76.4 116.2 79.6C116 80.7 116 83.9 116.2 87.5C116.3 89.5 116.3 91.6 116.3 94.2C116.2 98.1 116.3 99.1 116.7 100.3C117.6 103 119.5 104.8 122.3 105.5C123 105.7 123 105.7 144.1 105.8C168 105.9 166.5 105.8 171.8 106.8C178.4 107.9 181.2 107.8 184 106.4C187.6 104.5 189.7 101.1 189.7 97C189.8 93.6 188.4 90.9 185.7 89.1C182.9 87.2 180.2 87 173.4 88.2C167.4 89.2 166.8 89.2 148.8 89.2C135.3 89.2 135.2 89.1 134.8 88.9C133.9 88.5 133.8 87.9 134.1 85.4C135 79.1 134.8 77 133.1 74.5C132.1 73 130.8 72 128.3 71C126.7 70.4 126.5 70.3 126.5 70C126.5 69.1 130.3 68.4 135.5 68.2C143.3 67.9 143.4 67.9 142.7 72.1C141.8 77.1 141.9 79.2 142.8 81.4C144.1 84.5 147.1 86.7 150.6 87.2C153.5 87.6 157.5 85.9 159.5 83.4C161.9 80.6 162.3 78.2 162 71.2C161.8 68.1 162.1 68 167.7 68.2C171.1 68.3 172.5 68.5 175.5 69C181.3 70 183.5 70.1 185.9 69.4C192.3 67.6 195.5 60.2 192.2 54.7C190.6 52 188.4 50.7 184.7 50.1C182.1 49.8 182 49.5 184.2 47.6C184.9 47 185.7 46.2 186.1 45.8C189.6 41.6 189.4 35.4 185.7 31.8C183.7 29.9 182.2 29.3 176.4 28.2C172.4 27.4 170.3 26.4 168.1 24.3C165.9 22.2 165.3 20.8 164.8 16.6C164.4 13.4 164.1 12.5 163.4 11C161.6 7.4 157.3 5.3 153.3 5.9M310.6 9.2C302 10.3 298.2 20.7 304.2 26.4C306.9 28.9 310 29.4 316.6 28.4C319.2 28 320.5 27.9 320.8 28.3C321.6 29 320.8 30.4 318.4 32.9C315.5 35.7 313.8 36.7 308.8 38.2C303.8 39.8 302 40.7 300.2 42.6C295.8 47.3 296.3 54.2 301.3 58C303.2 59.4 303.2 59.8 301.1 61.1C299.6 62.1 298.8 62.7 298 63.7C294.4 68.2 295.2 74.7 299.8 77.8C302.6 79.6 305.3 79.8 312.6 78.5C315.8 78 317.4 77.8 319.6 77.7C323.1 77.6 323.4 78.1 322.9 82.3C322.7 84.3 322.5 85.8 321.8 88.8C320.3 95.7 320.2 98.3 321.6 101.2C325.2 108.3 335.4 108.5 339.8 101.4C341.7 98.4 342 95.7 341.1 88.7C340.6 84.5 340.5 80.5 340.8 79.1C341 78.5 341.5 78 342.1 77.8C343.4 77.5 347.9 77.8 352.6 78.6C359.7 79.8 362.3 79.6 365.2 77.7C370.7 74.1 371.6 66.6 367.1 62.4C365.9 61.3 365.3 60.9 362.7 60C362.1 59.7 361.6 59.3 361.6 59.1C361.6 58.7 361.9 58.4 363.2 57.4C364.7 56.3 365.6 55.4 366.4 54.2C369.1 50 368.6 44.6 365.2 41.3C363.6 39.8 362.4 39.2 356.7 37.4C352.8 36.2 350.4 34.5 347.9 31.4C346.6 29.7 346.3 28.8 346.9 28.2C347.3 27.8 348 27.8 350.7 28.2C356.9 29.2 359.9 29 362.6 27.4C370.1 22.8 369.2 11.9 361 9.6C358.9 8.9 356.5 9 351.1 9.8C345.8 10.7 340.9 10.9 335.4 10.5C334.7 10.5 333.5 10.5 332.5 10.6C329 10.9 323.7 10.6 319.1 9.8C315 9.2 312.3 9 310.6 9.2M24.9 27.4C24.1 28.1 23.3 32.1 22.8 38.1C22.6 41.6 22.6 43.2 22.9 43.6C23.6 44.9 25.5 44.7 26 43.2C26.3 42.1 26.5 32.3 26.2 30.3C25.9 28 25.5 27.1 24.9 27.4M63.3 27.4C62.5 28.1 61.7 32.1 61.2 38.2C61 41.7 61 43.1 61.3 43.5C61.9 44.9 63.9 44.7 64.4 43.2C64.8 42 64.9 32.1 64.6 29.9C64.3 28 63.8 27.1 63.3 27.4M152.5 36C152.3 36.1 151.7 36.5 151.3 36.9C149.3 38.6 148.8 39 147.3 40.1C145.7 41.3 141.4 44.3 139.4 45.5C137.3 46.9 136.1 47.6 133.8 48.7C130.6 50.3 130.2 50.8 132 51.3C133.8 51.9 148.5 52.1 151.6 51.6C153 51.3 154.3 51.4 155.6 51.7C157.2 52 169.8 51.9 172.7 51.5C174.5 51.3 175.7 50.8 175.7 50.4C175.7 50.1 175 49.6 173.5 49C170.3 47.7 168.6 46.7 164.2 43.7C159.9 40.8 157.8 39.2 155.7 37.3C154.1 35.8 153.4 35.6 152.5 36M332.6 42.6C332.4 42.6 331.5 43.4 330.6 44.4C328.1 47 326.7 48.1 322 51.9C317.8 55.3 316.3 56.3 313.9 57.7C311.8 58.9 311.4 59.4 312.1 60C313.6 61.3 325.9 62.1 328.9 61.2C329.3 61.1 330.1 60.9 330.6 60.7C332.2 60.2 334 60.3 336.2 61C337.8 61.5 338.3 61.6 341 61.6C349.2 61.6 354.6 60.8 354.6 59.6C354.6 59.3 353.9 58.8 352.5 58.1C349.6 56.7 347.9 55.5 344.3 52.4C339.7 48.4 337.5 46.4 335.1 43.7C334 42.5 333.4 42.2 332.6 42.6M22.9 59.6C22.3 59.8 21.9 60.3 21.8 60.9C21.4 62.2 21.3 71.1 21.6 72C22.3 73.5 23.8 73.1 24.2 71.3C24.5 70.1 25.1 64 25.1 61.9C25.1 60 24.2 59.1 22.9 59.6M61.3 59.6C60.7 59.8 60.3 60.3 60.2 60.9C59.8 62.2 59.7 71.1 60 72C60.5 73.1 61.7 73.2 62.3 72.3C63 71.1 63.8 61.6 63.3 60.4C62.9 59.7 62.1 59.4 61.3 59.6';
  const html = window.htm.bind(React.createElement);
  const { useState, useEffect, useLayoutEffect, useRef, useId } = React;
  const E = window.BiasEngine;

  /* 원화: 세로 4:5, 문틀 바깥은 잘라 냈다. 아래 값은 그림 안의 위치(0~1). */
  const ART = { src: 'assets/practice-room.jpg', ratio: 1600 / 1312, mirrorTop: 0.291, floor: 0.611, body: [0.452, 0.545], tape: [0.473, 0.877] };
  const APERTURE = 'M133 301.6A150 150 0 1 1 257 301.6L299 446H91Z';
  const CONTOUR = 'M75 450L103 358C112 328 98 299 79.7 280.3A163 163 0 1 1 310.3 280.3C292 299 278 328 287 358L315 450';
  const HOLE_ART = { x: -40, y: -162, w: 520 }; // 거울 속 하늘과 댄서는 위쪽 원에, 분홍 X는 아래쪽에 들어온다

  const Wordmark = ({ label }) => html`<svg className="wm" viewBox="0 0 378 112" role=${label ? 'img' : null} aria-label=${label || null} aria-hidden=${label ? null : true}><path fillRule="evenodd" d=${WORDMARK} /></svg>`;
  const Heart = () => html`<svg className="heart" viewBox="0 0 11 9" aria-hidden="true" shapeRendering="crispEdges"><path d="M2 0h2v1h1v1h1V1h1V0h2v1h1v1h1v2h-1v1H9v1H8v1H7v1H6v1H5V8H4V7H3V6H2V5H1V4H0V2h1V1h1z" /></svg>`;

  /** 움직임 줄이기를 켠 사람에게는 전환을 만들지 않는다 */
  const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ───────── 관계 기호: 색 말고 모양으로도 구별된다 ───────── */
  const SYM = {
    합: html`<g><circle cx="12.5" cy="16" r="7.5" /><circle cx="19.5" cy="16" r="7.5" /></g>`,
    충: html`<g><path d="M7 7L25 25M25 7L7 25" /></g>`,
    암합: html`<g><circle cx="7" cy="16" r="3.4" className="f" /><circle cx="25" cy="16" r="3.4" className="f" /><path d="M12.6 16h2.4M17 16h2.4" /></g>`,
    공망: html`<g><circle cx="16" cy="16" r="9.5" /></g>`,
    형: html`<g><path d="M6 23L12 9L16 23L20 9L26 23" /></g>`,
    파: html`<g><path d="M5 16h7M20 16h7M14 8l4 16" /></g>`,
    해: html`<g><path d="M6 12h15M11 20h15" /></g>`,
    십성: html`<g><path d="M9 16h14" strokeDasharray="1 5.6" /></g>`,
  };
  const Sym = ({ fam, size = 32 }) => html`<svg className="sym" width=${size} height=${size} viewBox="0 0 32 32" aria-hidden="true">${SYM[fam] || SYM.십성}</svg>`;
  const famOf = (item) => (item && item.basis.rel ? item.basis.rel.family : '십성');

  /** 하나만 고르는 글자 단추 묶음 */
  function Pick({ legend, name, opts, value, onChange, hide, cls }) {
    const id = useId();
    return html`<fieldset className=${'pick ' + (cls || '')}><legend className=${hide ? 'sr' : ''}>${legend}</legend>
      ${opts.map(([v, t]) => html`<label key=${v}><input type="radio" name=${id + name} value=${v} checked=${value === v} onChange=${() => onChange(v)} /><span>${t}</span></label>`)}
    </fieldset>`;
  }
  const Go = ({ d = '↘' }) => html`<svg className="go" viewBox="0 0 24 24" aria-hidden="true"><path d=${{ '↘': 'M6 6L18 18M18 7.5V18H7.5', '→': 'M4 12H20M13 5L20 12L13 19', '↓': 'M12 4V20M5 13L12 20L19 13', '↑': 'M12 20V4M5 11L12 4L19 11', '↗': 'M6 18L18 6M7.5 6H18V16.5' }[d]} /></svg>`;

  /* ───────── 열쇠구멍 ───────── */
  const LINE = 'b1 practice room. behind the mirror it is always late afternoon, the city hangs upside down, someone is still dancing';
  function Keyhole({ onOpen, noArt, onArtError }) {
    const id = 'kh' + useId().replace(/\W/g, ''), art = useRef(null);
    // 구멍에 눈을 댄 것처럼, 손가락이나 마우스를 따라 안쪽 풍경이 조금 움직인다
    useEffect(() => {
      if (still()) return undefined;
      let f = 0, tx = 0, ty = 0, x = 0, y = 0, t0 = 0, last = -1e9;
      const move = (e) => { last = performance.now(); tx = (0.5 - e.clientX / innerWidth) * 26; ty = (0.5 - e.clientY / innerHeight) * 14; };
      const tick = (t) => {
        t0 = t0 || t;
        if (t - last > 2600) { tx = Math.sin((t - t0) / 2600) * 9; ty = Math.sin((t - t0) / 3900) * 4; }
        x += (tx - x) * 0.045; y += (ty - y) * 0.045;
        if (art.current) art.current.setAttribute('transform', 'translate(' + x.toFixed(2) + ' ' + y.toFixed(2) + ')');
        f = requestAnimationFrame(tick);
      };
      f = requestAnimationFrame(tick);
      window.addEventListener('pointermove', move, { passive: true });
      return () => { cancelAnimationFrame(f); window.removeEventListener('pointermove', move); };
    }, []);
    return html`<button type="button" className="hole" onClick=${onOpen} aria-label="열쇠구멍으로 몰래 들여다보기">
      <svg viewBox="0 0 390 452" aria-hidden="true">
        <defs><clipPath id=${id + 'c'}><path d=${APERTURE} /></clipPath><path id=${id + 't'} d=${CONTOUR} /></defs>
        <g clipPath=${'url(#' + id + 'c)'}>
          <rect width="390" height="452" className="back" />
          ${noArt ? html`<${RoomDrawing} />` : html`<g ref=${art}><image className="art" href=${ART.src} x=${HOLE_ART.x} y=${HOLE_ART.y} width=${HOLE_ART.w} height=${HOLE_ART.w * ART.ratio} preserveAspectRatio="none" onError=${onArtError} /></g>`}
        </g>
        <text className="rim"><textPath href=${'#' + id + 't'} textLength="1108">${LINE}</textPath></text>
      </svg>
    </button>`;
  }
  /** 원화를 불러오지 못했을 때 같은 구멍 안에 그리는 장면 */
  const RoomDrawing = () => html`<g className="drawn"><rect x="-10" y="-10" width="420" height="300" className="sky" /><circle cx="95" cy="110" r="46" className="sun" /><path d="M0 250h390v220H0z" className="wood" /><path d="M195 236L-120 470M195 236L40 470M195 236L150 470M195 236L240 470M195 236L350 470M195 236L510 470" className="ln" /><path d="M60 0v250M150 0v250M240 0v250M330 0v250" className="ln" /><path d="M40 22h30v26h18V22h34v18h26V22h40v34h16V22h60v22h20V22h70v12h36V10H40z" className="ink" /><path d="M196 108a17 17 0 1 0 .1 0zM172 146l50-6 14 64-10 76h-14l-10-58-14 58h-14l4-78zM172 146l-52 12M222 142l42-54" className="ink st" /><path d="M160 368l70 40M230 368l-70 40" className="tape" /></g>`;

  /* ───────── 전환 ─────────
   * peek: 구멍이 0.55초 동안 커져 화면을 채우고, 다음 화면의 그림 자리로 들어간다.
   * tear: 문이 열릴 때 풍경이 0.2초 동안 가로로 찢어진다. */
  const rectOf = (el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
  const mix = (a, b, t) => a + (b - a) * t;
  function peek(next) {
    const svg = document.querySelector('.hole svg'), img = document.querySelector('.hole .art');
    if (!svg || !img || still()) return next();
    const W = innerWidth, H = innerHeight, k = rectOf(svg), s0 = Math.min(k.w / 390, k.h / 452);
    const ox = k.x + (k.w - 390 * s0) / 2, oy = k.y + (k.h - 452 * s0) / 2;
    const from = { x: ox + HOLE_ART.x * s0, y: oy + HOLE_ART.y * s0, w: HOLE_ART.w * s0 };
    // 거울이 화면에 차는 크기: 거울의 높이가 화면 높이를 덮는다
    const fullW = Math.max(H / (ART.floor - ART.mirrorTop) / ART.ratio, W * 1.05);
    const full = { x: W / 2 - ART.body[0] * fullW, y: -ART.mirrorTop * fullW * ART.ratio, w: fullW };
    if (full.x > 0) full.x = 0;
    if (full.x + full.w < W) full.x = W - full.w;
    const cx = ox + 195 * s0, cy = oy + 190 * s0, grow = (Math.hypot(W, H) / (120 * s0)) * 1.1;
    const o = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    o.setAttribute('class', 'fly'); o.setAttribute('viewBox', '0 0 ' + W + ' ' + H); o.setAttribute('aria-hidden', 'true');
    o.innerHTML = '<defs><clipPath id="flyc"><path/><rect width="0" height="0"/></clipPath></defs><g clip-path="url(#flyc)"><image preserveAspectRatio="none" href="' + ART.src + '"/></g>';
    document.body.appendChild(o);
    const path = o.querySelector('path'), rect = o.querySelector('rect'), im = o.querySelector('image');
    path.setAttribute('d', APERTURE);
    const put = (r) => { im.setAttribute('x', r.x); im.setAttribute('y', r.y); im.setAttribute('width', r.w); im.setAttribute('height', r.w * ART.ratio); };
    const run = (ms, fn, done) => { const t0 = performance.now(); (function f(t) { const p = Math.min(1, Math.max(0, (t - t0) / ms)); fn(p); if (p < 1) requestAnimationFrame(f); else done(); })(t0); };
    run(550, (p) => {
      const e = p * p * (3 - 2 * p), s = s0 * Math.pow(grow, p * p);
      path.setAttribute('transform', 'translate(' + mix(cx, W / 2, e) + ' ' + mix(cy, H / 2, e) + ') scale(' + s + ') translate(-195 -190)');
      put({ x: mix(from.x, full.x, e), y: mix(from.y, full.y, e), w: mix(from.w, full.w, e) });
    }, () => {
      next();
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const t = document.querySelector('[data-stage]'), a = document.querySelector('[data-stage] .art');
        if (!t || !a) return o.remove();
        const box = rectOf(t), to = rectOf(a);
        path.remove();
        run(420, (p) => {
          const e = 1 - Math.pow(1 - p, 3);
          rect.setAttribute('x', mix(0, box.x, e)); rect.setAttribute('y', mix(0, box.y, e)); rect.setAttribute('width', mix(W, box.w, e)); rect.setAttribute('height', mix(H, box.h, e));
          put({ x: mix(full.x, to.x, e), y: mix(full.y, to.y, e), w: mix(full.w, to.w, e) });
          if (p > 0.7) o.style.opacity = 1 - (p - 0.7) / 0.3;
        }, () => o.remove());
      }));
    });
  }
  function tear(next) {
    if (still()) return next();
    const o = document.createElement('div'), n = 11;
    o.className = 'tear'; o.setAttribute('aria-hidden', 'true');
    const cut = Array.from({ length: n }, (_, i) => (i ? (i + (Math.random() - 0.5) * 0.7) / n : 0)).concat(1);
    for (let i = 0; i < n; i++) {
      const d = document.createElement('i');
      d.style.clipPath = 'inset(' + cut[i] * 100 + '% 0 ' + (100 - cut[i + 1] * 100) + '% 0)';
      d.style.setProperty('--dx', (i % 2 ? -1 : 1) * (18 + Math.random() * 60) + 'vw');
      o.appendChild(d);
    }
    document.body.appendChild(o);
    next();
    setTimeout(() => o.remove(), 200);
  }

  window.BA = Object.assign(window.BA || {}, { html, ART, WORDMARK, APERTURE, HOLE_ART, Wordmark, Heart, Sym, SYM, famOf, Pick, Go, Keyhole, RoomDrawing, peek, tear, still, E });
})();
