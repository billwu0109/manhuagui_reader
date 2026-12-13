import assert from "node:assert/strict";
import test from "node:test";
import compression from "lz-string";
import { parseDetails } from "../utils/catalog.ts";

const chapters =
  '<h4>单话</h4><div class="chapter-list"><a href="/comic/23/71.html" title="第1话">第一话</a></div>';
const warning =
  '<div id="erroraudit_show"><p><b>测试作品</b> 限制阅读 · 18岁</p><a id="checkAdult">确认继续</a></div>';
const packed =
  '<input id="__VIEWSTATE" value="' +
  compression.compressToBase64(chapters) +
  '">';
test("render the website warning before revealing any chapter or resume target", () => {
  for (const content of [chapters, packed]) {
    const gated = parseDetails(warning + content, "/comic/23/");
    assert.equal(gated.warning.message, "测试作品 限制阅读 · 18岁");
    assert.equal(gated.warning.action, "确认继续");
    assert.deepEqual(gated.sections, []);
    assert.equal(gated.confirmedFor, undefined);
    const confirmed = gated.warning.confirm();
    assert.equal(confirmed.confirmedFor, "/comic/23/");
    assert.equal(confirmed.sections[0].chapters[0].path, "/comic/23/71.html");
    assert.equal(confirmed.warning, undefined);
    assert.deepEqual(
      parseDetails(warning + content, "/comic/23/").sections,
      [],
    );
  }
});
test("missing chapter data or a region restriction stays closed", () => {
  for (const content of [
    "",
    packed + "<script>var info={block_cc:'blocked'}</script>",
  ]) {
    const gated = parseDetails(warning + content, "/comic/23/");
    assert.throws(() => gated.warning.confirm());
    assert.equal(gated.sections.length, 0);
  }
});

test("14735 style directory waits for the site region and respects exclusions", () => {
  const html =
    '<div id="erroraudit_show">地域说明</div>' +
    packed +
    "<script>var bInfo={block_cc:'JP'}</script>";
  assert.throws(() => parseDetails(html, "/comic/23/"), /确认当前地区/);
  assert.throws(
    () => parseDetails(html, "/comic/23/", "JP"),
    /未在当前地区开放/,
  );
  assert.equal(
    parseDetails(html, "/comic/23/", "CA").sections[0].chapters.length,
    1,
  );
  const gated = parseDetails(html + warning, "/comic/23/", "CA");
  assert.equal(gated.sections.length, 0);
  assert.equal(gated.warning.confirm().sections.length, 1);
});
