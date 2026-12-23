'use strict';
/* 빠순사주 / BIAS ATLAS — API와 정적 파일
 * 이용자의 생일·명식을 받는 경로는 없다. 요청 본문·주소·토큰을 로그에 남기지 않는다.
 */
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { open, tx } = require('./db.js');
const R = require('../reading.js'), F = require('../feedback.js'), St = require('../stats.js'), Cal = require('../calendar.js');

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const same = (a, b) => { const x = Buffer.from(sha(a)), y = Buffer.from(sha(b)); return crypto.timingSafeEqual(x, y); };
const rid = (n) => crypto.randomBytes(n).toString('base64url');
const RETAIN = 365;
class Fail extends Error { constructor(status, code, text) { super(text); this.status = status; this.code = code; } }
const norm = (name, team) => (name + '|' + team).normalize('NFKC').toLowerCase().replace(/[\s.·_-]+/g, '');

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
const PUBLIC = /^(?:[a-z0-9-]+\.(?:html|js|css)|(?:assets|vendor|fonts)\/[A-Za-z0-9._-]+\.(?:js|jpg|woff2|txt))$/;

function create(opt) {
  const db = open(opt.db || ':memory:');
  const now = opt.now || (() => new Date());
  const iso = () => now().toISOString();
  const ago = (days) => new Date(now().getTime() - days * 864e5).toISOString();
  const root = path.resolve(__dirname, '..');
  const q = (sql) => db.prepare(sql);
  const minPublic = () => +q("SELECT value FROM settings WHERE key = 'min_public'").get().value;

  /* ── 집계에 쓰는 행 ── */
  const siteRows = () => q(`SELECT r.id AS report_id, r.id AS case_id, 'site' AS source, 'fandom' AS scope, r.topic, r.rule_primary, r.rule_tags, r.interpretation_version,
      a.question_version, 'comparable' AS feedback_kind, '' AS qualitative_code, a.q1, a.q2, a.q2_shown, r.statement_id, 'aggregate' AS consent_scope, a.review_status, 'SITE-' || r.rowid AS evidence_ref, a.updated_at AS at
      FROM responses a JOIN reports r ON r.id = a.report_id WHERE r.closed_at IS NULL`).all();
  const legacyRows = () => q("SELECT *, 'claude_legacy' AS source, imported_at AS at FROM legacy_cases").all();
  const allRows = () => siteRows().concat(legacyRows());
  const exposed = () => q('SELECT count(*) AS n FROM reports WHERE exposed_at IS NOT NULL AND closed_at IS NULL AND interpretation_version = ?').get(R.VERSION).n;

  /** 설문 안내에 적은 보유 기간(1년)이 지난 응답과 풀이 키를 지운다 */
  let purged = '';
  function purge() {
    const d = iso().slice(0, 10);
    if (purged === d) return;
    purged = d;
    tx(db, () => { q('DELETE FROM responses WHERE consent_at < ?').run(ago(RETAIN)); q('DELETE FROM reports WHERE created_at < ? AND id NOT IN (SELECT report_id FROM responses)').run(ago(RETAIN)); });
  }

  /* ── 권한 ── */
  const bearer = (req) => (/^Bearer ([\w-]{16,200})$/.exec(req.headers.authorization || '') || [])[1] || '';
  function own(req, id) {
    const rep = q('SELECT * FROM reports WHERE id = ?').get(id), t = bearer(req);
    if (!rep || !t || !same(rep.token_hash, sha(t))) throw new Fail(403, 'forbidden', '이 응답을 바꿀 권한이 없어.');
    return rep;
  }
  function admin(req) {
    if (!opt.adminToken) throw new Fail(503, 'admin_off', '서버에 ADMIN_TOKEN이 설정되지 않아 관리자 기능이 꺼져 있습니다.');
    const t = bearer(req);
    if (!t || !same(t, opt.adminToken)) throw new Fail(401, 'unauthorized', '관리자 암호가 맞지 않습니다.');
  }

  /* ── 지나친 반복 막기 (메모리에만, 주소는 해시로) ── */
  const salt = rid(12), hits = new Map();
  function limit(req, name, max) {
    const k = sha(salt + name + (req.socket.remoteAddress || '')), t = Date.now(), h = hits.get(k);
    if (hits.size > 5000) hits.clear();
    if (!h || t - h.t > 6e5) return void hits.set(k, { t, n: 1 });
    if (++h.n > max) throw new Fail(429, 'too_many', '잠깐 사이에 요청이 너무 많았어. 몇 분 뒤에 다시 해 줘.');
  }

  /* ── 연예인 목록 ── */
  function checkIdol(b) {
    const s = (v) => String(v == null ? '' : v).normalize('NFC').replace(/\s+/g, ' ').trim();
    const name = s(b.name), team = s(b.team);
    const text = /^[\p{L}\p{N}\p{M} .·&'’!?*:()\-]+$/u;
    if (!name || name.length > 30 || !text.test(name)) throw new Fail(400, 'name', '활동명을 30자 안으로 적어 줘.');
    if (team.length > 40 || (team && !text.test(team))) throw new Fail(400, 'team', '팀 이름을 40자 안으로 적어 줘.');
    const dt = Cal.resolveDate({ kind: 'solar', y: b.y, m: b.m, d: b.d });
    if (!dt.ok) throw new Fail(400, 'date', dt.text);
    if (Date.UTC(dt.y, dt.m - 1, dt.d) > now().getTime()) throw new Fail(400, 'date', '아직 오지 않은 날짜야.');
    return { name, team, y: dt.y, m: dt.m, d: dt.d, norm: norm(name, team) };
  }
  function addIdol(b, status) {
    const v = checkIdol(b);
    const old = q('SELECT id, status FROM idols WHERE norm = ? AND y = ? AND m = ? AND d = ?').get(v.norm, v.y, v.m, v.d);
    if (old) return { id: old.id, status: old.status, existed: true };
    const id = rid(9);
    q('INSERT INTO idols (id, name, team, norm, y, m, d, status, created_at, reviewed_at) VALUES (?,?,?,?,?,?,?,?,?,?)').run(id, v.name, v.team, v.norm, v.y, v.m, v.d, status, iso(), status === 'approved' ? iso() : null);
    return { id, status, existed: false };
  }
  const KEY = /^[\w-]{16,64}$/;
  /** 같은 풀이(key)에서는 최애·차애를 한 번씩만 센다. 누가 골랐는지는 남기지 않는다. */
  function countPick(id, role, key) {
    const day = iso().slice(0, 10);
    tx(db, () => {
      q('DELETE FROM pick_seen WHERE day < ?').run(ago(2).slice(0, 10));
      if (q('INSERT OR IGNORE INTO pick_seen VALUES (?, ?)').run(sha(key + role), day).changes) q('INSERT INTO idol_picks VALUES (?, ?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1').run(id, role, day);
    });
  }
  function idolList() {
    const week = ago(6).slice(0, 10);
    return q(`SELECT i.id, i.name, i.team, i.y, i.m, i.d, coalesce(sum(CASE WHEN p.role = 'B' THEN p.n END), 0) AS n, coalesce(sum(CASE WHEN p.role = 'B' AND p.day >= ? THEN p.n END), 0) AS week
      FROM idols i LEFT JOIN idol_picks p ON p.idol_id = i.id WHERE i.status = 'approved' GROUP BY i.id ORDER BY i.name`).all(week).map((r) => ({ ...r }));
  }

  /* ── 경로 ── */
  const routes = [
    ['GET', /^\/api\/health$/, () => ({ ok: true, reading: R.VERSION, question: 'BA1' })],

    ['POST', /^\/api\/reports$/, (req, b) => {
      limit(req, 'report', 120);
      const ids = Array.isArray(b.statements) ? b.statements.slice(0, 3) : [];
      const st = ids.map(R.statement), codes = st.map((s) => s && s.code);
      if (b.interpretation_version !== R.VERSION) throw new Fail(409, 'version', '풀이 버전이 바뀌었어. 화면을 새로 열어 줘.');
      const main = st.find((s) => s && s.topic === 'retention');
      if (!main || st.some((s) => !s || !s.rule)) throw new Fail(400, 'statements', '풀이 번호를 확인할 수 없어.');
      if (b.statement_id != null && !codes.includes(b.statement_id)) throw new Fail(400, 'statement_id', '설문 문장이 이 풀이에 없어.');
      const id = 'R' + crypto.randomBytes(9).toString('hex'), token = rid(24);
      q('INSERT INTO reports (id, token_hash, created_at, interpretation_version, topic, rule_primary, rule_tags, statement_id) VALUES (?,?,?,?,?,?,?,?)').run(id, sha(token), iso(), R.VERSION, b.has_c ? 'contrast' : 'retention', main.rule, main.tags.join('|'), b.statement_id || null);
      return { id, token };
    }],
    ['POST', /^\/api\/reports\/(\w+)\/exposure$/, (req, b, id) => {
      own(req, id);
      q('UPDATE reports SET exposed_at = coalesce(exposed_at, ?) WHERE id = ?').run(iso(), id);
      return { ok: true };
    }],
    ['PUT', /^\/api\/reports\/(\w+)\/response$/, (req, b, id) => {
      const rep = own(req, id);
      if (rep.closed_at) throw new Fail(410, 'withdrawn', '이미 삭제한 응답이야. 이 풀이에는 다시 답을 받지 않아.');
      if (b.consent !== true) throw new Fail(400, 'consent', '통계 사용에 동의해야 보낼 수 있어.');
      if (b.question_version !== 'BA1') throw new Fail(409, 'question', '설문이 바뀌었어. 화면을 새로 열어 줘.');
      const q1 = b.q1 == null ? null : b.q1, q2 = b.q2 == null ? null : b.q2, shown = !!b.q2_shown && !!rep.statement_id;
      if (q1 !== null && !F.Q1.includes(q1)) throw new Fail(400, 'q1', '1번 답을 확인해 줘.');
      if (q2 !== null && (!F.Q2.includes(q2) || !shown)) throw new Fail(400, 'q2', '2번 답을 확인해 줘.');
      if (q1 === null && q2 === null) throw new Fail(400, 'empty', '하나 이상 골라 줘.');
      const t = iso();
      q(`INSERT INTO responses (report_id, question_version, q1, q2, q2_shown, consent_at, updated_at) VALUES (?, 'BA1', ?, ?, ?, ?, ?)
        ON CONFLICT(report_id) DO UPDATE SET q1 = excluded.q1, q2 = excluded.q2, q2_shown = excluded.q2_shown, updated_at = excluded.updated_at`).run(id, q1, q2, shown ? 1 : 0, t, t);
      q('UPDATE reports SET exposed_at = coalesce(exposed_at, ?) WHERE id = ?').run(t, id);
      return { ok: true };
    }],
    ['DELETE', /^\/api\/reports\/(\w+)\/response$/, (req, b, id) => {
      own(req, id);
      tx(db, () => {
        q('DELETE FROM responses WHERE report_id = ?').run(id);
        q('UPDATE reports SET closed_at = coalesce(closed_at, ?) WHERE id = ?').run(iso(), id);
        q('INSERT OR IGNORE INTO withdrawn VALUES (?, ?)').run(id, iso());
      });
      return { ok: true };
    }],
    ['GET', /^\/api\/stats$/, () => {
      const rows = allRows(), o = { rows, min: minPublic(), version: R.VERSION };
      return { site: St.publicSite(Object.assign({ exposed: exposed() }, o)), combined: St.publicCombined(o) };
    }],

    ['GET', /^\/api\/idols$/, () => ({ idols: idolList() })],
    ['POST', /^\/api\/idols$/, (req, b) => {
      limit(req, 'idol', 10);
      if (b.is_public !== true) throw new Fail(400, 'is_public', '공개 활동을 하는 사람의 공개된 생일인지 확인해 줘.');
      const r = addIdol(b, 'pending');
      if (r.status === 'excluded') return { id: null, status: 'pending' }; // 내린 이름이 다시 올라와도 그대로 둔다
      if (KEY.test(b.key || '')) countPick(r.id, b.role === 'C' ? 'C' : 'B', b.key);
      return { id: r.status === 'approved' ? r.id : null, status: r.status };
    }],
    ['POST', /^\/api\/idols\/([\w-]+)\/flag$/, (req, b, id) => {
      limit(req, 'flag', 5);
      if (!q("UPDATE idols SET flags = flags + 1 WHERE id = ? AND status = 'approved'").run(id).changes) throw new Fail(404, 'idol', '목록에 없는 이름이야.');
      return { ok: true };
    }],
    ['POST', /^\/api\/picks$/, (req, b) => {
      limit(req, 'pick', 120);
      const key = String(b.key || '');
      if (!KEY.test(key) || !['B', 'C'].includes(b.role)) throw new Fail(400, 'pick', '선택을 기록하지 못했어.');
      if (!q("SELECT 1 FROM idols WHERE id = ? AND status = 'approved'").get(String(b.id || ''))) throw new Fail(404, 'pick', '목록에 없는 이름이야.');
      countPick(b.id, b.role, key);
      return { ok: true };
    }],

    /* 관리자 */
    ['GET', /^\/api\/admin\/overview$/, (req) => {
      admin(req);
      const rows = allRows();
      return { min_public: minPublic(), version: R.VERSION, exposed: exposed(), withdrawn: q('SELECT count(*) AS n FROM withdrawn').get().n, rows: rows.map((r) => ({ ...r, evidence_ref: r.source === 'site' ? '' : r.evidence_ref })), idols: q('SELECT i.id, i.name, i.team, i.y, i.m, i.d, i.status, i.flags, i.created_at, coalesce(sum(p.n), 0) AS n FROM idols i LEFT JOIN idol_picks p ON p.idol_id = i.id GROUP BY i.id ORDER BY i.status = \'pending\' DESC, i.flags DESC, i.created_at DESC').all(), imports: q('SELECT * FROM import_log ORDER BY id DESC LIMIT 10').all() };
    }],
    ['POST', /^\/api\/admin\/import$/, (req, b) => {
      admin(req);
      const gone = new Set(q('SELECT report_id FROM withdrawn').all().map((r) => r.report_id));
      const p = F.plan(String(b.csv || ''), legacyRows(), gone);
      if (p.fatal || !b.commit) return { plan: p, committed: false };
      tx(db, () => {
        const cols = F.HEADER.filter((h) => h !== 'source');
        const ins = q(`INSERT INTO legacy_cases (${cols.join(',')}, imported_at) VALUES (${cols.map(() => '?').join(',')}, ?)`);
        p.add.forEach((r) => ins.run(...cols.map((c) => (c === 'review_status' ? 'pending' : r[c])), iso()));
        p.withdraw.forEach((w) => { q('DELETE FROM legacy_cases WHERE report_id = ?').run(w.id); q('INSERT OR IGNORE INTO withdrawn VALUES (?, ?)').run(w.id, iso()); });
        q('INSERT INTO import_log (at, read_n, added, duplicate, held, excluded, withdrawn) VALUES (?,?,?,?,?,?,?)').run(iso(), p.read, p.add.length, p.duplicate.length, p.held.length, p.excluded.length, p.withdraw.length);
      });
      return { plan: p, committed: true };
    }],
    ['PATCH', /^\/api\/admin\/rows\/([A-Za-z0-9-]+)$/, (req, b, id) => {
      admin(req);
      if (!Object.keys(F.L.review_status).includes(b.review_status)) throw new Fail(400, 'status', '상태 코드를 확인하세요.');
      let n = q('UPDATE legacy_cases SET review_status = ?, reviewed_at = ? WHERE report_id = ?').run(b.review_status, iso(), id).changes;
      if (!n && b.review_status !== 'pending') n = q('UPDATE responses SET review_status = ? WHERE report_id = ?').run(b.review_status, id).changes;
      if (!n) throw new Fail(404, 'row', '바꿀 수 있는 자료가 없습니다.');
      return { ok: true };
    }],
    ['PUT', /^\/api\/admin\/settings$/, (req, b) => {
      admin(req);
      const n = Number(b.min_public);
      if (!Number.isInteger(n) || n < 5 || n > 10000) throw new Fail(400, 'min_public', '공개 최소 건수는 5부터 10000 사이의 정수입니다.');
      q("UPDATE settings SET value = ? WHERE key = 'min_public'").run(String(n));
      return { ok: true };
    }],
    ['POST', /^\/api\/admin\/idols$/, (req, b) => { admin(req); return addIdol(b, 'approved'); }],
    ['PATCH', /^\/api\/admin\/idols\/([\w-]+)$/, (req, b, id) => {
      admin(req);
      if (!['pending', 'approved', 'excluded'].includes(b.status)) throw new Fail(400, 'status', '상태 코드를 확인하세요.');
      if (!q('UPDATE idols SET status = ?, reviewed_at = ?, flags = 0 WHERE id = ?').run(b.status, iso(), id).changes) throw new Fail(404, 'idol', '없는 항목입니다.');
      return { ok: true };
    }],
  ];

  function body(req) {
    return new Promise((ok, no) => {
      const parts = []; let n = 0;
      req.on('data', (c) => { n += c.length; if (n > 2e6) { no(new Fail(413, 'size', '보낸 내용이 너무 커.')); req.destroy(); } else parts.push(c); });
      req.on('end', () => {
        if (!n) return ok({});
        try { const v = JSON.parse(Buffer.concat(parts).toString('utf8')); ok(v && typeof v === 'object' && !Array.isArray(v) ? v : {}); } catch (e) { no(new Fail(400, 'json', '보낸 내용을 읽지 못했어.')); }
      });
      req.on('error', no);
    });
  }
  const HEAD = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors 'self'; base-uri 'none'; form-action 'none'" };
  const send = (res, status, obj) => { res.writeHead(status, Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, HEAD)); res.end(JSON.stringify(obj)); };

  async function handle(req, res) {
    const url = new URL(req.url, 'http://x').pathname;
    if (url.startsWith('/api/')) {
      purge();
      const hit = routes.map((r) => [r, r[1].exec(url)]).find(([r, m]) => m && r[0] === req.method);
      if (!hit) throw new Fail(404, 'not_found', '없는 주소야.');
      const b = req.method === 'GET' ? {} : await body(req);
      return send(res, 200, await hit[0][2](req, b, hit[1][1]));
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new Fail(405, 'method', '쓸 수 없는 방식이야.');
    const rel = url === '/' ? 'index.html' : url === '/admin' ? 'admin.html' : url.slice(1);
    if (rel === 'config.js') { res.writeHead(200, Object.assign({ 'Content-Type': TYPES['.js'], 'Cache-Control': 'no-store' }, HEAD)); return res.end("window.BA_CONFIG = { api: '/api' };\n"); }
    const file = path.join(root, rel);
    if (!PUBLIC.test(rel) || !fs.existsSync(file)) throw new Fail(404, 'not_found', '없는 주소야.');
    res.writeHead(200, Object.assign({ 'Content-Type': TYPES[path.extname(rel)] || 'application/octet-stream', 'Cache-Control': /woff2|jpg/.test(rel) ? 'public, max-age=604800' : 'no-cache' }, HEAD));
    fs.createReadStream(file).pipe(res);
  }
  const server = http.createServer((req, res) => handle(req, res).catch((e) => {
    if (res.headersSent) return res.destroy();
    if (e instanceof Fail) return send(res, e.status, { error: e.code, message: e.message });
    console.error('server error:', e.message); // 본문이나 주소는 적지 않는다
    send(res, 500, { error: 'server', message: '서버에 문제가 생겼어. 잠시 뒤 다시 해 줘.' });
  }));
  return { server, db, close: () => new Promise((ok) => server.close(() => { db.close(); ok(); })) };
}
module.exports = { create };
