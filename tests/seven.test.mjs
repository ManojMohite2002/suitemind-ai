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

test("memo values exclude imperative text", () => {
  assert.equal(
    expression("Write one expression to set memo to Delivered on rec."),
    'rec.setValue({fieldId: "memo", value: "Delivered"})',
  );
});
test("usage claims checked against hard limits", () => {
  for (const claim of [
    "A Suitelet execution allows 999 units",
    "A scheduled script can use 1000 units",
    "Persisted data is capped at 500 MB",
  ])
    assert.ok(issues(claim).length);
  assert.deepEqual(issues("Suitelet limit is 1,000 units"), []);
});
test("enforce a single expression on correction", async () => {
  await assert.rejects(
    checked(
      async () => "rec.getValue({fieldId:'memo'}); rec.save()",
      [{ role: "user", content: "Give one expression" }],
      true,
      "en",
    ),
  );
});
test("single method match outranks a general mode", () =>
  assert.match(lookup("selectLine in dynamic mode")[0].title, /selectLine/));
test("one quota error pauses new AI calls, while direct facts still work", async () => {
  let count = 0;
  const origin = "https://example.org",
    chat = service([], [], async () => "");
  const invoke = (q) =>
    chat(
      new Request(origin + "/api/chat", {
        method: "POST",
        headers: { origin, "content-type": "application/json" },
        body: JSON.stringify({ q, lang: "en", mode: "Quick" }),
      }),
      {
        LIMIT: { limit: () => ({ success: true }) },
        AI: {
          run: () => {
            count++;
            throw Error("neuron quota");
          },
        },
      },
    );
  for (const q of ["record.copy", "record.create"]) {
    const r = await invoke(q);
    assert.equal(r.headers.get("X-AI-Status"), "quota");
    assert.match(await streamText(r, () => {}), /Reference mode/);
  }
  assert.equal(
    (await invoke("what is record.load usage?")).headers.get("X-Answer-Mode"),
    "unit-table",
  );
  assert.equal(count, 1);
});
test("model messages are grounded, user instructions stay separate", async () => {
  const origin = "https://example.org",
    q = "What does record.save return?";
  let messages;
  const r = await service(
    [],
    [],
    async () => "Test excerpt about save",
  )(
    new Request(origin + "/api/chat", {
      method: "POST",
      headers: { origin, "content-type": "application/json" },
      body: JSON.stringify({ q, lang: "en", mode: "Detailed" }),
    }),
    {
      LIMIT: { limit: () => ({ success: true }) },
      AI: {
        run: (_, req) => {
          messages = req.messages;
          return { response: "Numeric internal ID." };
        },
      },
    },
  );
  assert.equal(await streamText(r, () => {}), "Numeric internal ID.");
  assert.match(messages[0].content, /numeric internal ID/);
  assert.match(messages[0].content, /Test excerpt/);
  assert.equal(messages.at(-1).content, q);
});

test("ordinary put is not a REST operation", async () => {
  const { relevant } = await import("../server/references.mjs");
  const pick = (q) => relevant(q, [], [], []).guide[0].title;
  assert.match(
    pick("What should I put in a REST external ID path?"),
    /External IDs/,
  );
  assert.match(
    pick("Is REST PUT for an external ID always a new record?"),
    /upsert/,
  );
  assert.match(pick("convert sales order to invoice"), /record.transform/);
});
test("language examples remain separate", () => {
  const q = "explain Suitelet";
  assert.equal(translation(q, "en"), null);
  assert.match(translation(q, "hi")[2], /अनुरोध/);
  assert.match(translation(q, "mr")[3], /विनंती/);
});
test("read fallback does not claim verification of an arbitrary lesson", async () => {
  const { emergency } = await import("../server/answer.mjs");
  const r = emergency({
    headers: {},
    guide: [],
    lang: "en",
    q: "unrelated",
    mode: "Quick",
    refs: [{ kind: "Study notes", title: "Tangential", preview: "some text" }],
  });
  assert.equal(r.headers.get("X-Answer-Mode"), "unanswered");
  assert.doesNotMatch(await streamText(r, () => {}), /Tangential/);
});
test("a failed generated check is distinguished from a quota failure", async () => {
  const origin = "https://example.org",
    chat = service([], [], async () => "");
  let attempts = 0;
  const r = await chat(
    new Request(origin + "/api/chat", {
      method: "POST",
      headers: { origin, "Content-Type": "application/json" },
      body: JSON.stringify({
        q: "What does record.save return?",
        mode: "Detailed",
        lang: "en",
      }),
    }),
    {
      LIMIT: { limit: () => ({ success: true }) },
      AI: {
        run: () => {
          attempts++;
          return { response: "Record.save returns the record" };
        },
      },
    },
  );
  assert.equal(attempts, 2);
  assert.equal(r.headers.get("X-AI-Status"), "verification");
  assert.match(await streamText(r, () => {}), /numeric internal ID/);
});

test("workflow checks reject invented active/inactive release modes", async () => {
  let calls = 0;
  const result = await checked(
    async () =>
      ++calls === 1
        ? "Check active or inactive"
        : "Release Status set to Not Initiating blocks new instances.",
    [
      {
        role: "user",
        content: "Which workflow release status prevents new starts?",
      },
    ],
    false,
    "en",
  );
  assert.equal(calls, 2);
  assert.match(result, /Not Initiating/);
});

test("supplier payment changes need independent verification", async () => {
  const { practiceGuide } = await import("../server/answer.mjs");
  assert.match(
    practiceGuide("AI change to a vendor bank account"),
    /independent contact channel/,
  );
  assert.equal(practiceGuide("How to search for customers?"), "");
});
