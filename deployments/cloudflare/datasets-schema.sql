CREATE TABLE IF NOT EXISTS logisearch_datasets_quota (day TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind='datasets'), calls INTEGER NOT NULL CHECK(calls BETWEEN 0 AND 12), PRIMARY KEY(day,kind));
