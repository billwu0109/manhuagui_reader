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
    sections: [
      {
        label: "章节",
        chapters: [{ path: "/comic/23/567.html", title: "第一话" }],
      },
    ],
  });
});

import { organizeSections, displayedTabs } from "../utils/chapters.ts";
test("range tabs reverse a newest-first section, keep links and preserve website groups", () => {
  const chapters = Array.from({ length: 103 }, (_, index) => ({
    path: String(index + 1),
    title: "第" + (index + 1) + "話",
  })).reverse();
  chapters[89].title = "第14回";
  const [main] = organizeSections([{ label: "章节", chapters }]);
  assert.deepEqual(
    main.tabs.map((tab) => tab.label),
    ["1～30", "31～60", "61～90", "91～103"],
  );
  assert.equal(main.tabs[1].chapters[0].path, "31");
  assert.equal(main.tabs[0].chapters[13].title, "第14回");
});
test("keep website headings across page controls and preserve special titles", () => {
  const { sections } = parseDetails(
    '<h4>单话</h4><div>1-30</div><div class="chapter-list"><a href="/comic/23/7.html" title="第31话"></a></div><h4>番外篇</h4><div class="chapter-list"><a href="/comic/23/9.html" title="第2卷附录"></a></div>',
    "/comic/23/",
  );
  assert.deepEqual(
    organizeSections(sections).map((group) => group.label),
    ["单话", "番外篇"],
  );
});
test("a change in numbering suffix does not split a continuous series", () => {
  const chapters = Array.from({ length: 206 }, (_, index) => ({
    path: String(index + 1),
    title: "第" + (index + 1) + (index < 138 ? "回" : "话"),
  })).reverse();
  const groups = organizeSections([{ label: "单话", chapters }]);
  assert.equal(groups.length, 1);
  assert.deepEqual(
    groups[0].tabs.map((tab) => tab.label),
    [
      "1～30",
      "31～60",
      "61～90",
      "91～120",
      "121～150",
      "151～180",
      "181～206",
    ],
  );
  assert.equal(groups[0].tabs[4].chapters[18].title, "第139话");
});
test("overlapping numbers and extras stay under one website heading", () => {
  const chapters = [
    { path: "a", title: "第01话" },
    { path: "b", title: "第01回" },
    { path: "c", title: "特别篇" },
  ];
  const groups = organizeSections([{ label: "连载", chapters }]);
  assert.equal(groups.length, 1);
  assert.deepEqual(groups[0].tabs[0].chapters, chapters);
});

test("detail tags keep only unique category links and omit the letter index", () => {
  const details = parseDetails(
    `<a href="/list/other/">推荐</a><ul class="detail-list cf"><li>
 <a href="/list/2016/">2016年</a><a href="/list/japan/">日本漫畫</a>
 <a href="/list/g/">G</a><a href="/list/rexue/">熱血</a><a href="/list/rexue/">熱血</a>
 <a href="/author/1/">作者</a><a href="/list/../">无效</a></li></ul>`,
    "/comic/23/",
  );
  assert.deepEqual(details.tags, [
    { value: "2016", label: "2016年" },
    { value: "japan", label: "日本" },
    { value: "rexue", label: "熱血" },
  ]);
});

test("metadata stays scoped to this title and supports traditional Chinese", () => {
  const details = parseDetails(
    `<div class="book-title"><h2>別名</h2></div><ul class="detail-list"><li><a href="/author/3/">甲</a><a href="/author/4/">乙</a><a href="/comic/88/">別名</a></li><li class="status">連載中 [2026-12-10]</li></ul><a href="/author/5/">丙</a>`,
    "/comic/88/",
  );
  assert.equal(details.updated, "2026-12-10");
  assert.equal(details.status, "連載中");
  assert.equal(details.authors, "甲、乙");
  assert.equal(details.aliases, "別名");
});
test("reverse display starts with the last range and leaves reader order intact", () => {
  const chapters = Array.from({ length: 32 }, (_, i) => ({
    title: "第" + (i + 1) + "话",
    path: String(i),
  }));
  const [group] = organizeSections([{ label: "单话", chapters }]);
  const reversed = displayedTabs(group.tabs, true);
  assert.deepEqual(
    reversed[0].chapters.map((item) => item.title),
    ["第32话", "第31话"],
  );
  assert.equal(group.tabs[0].chapters[0].title, "第1话");
});
test("author links keep exact site IDs for coauthors and reject external destinations", () => {
  const details = parseDetails(
    '<ul class="detail-list"><li><a href="/author/3/">甲</a><a href="/author/4/">乙</a><a href="https://invalid.test/author/3/">甲</a></li></ul>',
    "/comic/88/",
  );
  assert.deepEqual(details.authorLinks, [
    { name: "甲", path: "/author/3/" },
    { name: "乙", path: "/author/4/" },
  ]);
});
test("author results reuse the book grid with validated next pages", () => {
  const html = '<div class="book-result">' + sample + "</div>";
  assert.equal(
    parseCatalog(html + '<a href="/author/123/index_p2.html">下一頁</a>', true)
      .next,
    "/author/123/index_p2.html",
  );
  assert.equal(
    parseCatalog(
      html + '<a href="/author/123/../index_p2.html">下一頁</a>',
      true,
    ).next,
    undefined,
  );
});

test("19057 preserves the website order of split parts and their links", () => {
  // Synthetic newest-first HTML, using the chapter names from the screenshot.
  const titles = [
    "第10回后篇",
    "第10回",
    "第10回前篇",
    "第09回后篇",
    "第09回中",
    "第09回",
    "第08回前篇",
    "第07回后篇",
    "第07回中篇",
    "第07回前篇",
    "第06回后篇",
    "第06回中篇",
    "第06回前篇",
    "第5回后篇",
    "第05回",
    "第04回",
    "第03回",
    "第02回",
    "第01回下",
    "第01回",
  ];
  const links = titles.map(
    (title, i) => `<a href="/comic/19057/${i + 1}.html" title="${title}"></a>`,
  );
  const { sections } = parseDetails(
    `<h4>单话</h4><div class="chapter-list">${links.join("")}</div>`,
    "/comic/19057/",
  );
  const [main] = organizeSections(sections);
  const list = main.tabs[0].chapters;
  assert.deepEqual(
    list.map((c) => c.title),
    [...titles].reverse(),
  );
  assert.equal(list[0].path, "/comic/19057/20.html");
  assert.deepEqual(
    displayedTabs(main.tabs, true)[0].chapters,
    sections[0].chapters,
  );
  assert.equal(sections[0].chapters[0].title, "第10回后篇");
});

test("keep interleaved extras and split parts across tab boundaries in both directions", () => {
  const chapters = Array.from({ length: 29 }, (_, i) => ({
    title: `第${i + 1}話`,
    path: String(i),
  }));
  for (const title of ["第30話上", "幕間", "第30話", "第30話後篇"]) {
    chapters.push({ title, path: title });
  }
  for (const source of [chapters, [...chapters].reverse()]) {
    const [main, extras] = organizeSections([
      { label: "單話", chapters: source },
      { label: "番外篇", chapters: source },
    ]);
    assert.deepEqual(
      main.tabs.flatMap((t) => t.chapters),
      chapters,
    );
    assert.deepEqual(
      extras.tabs.flatMap((t) => t.chapters),
      source,
    );
    assert.deepEqual(
      displayedTabs(main.tabs, true).flatMap((t) => t.chapters),
      [...chapters].reverse(),
    );
  }
});
