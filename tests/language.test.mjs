import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

const read = (name) => fs.readFileSync(name, "utf8");
const keys = Object.keys(JSON.parse(read("locales/zh-CN.json"))).sort();
test("every locale covers the same app strings", () => {
  for (const filename of fs
    .readdirSync("locales")
    .filter((name) => name.endsWith(".json"))) {
    const dictionary = JSON.parse(read("locales/" + filename));
    assert.deepEqual(Object.keys(dictionary).sort(), keys, filename);
    assert.ok(
      Object.values(dictionary).every(
        (value) => typeof value === "string" && value.trim().length > 0,
      ),
    );
  }
});
test("interface literals and notification keys resolve in language resources", () => {
  const files = fs
    .readdirSync("components", { recursive: true })
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => "components/" + file);
  for (const file of [
    ...files,
    "utils/downloadConfirmation.ts",
    "Application.tsx",
    "utils/alerts.ts",
  ]) {
    const tree = ts.createSourceFile(
      file,
      read(file),
      ts.ScriptTarget.Latest,
      true,
    );
    function visit(node) {
      if (
        ts.isCallExpression(node) &&
        node.expression.getText(tree) === "translate" &&
        ts.isStringLiteral(node.arguments[0])
      )
        assert.ok(
          keys.includes(node.arguments[0].text),
          file + " " + node.arguments[0].text,
        );
      if (
        ts.isVariableDeclaration(node) &&
        node.name.getText(tree) === "nativeLabels"
      )
        for (const item of node.initializer.elements)
          assert.ok(keys.includes(item.text), item.text);
      ts.forEachChild(node, visit);
    }
    visit(tree);
  }
});
