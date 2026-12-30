import test from "node:test";
import assert from "node:assert/strict";
import { lookup, expression, issues, unitAnswer } from "../server/library.mjs";
import { checked, translation } from "../server/answer.mjs";
import { service } from "../server/handler.mjs";
import { streamText } from "../src/stream.mjs";
import { review } from "../server/check.mjs";
for (const [q, pattern] of [
  ["record.load unit cost", /transaction 10, custom record 2/],
  ["Record.save governance", /transaction 20, custom record 4/],
  ["search.lookupFields units", /1 usage unit/],
  ["query.runSuiteQL cost", /10 usage/],
  ["Search.runPaged usage", /5 usage/],
  ["record.submitFields governance", /custom record 2/],
])
  test(q, () => assert.match(unitAnswer(q, lookup(q)), pattern));
for (const [q, pattern] of [
  ["single expression for price rate on first item row", /line: 0/],
  ["one expression get second item line quantity", /line: 1/],
  [
    "expression to load purchase order 89 dynamically",
    /PURCHASE_ORDER.*89.*true/,
  ],
  ["expression setting memo to Hello", /setValue.*Hello/],
])
  test(q, () => assert.match(expression(q), pattern));
for (const f of [
  "rec.getLine()",
  "obj.getDeploymentParameter()",
  "record.commitLineItem()",
  "llm.generateEmbeddings()",
  "p.fetch({pageIndex: 1})",
])
  test(f, () => assert.ok(review(f, true).length));
test("No invented method in a second attempt", async () =>
  assert.rejects(checked(async () => "obj.getLine()", [], false, "en")));
test("two language guides", () =>
  assert.ok(
    translation("bank deposit", "mr")[3] &&
      translation("customer deposit", "hi")[2],
  ));
test("unrelated input", () => assert.deepEqual(lookup("cooking recipes"), []));
test("bounded correction", async () => {
  let i = 0;
  assert.equal(
    await checked(
      async () => (++i === 1 ? "record.save returns the record" : "numeric ID"),
      [],
      false,
      "en",
    ),
    "numeric ID",
  );
  assert.equal(i, 2);
});
for (const [q, lang, expected] of [
  ["record.copy return type", "en", "reference"],
  ["vendor payment", "hi", "translated-reference"],
  ["customer deposit", "mr", "translated-reference"],
  ["unknownzzzzz", "en", "unanswered"],
])
  test("AI failure " + q, async () => {
    const origin = "https://test.local";
    const r = await service(
      [],
      [],
      async () => "",
    )(
      new Request(origin + "/api/chat", {
        method: "POST",
        headers: { origin, "content-type": "application/json" },
        body: JSON.stringify({ q, lang, mode: "Quick" }),
      }),
      {
        LIMIT: { limit: () => ({ success: true }) },
        AI: {
          run: () => {
            throw Error("daily quota");
          },
        },
      },
    );
    assert.equal(r.headers.get("X-Answer-Mode"), expected);
    assert.equal(r.headers.get("X-AI-Status"), "quota");
    assert.ok(await streamText(r, () => {}));
  });

test("2.1 is not the record ID", () =>
  assert.match(
    expression(
      "SuiteScript 2.1 single expression to load customer 139 dynamically",
    ),
    /id: 139/,
  ));
