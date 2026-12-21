import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import test from "node:test";
import { createServer } from "../src/frontend/node_modules/vite/dist/node/index.js";
import { bindCommands } from "@/game/ui/commands";
import { useLoadoutKeyboard } from "@/game/ui/useLoadoutKeyboard";

const frontend = createRequire(new URL("../src/frontend/package.json", import.meta.url));
const { createElement } = frontend("react");
const { renderToStaticMarkup } = frontend("react-dom/server");
const Key = frontend("phaser/src/input/keyboard/keys/Key");

// Load Phaser's real keyboard modules without booting the DOM renderer in Node.
async function loadController() {
  const server = await createServer({
    configFile: false,
    root: resolve("src/frontend"),
    ssr: { noExternal: [/^phaser$/] },
    server: { middlewareMode: true, watch: null, ws: false },
    optimizeDeps: { noDiscovery: true },
    plugins: [{
      name: "keyboard-only",
      enforce: "pre",
      resolveId(id) {
        if (id === "phaser") return "\0keyboard";
        if (id === "../features/viewFeatureRegistry") return "\0features";
      },
      load(id) {
        if (id === "\0features") return "export const viewFeatures = () => []";
        if (id !== "\0keyboard") return;
        return `
          import { createRequire } from "node:module";
          const load = createRequire(${JSON.stringify(frontend.resolve("phaser"))});
          const KeyCodes = load("phaser/src/input/keyboard/keys/KeyCodes");
          const JustDown = load("phaser/src/input/keyboard/keys/JustDown");
          const Events = load("phaser/src/input/keyboard/events");
          export default { Input: { Keyboard: { KeyCodes, JustDown, Events } } };
        `;
      },
    }],
  });
  try {
    return (await server.ssrLoadModule("/src/game/input/InputController.ts")).InputController;
  } finally {
    await server.close();
  }
}

test("E and Escape survive keyup once, respect input guards and flush together", async (t) => {
  const InputController = await loadController();
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  const document = { activeElement: null };
  Object.defineProperty(globalThis, "document", { configurable: true, value: document });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  });
  const keys = new Map();
  function addKey(code) {
    const key = new Key(null, code);
    keys.set(code, key);
    return key;
  }
  const keyboard = {
    addKey,
    addKeys: (codes) => Object.fromEntries(
      Object.entries(codes).map(([name, code]) => [name, addKey(code)]),
    ),
  };
  const input = new InputController({ input: { keyboard } });
  function tap(keyCode, flags = {}) {
    const key = keys.get(keyCode);
    key.onDown({ keyCode, eventPhase: Event.AT_TARGET, timeStamp: 1, ...flags });
    key.onUp({ timeStamp: 2 });
  }
  function poll(interact, pause) {
    const action = input.poll();
    assert.deepEqual([action.interactPressed, action.pausePressed], [interact, pause]);
  }
  const E = 69;
  const ESC = 27;
  for (const code of [E, ESC]) {
    tap(code);
    poll(code === E, code === ESC);
    poll(false, false);
    for (const flags of [
      { repeat: true }, { isComposing: true }, { defaultPrevented: true },
      { eventPhase: Event.NONE },
    ]) {
      tap(code, flags);
      poll(false, false);
    }
    document.activeElement = { closest: (selector) => selector === "[data-game-input-block]" };
    tap(code);
    document.activeElement = null;
    poll(false, false);
    tap(code);
    input.flush();
    poll(false, false);
    tap(code);
    input.resetActions();
    poll(false, false);
  }
  for (const pair of [[E, ESC], [ESC, E]]) {
    for (const code of pair) tap(code);
    poll(false, true);
    poll(false, false);
  }
});

test("loadout ignores repeated Escape during prep and resupply", (t) => {
  const calls = [];
  t.after(bindCommands({ pause: () => calls.push("pause") }));
  for (const prep of [true, false]) {
    let keyDown;
    function Panel() {
      keyDown = useLoadoutKeyboard(prep, () => calls.push("close"), 1).onKeyDown;
      return null;
    }
    renderToStaticMarkup(createElement(Panel));
    const event = { key: "Escape", stopPropagation() {}, preventDefault() {} };
    keyDown({ ...event, repeat: true });
    assert.deepEqual(calls, []);
    keyDown({ ...event, repeat: false });
    assert.deepEqual(calls.splice(0), [prep ? "pause" : "close"]);
  }
});
