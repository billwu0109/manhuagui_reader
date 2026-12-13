import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

const hooks = registerHooks({
  resolve(name, context, next) {
    if (name !== "@react-native-async-storage/async-storage")
      return next(name, context);
    const source = `
 const data=new Map();
 export default {
 getAllKeys:async()=>[...data.keys()],
 getItem:async key=>data.get(key),
 multiGet:async keys=>keys.map(key=>[key,data.get(key)]),
 multiSet:async entries=>entries.forEach(([key,value])=>data.set(key,value))
 };`;
    return {
      shortCircuit: true,
      url: "data:text/javascript," + encodeURIComponent(source),
    };
  },
});
const { default: storage } =
  await import("@react-native-async-storage/async-storage");
const { recentBooks, saveProgress, chapterProgress } =
  await import("../utils/reading.ts");
hooks.deregister();

test("library keeps the latest page per title, restores legacy titles and ignores invalid records", async () => {
  assert.deepEqual(await recentBooks(), []);
  const first = { path: "/comic/1/", title: "First" };
  const second = { path: "/comic/2/", title: "Second" };
  const progress = {
    path: "/comic/1/4.html",
    page: 2,
    total: 10,
    time: 20,
    title: "Chapter 4",
  };
  await storage.multiSet([
    ["directory:www/list/", JSON.stringify({ books: [second] })],
    [
      "reader.last/comic/2/",
      JSON.stringify({ ...progress, path: "/comic/2/3.html", time: 30 }),
    ],
    ["reader.last/comic/3/", "broken"],
  ]);
  await saveProgress(first, progress);
  assert.deepEqual(
    (await recentBooks()).map((item) => item.book.title),
    ["Second", "First"],
  );
  await saveProgress(first, { ...progress, time: 40, page: 5 });
  assert.deepEqual(
    (await recentBooks()).map((item) => item.page),
    [5, 2],
  );
});

test("chapter labels distinguish finished, partial, missing and malformed progress", async () => {
  const paths = ["a", "b", "c", "d"];
  await storage.multiSet([
    ["reader.pagea", JSON.stringify({ path: "a", page: 4, total: 5 })],
    ["reader.pageb", JSON.stringify({ path: "b", page: 1, total: 5 })],
    ["reader.pagec", "broken"],
  ]);
  assert.deepEqual(
    [...(await chapterProgress(paths))],
    [
      ["a", "已读"],
      ["b", "第2页"],
    ],
  );
});
