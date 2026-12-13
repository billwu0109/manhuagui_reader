import test from "node:test";
import assert from "node:assert/strict";
import compression from "lz-string";
import { chapterPages } from "../utils/manifest.ts";

const path = "/comic/23/71.html";
function fixture(changes = {}) {
  const data = {
    bid: 23,
    cid: 71,
    files: ["第一页 1.webp", "2.png"],
    len: 2,
    status: 1,
    block_cc: "",
    path: "/目录/",
    sl: { m: "example", e: 12345 },
    ...changes,
  };
  const dictionary = compression.compressToBase64(
    "||||||||||SMH|imgData|preInit",
  );
  return (
    "return p;}('a.b(" +
    JSON.stringify(data) +
    ").c();',62,13,'" +
    dictionary +
    "')"
  );
}
test("decode page order, preserve Unicode and encode paths", () => {
  const pages = chapterPages(fixture(), path);
  assert.equal(pages.length, 2);
  assert.equal(
    decodeURIComponent(new URL(pages[0]).pathname),
    "/目录/第一页 1.webp",
  );
  assert.equal(new URL(pages[1]).host, "us.hamreus.com");
});
test("reject mismatched, restricted or malformed chapter data", () => {
  for (const change of [
    { cid: 12 },
    { len: 3 },
    { block_cc: "blocked" },
    { status: 0, block_cc: "blocked" },
    { status: 0, len: 3 },
    { status: 2 },
    { status: undefined },
    { path: "/../" },
    { files: ["../x.jpg", "2.png"] },
  ])
    assert.throws(() => chapterPages(fixture(change), path));
  assert.throws(() => chapterPages("<div id='checkAdult'>" + fixture(), path));
  assert.throws(() => chapterPages("<html/>", path));
});
test("short chapters can declare a smaller dictionary radix", () => {
  assert.equal(
    chapterPages(fixture().replace(",62,13,", ",60,13,"), path).length,
    2,
  );
  assert.throws(() =>
    chapterPages(fixture().replace(",62,13,", ",0,13,"), path),
  );
});

test("readable status zero chapters retain the same validation as status one", () => {
  assert.deepEqual(
    chapterPages(fixture({ status: 0 }), path),
    chapterPages(fixture(), path),
  );
});
test("reader confirmation is scoped to one title and never overrides regional restrictions", () => {
  const notice = '<div id="checkAdult"></div>';
  const html = notice + fixture({ status: 2 });
  assert.throws(() => chapterPages(html, path));
  assert.throws(() => chapterPages(html, path, "/comic/2/"));
  assert.equal(chapterPages(html, path, "/comic/23/").length, 2);
  assert.throws(() =>
    chapterPages(
      notice + fixture({ status: 2, block_cc: "blocked" }),
      path,
      "/comic/23/",
    ),
  );
});
