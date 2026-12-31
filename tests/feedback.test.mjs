import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { feedback, expireFeedback } from "../server/feedback.mjs";
import { validateFeedback } from "../src/feedbackRules.mjs";
const sample = {
  category: "General",
  feature: "Chat",
  comment: "",
  share: false,
  rating: "helpful",
};
test("only explicit chat excerpts accepted", () => {
  const context = { ...sample, question: "test", answer: "example" };
  assert.equal(validateFeedback(sample), 0);
  assert.equal(validateFeedback(context), 400);
  assert.equal(validateFeedback({ ...context, share: true }), 0);
  assert.equal(
    validateFeedback({ ...context, feature: "Documents", share: true }),
    400,
  );
  assert.equal(validateFeedback({ ...sample, category: "Bug" }), 400);
  assert.equal(
    validateFeedback({ ...sample, comment: "demo@example.org" }),
    422,
  );
  assert.equal(validateFeedback({ ...sample, comment: "a".repeat(1001) }), 400);
  assert.equal(validateFeedback({ ...sample, status: "resolved" }), 400);
});
function setup() {
  const db = new DatabaseSync(":memory:");
  db.exec(
    fs.readFileSync(
      new URL("../analytics/feedback.sql", import.meta.url),
      "utf8",
    ),
  );
  const env = {
    FEEDBACK_LIMIT: { limit: () => ({ success: true }) },
    FEEDBACK: {
      prepare: (s) => ({
        bind: (...a) => ({
          run: () => ({ meta: db.prepare(s).run(...a) }),
          first: () => db.prepare(s).get(...a),
        }),
      }),
    },
  };
  const secret = "fb_" + crypto.randomUUID();
  const send = (action, data, key = secret, origin = "https://app.test") => {
    const body = JSON.stringify({ key, action, data });
    return feedback(
      new Request("https://app.test/api/feedback", {
        method: "POST",
        headers: {
          origin,
          "content-type": "application/json",
          "content-length": String(body.length),
        },
        body,
      }),
      env,
    );
  };
  return { db, env, send, secret };
}
test("receipt lifecycle, duplicate submissions and minimal disclosure", async () => {
  const { db, send, secret } = setup();
  assert.equal((await send("submit", sample)).status, 201);
  assert.equal((await send("submit", sample)).status, 409);
  const row = db.prepare("SELECT * FROM feedback").get();
  assert.equal(row.question, null);
  assert.notEqual(row.receipt, secret);
  assert.equal(
    (await send("delete", undefined, "fb_" + crypto.randomUUID())).status,
    404,
  );
  db.exec("UPDATE feedback SET status='reviewing'");
  assert.deepEqual(await (await send("status")).json(), {
    status: "reviewing",
  });
  assert.equal((await send("delete")).status, 204);
  assert.equal((await send("status")).status, 404);
  db.close();
});
test("reject untrusted origins and rate limit", async () => {
  const { send, env, db } = setup();
  assert.equal(
    (await send("submit", sample, undefined, "https://else.test")).status,
    403,
  );
  env.FEEDBACK_LIMIT.limit = () => ({ success: false });
  assert.equal((await send("submit", sample)).status, 429);
  db.close();
});
test("expire older feedback only", async () => {
  const { db, send } = setup();
  await send("submit", sample);
  assert.equal(db.prepare(expireFeedback).run().changes, 0);
  db.exec("UPDATE feedback SET created=datetime('now','-91 days')");
  assert.equal(db.prepare(expireFeedback).run().changes, 1);
  db.close();
});
