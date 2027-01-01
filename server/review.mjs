export const verdicts = ["correct", "partial", "incorrect", "uncertain"];
export const reviewSQL =
  "INSERT INTO answer_reviews(feedback_id,verdict) SELECT id,? FROM feedback WHERE id=? AND question IS NOT NULL AND answer IS NOT NULL AND COALESCE((SELECT verdict FROM answer_reviews WHERE feedback_id=feedback.id),'pending')=? ON CONFLICT(feedback_id) DO UPDATE SET verdict=excluded.verdict, reviewed=CURRENT_TIMESTAMP";
export function summary(rows) {
  const counts = {};
  for (const row of rows) counts[row.signal] = Number(row.total);
  const sum = (...keys) => keys.reduce((n, k) => n + (counts[k] || 0), 0);
  const attempts = Object.values(counts).reduce((a, b) => a + b, 0);
  const generated = sum(
    "retrieved",
    "no-live-source",
    "warning",
    "document-cited",
  );
  const issues = sum(
    "warning",
    "document-unsupported",
    "verification",
    "unanswered",
  );
  const interruptions = sum(
    "quota",
    "session",
    "budget",
    "cooldown",
    "timeout",
    "unavailable",
    "rate-limit",
    "error",
  );
  const alerts = [];
  if (attempts >= 20) {
    if (issues / attempts >= 0.1)
      alerts.push(
        "At least 10% of attempts raised a content warning or lacked a verified answer. Review the checks and shared reports.",
      );
    if (interruptions / attempts >= 0.2)
      alerts.push(
        "Capacity or service issues affected at least 20% of attempts. Check the AI budget and provider availability.",
      );
  }
  return { counts, attempts, generated, issues, interruptions, alerts };
}
export const reviewForm = (id, previous) =>
  `<section class="sep"><h2>Answer assessment</h2><p class="muted sub">Check the submitted excerpts against authoritative documentation. Choose uncertain if redaction or missing context prevents a decision. This assessment is internal.</p><form class="filters" method="post" action="/feedback/${id}"><input type="hidden" name="prior" value="${previous}"><label>Assessment<select required name="verdict"><option value="">Select an assessment</option>${verdicts.map((v) => "<option " + (v === previous ? "selected" : "") + ">" + v + "</option>").join("")}</select></label><button>Save assessment</button></form></section>`;
