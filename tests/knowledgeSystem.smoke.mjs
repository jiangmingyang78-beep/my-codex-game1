// Run after pnpm kb:build. Exercise the same flows against source and built assets.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { createServer, preview } from "../src/frontend/node_modules/vite/dist/node/index.js";
import { galaxyFrame } from "../tools/knowledge-system/src/galaxy.js";

const configFile = fileURLToPath(new URL("../tools/knowledge-system/vite.config.mjs", import.meta.url));
const options = { host: "127.0.0.1", open: false };

async function verify(page, url, { width, height }) {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.setDefaultTimeout(10000);
  const at = (hash) => page.waitForFunction((id) => location.hash === id, hash);
  const camera = () => page.evaluate(() => {
    const { width, height, yaw, pitch, zoom, panX, panY } = window.__kb.cam;
    return { width, height, yaw, pitch, zoom, panX, panY };
  });
  await page.goto(url);
  await at("#galaxy");
  await page.waitForFunction(() => window.__kb.app.state.seconds > 0);
  await page.mouse.move(width / 2, height / 2);
  assert.equal(await page.evaluate(() => window.__kb.app.state.hovered?.id), "black-hole");
  assert.equal(await page.locator("#tip").isVisible(), false);
  await page.mouse.click(width / 2, height / 2);
  await at("#black-hole");
  await page.reload();
  await page.waitForFunction(() => window.__kb?.cam.zoom === 3.4);
  assert.equal((await camera()).pitch, 0.74);
  await page.locator("#recenter").click();
  await at("#galaxy");
  await page.waitForFunction(() => window.__kb.cam.zoom < 1.01);
  const before = await camera();
  const startDays = await page.evaluate(() => window.__kb.app.state.days);
  const drag = async (button, dx, dy) => {
    await page.mouse.move(100, 200);
    await page.mouse.down({ button });
    await page.mouse.move(100 + dx, 200 + dy);
    await page.mouse.up({ button });
  };
  await drag("left", 40, 20);
  await drag("middle", -24, 18);
  await page.mouse.wheel(0, -60);
  await page.waitForFunction(() => {
    const { goal, zoom, yaw } = window.__kb.cam;
    return goal.zoom > 1 && Math.abs(zoom - goal.zoom) < 0.003 && Math.abs(yaw - goal.yaw) < 0.003;
  });
  const moved = await camera();
  assert.notEqual(moved.yaw, before.yaw);
  assert.deepEqual([moved.panX, moved.panY], [-24, 18]);
  assert.equal(await page.evaluate(() => window.__kb.app.state.days), startDays);
  const { home } = galaxyFrame(moved);
  await page.mouse.click(home.x, home.y);
  await at("#solar");
  await page.waitForFunction((initial) => window.__kb.app.state.days > initial, startDays);
  const sun = await page.evaluate(() => {
    const cam = window.__kb.cam;
    return [cam.width / 2 + cam.offsetX, cam.height / 2 + cam.offsetY];
  });
  await page.mouse.move(...sun);
  assert.equal(await page.locator("#tip").isVisible(), true);
  assert.equal(await page.locator("#tip").textContent(), "Emberwood core");
  await page.mouse.click(...sun);
  await at("#sun");
  await page.locator("#overview").click();
  await at("#solar");
  await page.keyboard.press("Space");
  assert.equal(await page.evaluate(() => window.__kb.app.state.paused), true);
  await page.keyboard.press("g");
  await at("#galaxy");
  assert.equal(await page.locator("#tip").isVisible(), false);
  await page.locator("#q").fill("docs/HANDOFF.md");
  await page.locator("#results .k-doc").first().click();
  await page.locator("#reader article").waitFor();
  await page.keyboard.press("Escape");
  await page.locator("#reader").waitFor({ state: "hidden" });
  await page.goto(url + "#docs%2FHANDOFF.md");
  await page.waitForFunction(() => window.__kb.app.state.selected?.id === "docs/HANDOFF.md");
  await page.getByRole("button", { name: "Read document" }).click();
  assert.equal(await page.locator("#reader header code").textContent(), "docs/HANDOFF.md");
  await page.getByRole("button", { name: "Close reader" }).click();
  await page.keyboard.press("Escape");
  await at("#solar");
  await page.keyboard.press("Escape");
  await at("#galaxy");
  await page.goto(url + "#%E0%A4%A");
  await at("#galaxy");
  assert.deepEqual(errors, []);
}

async function run(browser, server, label) {
  try {
    const url = server.resolvedUrls.local[0];
    for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      const page = await browser.newPage({ viewport });
      try {
        await verify(page, url, viewport);
        console.log(`PASS ${label} ${viewport.width}x${viewport.height}`);
      } finally {
        await page.close();
      }
    }
  } finally {
    await server.close();
  }
}

const browser = await chromium.launch({ channel: existsSync(chromium.executablePath()) ? "chromium" : "chrome" });
try {
  const dev = await createServer({ configFile, server: options });
  await run(browser, await dev.listen(), "development");
  await run(browser, await preview({ configFile, preview: options }), "preview");
} finally {
  await browser.close();
}
