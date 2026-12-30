import test from "node:test";
import assert from "node:assert/strict";
import { createKey, unlock, seal, unseal } from "../src/vault.mjs";
import { tracks, normalize } from "../src/learn.mjs";

test("Progress drops invalid and duplicate entries", () => {
  assert.equal(tracks.length, 6);
  assert.deepEqual(normalize({
    done: ["01","01","36"], stars: ["00","35"], quiz: [5,6,0,5]
  }), { done:["01"], stars:["35"], quiz:[5,0] });
});

test("A backup opens only with the original sign-in key", async () => {
  const secret = createKey();
  const a = await unlock(secret);
  const b = await unlock(secret);
  const other = await unlock(createKey());
  assert.equal(a.token,b.token);
  assert.notEqual(a.token,other.token);
  const snapshot = { message:"sample chat", stars:["01"] };
  const saved = await seal(a.key,snapshot);
  assert.notEqual(saved,await seal(a.key,snapshot));
  assert.deepEqual(await unseal(b.key,saved),snapshot);
  await assert.rejects(unseal(other.key,saved));
  await assert.rejects(unseal(a.key,(saved[0]==="A"?"B":"A")+saved.slice(1)));
  await assert.rejects(unlock("invalid"));
});
