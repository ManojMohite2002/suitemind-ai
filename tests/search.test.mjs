import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { findLessons, bestPassages } from "../src/search.mjs";
import { relevant, passage } from "../server/references.mjs";
import { service } from "../server/handler.mjs";
const json = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const notes = json("../server/notes.json"),
  catalog = json("../src/lessons.json");
const retrieve = (q, prev = "") => relevant(q, prev, catalog, notes);
for (const [q, week] of [
  ["P2P", "12"],
  ["O2C", "14"],
  ["bank reconciliation", "18"],
  ["बँक ताळमेळ", "18"],
  ["week 07", "07"],
  ["SuiteTax", "21"],
  ["deferred revenue", "20"],
  ["prompt studio", "34"],
]) {
  test("lesson lookup " + q, () =>
    assert.equal(findLessons(q, catalog, notes)[0]?.week, week),
  );
}
test("no false hits for unknown strings", () =>
  assert.equal(findLessons("zzzzzz", catalog, notes).length, 0));
test("body content beyond titles", () =>
  assert.equal(
    findLessons("Enterprise Resource Planning", catalog, notes)[0].week,
    "01",
  ));
for (const [q, id] of [
  ["How to page SuiteQL with runSuiteQLPaged?", "157960586441"],
  ["Which module provides llm.generateText?", "1014032554"],
  ["Saved search main line on journal entry", "4459563851"],
  ["What authentication for a RESTlet?", "N2971402"],
  ["Map/Reduce remaining usage units", "4296661153"],
]) {
  test("Oracle specificity " + q, () =>
    assert.ok(retrieve(q).official[0]?.url.endsWith(id + ".html")),
  );
}
test("carry subject into a follow-up", () =>
  assert.ok(
    retrieve("How do I page it?", "Explain SuiteQL").official.some((x) =>
      x.title.includes("SuiteQL"),
    ),
  ));
test("new topic drops unrelated guidance", () =>
  assert.ok(
    !retrieve("Compare RESTlet methods", "Explain SuiteQL").guide.some((g) =>
      g.title.includes("SuiteQL"),
    ),
  ));
test("rank an excerpt beyond the opening text", () =>
  assert.match(
    bestPassages(
      "boilerplate ".repeat(350) + " invoice approval threshold",
      "invoice approval",
    ),
    /threshold/,
  ));
test("outside URL never fetched", async () =>
  assert.equal(await passage({ url: "https://example.org" }), ""));
test("offline source status and no live claim", async () => {
  const send = service(catalog, notes, async () => ""),
    origin = "https://example.org";
  let prompt = "";
  const result = await send(
    new Request(origin + "/api/chat", {
      method: "POST",
      headers: { origin, "content-type": "application/json" },
      body: JSON.stringify({ q: "SuiteQL paging", mode: "Quick", lang: "en" }),
    }),
    {
      LIMIT: { limit: () => ({ success: true }) },
      AI: {
        run: (model, opts) => {
          prompt = opts.messages[0].content;
          return new Response("hello").body;
        },
      },
    },
  );
  const refs = JSON.parse(decodeURIComponent(result.headers.get("X-Reading")));
  assert.ok(refs.some((r) => r.kind.startsWith("Reviewed")));
  assert.ok(!refs.some((r) => r.kind.includes("retrieved")));
  assert.match(prompt, /No live Oracle passage/);
  assert.equal(new Set(refs.map((r) => r.url)).size, refs.length);
});

test("avoid incidental matches and unrelated chapter headings", () => {
  assert.equal(retrieve("What is the meaning of life?").lessons.length, 0);
  assert.ok(
    !retrieve("How do I page SuiteQL?").lessons.some(
      (l) => l.title === "NetSuite AI features",
    ),
  );
  assert.deepEqual(
    retrieve("bank reconciliation").lessons.map((x) => x.title),
    ["Bank reconciliation"],
  );
});
test("show only passages actually supplied to the model", () => {
  const r = retrieve("P2P");
  assert.ok(r.lessons.length);
  for (const item of r.lessons) assert.ok(r.notes.includes(item.preview));
});

test("all library prompts retrieve the requested lesson", () => {
  for (const item of catalog)
    assert.equal(
      retrieve(
        "Week " +
          item.week +
          " — " +
          item.title +
          ". Explain this lesson with a practical NetSuite example.",
      ).lessons[0]?.title,
      item.title,
    );
});
test("multi-turn reference continuity", () => {
  const r = retrieve("Give an example", ["SuiteQL", "How do I page it?"]);
  assert.ok(r.official.some((s) => s.title.includes("SuiteQL")));
});
