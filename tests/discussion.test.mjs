import test from "node:test";
import assert from "node:assert/strict";
import { parseComments } from "../utils/comments.ts";
import { downloadKey, localPages, restoreTasks } from "../utils/downloads.ts";
test("comments preserve server order, plain text, and quote context", () => {
  const { threads, total } = parseComments({
    total: 2,
    commentIds: ["3,2,1", "1"],
    comments: {
      3: {
        content: "你好<br>世界 &amp; <b>Hi</b>",
        user_name: "A",
        support_count: 6,
      },
      2: { content: "B" },
      1: { content: "C" },
    },
  });
  assert.equal(total, 2);
  assert.deepEqual(
    threads.map((t) => t.entry.id),
    ["3", "1"],
  );
  assert.equal(threads[0].entry.message, "你好\n世界 & Hi");
  assert.deepEqual(
    threads[0].quotes.map((q) => q.id),
    ["1", "2"],
  );
  assert.equal(threads[0].entry.likes, 6);
});
test("empty and malformed discussions are distinct", () => {
  assert.deepEqual(
    parseComments({ total: 0, commentIds: [], comments: {} }).threads,
    [],
  );
  assert.throws(() =>
    parseComments({ total: 1, commentIds: ["1"], comments: {} }),
  );
  assert.throws(() => parseComments(null));
});
test("offline pages require complete tasks and contain no network addresses", () => {
  const chapter = { path: "/comic/22942/285127.html" };
  const key = downloadKey("tw", chapter.path);
  assert.throws(() => downloadKey("www", "/comic/2/../a.html"));
  const task = {
    book: { path: "/comic/22942/" },
    chapter,
    key,
    site: "tw",
    count: 2,
    total: 2,
    state: "complete",
  };
  assert.deepEqual(localPages(task), [
    "offline:tw/22942/285127/0",
    "offline:tw/22942/285127/1",
  ]);
  assert.throws(() => localPages({ ...task, count: 1 }));
  const restored = restoreTasks(
    ["queued", "running", "paused", "failed", "complete", "deleting"].map(
      (state) => ({ ...task, state }),
    ),
  );
  assert.deepEqual(
    restored.map((item) => item.state),
    ["paused", "paused", "paused", "failed", "complete", "deleting"],
  );
});
