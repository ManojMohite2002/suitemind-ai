import test from "node:test";
import assert from "node:assert/strict";
import {
  diagnose,
  templates,
  filename,
  requestText,
} from "../src/playground.mjs";
for (const [name, src] of Object.entries(templates))
  test(name + " template", () => assert.deepEqual(diagnose(src), []));
test("syntax reports location", () =>
  assert.equal(diagnose("const ok = true;\nconst fail = ;")[0].line, 2));
test("missing export", () =>
  assert.ok(
    diagnose(templates.Scheduled.replace("{ execute }", "{ missing }")).length,
  ));
test("undefined implementation", () =>
  assert.ok(
    diagnose(
      templates.Suitelet.replace("function onRequest", "function broken"),
    ).some((x) => x.message.includes("declaration")),
  ));
test("script download name", () =>
  assert.equal(filename("../sales order.js"), "sales-order.js"));
test("preserves selection only", () =>
  assert.ok(requestText("Debug", "const n=1", "issue").endsWith("const n=1")));
test("empty input", () => assert.equal(diagnose("")[0].line, 1));
