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

CREATE TABLE IF NOT EXISTS answer_reviews (
 feedback_id INTEGER PRIMARY KEY REFERENCES feedback(id) ON DELETE CASCADE,
 verdict TEXT NOT NULL CHECK(verdict IN ('correct','partial','incorrect','uncertain')),
 reviewed TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
