CREATE TABLE IF NOT EXISTS daily_metrics (
 day TEXT NOT NULL,
 metric TEXT NOT NULL CHECK(metric IN ('session','requests','use','outcome','topic')),
 label TEXT NOT NULL,
 total INTEGER NOT NULL CHECK(total >= 0),
 seconds INTEGER NOT NULL CHECK(seconds >= 0),
 PRIMARY KEY(day,metric,label)
) WITHOUT ROWID;
CREATE VIEW IF NOT EXISTS weekly_metrics AS SELECT date(day,'-6 days','weekday 1') AS week_start,metric,label,sum(total) AS total,sum(seconds) AS seconds FROM daily_metrics GROUP BY 1,2,3;
CREATE VIEW IF NOT EXISTS monthly_metrics AS SELECT substr(day,1,7) AS month,metric,label,sum(total) AS total,sum(seconds) AS seconds FROM daily_metrics GROUP BY 1,2,3;

CREATE TABLE IF NOT EXISTS daily_quality (
 day TEXT NOT NULL,
 signal TEXT NOT NULL,
 total INTEGER NOT NULL CHECK(total>=0),
 PRIMARY KEY(day,signal)
) WITHOUT ROWID;
