import { dimensions } from "../src/metrics.mjs";
export const writeSQL =
  "INSERT INTO daily_metrics(day,metric,label,total,seconds) VALUES(date('now'),?,?,1,?) ON CONFLICT(day,metric,label) DO UPDATE SET total=total+1, seconds=seconds+excluded.seconds";
export const expireSQL =
  "DELETE FROM daily_metrics WHERE day < date('now','-89 days')";
export async function collect(req, env) {
  const fail = (status) =>
    new Response(null, { status, headers: { "Cache-Control": "no-store" } });
  if (req.method !== "POST") return fail(405);
  if (
    ![new URL(req.url).origin, "https://manojmohite2002.github.io"].includes(
      req.headers.get("origin"),
    )
  )
    return fail(403);
  if (req.headers.get("content-type") !== "application/json") return fail(415);
  const length = Number(req.headers.get("content-length"));
  if (!length || length > 256) return fail(413);
  let e;
  try {
    e = await req.json();
  } catch {
    return fail(400);
  }
  const rows = dimensions(e);
  if (!rows) return fail(400);
  try {
    await env.ANALYTICS.batch(
      rows.map(([metric, label]) =>
        metric === "signal"
          ? env.ANALYTICS.prepare(
              "INSERT INTO daily_quality(day,signal,total) VALUES(date('now'),?,1) ON CONFLICT(day,signal) DO UPDATE SET total=total+1",
            ).bind(label)
          : env.ANALYTICS.prepare(writeSQL).bind(
              metric,
              label,
              metric === "outcome" ? e.seconds : 0,
            ),
      ),
    );
    return fail(204);
  } catch {
    return fail(503);
  }
}
