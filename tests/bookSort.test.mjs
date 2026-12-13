import test from "node:test";
import assert from "node:assert/strict";
import { sorted } from "../utils/bookSort.ts";

const rows = [
  { title: "A10", added: 2, read: 4, size: 1, order: 2 },
  { title: "A2", updated: "2025-12-31", added: 3, size: 3, order: 1 },
  { title: "B", updated: "2026-01-01", added: 1, read: 1, size: 2, order: 3 },
];
const order = (choice) =>
  sorted(rows, choice, (row) => row).map((row) => row.title);
test("site update, local addition and reading times are independent", () => {
  assert.deepEqual(order("updated"), ["B", "A2", "A10"]);
  assert.deepEqual(order("added"), ["A2", "A10", "B"]);
  assert.deepEqual(order("read"), ["A10", "B", "A2"]);
});
test("numeric titles, download size and chapter order preserve source order", () => {
  assert.deepEqual(order("title"), ["A2", "A10", "B"]);
  assert.deepEqual(order("size"), ["A2", "B", "A10"]);
  assert.deepEqual(order("ascending"), ["A2", "A10", "B"]);
  assert.deepEqual(order("descending"), ["B", "A10", "A2"]);
  assert.deepEqual(
    rows.map((r) => r.title),
    ["A10", "A2", "B"],
  );
});
test("records without a timestamp keep their relative order after known dates", () => {
  assert.deepEqual(
    sorted([1, 2, 3, 4], "added", (n) => ({ added: n === 3 ? 12 : undefined })),
    [3, 1, 2, 4],
  );
});
