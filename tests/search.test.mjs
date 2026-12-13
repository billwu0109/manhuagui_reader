import test from "node:test";
import assert from "node:assert/strict";
import { parseCatalog } from "../utils/catalog.ts";
import {
  includeCategory,
  catalogPath,
  normalizeQuery,
  recordQuery,
  searchPath,
} from "../utils/search.ts";

const sample = `<div class="book-result"><ul><li class="cf"><div class="book-cover"><a class="bcover" href="/comic/123/" title="旅途"><img src="//cf.mhgui.com/cpic/b/123.jpg"><span class="tt">第12话</span></a></div>
<div class="book-detail"><a href="/author/3/">作者甲</a><em>,</em><a href="/author/4/">作者乙</a></div>
<p class="score-avg">评分 <strong>8.7</strong></p></li></ul></div>`;
test("title and author results preserve score, authors and the encoded next query", () => {
  const page = parseCatalog(
    sample + '<a href="/s/旅途_o1_p2.html">下一頁</a>',
    true,
  );
  assert.deepEqual(page.books, [
    {
      path: "/comic/123/",
      title: "旅途",
      cover: "https://cf.mhgui.com/cpic/b/123.jpg",
      chapter: "第12话",
      authors: "作者甲、作者乙",
      score: "8.7",
    },
  ]);
  assert.equal(page.next, "/s/" + encodeURIComponent("旅途") + "_o1_p2.html");
});
test("search distinguishes no results from unavailable pages and ignores unsafe links", () => {
  assert.deepEqual(
    parseCatalog(
      '<div class="book-result"><div id="PanelNoResult"></div></div>',
      true,
    ).books,
    [],
  );
  assert.throws(() =>
    parseCatalog("<html>temporarily unavailable</html>", true),
  );
  for (const href of [
    "//example.net/s/a_p2.html",
    "/s/a%2Fb_p2.html",
    "/s/%GG_p2.html",
    "/user/login",
  ])
    assert.equal(
      parseCatalog(sample + '<a href="' + href + '">下一页</a>', true).next,
      undefined,
    );
});
test("queries use local Chinese conversion and safe URL segments", () => {
  assert.equal(normalizeQuery(" 鬼滅之刃 ", "www"), "鬼灭之刃");
  assert.equal(normalizeQuery("岸本齐史", "tw"), "岸本齊史");
  assert.equal(searchPath("A & B", "评分"), "/s/A%20%26%20B_o3.html");
  assert.equal(searchPath("../test", "更新"), "");
  assert.equal(searchPath(" ", "人气"), "");
});
test("history keeps the most recent spelling and at most 20 terms", () => {
  const items = Array.from({ length: 20 }, (_, index) => "Query " + index);
  assert.deepEqual(recordQuery(items, " query   3 "), [
    "query 3",
    ...items.filter((value) => value !== "Query 3"),
  ]);
  assert.equal(recordQuery(items, "new").length, 20);
  assert.deepEqual(recordQuery(items, " "), items);
});
test("filter values and pagination match the site order", () => {
  const catalog = parseCatalog(
    '<div class="filter area"><a href="/list/">全部</a><a href="/list/japan/">日本</a><a href="//example.org">外部</a></div>' +
      sample.replace('class="book-result"', 'id="contList"') +
      '<a href="/list/japan_rexue/view_p2.html">下一页</a>',
  );
  assert.deepEqual(catalog.filters, [
    { label: "地区", options: [{ label: "日本", value: "japan" }] },
  ]);
  assert.equal(catalog.next, "/list/japan_rexue/view_p2.html");
  assert.equal(
    catalogPath(["japan", "rexue", "shaonian", "2025", "", "lianzai"], "人气"),
    "/list/japan_rexue_shaonian_2025_lianzai/view.html",
  );
  assert.equal(catalogPath([], "上架"), "/list/");
  assert.throws(() => catalogPath(["../"], "更新"));
});

test("a detail tag missing from the main directory remains selectable", () => {
  const groups = [
    { label: "年份", options: [{ value: "2026", label: "2026年" }] },
  ];
  const older = { value: "1995", label: "1995年" };
  const extended = includeCategory(groups, older);
  assert.deepEqual(extended[0].options[1], older);
  assert.equal(includeCategory(extended, older), extended);
  assert.equal(groups[0].options.length, 1);
});
