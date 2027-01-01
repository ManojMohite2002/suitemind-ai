CREATE TABLE IF NOT EXISTS answer_reviews (
 feedback_id INTEGER PRIMARY KEY REFERENCES feedback(id) ON DELETE CASCADE,
 verdict TEXT NOT NULL CHECK(verdict IN ('correct','partial','incorrect','uncertain')),
 reviewed TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
