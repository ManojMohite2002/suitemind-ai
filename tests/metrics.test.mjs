import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import {
  dimensions,
  responseEvent,
  channel,
  classify,
} from "../src/metrics.mjs";
import { collect, writeSQL, expireSQL } from "../server/collector.mjs";
const event = responseEvent("Chat", 1425, "model", true, "Inventory");
test("reject unrecognized analytics and extra fields", () => {
  for (const e of [
    null,
    { ...event, text: "private" },
    { ...event, seconds: -2 },
    { ...event, topic: "private" },
    { kind: "session", channel: "https://example.org" },
    { kind: "use", feature: "customer" },
  ])
    assert.equal(dimensions(e), null);
  assert.equal(responseEvent("Chat", 100, "anything", false).outcome, "error");
  assert.equal(
    responseEvent("Chat", 0, "expression", true).outcome,
    "reviewed",
  );
  assert.equal(
    responseEvent("Chat", 0, "reference", true).outcome,
    "reference",
  );
});
test("reduce attribution and chat topic to labels", () => {
  assert.equal(
    channel("https://example.org/?utm_source=LinkedIn&name=test", ""),
    "LinkedIn",
  );
  assert.equal(
    channel("https://example.org/", "https://linkedin.com.example.org/"),
    "Other",
  );
  assert.equal(classify("What is SuiteQL?"), "Search");
  assert.equal(classify("warehouse inventory"), "Inventory");
});
test("aggregate, roll up and expire SQLite counts", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(
    fs.readFileSync(
      new URL("../analytics/schema.sql", import.meta.url),
      "utf8",
    ),
  );
  const env = {
    ANALYTICS: {
      prepare: (s) => ({
        bind:
          (...args) =>
          () =>
            db.prepare(s).run(...args),
      }),
      batch: (rows) => rows.forEach((f) => f()),
    },
  };
  const send = (data, origin = "https://app.test") => {
    const body = JSON.stringify(data);
    return collect(
      new Request("https://app.test/api/metrics", {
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
  assert.equal((await send(event, "https://wrong.test")).status, 403);
  assert.equal((await send({ ...event, extra: 1 })).status, 400);
  for (let i = 0; i < 2; i++) assert.equal((await send(event)).status, 204);
  for (const table of ["daily_metrics", "weekly_metrics", "monthly_metrics"]) {
    const rows = db.prepare("select * from " + table).all();
    assert.equal(rows.length, 3);
    assert.equal(rows.find((r) => r.metric === "outcome").seconds, 2);
  }
  db.exec(
    "insert into daily_metrics values(date('now','-90 days'),'session','Direct',1,0)",
  );
  assert.equal(db.prepare(expireSQL).run().changes, 1);
  assert.equal((await send({ ...event, signal: "private" })).status, 400);
  assert.equal((await send({ ...event, signal: "retrieved" })).status, 204);
  assert.equal(db.prepare("SELECT total FROM daily_quality").get().total, 1);
  db.close();
});
