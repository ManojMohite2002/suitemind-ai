import { validateFeedback } from "../src/feedbackRules.mjs";
export const expireFeedback =
  "DELETE FROM feedback WHERE created < datetime('now','-90 days')";
async function digest(key) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(key),
  );
  return Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
export async function feedback(req, env) {
  const reply = (status, value = null) =>
    new Response(value ? JSON.stringify(value) : null, {
      status,
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "application/json",
        "X-Content-Type-Options": "nosniff",
        ...(status === 429 ? { "Retry-After": "60" } : {}),
      },
    });
  if (req.method !== "POST") return reply(405);
  if (
    ![new URL(req.url).origin, "https://manojmohite2002.github.io"].includes(
      req.headers.get("origin"),
    )
  )
    return reply(403);
  if (req.headers.get("content-type") !== "application/json") return reply(415);
  const n = Number(req.headers.get("content-length"));
  if (!n || n > 30000) return reply(413);
  try {
    if (
      !(
        await env.FEEDBACK_LIMIT.limit({
          key: req.headers.get("cf-connecting-ip") || "unknown",
        })
      ).success
    )
      return reply(429);
    const body = await req.json().catch(() => null);
    if (
      !body ||
      typeof body.key !== "string" ||
      !/^fb_[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
        body.key,
      )
    )
      return reply(400);
    const { action, key, data } = body;
    const hash = await digest(key);
    const db = env.FEEDBACK;
    if (action === "submit" && Object.keys(body).length === 3) {
      const invalid = validateFeedback(data);
      if (invalid) return reply(invalid);
      const { feature, rating, category, comment, share, question, answer } =
        data;
      const r = await db
        .prepare(
          "INSERT INTO feedback(receipt,feature,rating,category,comment,question,answer) VALUES(?,?,?,?,?,?,?) ON CONFLICT(receipt) DO NOTHING",
        )
        .bind(
          hash,
          feature,
          rating,
          category,
          comment.trim(),
          share ? question : null,
          share ? answer : null,
        )
        .run();
      return reply(r.meta.changes ? 201 : 409);
    }
    if (Object.keys(body).length !== 2) return reply(400);
    if (action === "status") {
      const row = await db
        .prepare("SELECT status FROM feedback WHERE receipt=?")
        .bind(hash)
        .first();
      return row ? reply(200, { status: row.status }) : reply(404);
    }
    if (action === "delete") {
      const r = await db
        .prepare("DELETE FROM feedback WHERE receipt=?")
        .bind(hash)
        .run();
      return reply(r.meta.changes ? 204 : 404);
    }
    return reply(400);
  } catch {
    return reply(503);
  }
}
