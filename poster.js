/* 빠순사주 / BIAS ATLAS — 4:5 공유 포스터
 * 이용자가 고른 한 문장과 그래픽만 그린다. 생일, 이름, 명식, 설문 답, 번호는 이 함수에 넘기지도 않는다.
 */
(function () {
  'use strict';
  const { html, WORDMARK, APERTURE, HOLE_ART, ART, Pick } = window.BA;
  const { useState, useEffect } = React;
  const W = 1080, H = 1350;
  const TONE = { day: { bg: '#F8F7F2', ink: '#18171D', pink: '#FF007D' }, night: { bg: '#131217', ink: '#F1EFE8', pink: '#FF2E93' } };
  let art = null;
  const loadArt = () => art || (art = new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = ART.src; }));

  /** 어절 단위로 나누고, 줄 길이가 고르게 되는 너비를 찾는다 */
  function lines(c, text, max) {
    const words = text.split(' ');
    const fit = (w) => { const out = ['']; words.forEach((x) => { const t = out[out.length - 1] ? out[out.length - 1] + ' ' + x : x; if (c.measureText(t).width <= w || !out[out.length - 1]) out[out.length - 1] = t; else out.push(x); }); return out; };
    const n = fit(max).length;
    let lo = max * 0.4, hi = max;
    for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; const f = fit(m); if (f.length <= n && f.every((l) => c.measureText(l).width <= m)) hi = m; else lo = m; }
    return fit(hi);
  }
  async function draw(text, tone, scene) {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d'), t = TONE[tone], fam = scene ? '"BA Scene"' : '"BA Sans"';
    await Promise.all([document.fonts.load((scene ? '400' : '800') + ' 80px ' + fam, text), document.fonts.load('500 30px "BA Num"', 'abc')]).catch(() => {});
    const img = await loadArt();
    const paint = (withArt) => {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.fillStyle = t.bg; c.fillRect(0, 0, W, H);
      // 열쇠구멍: 오른쪽으로 크게, 종이 밖으로 조금 나간다
      c.save(); const s = 2.02; c.translate(330, 128); c.scale(s, s);
      const hole = new Path2D(APERTURE);
      c.clip(hole);
      if (withArt) c.drawImage(img, HOLE_ART.x, HOLE_ART.y, HOLE_ART.w, HOLE_ART.w * ART.ratio);
      else { const g = c.createLinearGradient(0, 0, 0, 452); g.addColorStop(0, '#B9BBDD'); g.addColorStop(0.45, '#F6B7C6'); g.addColorStop(0.64, '#E9C07A'); g.addColorStop(1, '#D9AE5E'); c.fillStyle = g; c.fillRect(0, 0, 390, 452); c.strokeStyle = t.pink; c.lineWidth = 9; c.beginPath(); c.moveTo(150, 366); c.lineTo(246, 406); c.moveTo(246, 366); c.lineTo(150, 406); c.stroke(); }
      c.restore();
      c.save(); c.translate(56, 62); c.scale(968 / 378, 968 / 378); c.fillStyle = t.pink; c.fill(new Path2D(WORDMARK), 'evenodd'); c.restore();
      c.fillStyle = t.ink; c.textBaseline = 'alphabetic';
      let size = scene ? 62 : 92, ls;
      for (;;) { c.font = (scene ? '400 ' : '800 ') + size + 'px ' + fam + ', sans-serif'; if ('letterSpacing' in c) c.letterSpacing = (scene ? -0.01 : -0.045) * size + 'px'; ls = lines(c, text, 940); if ((ls.length <= (scene ? 4 : 3) && ls.every((l) => c.measureText(l).width <= 960)) || size < 40) break; size -= 4; }
      const lh = size * (scene ? 1.5 : 1.16), y0 = H - 76 - lh * (ls.length - 1);
      // 글자가 그림 위에 놓이지 않도록 아래쪽 종이를 비운다
      const top = y0 - size * 1.16;
      c.fillStyle = t.bg; c.fillRect(0, top, W, H - top); c.fillStyle = t.ink;
      ls.forEach((l, i) => c.fillText(l, 60, y0 + i * lh));
    };
    paint(!!img);
    try { return await new Promise((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error('blob'))), 'image/png')); }
    catch (e) { // 원화를 읽을 수 없는 환경이면 그림 없이 다시 그린다
      const c2 = document.createElement('canvas'); c2.width = W; c2.height = H; cv.width = W; paint(false);
      return new Promise((ok) => cv.toBlob(ok, 'image/png'));
    }
  }

  function Poster({ choices }) {
    const dark = document.documentElement.dataset.theme === 'dark' || (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches);
    const [i, setI] = useState(0), [tone, setTone] = useState(dark ? 'night' : 'day'), [url, setUrl] = useState(''), [blob, setBlob] = useState(null), [msg, setMsg] = useState('');
    useEffect(() => {
      let on = true, u = '';
      draw(choices[i].text, tone, choices[i].scene).then((b) => { if (!on || !b) return; u = URL.createObjectURL(b); setBlob(b); setUrl(u); });
      return () => { on = false; if (u) setTimeout(() => URL.revokeObjectURL(u), 1000); };
    }, [i, tone, choices]);
    const say = { saved: '저장했어.', declined: '저장을 취소했어.', busy: '잠깐 뒤에 다시 눌러 줘.', requested: '저장을 요청했어. 안 되면 그림을 길게 눌러 저장해 줘.', blocked: '여기서는 바로 저장할 수 없어. 그림을 길게 눌러 저장해 줘.' };
    return html`<div className="poster">
      <div className="pv">${url ? html`<img src=${url} width="1080" height="1350" alt=${'포스터 미리보기: ' + choices[i].text} />` : html`<p role="status">그리는 중</p>`}</div>
      <div className="ctl">
        <fieldset className="lines"><legend>담을 문장</legend>${choices.map((x, k) => html`<label key=${k}><input type="radio" name="poster-line" checked=${k === i} onChange=${() => setI(k)} /><span className=${x.scene ? 'sc' : ''}>${x.text}</span></label>`)}</fieldset>
        <${Pick} legend="종이" name="tone" opts=${[['day', '낮'], ['night', '밤']]} value=${tone} onChange=${setTone} />
        <button type="button" className="pill" disabled=${!blob} onClick=${async () => setMsg(say[await window.BiasIO.saveFile('bias-atlas-poster.png', blob)])}>포스터 저장</button>
        <p className="fine" role="status">${msg || '고른 문장과 그림만 들어가. 생일, 이름, 명식, 설문 답은 넣지 않아.'}</p>
      </div>
    </div>`;
  }
  Object.assign(window.BA, { Poster, drawPoster: draw });
})();
