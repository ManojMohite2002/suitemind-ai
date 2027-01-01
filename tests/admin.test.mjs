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
      headers: { "Cf-Access-Jwt-Assertion": token },
      ...opts,
    }),
    env,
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
