CREATE TABLE IF NOT EXISTS logisearch_quota (
  day TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('generate','search','image')),
  calls INTEGER NOT NULL CHECK(calls >= 0),
  PRIMARY KEY(day,kind)
);
