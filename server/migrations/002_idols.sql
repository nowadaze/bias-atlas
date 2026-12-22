-- 공개 활동을 하는 연예인의 이름과 공개된 생일. 태어난 시각과 장소는 받지 않는다.
-- 운영자가 승인한 것만 목록과 순위에 나온다.
CREATE TABLE idols (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  team TEXT NOT NULL DEFAULT '',
  norm TEXT NOT NULL,
  y INTEGER NOT NULL, m INTEGER NOT NULL, d INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','excluded')),
  created_at TEXT NOT NULL,
  reviewed_at TEXT,
  flags INTEGER NOT NULL DEFAULT 0,
  UNIQUE (norm, y, m, d)
) STRICT;

-- 하루 단위 합계만 남긴다. 누가 골랐는지, 어떤 풀이였는지는 저장하지 않는다.
CREATE TABLE idol_picks (
  idol_id TEXT NOT NULL REFERENCES idols(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('B','C')),
  day TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (idol_id, role, day)
) STRICT;
-- 같은 풀이에서 두 번 세지 않기 위한 임시 해시. 이틀 뒤 지운다.
CREATE TABLE pick_seen (hash TEXT PRIMARY KEY, day TEXT NOT NULL) STRICT;
