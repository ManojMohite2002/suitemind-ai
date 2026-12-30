import test from "node:test";
import assert from "node:assert/strict";
import { coverage, verifiedAnswer, deadline } from "../server/quality.mjs";
import { relevant } from "../server/references.mjs";
import { bestPassages } from "../src/search.mjs";
import { streamText } from "../src/stream.mjs";
import { service } from "../server/handler.mjs";
for (const [q, id] of [
  ["How to upsert via SuiteTalk REST?", "0807093604"],
  ["SuiteFlow initiation", "N2730601"],
  ["workflow release status", "N2779229"],
  ["RESTlet fails for one role", "N2999041"],
  ["OAuth2 M2M", "162686838198"],
  ["deferred revenue", "4357047027"],
  ["inventory transfer order", "N2308766"],
  ["record.transform", "4267258715"],
  ["बँक ताळमेळ", "32131451402"],
  ["SuiteAnalytics Workbook", "162627392718"],
  ["CSV import references", "N349594"],
])
  test(q, () =>
    assert.ok(
      relevant(q, [], [], []).guide.some((g) => g.url.endsWith(id + ".html")),
    ),
  );
test("irrelevant boilerplate is not source evidence", () =>
  assert.equal(
    bestPassages("Privacy terms and contact information", "SuiteQL paging"),
    "",
  ));
for (const [q, a] of [
  ["Map/Reduce stages", "getInputData map automatic shuffle reduce summarize"],
  ["order to cash", "fulfill invoice payment apply"],
  ["duplicate external ID", "compare external ID, payload and status"],
  ["SuiteFlow never starts", "release context UI event conditions"],
])
  test("single correction for " + q, async () => {
    let n = 0;
    const rules = coverage(q);
    assert.equal(
      await verifiedAnswer(
        async () => (++n === 1 ? "Incomplete" : a),
        [],
        rules,
      ),
      a,
    );
    assert.equal(n, 2);
    assert.match(
      await verifiedAnswer(async () => "Incomplete", [], rules),
      /Check before relying/,
    );
  });
test("bound model wait", async () =>
  assert.rejects(deadline(new Promise(() => {}), 5), /deadline/));
for (const suffix of ["", 'data: {"finish_reason":"length"}\n\ndata: [DONE]\n'])
  test("detect incomplete stream " + suffix.length, async () => {
    const r = new Response('data: {"response":"partial"}\n\n' + suffix, {
      headers: { "Content-Type": "text/event-stream" },
    });
    await assert.rejects(
      streamText(r, () => {}),
      /Incomplete/,
    );
  });
test("one offline reference does not disable the assistant", async () => {
  const origin = "https://example.org";
  const request = () =>
    new Request(origin + "/api/chat", {
      method: "POST",
      headers: { origin, "Content-Type": "application/json" },
      body: JSON.stringify({
        q: "Explain transfer orders",
        mode: "Quick",
        lang: "en",
      }),
    });
  const chat = service([], [], async () => {
    throw Error("offline");
  });
  const env = {
    LIMIT: { limit: () => ({ success: true }) },
    AI: { run: () => new Response("ok").body },
  };
  const res = await chat(request(), env);
  assert.equal(res.status, 200);
  assert.match(
    decodeURIComponent(res.headers.get("X-Reading")),
    /Reviewed notes/,
  );
  env.LIMIT.limit = () => ({ success: false });
  assert.equal((await chat(request(), env)).headers.get("Retry-After"), "60");
});

test("do not accept summarizes as the entry point", () =>
  assert.equal(
    coverage("Map/Reduce stages")[0][1].test(
      "getInputData map shuffle reduce summary summarizes",
    ),
    false,
  ));
test("withhold a prescriptive trigger when repair fails", async () => {
  const result = await verifiedAnswer(
    async () => "Always use After Record Submit",
    [],
    coverage(
      "My SuiteFlow never starts on new purchase orders. What should I check?",
    ),
  );
  assert.doesNotMatch(result, /always use/i);
  assert.match(result, /execution context/);
});

test("workflow context needs a concrete channel", () =>
  assert.equal(
    coverage("SuiteFlow never starts")[0][1].test(
      "release event conditions context role",
    ),
    false,
  ));
test("approval alone does not explain transfers", () =>
  assert.equal(
    coverage("inventory transfer vs transfer order")[0][1].test(
      "immediate approval transit receipt",
    ),
    false,
  ));
