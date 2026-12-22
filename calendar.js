/* 빠순사주 / BIAS ATLAS — 만세력
 * 생년월일(양력·음력·윤달)과 시각, 출생 도시를 네 기둥으로 바꾼다. 순수 함수, 네트워크 없음.
 *
 * 기준 BA-CAL v1.0.0
 *  - 연주는 입춘, 월주는 12절이 드는 순간에 바뀐다. 절기는 태양 시황경으로 계산한 분 단위 시각.
 *  - 출생 시각은 그 도시의 당시 법정시(표준시 변경·서머타임 포함, 브라우저의 IANA 시간대 자료)로 읽는다.
 *  - 시주와 날짜 경계는 출생지 경도의 평균태양시로 보정한다(끌 수 있음). 균시차는 반영하지 않는다.
 *  - 일주는 자정에 바뀐다. 23시대는 그날의 일주를 두고 시간만 다음 날 자시로 세운다(야자시).
 *  - 시각을 모르면 시주를 비운다. 그날 절이 바뀌면 월주(입춘이면 연주도) 확정하지 않고 비운다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./calendar-data.js'));
  else root.BiasCalendar = factory(root.BiasCalendarData);
})(typeof self !== 'undefined' ? self : this, function (D) {
  'use strict';
  const VERSION = 'BA-CAL v1.0.0';
  const STEMS = '甲乙丙丁戊己庚辛壬癸', BRANCHES = '子丑寅卯辰巳午未申酉戌亥';
  const JIE_K = ['소한', '입춘', '경칩', '청명', '입하', '망종', '소서', '입추', '백로', '한로', '입동', '대설'];
  const GAP = 43829.0639;
  const jie = D.jie.split(',').map((d, i) => D.jieBase + Math.round(i * GAP) + +d);
  const lunar = D.lunar.split(' ').map((r) => r.split('.').map((x) => parseInt(x, 36)));
  const mod = (a, n) => ((a % n) + n) % n;
  const gz = (i) => STEMS[mod(i, 10)] + BRANCHES[mod(i, 12)];
  const dayNo = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / 864e5);
  const fromDayNo = (n) => { const t = new Date(n * 864e5); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }; };

  /* 도시: 이름, 시간대, 경도 */
  const CITIES = [
    ['서울', 'Asia/Seoul', 126.98], ['인천', 'Asia/Seoul', 126.71], ['수원', 'Asia/Seoul', 127.03], ['춘천', 'Asia/Seoul', 127.73], ['강릉', 'Asia/Seoul', 128.9],
    ['청주', 'Asia/Seoul', 127.49], ['대전', 'Asia/Seoul', 127.38], ['전주', 'Asia/Seoul', 127.15], ['광주', 'Asia/Seoul', 126.85], ['목포', 'Asia/Seoul', 126.39],
    ['대구', 'Asia/Seoul', 128.6], ['포항', 'Asia/Seoul', 129.37], ['울산', 'Asia/Seoul', 129.31], ['부산', 'Asia/Seoul', 129.08], ['창원', 'Asia/Seoul', 128.68], ['제주', 'Asia/Seoul', 126.53],
    ['도쿄', 'Asia/Tokyo', 139.69], ['오사카', 'Asia/Tokyo', 135.5], ['베이징', 'Asia/Shanghai', 116.41], ['상하이', 'Asia/Shanghai', 121.47], ['홍콩', 'Asia/Hong_Kong', 114.17], ['타이베이', 'Asia/Taipei', 121.56],
    ['방콕', 'Asia/Bangkok', 100.5], ['호찌민', 'Asia/Ho_Chi_Minh', 106.66], ['싱가포르', 'Asia/Singapore', 103.85], ['시드니', 'Australia/Sydney', 151.21], ['멜버른', 'Australia/Melbourne', 144.96],
    ['로스앤젤레스', 'America/Los_Angeles', -118.24], ['뉴욕', 'America/New_York', -74.01], ['시카고', 'America/Chicago', -87.63], ['토론토', 'America/Toronto', -79.38], ['밴쿠버', 'America/Vancouver', -123.12],
    ['런던', 'Europe/London', -0.13], ['파리', 'Europe/Paris', 2.35], ['베를린', 'Europe/Berlin', 13.4],
  ].map(([name, tz, lon]) => ({ name, tz, lon }));

  /* ───────── 시간대: 현지 시각 → UTC 분 ───────── */
  const fmts = {};
  function offsetAt(tz, utcMin) {
    const f = fmts[tz] || (fmts[tz] = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }));
    const p = {};
    f.formatToParts(new Date(utcMin * 6e4)).forEach((x) => (p[x.type] = +x.value));
    return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) / 6e4 - utcMin) * 60) / 60;
  }
  /** kind: ok | gap(서머타임으로 건너뛴 시각) | twice(두 번 있었던 시각 — 앞쪽을 쓴다) */
  function toUTC(tz, localMin) {
    const offs = Array.from(new Set([-1440, 0, 1440].map((d) => offsetAt(tz, localMin - 540 + d))));
    const hit = offs.filter((o) => Math.abs(offsetAt(tz, localMin - o) - o) < 1e-6).sort((a, b) => b - a);
    if (!hit.length) return { utc: localMin - Math.min.apply(null, offs), off: Math.min.apply(null, offs), kind: 'gap' };
    return { utc: localMin - hit[0], off: hit[0], kind: hit.length > 1 ? 'twice' : 'ok' };
  }

  /* ───────── 음력 ───────── */
  function lunarYear(y) {
    const r = lunar[y - D.y0];
    if (!r) return null;
    const [off, leap, bits] = r, months = [];
    let start = dayNo(y, 1, 1) + off, i = 0;
    for (let m = 1; m <= 12; m++) {
      [false, true].forEach((lp) => {
        if (lp && leap !== m) return;
        const len = (bits >> i) & 1 ? 30 : 29;
        months.push({ m, leap: lp, start, len }); start += len; i++;
      });
    }
    return { leap, months };
  }
  const leapMonthOf = (y) => (lunarYear(y) || {}).leap || 0;

  const err = (field, text) => ({ ok: false, field, text });
  /** 날짜를 양력으로 확정한다. kind: solar | lunar | leap */
  function resolveDate(o) {
    const y = +o.y, m = +o.m, d = +o.d;
    if (!o.y && !o.m && !o.d) return err('y', '생년월일을 넣어 줘.');
    if (!Number.isInteger(y) || y < 1000) return err('y', '태어난 해를 네 자리로 넣어 줘.');
    if (y < D.y0 || y > D.y1) return err('y', D.y0 + '년부터 ' + D.y1 + '년까지 계산할 수 있어.');
    if (!Number.isInteger(m) || m < 1 || m > 12) return err('m', '달은 1부터 12까지야.');
    if (!Number.isInteger(d) || d < 1) return err('d', '날짜를 넣어 줘.');
    if (o.kind === 'solar') {
      const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
      if (d > last) return err('d', y + '년 ' + m + '월은 ' + last + '일까지 있어.');
      return { ok: true, y, m, d, n: dayNo(y, m, d) };
    }
    const L = lunarYear(y);
    const mo = L.months.find((x) => x.m === m && x.leap === (o.kind === 'leap'));
    if (!mo) return err('m', L.leap ? '음력 ' + y + '년의 윤달은 윤' + L.leap + '월이야.' : '음력 ' + y + '년에는 윤달이 없어.');
    if (d > mo.len) return err('d', '음력 ' + y + '년 ' + (mo.leap ? '윤' : '') + m + '월은 ' + mo.len + '일까지 있어.');
    return Object.assign({ ok: true, n: mo.start + d - 1 }, fromDayNo(mo.start + d - 1));
  }

  /* ───────── 절기 → 연월 ───────── */
  /** utcMin 이 속한 절의 순번(1900년 소한 = 0) */
  function jieIndex(utcMin) {
    let lo = 0, hi = jie.length - 1;
    if (utcMin < jie[0]) return -1;
    while (lo < hi) { const c = (lo + hi + 1) >> 1; if (jie[c] <= utcMin) lo = c; else hi = c - 1; }
    return lo;
  }
  /** 소한(0)=丑월, 입춘(1)=寅월 … 연주는 입춘부터 새 해. */
  function yearMonth(k) {
    const y = D.y0 + Math.floor(k / 12), i = mod(k, 12);
    const sajuY = i === 0 ? y - 1 : y;
    const ys = mod(sajuY - 4, 60);
    const nth = i === 0 ? 11 : i - 1;                       // 寅월에서 센 순서
    const ms = mod((ys % 5) * 2 + 2 + nth, 10), mb = mod(2 + nth, 12); // 甲己년 丙寅두
    return { year: gz(ys), month: STEMS[ms] + BRANCHES[mb] };
  }
  const dayPillarIdx = (n) => mod(n + 2440588 + 49, 60); // 1970-01-01 = JDN 2440588

  const two = (n) => String(n).padStart(2, '0');
  const clock = (min) => two(Math.floor(mod(min, 1440) / 60)) + ':' + two(Math.floor(mod(min, 60)));

  /** input: {kind,y,m,d, time:'HH:MM'|null, city:도시이름, lmt:boolean}
   *  → {ok, cols:[년,월,일,시], notes:[], basis:{…}} 또는 {ok:false, field, text} */
  function toPillars(input) {
    const date = resolveDate(input);
    if (!date.ok) return date;
    const city = CITIES.find((c) => c.name === input.city);
    if (!city) return err('city', '태어난 도시를 골라 줘.');
    const notes = [];
    const lmtOn = input.lmt !== false;
    const basis = { version: VERSION, solar: date.y + '.' + two(date.m) + '.' + two(date.d), city: city.name, tz: city.tz, lmt: lmtOn };

    if (!input.time) {
      const a = toUTC(city.tz, date.n * 1440).utc, b = toUTC(city.tz, date.n * 1440 + 1439).utc;
      const ka = jieIndex(a), kb = jieIndex(b);
      if (ka < 0) return err('y', '1900년 소한 이후부터 계산할 수 있어.');
      const pa = yearMonth(ka), pb = yearMonth(kb);
      if (ka !== kb) {
        const at = jie[kb] + offsetAt(city.tz, jie[kb]);
        notes.push({ code: 'jie', text: '이날 ' + clock(at) + '에 ' + JIE_K[mod(kb, 12)] + '이 들어 ' + (pa.year !== pb.year ? '연주와 월주가' : '월주가') + ' 바뀌어. 시각을 모르면 확정할 수 없어서 비워 뒀어.' });
      }
      notes.push({ code: 'time', text: '태어난 시각을 몰라 시주를 비워 뒀어.' });
      return { ok: true, cols: [pa.year === pb.year ? pa.year : '', ka === kb ? pa.month : '', gz(dayPillarIdx(date.n)), ''], notes, basis };
    }

    const tm = /^(\d{1,2}):(\d{2})$/.exec(input.time);
    if (!tm || +tm[1] > 23 || +tm[2] > 59) return err('time', '시각은 00:00부터 23:59까지야.');
    const local = date.n * 1440 + +tm[1] * 60 + +tm[2];
    const u = toUTC(city.tz, local);
    if (u.kind === 'gap') return err('time', '이날 ' + city.name + '에서는 시계를 앞당겨서 ' + input.time + '이 없었어. 시각을 다시 확인해 줘.');
    if (u.kind === 'twice') notes.push({ code: 'twice', text: '이날 시계를 되돌려서 ' + input.time + '이 두 번 있었어. 앞의 시각으로 계산했어.' });
    const k = jieIndex(u.utc);
    if (k < 0) return err('y', '1900년 소한 이후부터 계산할 수 있어.');
    const ym = yearMonth(k);
    const hourOf = (min) => {
      const n = Math.floor(min / 1440), h = Math.floor(mod(min, 1440) / 60);
      const b = Math.floor(mod(h + 1, 24) / 2), di = dayPillarIdx(n);
      const base = h === 23 ? di + 1 : di;                  // 야자시: 시간만 다음 날 자시
      return { day: gz(di), hour: STEMS[mod((base % 5) * 2 + b, 10)] + BRANCHES[b], h, min };
    };
    const lmt = u.utc + city.lon * 4;
    const use = hourOf(lmtOn ? lmt : local), alt = hourOf(lmtOn ? local : lmt);
    basis.offset = u.off; basis.clock = clock(local); basis.lmtClock = clock(lmt); basis.jie = JIE_K[mod(k, 12)];
    if (use.day !== alt.day || use.hour !== alt.hour) notes.push({ code: 'lmt', text: '출생지 경도로 보정하면 ' + clock(lmt) + '이야. ' + (lmtOn ? '보정하지 않으면' : '보정하면') + (use.day !== alt.day ? ' 일주가 ' + alt.day + ',' : '') + ' 시주가 ' + alt.hour + '로 달라져.' });
    if (use.h === 23) notes.push({ code: 'zi', text: '밤 11시대라 일주는 그날 것을 두고 시주만 다음 날 자시로 세웠어. 다른 기준에서는 일주도 다음 날로 넘겨.' });
    const near = Math.min(u.utc - jie[k], jie[k + 1] - u.utc);
    if (near < 60) notes.push({ code: 'edge', text: '절기가 바뀌는 시각과 ' + Math.round(near) + '분 차이야. 태어난 시각이 조금만 달라도 월주가 바뀔 수 있어.' });
    return { ok: true, cols: [ym.year, ym.month, use.day, use.hour], notes, basis };
  }

  return { VERSION, CITIES, JIE_K, resolveDate, lunarYear, leapMonthOf, toUTC, jieIndex, jie, yearMonth, toPillars };
});
