import test from "node:test";
import assert from "node:assert/strict";
import { clearDevice, privateData, safeSource } from "../src/privacy.mjs";
test("sensitive data filtered before network and by server", () => {
  for (const s of [
    '"client_secret": "sample"',
    "access_token=demo",
    "user@example.org",
    "api_key: sample",
    "Bearer abcdefghijkl",
    "4111 1111 1111 1111",
    "token\u200b=sample",
    "sm1_" + "x".repeat(43),
  ])
    assert.ok(privateData(s));
  for (const s of [
    "What is token based authentication?",
    "record.load({id:123})",
    "@NApiVersion 2.1",
  ])
    assert.ok(!privateData(s));
});
test("only recognized HTTPS source hosts", () => {
  for (const url of [
    "http://docs.oracle.com",
    "https://docs.oracle.com.example.org",
    "https://example.org",
    "data:text/plain,hello",
    "https://user@github.com",
  ])
    assert.equal(safeSource(url), undefined);
  assert.ok(safeSource("https://docs.oracle.com/en/"));
});
test("device reset is scoped and preserves daily allowance", () => {
  const removed = [];
  const store = { removeItem: (k) => removed.push(k) };
  clearDevice(store, store);
  assert.deepEqual(removed, [
    "suiteChats",
    "suiteProgress",
    "suiteTheme",
    "sm.activity",
  ]);
});
