// Local diagnostic only. Compare callback order, not just the final clock value.
import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

async function trace(browser, segments, method, chunk) {
  const page = await browser.newPage();
  try {
    const epoch = Date.UTC(2026, 0, 1);
    await page.clock.install({ time: epoch });
    await page.clock.pauseAt(epoch + 60000);
    await page.evaluate(() => {
      const start = Date.now();
      const events = [];
      window.readEvents = () => events;
      function record(type) {
        events.push([type, Date.now() - start, performance.now()]);
      }
      function frame() {
        record("frame");
        queueMicrotask(() => record("microtask"));
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
      setInterval(() => record("interval"), 17);
      setTimeout(() => {
        record("timeout");
        setTimeout(() => record("nested"), 3);
      }, 29);
    });
    for (const duration of segments) {
      for (let left = duration; left > 0; left -= chunk) {
        await page.clock[method](Math.min(left, chunk));
      }
      await page.evaluate(() => window.readEvents().push(["checkpoint", Date.now(), performance.now()]));
    }
    return await page.evaluate(() => window.readEvents());
  } finally {
    await page.close();
  }
}

const args = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--enable-webgl"];
async function measure(software) {
  const browser = await chromium.launch({
    args: software ? [...args, "--disable-accelerated-2d-canvas"] : args,
  });
  try {
    const results = [];
    for (const segments of [[12000], [300, 5600, 3000]]) {
      const baseline = await trace(browser, segments, "runFor", Infinity);
      assert(baseline.some(([type]) => type === "nested"));
      results.push(baseline);
      if (software) continue;
      for (const [method, chunk] of [["runFor", 1000], ["fastForward", 32], ["fastForward", 16]]) {
        const actual = await trace(browser, segments, method, chunk);
        const count = (events, key) => events.filter(([type]) => type === key).length;
        const same = JSON.stringify(actual) === JSON.stringify(baseline);
        console.log(segments, method, chunk, { same,
          frames: [count(baseline, "frame"), count(actual, "frame")],
          intervals: [count(baseline, "interval"), count(actual, "interval")] });
        if (method === "runFor") assert(same, "Chunked runFor changed callback trace");
        else assert(!same, "Negative control did not detect a clock difference");
      }
    }
    return results;
  } finally {
    await browser.close();
  }
}
const original = await measure(false);
assert.deepEqual(await measure(true), original, "Canvas option changed callback trace");
console.log("Both runFor traces matched across canvas settings");
