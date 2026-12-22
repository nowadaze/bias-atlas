/* calendar-data.js 생성기.  사용: NODE_PATH=<패키지 폴더> node tools/build-calendar.js
 * 필요 패키지: astronomy-engine (절기 시각), korean-lunar-calendar (KASI 음력 자료)
 * 결과 파일은 저장소에 들어 있으므로 평소에는 실행할 필요가 없다.
 */
const fs = require('fs'), path = require('path');
const A = require('astronomy-engine');
const K = require('korean-lunar-calendar');
const ver = (n) => JSON.parse(fs.readFileSync(path.join(process.env.NODE_PATH, n, 'package.json'), 'utf8')).version;
const Y0 = 1900, Y1 = 2049;

// 12절(節): 소한 285° … 대설 255°. 각 해의 소한부터 순서대로, UTC 분 단위
const mins = [];
for (let y = Y0; y <= Y1 + 1; y++) {
  for (let i = 0; i < 12; i++) {
    const lon = (285 + 30 * i) % 360;
    const start = new Date(Date.UTC(y, i, 1) - 3 * 864e5);
    const t = A.SearchSunLongitude(lon, start, 20);
    mins.push(Math.round(t.date.getTime() / 6e4));
  }
}
// 평균 간격(43829분)과의 차이만 적는다
const base = mins[0];
const jie = mins.map((m, i) => m - base - Math.round(i * 43829.0639)).join(',');

// 음력: 해마다 [설날의 1월 1일부터 일수, 윤달(0=없음), 큰달 비트]
const lun = [];
const cal = new K();
const day = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / 864e5);
for (let y = Y0; y <= Y1; y++) {
  const at = (m, leap) => {
    if (!cal.setLunarDate(y, m, 1, leap)) return null;
    const s = cal.getSolarCalendar(), l = cal.getLunarCalendar();
    if (!!l.intercalation !== !!leap) return null;
    return day(s.year, s.month, s.day);
  };
  let leapM = 0; const starts = [];
  for (let m = 1; m <= 12; m++) {
    starts.push(at(m, false));
    const lp = at(m, true);
    if (lp != null) { leapM = m; starts.push(lp); }
  }
  // 마지막 달 길이: 30일이 유효한지로 확인
  const last30 = cal.setLunarDate(y, 12, 30, false);
  let bits = 0;
  starts.forEach((s, i) => { const len = i + 1 < starts.length ? starts[i + 1] - s : last30 ? 30 : 29; if (len !== 29 && len !== 30) throw new Error(y + ' 달 길이 ' + len); if (len === 30) bits |= 1 << i; });
  lun.push([starts[0] - day(y, 1, 1), leapM, bits].map((n) => n.toString(36)).join('.'));
}
fs.writeFileSync(path.join(__dirname, '../calendar-data.js'), `/* 자동 생성: tools/build-calendar.js  — 직접 고치지 않는다.
 * jie: 12절 시각(UTC 분). astronomy-engine ${ver('astronomy-engine')} 의 태양 시황경 계산.
 * lunar: ${Y0}–${Y1}년 음력 달력. korean-lunar-calendar ${ver('korean-lunar-calendar')} (한국천문연구원 자료 기반).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BiasCalendarData = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  return { y0: ${Y0}, y1: ${Y1}, jieBase: ${base}, jie: '${jie}', lunar: '${lun.join(' ')}' };
});
`);
console.log('jie', mins.length, 'lunar years', lun.length, 'bytes', fs.statSync(path.join(__dirname, '../calendar-data.js')).size);
