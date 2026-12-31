CREATE TABLE IF NOT EXISTS feedback (
 id INTEGER PRIMARY KEY,
 receipt TEXT NOT NULL UNIQUE,
 created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','reviewing','resolved','closed')),
 feature TEXT NOT NULL,
 rating TEXT NOT NULL,
 category TEXT NOT NULL,
 comment TEXT NOT NULL,
 question TEXT,
 answer TEXT,
 CHECK((question IS NULL) = (answer IS NULL))
);
CREATE INDEX IF NOT EXISTS feedback_age ON feedback(created);
