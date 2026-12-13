import assert from "node:assert/strict";
import test from "node:test";
import {
  readOrganization,
  renameGroup,
  organizeBooks,
  shelfItems,
} from "../utils/shelf.ts";
const id = (value) => value;
const shelf = renameGroup(readOrganization(null), "", "追更");
const grouped = organizeBooks(shelf, ["a", "b"], "move", "追更");
const pinned = organizeBooks(grouped, ["b", "c"], "pin");
test("group changes and removal preserve pins and leave other groups intact", () => {
  const saved = readOrganization(JSON.stringify(pinned));
  const renamed = renameGroup(saved, "追更", "周刊");
  assert.deepEqual(shelfItems(["a", "b", "c"], id, renamed, "周刊"), [
    "b",
    "a",
  ]);
  const deleted = renameGroup(renamed, "周刊", "");
  assert.deepEqual(shelfItems(["a", "b", "c"], id, deleted, ""), [
    "b",
    "c",
    "a",
  ]);
  assert.deepEqual(saved.groups, ["追更"]);
  assert.deepEqual(saved.membership, { a: "追更", b: "追更" });
});
test("batch actions preserve sort for unpinned books and only forget selected items", () => {
  const all = ["d", "a", "c", "b"];
  const updated = organizeBooks(pinned, ["b"], "unpin");
  assert.deepEqual(shelfItems(all, id, updated, null), ["c", "d", "a", "b"]);
  const removed = organizeBooks(pinned, ["b"], "remove");
  assert.deepEqual(removed.membership, { a: "追更" });
  assert.deepEqual(removed.pinned, ["c"]);
  assert.deepEqual(shelfItems(all, id, removed, ""), ["c", "d", "b"]);
  assert.deepEqual(all, ["d", "a", "c", "b"]);
});
