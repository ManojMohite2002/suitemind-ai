import test from "node:test";
import assert from "node:assert/strict";
import {
  contextFor,
  passages,
  evidence,
  blueprint,
  steps,
  reviewWords,
  questions,
  summarize,
} from "../src/desk.mjs";
import { readDocument } from "../src/document.mjs";
import { inspectCalls } from "../src/cost.mjs";
import { inspectSchema } from "../tools/sandbox.mjs";
import { service } from "../server/handler.mjs";
import { streamText } from "../src/stream.mjs";
const turns = [
  "SuiteQL paged results",
  "errors",
  "inventory",
  "vendor payment",
  "last",
].map((q) => ({ q, a: "text" }));
test("retrieve an older relevant exchange and retain latest", () =>
  assert.deepEqual(
    contextFor(turns, "SuiteQL limits", 2).map((x) => x.q),
    [turns[0].q, "inventory", "last"],
  ));
test("memory off and failed turns", () => {
  assert.equal(contextFor(turns, "", 1, false).length, 0);
  assert.deepEqual(
    contextFor([{ error: "failed", q: "a", a: "b" }], "", 0),
    [],
  );
});
test("document retrieval keeps source page and avoids unrelated results", () => {
  const p = passages(["other notes", "Unique warehouse codes are mandatory."]);
  assert.equal(evidence(p, "warehouse codes")[0].page, 2);
  assert.deepEqual(evidence(p, "helicopter"), []);
});
test("plain file validation", async () => {
  const f = { size: 12, name: "example.md", text: async () => "sample" };
  assert.equal((await readDocument(f)).pages[0], "sample");
  await assert.rejects(readDocument({ ...f, name: "x.exe" }));
  await assert.rejects(readDocument({ ...f, size: 9000000 }));
});
test("architecture direction, batch and stages", () => {
  const p = blueprint("nightly inventory export from NetSuite to Shopify");
  assert.deepEqual(p, {
    from: "NetSuite",
    to: "Shopify",
    batch: true,
    type: "Inventory",
  });
  assert.equal(steps(p).length, 5);
  assert.equal(
    blueprint("Salesforce payments into NetSuite").from,
    "Salesforce",
  );
});
test("interview mentions and activity", () => {
  assert.equal(
    reviewWords("An order is a commitment", questions[0][3]).filter(
      (x) => x.hit,
    ).length,
    1,
  );
  assert.equal(
    summarize([
      { ms: 50, ok: true, source: "model" },
      { ms: 80, ok: false },
    ]).model,
    1,
  );
});
test("governance units and loop flags", () => {
  const scan = inspectCalls(
    'define(["N/record"],r=>{for(let i=0;i<4;i++){const order=r.load({type:r.Type.SALES_ORDER,id:i});order.save()}})',
  );
  assert.equal(scan.min, 30);
  assert.equal(scan.max, 30);
  assert.ok(scan.calls.every((x) => x.loop));
  assert.equal(
    inspectCalls("nlapiLoadRecord('customer',1)").legacy[0].target,
    "record.load",
  );
  assert.equal(inspectCalls("invalid (").invalid, true);
});
test("sandbox rejects production and arbitrary hosts", async () => {
  for (const id of ["123456", "123_SB1.other", "", "foo/thing_SB1"])
    await assert.rejects(
      inspectSchema(id, "demo", "customer", () => assert.fail()),
    );
  await assert.rejects(
    inspectSchema("123_SB1", "demo", "../any", () => assert.fail()),
  );
});
test("sandbox fetches only schema, drops response metadata", async () => {
  const output = await inspectSchema(
    "123_SB2",
    "demo",
    "customer",
    async (url, init) => {
      assert.equal(
        url,
        "https://123-sb2.suitetalk.api.netsuite.com/services/rest/record/v1/metadata-catalog/customer",
      );
      assert.equal(init.method, "GET");
      assert.equal(init.redirect, "error");
      return Response.json({
        properties: { name: { description: "private" } },
      });
    },
  );
  assert.deepEqual(output.fields, ["name"]);
  assert.equal(JSON.stringify(output).includes("private"), false);
});
const docs = (excerpts, answer, history = []) => {
  const origin = "https://test.invalid";
  return service([], [])(
    new Request(origin + "/api/chat", {
      method: "POST",
      headers: { origin, "content-type": "application/json" },
      body: JSON.stringify({
        q: "Which field?",
        lang: "en",
        mode: "Detailed",
        excerpts,
        history,
      }),
    }),
    {
      LIMIT: { limit: () => ({ success: true }) },
      AI: {
        run: (_, req) => {
          assert.equal(req.messages.length, 2);
          return { response: answer };
        },
      },
    },
  );
};
test("document endpoint requires labeled evidence and no history", async () => {
  assert.equal((await docs("plain text", "none")).status, 400);
  assert.equal((await docs("[Page 1] token=secret", "none")).status, 422);
  assert.equal(
    (await docs("[Page 1] Field", "none", turns.slice(0, 1))).status,
    400,
  );
  assert.equal(
    (await docs("[Page 1] " + "A".repeat(2300), "none")).status,
    400,
  );
});
test("document page citations validated", async () => {
  const data = "[Page 2] The field is X.";
  assert.equal((await docs(data, "X [Page 4]")).status, 502);
  assert.equal(
    await streamText(await docs(data, "X [Page 2]"), () => {}),
    "X [Page 2]",
  );
  assert.match(
    await streamText(await docs(data, "unknown"), () => {}),
    /No answer/,
  );
});

import { compactRequest } from "../server/library.mjs";
test("compact code requests preserve supplied variables without forcing entry points", () => {
  assert.ok(compactRequest("Return only JavaScript to read memo on rec."));
  assert.ok(
    !compactRequest(
      "Return only JavaScript for a full user event using record.",
    ),
  );
  assert.ok(!compactRequest("Explain record.load."));
});

import { checked } from "../server/answer.mjs";
test("correct contradictory paging advice and incomplete stock tracking", async () => {
  for (const [content, bad, good] of [
    [
      "Can I use page size of 2 in N/search runPaged?",
      "Yes, the minimum is 5.",
      "No. The minimum is 5.",
    ],
    [
      "Why use a transfer order between locations?",
      "To move stock.",
      "Track transit and receipt.",
    ],
  ]) {
    const answers = [bad, good];
    assert.equal(
      await checked(
        async () => answers.shift(),
        [{ role: "user", content }],
        false,
        "en",
      ),
      good,
    );
  }
});
