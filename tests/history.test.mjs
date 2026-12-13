import { registerHooks } from "node:module";
import test from "node:test";
import assert from "node:assert/strict";
const database = new Map();
globalThis.localRecords = {
  getItem: async (key) => database.get(key),
  getAllKeys: async () => [...database.keys()],
  multiSet: async (pairs) =>
    pairs.forEach(([key, value]) => database.set(key, value)),
  multiGet: async (keys) => keys.map((key) => [key, database.get(key)]),
  multiRemove: async (keys) => keys.forEach((key) => database.delete(key)),
  setItem: async (key, value) => database.set(key, value),
};
const hooks = registerHooks({
  resolve(name, context, next) {
    if (name === "@react-native-async-storage/async-storage")
      return {
        shortCircuit: true,
        url: "data:text/javascript,export default globalThis.localRecords",
      };
    return next(name, context);
  },
});
const { removeHistory, subscriptionUpdates, readerPreferences } =
  await import("../utils/reading.ts");
hooks.deregister();
const book = {
  path: "/comic/1/",
  latestPath: "/comic/1/12.html",
  updated: "2026-12-01",
};
test("history deletion isolates book identifiers and retains preferences, subscription metadata, and downloads", async () => {
  database.clear();
  const retained = [
    "reader.settings.global",
    "offline.queue.v1",
    "chapterIndex.www/comic/1/",
    "reader.settings/comic/1/",
    "updated/comic/1/",
  ];
  const other = ["reader.last/comic/11/", "reader.page/comic/11/10.html"];
  for (const key of [
    ...retained,
    ...other,
    "reader.last/comic/1/",
    "reader.page/comic/1/10.html",
  ])
    database.set(key, "data");
  await assert.rejects(removeHistory(""));
  await removeHistory(book.path);
  assert.deepEqual([...database.keys()], [...retained, ...other]);
  await removeHistory();
  assert.deepEqual([...database.keys()], retained);
});
test("subscription updates follow the latest chapter, independent of volume counts or opening details", async () => {
  database.clear();
  const changed = async (entry = book) =>
    (await subscriptionUpdates([entry], "www", [])).has(entry.path);
  database.set(
    "chapterIndex.www" + book.path,
    JSON.stringify({ paths: Array(31).fill("old") }),
  );
  assert.equal(await changed(), false);
  assert.equal(await changed(), false);
  const recent = [{ book, time: Date.parse("2026-11-01") }];
  assert.ok((await subscriptionUpdates([book], "tw", recent)).has(book.path));
  assert.equal(
    await changed({ ...book, latestPath: "/comic/1/13.html" }),
    true,
  );
  assert.equal(
    await changed({ ...book, latestPath: "/comic/1/13.html" }),
    true,
  );
  database.set(
    "reader.page" + book.latestPath,
    JSON.stringify({ path: book.latestPath, page: 0, total: 5 }),
  );
  assert.equal(await changed(), false);
  assert.equal(
    await changed({ ...book, latestPath: "/comic/1/13.html" }),
    true,
  );
  assert.equal(await changed({ ...book, latestPath: undefined }), false);
});
test("global reading settings migrate once from the last customized title", async () => {
  database.clear();
  for (const id of [1, 2]) {
    const path = "/comic/" + id + "/";
    database.set(
      "reader.last" + path,
      JSON.stringify({
        path: path + "10.html",
        book: { path },
        page: 0,
        time: id,
      }),
    );
    database.set(
      "reader.settings" + path,
      JSON.stringify({ brightness: id / 4 }),
    );
  }
  assert.equal((await readerPreferences()).brightness, 0.5);
  await removeHistory();
  assert.equal((await readerPreferences()).brightness, 0.5);
});
test("bulk history removal validates every path before deleting and ignores empty selections", async () => {
  database.clear();
  for (const path of ["1", "2", "11"])
    database.set("reader.last/comic/" + path + "/", "data");
  await assert.rejects(removeHistory(["/comic/1/", "bad"]));
  await removeHistory([]);
  assert.equal(database.size, 3);
  await removeHistory(["/comic/1/", "/comic/2/"]);
  assert.deepEqual([...database.keys()], ["reader.last/comic/11/"]);
});
