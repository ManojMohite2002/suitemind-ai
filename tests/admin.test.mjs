import assert from "node:assert/strict";
import test from "node:test";
import { generateKeyPair, SignJWT } from "jose";
import { handle } from "../server/admin.mjs";
const { privateKey, publicKey } = await generateKeyPair("RS256");
const env = {
  ACCESS_ISSUER: "https://unit.cloudflareaccess.com",
  ACCESS_AUD: "a".repeat(64),
  ADMIN_EMAIL: "owner@example.org",
};
async function check(overrides = {}, path = "/api/admin/session", opts = {}) {
  const now = Math.floor(Date.now() / 1000);
  const token = await new SignJWT({
    iss: env.ACCESS_ISSUER,
    aud: [env.ACCESS_AUD],
    exp: now + 600,
    iat: now,
    sub: "demo",
    type: "app",
    email: env.ADMIN_EMAIL,
    ...overrides,
  })
    .setProtectedHeader({ alg: "RS256" })
    .sign(privateKey);
  return handle(
    new Request("https://admin.test" + path, {
      ...opts,
      headers: { "Cf-Access-Jwt-Assertion": token, ...opts.headers },
    }),
    { ...env, ...bindings },
    () => publicKey,
  );
}
test("verified admin session is private and scoped", async () => {
  const r = await check();
  assert.equal(r.status, 200);
  assert.match(r.headers.get("cache-control"), /no-store/);
  assert.equal(r.headers.get("access-control-allow-origin"), null);
  const json = await r.json();
  assert.deepEqual(Object.keys(json), ["role", "expires"]);
  assert.equal(json.role, "admin");
  assert.match(await (await check({}, "/")).text(), /cdn-cgi\/access\/logout/);
});
test("reject other accounts, identity tokens and expired sessions", async () => {
  for (const claims of [
    { email: "other@example.org" },
    { type: "org" },
    { exp: 100 },
    { iat: 1 },
    { aud: "wrong" },
    { iss: "https://other.cloudflareaccess.com" },
  ])
    assert.ok([401, 403].includes((await check(claims)).status));
});
test("deny absent config, missing assertion, cross-origin and unknown routes", async () => {
  const req = new Request("https://admin.test/");
  assert.equal((await handle(req, {})).status, 503);
  assert.equal((await handle(req, env)).status, 401);
  assert.equal(
    (await check({}, "/", { headers: { origin: "https://other.test" } }))
      .status,
    403,
  );
  assert.equal((await check({}, "/", { method: "POST" })).status, 405);
  assert.equal((await check({}, "/api/admin/other")).status, 404);
});

import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
function store(schema) {
  const db = new DatabaseSync(":memory:");
  db.exec(
    fs.readFileSync(
      new URL("../analytics/" + schema + ".sql", import.meta.url),
      "utf8",
    ),
  );
  return {
    db,
    prepare: (s) => ({
      bind: (...args) => ({
        all: () => ({ results: db.prepare(s).all(...args) }),
        first: () => db.prepare(s).get(...args),
        run: () => ({ meta: db.prepare(s).run(...args) }),
      }),
    }),
  };
}
const bindings = {
  ANALYTICS: store("schema"),
  FEEDBACK: store("feedback"),
  PUBLIC_APP: {
    fetch: () => Response.json({ limit: 8000, remaining: 6900, calls: 12 }),
  },
};
test("aggregate dashboard and restricted export", async () => {
  bindings.ANALYTICS.db.exec(
    "INSERT INTO daily_metrics VALUES(date('now'),'requests','Chat',8,0),(date('now'),'outcome','model',8,16),(date('now','-8 days'),'topic','Inventory',1,0)",
  );
  const html = await (await check({}, "/")).text();
  assert.match(html, /2.0 s/);
  assert.match(html, /6,900/);
  assert.doesNotMatch(html, /Inventory/);
  assert.match(await (await check({}, "/?days=30")).text(), /Inventory/);
  const csv = await check({}, "/report.csv");
  assert.match(await csv.text(), /Chat/);
  for (const path of ["/report.csv", "/feedback", "/feedback/1", "/"])
    assert.equal(
      (await check({ email: "other@example.org" }, path)).status,
      403,
    );
});
test("filter feedback, encode shared text and restrict status updates", async () => {
  bindings.FEEDBACK.db.exec(
    "INSERT INTO feedback(receipt,feature,rating,category,comment)VALUES('receipt-secret','Chat','unhelpful','Bug','<script>alert(1)</script>')",
  );
  assert.doesNotMatch(
    await (await check({}, "/feedback")).text(),
    /receipt-secret|alert/,
  );
  assert.match(await (await check({}, "/feedback/1")).text(), /&lt;script&gt;/);
  assert.doesNotMatch(
    await (await check({}, "/feedback?status=closed")).text(),
    /feedback\/1/,
  );
  const post = (status, origin = "https://admin.test") => {
    const body = "previous=open&status=" + status;
    return check({}, "/feedback/1", {
      method: "POST",
      body,
      headers: {
        origin,
        "content-length": String(body.length),
        "content-type": "application/x-www-form-urlencoded",
      },
    });
  };
  assert.equal((await post("resolved", "https://other.test")).status, 403);
  assert.equal((await post("oops")).status, 400);
  assert.equal((await post("reviewing")).status, 303);
  assert.equal((await post("resolved")).status, 409);
  assert.match(
    await (await check({}, "/feedback?status=reviewing")).text(),
    /feedback\/1/,
  );
  assert.equal((await check({}, "/feedback/90")).status, 404);
});
