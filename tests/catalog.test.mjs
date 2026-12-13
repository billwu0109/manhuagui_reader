import test from "node:test";
import assert from "node:assert/strict";
import { parseCatalog, parseDetails } from "../utils/catalog.ts";
const sample =
  '<ul id="contList"><li><a class="bcover" title="日记 &amp; 旅行" href="/comic/23/"><img data-src="//cf.mhgui.com/cpic/b/23.jpg"><span class="tt">第3话</span></a><em>9.5</em></li></ul>';
test("lazy covers, entities, scores and pagination", () => {
  assert.deepEqual(
    parseCatalog(sample + '<a href="/list/view_p2.html">下一頁</a>'),
    {
      books: [
        {
          path: "/comic/23/",
          title: "日记 & 旅行",
          cover: "https://cf.mhgui.com/cpic/b/23.jpg",
          chapter: "第3话",
          score: "9.5",
        },
      ],
      next: "/list/view_p2.html",
    },
  );
});
test("ignore external navigation and images", () => {
  const catalog = parseCatalog(
    sample.replace("cf.mhgui.com", "invalid.test") +
      '<a href="https://invalid.test">下一页</a>',
  );
  assert.equal(catalog.next, undefined);
  assert.equal(catalog.books[0].cover, "");
});
test("missing catalog must not overwrite cached results", () =>
  assert.throws(() => parseCatalog("<html/>")));
test("only include chapter links belonging to the selected comic", () => {
  const details = parseDetails(
    '<div id="intro-all">故事</div><div class="chapter-list cf"><a title="第一话" href="/comic/23/567.html"></a><a href="/comic/4/5.html"></a></div>',
    "/comic/23/",
  );
  assert.deepEqual(details, {
    introduction: "故事",
    chapters: [{ path: "/comic/23/567.html", title: "第一话" }],
  });
});
