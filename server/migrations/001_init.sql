-- 이용자의 생일·이름·명식은 어느 표에도 없다.
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
INSERT INTO settings VALUES ('min_public', '20');

-- 풀이 한 건. id 는 서버가 만든 무작위 값, 토큰은 해시만 남긴다.
CREATE TABLE reports (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  interpretation_version TEXT NOT NULL,
  topic TEXT NOT NULL,
  rule_primary TEXT NOT NULL,
  rule_tags TEXT NOT NULL DEFAULT '',
  statement_id TEXT,
  exposed_at TEXT,
  closed_at TEXT
) STRICT;

CREATE TABLE responses (
  report_id TEXT PRIMARY KEY REFERENCES reports(id) ON DELETE CASCADE,
  question_version TEXT NOT NULL CHECK (question_version = 'BA1'),
  q1 TEXT CHECK (q1 IN ('1','2','3','4','5','unsure')),
  q2 TEXT CHECK (q2 IN ('yes','partial','no','unsure')),
  q2_shown INTEGER NOT NULL DEFAULT 0,
  consent_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  review_status TEXT NOT NULL DEFAULT 'approved' CHECK (review_status IN ('approved','excluded')),
  CHECK (q1 IS NOT NULL OR q2 IS NOT NULL)
) STRICT;

-- 과거 상담 자료. 승인 전에는 어떤 집계에도 들어가지 않는다.
CREATE TABLE legacy_cases (
  report_id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL,
  scope TEXT NOT NULL,
  topic TEXT NOT NULL,
  rule_primary TEXT NOT NULL,
  rule_tags TEXT NOT NULL DEFAULT '',
  interpretation_version TEXT NOT NULL,
  question_version TEXT NOT NULL,
  feedback_kind TEXT NOT NULL,
  qualitative_code TEXT NOT NULL DEFAULT '',
  q1 TEXT NOT NULL DEFAULT '',
  q2 TEXT NOT NULL DEFAULT '',
  statement_id TEXT NOT NULL DEFAULT '',
  consent_scope TEXT NOT NULL CHECK (consent_scope IN ('aggregate','internal')),
  review_status TEXT NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending','approved','excluded')),
  evidence_ref TEXT NOT NULL,
  imported_at TEXT NOT NULL,
  reviewed_at TEXT
) STRICT;

-- 철회한 리포트 번호. 같은 번호가 다시 들어와도 받지 않는다.
CREATE TABLE withdrawn (report_id TEXT PRIMARY KEY, at TEXT NOT NULL) STRICT;
CREATE TABLE import_log (id INTEGER PRIMARY KEY, at TEXT NOT NULL, read_n INTEGER NOT NULL, added INTEGER NOT NULL, duplicate INTEGER NOT NULL, held INTEGER NOT NULL, excluded INTEGER NOT NULL, withdrawn INTEGER NOT NULL) STRICT;
