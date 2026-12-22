/* 빠순사주 / BIAS ATLAS — 파일 저장·복사 (index.html 과 admin.html 이 함께 씀)
 * 서버로 보내지 않는다. 사용자가 버튼을 눌렀을 때 기기에 저장하거나 클립보드에 복사할 뿐이다.
 */
window.BiasIO = (function () {
  'use strict';
  /** 'saved' | 'declined' | 'busy' | 'requested'(브라우저에 맡김, 성공 여부 모름) | 'blocked' */
  async function saveFile(filename, blob) {
    let ns = null;
    try {
      if (window.claude && typeof window.claude.use === 'function') ns = await Promise.race([window.claude.use('downloads'), new Promise((ok) => setTimeout(() => ok(null), 4000))]);
    } catch (e) { ns = null; }
    if (ns) {
      try { await ns.save({ filename, data: blob }); return 'saved'; }
      catch (e) {
        if (e && e.code === 'declined') return 'declined';
        if (e && e.code === 'rate_limited') return 'busy';
      }
    }
    try {
      const u = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = u; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 4000);
      return 'requested';
    } catch (e) { return 'blocked'; }
  }
  /** 복사에 성공하면 true. 막히면 field 의 글자를 선택해 직접 복사할 수 있게 한다. */
  async function copyText(text, field) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* 아래로 */ }
    if (!field) return false;
    field.focus(); field.select();
    try { return document.execCommand('copy'); } catch (e) { return false; }
  }
  const rand = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
  return { saveFile, copyText, rand };
})();
