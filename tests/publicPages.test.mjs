import { registerHooks } from "node:module";
import test from "node:test";
import assert from "node:assert/strict";

const hooks = registerHooks({
  resolve(name, context, next) {
    if (name === "expo")
      return {
        shortCircuit: true,
        url: "data:text/javascript,export const requireNativeModule=()=>globalThis.pages",
      };
    return next(name, context);
  },
});
const calls = [],
  cancelled = [],
  hits = [];
const reply = { status: 200, body: "synthetic", cacheable: true };
globalThis.pages = {
  publicPage: async (key, url) => {
    calls.push({ key, url });
    return reply;
  },
  cancelPage: async (key) => cancelled.push(key),
  cacheHit: async (host) => hits.push(host),
};
const { comicDetails, publicPage } = await import("../utils/publicPages.ts");
hooks.deregister();
const headers = { "User-Agent": "test" };
const url = "https://www.manhuagui.com/comic/1/";
test("one caller cancelling does not abort a shared page", async (t) => {
  const deferred = Promise.withResolvers();
  const mock = t.mock.method(pages, "publicPage", () => deferred.promise);
  const controller = new AbortController();
  const first = publicPage(url, { signal: controller.signal, headers });
  const second = publicPage(url, {
    signal: new AbortController().signal,
    headers,
  });
  controller.abort();
  await assert.rejects(first);
  assert.equal(cancelled.length, 0);
  deferred.resolve(reply);
  assert.equal(await (await second).text(), "synthetic");
  assert.equal(mock.mock.callCount(), 1);
});
test("leaving the last consumer cancels the underlying call", async (t) => {
  t.mock.method(pages, "publicPage", () => new Promise(() => {}));
  const controller = new AbortController();
  const read = publicPage(url, { signal: controller.signal, headers });
  controller.abort();
  await assert.rejects(read);
  assert.equal(cancelled.length, 1);
});
test("details expire and never cross sites", async (t) => {
  let time = 100;
  t.mock.method(Date, "now", () => time);
  calls.length = 0;
  const load = (address) =>
    comicDetails(address, new AbortController().signal, headers, async () => ({
      sections: [1],
    }));
  await load(url);
  await load(url);
  assert.equal(calls.length, 1);
  assert.deepEqual(hits, ["www.manhuagui.com"]);
  await load(url.replace("www", "tw"));
  time += 60000;
  await load(url);
  assert.equal(calls.length, 3);
});
test("non-cacheable responses, warnings, region checks and errors are not cached", async (t) => {
  const mock = t.mock.method(pages, "publicPage", async () => ({
    ...reply,
    cacheable: false,
  }));
  const load = (key, sections = [1]) =>
    comicDetails(
      url + key,
      new AbortController().signal,
      headers,
      async () => ({ sections }),
    );
  for (let i = 0; i < 2; i++) await load("no-store");
  mock.mock.mockImplementation(async () => reply);
  for (let i = 0; i < 2; i++) await load("warning", []);
  mock.mock.mockImplementation(async () => ({
    ...reply,
    body: '"block_cc":"US"',
  }));
  for (let i = 0; i < 2; i++) await load("region");
  mock.mock.mockImplementation(async () => ({ ...reply, status: 429 }));
  for (let i = 0; i < 2; i++) await assert.rejects(load("error"));
  assert.equal(mock.mock.callCount(), 8);
});
