import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

test("the queue deduplicates, pauses on failure, resumes from the last page and deletes", async (t) => {
  const saved = [];
  const removed = [];
  const calls = [];
  let failure = true;
  const status = [];
  const alerts = [];
  let allowed = false;
  const fake = {
    expo: "export function requireNativeModule(){return globalThis.disk}",
    react: "export const useSyncExternalStore=(_,snapshot)=>snapshot()",
    "react-native": "export const Alert={alert:()=>{throw Error()}}",
    "@react-native-async-storage/async-storage":
      "export default {getItem:async()=>null,setItem:async(key,value)=>globalThis.historyList.push(JSON.parse(value))}",
    "./manifest": "export function chapterPages(){return ['a','b']}",
  };
  globalThis.historyList = saved;
  globalThis.disk = {
    async downloadResult(success, key, body) {
      alerts.push([success, key, body]);
    },
    async downloadStatus(text) {
      status.push(text);
    },
    async downloadText() {
      assert.ok(allowed);
      return "";
    },
    async downloadAllowed() {
      return allowed;
    },
    async downloadDelay() {
      await new Promise((resolve) => setTimeout(resolve, 5));
    },
    async savePage(key, index) {
      calls.push([key, index]);
      if (index === 0) allowed = false;
      if (index === 1 && failure) throw Error("test failure");
      return 10;
    },
    async deleteChapter(key) {
      removed.push(key);
      return true;
    },
  };
  t.mock.method(globalThis, "fetch", async () =>
    assert.fail(
      "Download requests must use the network-restricted native transport",
    ),
  );
  const hooks = registerHooks({
    resolve(name, context, next) {
      if (Object.hasOwn(fake, name))
        return {
          shortCircuit: true,
          url: "data:text/javascript," + encodeURIComponent(fake[name]),
        };
      return next(
        ["./downloads", "./network"].includes(name) ? name + ".ts" : name,
        context,
      );
    },
  });
  const queue = await import("../utils/downloadQueue.ts");
  assert.equal(queue.pageDelay(0), 2000);
  assert.equal(queue.pageDelay(671.5), 2672);
  assert.equal(queue.pageDelay(30000), 10000);
  hooks.deregister();
  await queue.restoreDownloads();
  const entry = {
    site: "www",
    key: "www/23/71",
    book: { path: "/comic/23/", title: "Book" },
    chapter: { path: "/comic/23/71.html", title: "Chapter" },
    count: 0,
    total: 0,
    bytes: 0,
    state: "queued",
  };
  const other = {
    ...entry,
    key: "www/23/72",
    chapter: { path: "/comic/23/72.html" },
  };
  queue.enqueue([entry, entry, other]);
  await t.waitFor(() => assert.equal(queue.useDownloads()[0]?.waiting, true));
  assert.equal(calls.length, 0);
  assert.ok(status.includes("等待 Wi-Fi 连接"));
  allowed = true;
  await t.waitFor(() => {
    assert.equal(queue.useDownloads()[0]?.count, 1);
    assert.equal(queue.useDownloads()[0]?.waiting, true);
  });
  assert.deepEqual(calls, [[entry.key, 0]]);
  allowed = true;
  await t.waitFor(
    () => assert.equal(queue.useDownloads()[0]?.state, "failed"),
    {
      timeout: 4000,
    },
  );
  assert.deepEqual(
    queue.useDownloads().map((item) => item.state),
    ["failed", "paused"],
  );
  failure = false;
  queue.control([entry.key], "queued");
  await t.waitFor(
    () => assert.equal(queue.useDownloads()[0]?.state, "complete"),
    {
      timeout: 4000,
    },
  );
  assert.deepEqual(
    calls.map((pair) => pair[1]),
    [0, 1, 1],
  );
  assert.equal(queue.useDownloads()[0].bytes, 20);
  queue.control([other.key, entry.key], "deleting");
  await t.waitFor(() => assert.equal(saved.at(-1)?.length, 0), {
    timeout: 4000,
  });
  assert.deepEqual(removed, [entry.key, other.key]);
  assert.equal(status.at(-1), "");
  assert.deepEqual(alerts, [
    [false, entry.key, "Book · Chapter"],
    [true, entry.key, "Book · Chapter"],
  ]);
});
