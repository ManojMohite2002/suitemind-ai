import test from "node:test";
import assert from "node:assert/strict";
import { update, guarded, estimate, SuiteBudget } from "../server/budget.mjs";
import { service } from "../server/handler.mjs";
const req = { messages: [{ role: "user", content: "test" }], max_tokens: 300 };
const cost = estimate(req);
function fake(limit, run) {
  let data,
    queue = Promise.resolve();
  const obj = new SuiteBudget(
    {
      storage: { get: () => data, put: (_, d) => (data = d) },
      blockConcurrencyWhile: (f) => (queue = queue.then(f)),
    },
    { DAILY_BUDGET: limit },
  );
  return {
    LIMIT: { limit: () => ({ success: true }) },
    AI: { run },
    BUDGET: {
      idFromName: (x) => x,
      get: () => ({ fetch: (u, i) => obj.fetch(new Request(u, i)) }),
    },
    data: () => data,
  };
}
test("simultaneous calls cannot overspend reservations", async () => {
  let calls = 0;
  const env = fake(cost * 2, () => {
    calls++;
    return { response: "ok" };
  });
  const results = await Promise.allSettled(
    Array.from({ length: 8 }, () => guarded(env, {})("m", req)),
  );
  assert.equal(calls, 2);
  assert.equal(results.filter((x) => x.status === "rejected").length, 6);
  assert.equal(env.data().used, 2 * cost);
  assert.ok(!JSON.stringify(env.data()).includes("test"));
});
test("reconcile provider counts when available", async () => {
  const env = fake(cost, () => ({
    usage: { prompt_tokens: 100, completion_tokens: 10 },
  }));
  await guarded(env, {})("m", req);
  assert.equal(env.data().used, 5);
});
test("quota shared until rollover and late responses ignored", async () => {
  let calls = 0;
  const env = fake(8000, () => {
    calls++;
    throw Error("3036 quota");
  });
  for (let i = 0; i < 2; i++) await assert.rejects(guarded(env, {})("m", req));
  assert.equal(calls, 1);
  const { reset } = env.data();
  const next = update(env.data(), { type: "quota", reset }, reset);
  assert.equal(next.view.reason, null);
  assert.equal(next.view.calls, 0);
});
test("outage cooldown expires", () => {
  let s;
  for (let i = 0; i < 3; i++)
    s = update(s, { type: "failure", reset: 86400000 }, 100).state;
  assert.equal(update(s, {}, 101).view.reason, "cooldown");
  assert.equal(update(s, {}, 60101).view.reason, null);
});
const call = (env, extra = {}) =>
  service([], [], async () => "")(
    new Request("https://example.com/api/chat", {
      method: "POST",
      headers: {
        origin: "https://example.com",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        q: "Explain inventory management",
        mode: "Quick",
        lang: "en",
        ...extra,
      }),
    }),
    env,
    true,
  );
test("chat falls back and documents stop at cap", async () => {
  const env = fake(0, () => assert.fail());
  const r = await call(env);
  assert.equal(r.headers.get("X-AI-Status"), "budget");
  assert.equal(r.status, 200);
  assert.ok(r.headers.get("Retry-After"));
  assert.equal((await call(env, { excerpts: "[Page 1] test" })).status, 503);
  assert.equal(
    (await call(env, { referenceOnly: true })).headers.get("X-AI-Status"),
    "session",
  );
});
test("ledger outage cannot bypass spending limit", async () => {
  let calls = 0;
  const env = fake(8000, () => calls++);
  delete env.BUDGET;
  assert.equal((await call(env)).headers.get("X-AI-Status"), "cooldown");
  assert.equal(calls, 0);
});
