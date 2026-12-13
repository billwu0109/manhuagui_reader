import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

const dialogs = [];
globalThis.downloadDialogs = dialogs;
const hooks = registerHooks({
  resolve(name, context, next) {
    if (name !== "react-native") return next(name, context);
    return {
      shortCircuit: true,
      url:
        "data:text/javascript," +
        encodeURIComponent(
          "export const Alert={alert:(...args)=>globalThis.downloadDialogs.push(args)}",
        ),
    };
  },
});
const { confirmDownload } = await import("../utils/downloadConfirmation.ts");
hooks.deregister();

test("each batch requires a new explicit confirmation, cancellation never starts it", () => {
  let count = 0;
  const start = () => count++;
  const ask = (n) => confirmDownload((s) => s, n, start);
  ask(0);
  assert.equal(dialogs.length, 0);
  ask(3);
  const [, message, buttons, options] = dialogs[0];
  assert.match(message, /3 章/);
  assert.match(message, /封禁当前公网 IP/);
  assert.equal(options.cancelable, true);
  assert.equal(buttons[0].style, "cancel");
  buttons[0].onPress?.();
  assert.equal(count, 0);
  ask(2);
  assert.equal(dialogs.length, 2);
  assert.equal(count, 0);
  dialogs[1][2][1].onPress();
  assert.equal(count, 1);
  ask(1);
  assert.equal(dialogs.length, 3);
  assert.equal(count, 1);
});
