import { registerHooks } from "node:module";
import test from "node:test";
import assert from "node:assert/strict";
const calls = [];
const results = [
  { status: 1 },
  { success: true },
  { status: 0, msg: "未接受" },
  { success: false },
];
globalThis.reactionMock = {
  reactToBook: async (...args) => {
    calls.push(args);
    return JSON.stringify(results.shift());
  },
};
const hooks = registerHooks({
  resolve(name, context, next) {
    if (name !== "expo") return next(name, context);
    return {
      shortCircuit: true,
      url: "data:text/javascript,export function requireNativeModule(){return globalThis.reactionMock}",
    };
  },
});
const { reactToBook } = await import("../utils/reactions.ts");
hooks.deregister();
test("likes and ratings accept only confirmed website responses and never retry", async () => {
  await reactToBook("tw", "12", "41", 0);
  await reactToBook("www", "12", null, 5);
  await assert.rejects(reactToBook("tw", "12", "42", 0), /未接受/);
  await assert.rejects(reactToBook("www", "12", null, 4));
  assert.equal(calls.length, 4);
  assert.deepEqual(calls[0], ["tw", "12", "41", 0]);
  assert.deepEqual(calls[1], ["www", "12", null, 5]);
});
