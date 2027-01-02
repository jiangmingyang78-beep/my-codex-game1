import { expect, test, type Page } from "@playwright/test";

// Card 1.2 acceptance 4: move, choose an upgrade, fall, play again,
// at 844x390 with touch and 1280x720 with a keyboard. The __past
// fastForward hook advances the fixed-step sim so the test does not
// wait wall-clock minutes for a level-up or a defeat; movement and
// choosing go through the real controls.
const viewports = [
  { width: 844, height: 390, touch: true },
  { width: 1280, height: 720, touch: false },
] as const;

interface PastState {
  status: string;
  time: number;
  level: number;
  hp: number;
  maxHp: number;
  wood: number;
  charcoal: number;
  xp: number;
  enemies: string[];
  enemyCount: number;
  reducedMotion: boolean;
  points: number | null;
  pendingSave: boolean;
  started: boolean;
  mode: string;
  gear: string[];
  feedback: { shakes: number; flashes: number; damageNumbers: number; puffs: number };
  gems: string[];
  fires: { id: string; fuel: number }[];
}

async function past(page: Page): Promise<PastState> {
  return page.evaluate(() => {
    const hook = (window as unknown as { __past?: PastState }).__past;
    if (!hook) throw new Error("missing __past hook");
    return {
      status: hook.status,
      time: hook.time,
      level: hook.level,
      hp: hook.hp,
      maxHp: hook.maxHp,
      wood: hook.wood,
      charcoal: hook.charcoal,
      xp: hook.xp,
      enemies: hook.enemies,
      enemyCount: hook.enemyCount,
      reducedMotion: hook.reducedMotion,
      points: hook.points,
      pendingSave: hook.pendingSave,
      started: hook.started,
      mode: hook.mode,
      gear: hook.gear,
      feedback: hook.feedback,
      gems: hook.gems,
      fires: hook.fires,
    };
  });
}

async function stage(page: Page, method: "spawn" | "placeDrop", kind: string, dx: number, dy: number): Promise<void> {
  await page.evaluate(
    ([m, k, x, y]) => {
      const hook = (
        window as unknown as {
          __past: Record<string, (kind: string, dx: number, dy: number) => unknown>;
        }
      ).__past;
      hook[m](k, x, y);
    },
    [method, kind, dx, dy] as const,
  );
}

async function openPast(page: Page): Promise<void> {
  await page.goto("/past.html?seed=1");
  await page.waitForFunction(
    () =>
      document.body.dataset.ready === "true" &&
      (window as unknown as { __past?: unknown }).__past !== undefined,
  );
  // Card 1.6: the start screen holds the run still. Set out starts
  // it as before, Standard with no gear.
  await page.getByRole("button", { name: "Set out", exact: true }).click();
  await expect
    .poll(async () => (await past(page)).started, { timeout: 10_000 })
    .toBe(true);
}

async function fastForward(page: Page, seconds: number): Promise<PastState> {
  await page.evaluate((s) => {
    const hook = (
      window as unknown as {
        __past: { fastForward: (seconds: number) => unknown };
      }
    ).__past;
    hook.fastForward(s);
  }, seconds);
  return past(page);
}

/** Advance until the hero falls, taking the first card when offered. */
async function fall(page: Page): Promise<PastState> {
  let state = await past(page);
  for (let i = 0; i < 80 && state.status !== "dead"; i++) {
    state = await fastForward(page, 30);
    if (state.status === "choosing") {
      await page.locator(".past-card").first().click();
      await expect
        .poll(async () => (await past(page)).status, { timeout: 10_000 })
        .not.toBe("choosing");
      state = await past(page);
    }
  }
  expect(state.status).toBe("dead");
  await expect(page.getByText("The hero falls")).toBeVisible();
  return state;
}

/** Put a record in the save database without going through the game. */
async function plantRecord(page: Page, key: string, text: string): Promise<void> {
  await page.evaluate(
    ([k, t]) =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open("emberwood:next", 1);
        request.onupgradeneeded = () => request.result.createObjectStore("records");
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction("records", "readwrite");
          tx.objectStore("records").put({ rev: 1, text: t }, k);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    [key, text] as const,
  );
}

async function readRecord(page: Page, key: string): Promise<string | null> {
  return page.evaluate(
    (k) =>
      new Promise<string | null>((resolve, reject) => {
        const request = indexedDB.open("emberwood:next", 1);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const get = db.transaction("records", "readonly").objectStore("records").get(k);
          get.onsuccess = () => {
            db.close();
            resolve((get.result as { text: string } | undefined)?.text ?? null);
          };
          get.onerror = () => reject(get.error);
        };
      }),
    key,
  );
}

async function expectControlsFit(page: Page, width: number, height: number): Promise<void> {
  const rects = await page.evaluate(() =>
    [...document.querySelectorAll("button, .past-hud, #fps")]
      .filter((element) => (element as HTMLElement).offsetParent !== null)
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          label: element.textContent?.trim().slice(0, 24) ?? "",
          left: rect.left,
          top: rect.top,
          right: rect.right,
          bottom: rect.bottom,
        };
      })
      .filter((rect) => rect.right > rect.left && rect.bottom > rect.top),
  );
  expect(rects.length).toBeGreaterThan(0);
  for (const rect of rects) {
    expect(rect.left, rect.label).toBeGreaterThanOrEqual(-0.5);
    expect(rect.top, rect.label).toBeGreaterThanOrEqual(-0.5);
    expect(rect.right, rect.label).toBeLessThanOrEqual(width + 0.5);
    expect(rect.bottom, rect.label).toBeLessThanOrEqual(height + 0.5);
  }
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      const a = rects[i];
      const b = rects[j];
      const overlaps = a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      expect(overlaps, `${a.label} overlaps ${b.label}`).toBe(false);
    }
  }
}

for (const viewport of viewports) {
  test.describe(`past combat ${viewport.width}x${viewport.height}`, () => {
    test.use({
      viewport: { width: viewport.width, height: viewport.height },
      hasTouch: viewport.touch,
      isMobile: viewport.touch,
    });

    test("move, choose an upgrade, fall, play again", async ({ page }) => {
      test.setTimeout(180_000);
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(`console: ${message.text()}`);
      });
      await page.goto("/past.html?seed=1");
      await page.waitForFunction(
        () =>
          document.body.dataset.ready === "true" &&
          (window as unknown as { __past?: unknown }).__past !== undefined,
      );
      await page.getByRole("button", { name: "Set out", exact: true }).click();
      await expect(page.locator(".past-hud")).toBeVisible();
      await expect(page.locator(".past-hud")).toContainText("Camp fire");
      await expect(page.locator(".past-hud")).toContainText("Wood");
      await expectControlsFit(page, viewport.width, viewport.height);

      const playerX = async () =>
        page.evaluate(
          () =>
            (window as unknown as { __graybox: { player: { x: number } } }).__graybox.player.x,
        );
      const startX = await playerX();

      // Move east through the real control for this viewport.
      if (viewport.touch) {
        // Card 1.4: the virtual stick replaced the arrow buttons.
        await expect(page.getByRole("button", { name: "Move north" })).toHaveCount(0);
        const base = page.locator(".past-stick-base");
        const box = await base.boundingBox();
        if (!box) throw new Error("no stick base box");
        const cx = box.x + box.width / 2;
        const cy = box.y + box.height / 2;
        const cdp = await page.context().newCDPSession(page);
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchStart",
          touchPoints: [{ x: cx, y: cy, id: 11 }],
        });
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x: cx + box.width / 2, y: cy, id: 11 }],
        });
        try {
          await expect.poll(playerX, { timeout: 30_000 }).toBeGreaterThan(startX);
        } finally {
          await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
          await cdp.detach();
        }
      } else {
        await page.keyboard.down("KeyD");
        try {
          await expect.poll(playerX, { timeout: 30_000 }).toBeGreaterThan(startX);
        } finally {
          await page.keyboard.up("KeyD");
        }
      }
      await page.screenshot({
        path: `test-results/past12-gameplay-${viewport.width}x${viewport.height}.png`,
      });

      // Fresh run at the camp for the upgrade/fall flow: where the
      // movement leg ended depends on frame rate under load, and a
      // hero stranded in the dark can die before levelling.
      await openPast(page);
      // Advance until an upgrade is offered, then choose with the
      // real card button (touch) or number key (keyboard).
      let state = await past(page);
      for (let i = 0; i < 20 && state.status === "running"; i++) {
        state = await fastForward(page, 15);
      }
      expect(state.status).toBe("choosing");
      const cards = page.locator(".past-card");
      await expect(cards).toHaveCount(4);
      await expectControlsFit(page, viewport.width, viewport.height);
      await page.screenshot({
        path: `test-results/past12-cards-${viewport.width}x${viewport.height}.png`,
      });
      const levelBefore = state.level;
      if (viewport.touch) await cards.first().tap();
      else await page.keyboard.press("1");
      await expect
        .poll(async () => (await past(page)).status, { timeout: 10_000 })
        .toBe("running");
      expect((await past(page)).level).toBe(levelBefore);

      // Fall: keep advancing, taking the first card whenever offered.
      for (let i = 0; i < 60 && state.status !== "dead"; i++) {
        state = await fastForward(page, 30);
        if (state.status === "choosing") {
          if (viewport.touch) await page.locator(".past-card").first().tap();
          else await page.keyboard.press("1");
          await expect
            .poll(async () => (await past(page)).status, { timeout: 10_000 })
            .not.toBe("choosing");
          state = await past(page);
        }
      }
      expect(state.status).toBe("dead");
      await expect(page.getByText("The hero falls")).toBeVisible();
      await expectControlsFit(page, viewport.width, viewport.height);
      await page.screenshot({
        path: `test-results/past12-defeat-${viewport.width}x${viewport.height}.png`,
      });

      // Play again starts a fresh run at the camp.
      const again = page.getByRole("button", { name: "Play again" });
      if (viewport.touch) await again.tap();
      else await again.click();
      await expect
        .poll(async () => (await past(page)).status, { timeout: 10_000 })
        .toBe("running");
      state = await past(page);
      expect(state.level).toBe(1);
      expect(state.hp).toBeGreaterThan(0);
      expect(state.time).toBeLessThan(5);
      expect(errors).toEqual([]);
    });
  
    // Card 1.3 acceptance 4: every creature on screen at once (own
    // silhouette each, checked by eye from the screenshot and by the
    // shape table unit test), every drop on the ground, then every
    // drop picked up through the real magnet and effect code.
    test("each creature has its own shape and each drop can be picked up", async ({ page }) => {
      test.setTimeout(180_000);
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(`console: ${message.text()}`);
      });
      const creatures = [
        "snow_weasel", "frost_rat", "ash_wolf", "shadow_lynx",
        "frost_crow", "mill_spider", "ice_ram", "cinder_husk",
      ];
      const drops = ["raw_meat", "berry", "pelt", "feather", "fiber", "stone", "charcoal", "wood"];

      await openPast(page);
      for (let i = 0; i < creatures.length; i++) {
        const angle = (i / creatures.length) * Math.PI * 2;
        await stage(page, "spawn", creatures[i], Math.cos(angle) * 64, Math.sin(angle) * 64);
      }
      await expect
        .poll(async () => (await past(page)).enemies, { timeout: 10_000 })
        .toEqual(expect.arrayContaining(creatures));
      await page.waitForTimeout(250);
      await page.screenshot({
        path: `test-results/past13-creatures-${viewport.width}x${viewport.height}.png`,
      });

      await openPast(page);
      for (let i = 0; i < drops.length; i++) {
        await stage(page, "placeDrop", drops[i], -77 + i * 22, 55);
      }
      await expect
        .poll(async () => (await past(page)).gems, { timeout: 10_000 })
        .toEqual(expect.arrayContaining(drops));
      await page.waitForTimeout(250);
      await page.screenshot({
        path: `test-results/past13-drops-${viewport.width}x${viewport.height}.png`,
      });

      await openPast(page);
      for (const kind of ["pelt", "feather", "fiber", "stone"]) {
        const before = await past(page);
        await stage(page, "placeDrop", kind, 0, 0);
        await expect
          .poll(async () => (await past(page)).xp, { timeout: 10_000 })
          .toBeGreaterThan(before.xp);
        await expect
          .poll(async () => (await past(page)).gems, { timeout: 10_000 })
          .not.toContain(kind);
      }
      for (const kind of ["charcoal", "wood"] as const) {
        await stage(page, "placeDrop", kind, 0, 0);
        await expect
          .poll(async () => (await past(page))[kind], { timeout: 10_000 })
          .toBeGreaterThan(0);
      }
      for (const kind of ["berry", "raw_meat"]) {
        // Food is only picked up once the hero is hurt; a husk on top
        // of the hero does that through the real contact rule.
        for (let i = 0; i < 5 && (await past(page)).hp >= (await past(page)).maxHp; i++) {
          await stage(page, "spawn", "cinder_husk", 0, 0);
          await expect
            .poll(async () => (await past(page)).hp, { timeout: 10_000 })
            .toBeLessThan((await past(page)).maxHp);
        }
        await stage(page, "placeDrop", kind, 0, 0);
        await expect
          .poll(async () => (await past(page)).gems, { timeout: 10_000 })
          .not.toContain(kind);
      }
      expect(errors).toEqual([]);
    });

    // Card 1.4 acceptance 1+5: a fight by a fire and the dark, plus
    // the stress field the owner measures frame rate against.
    test("fight by the fire, darkness, and stress field", async ({ page }) => {
      test.setTimeout(180_000);
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(`console: ${message.text()}`);
      });
      await openPast(page);
      const creatures = [
        "snow_weasel", "frost_rat", "ash_wolf", "shadow_lynx",
        "frost_crow", "mill_spider", "ice_ram", "cinder_husk",
      ];
      for (let i = 0; i < creatures.length; i++) {
        const angle = (i / creatures.length) * Math.PI * 2;
        await stage(page, "spawn", creatures[i], Math.cos(angle) * 70, Math.sin(angle) * 70);
      }
      await page.waitForTimeout(600);
      await page.screenshot({
        path: `test-results/past14-fire-${viewport.width}x${viewport.height}.png`,
      });
      // The ring at 70px is inside the starting blade arc (area 120,
      // 1s cooldown), so a hit lands and a damage number spawns.
      await expect
        .poll(async () => (await past(page)).feedback.damageNumbers, { timeout: 30_000 })
        .toBeGreaterThan(0);

      // The dark: camera at the lighthouse, away from both fires.
      await page.evaluate(() =>
        (window as unknown as { __graybox: { focus: (id: string) => Promise<void> } })
          .__graybox.focus("lighthouse"),
      );
      await page.waitForTimeout(400);
      await page.screenshot({
        path: `test-results/past14-dark-${viewport.width}x${viewport.height}.png`,
      });

      // Stress keeps 300 enemies alive; frame rate itself is the
      // owner's device check, not asserted here.
      await page.goto("/past.html?seed=1&stress=300");
      await page.waitForFunction(
        () =>
          document.body.dataset.ready === "true" &&
          (window as unknown as { __past?: unknown }).__past !== undefined,
      );
      await page.getByRole("button", { name: "Set out", exact: true }).click();
      await expect
        .poll(async () => (await past(page)).enemyCount, { timeout: 30_000 })
        .toBeGreaterThanOrEqual(300);
      await page.waitForTimeout(500);
      expect((await past(page)).enemyCount).toBeGreaterThanOrEqual(300);
      expect(errors).toEqual([]);
    });

    // Card 1.5 acceptance 2+4: fall, buy a skill with the points the
    // chronicle events add up to, start again and see its effect,
    // reload and see it still there. Keys outside emberwood:next:
    // do not change.
    test("fall, buy a skill, reload, and the effect stays", async ({ page }) => {
      test.setTimeout(300_000);
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(`console: ${message.text()}`);
      });
      await openPast(page);
      expect((await past(page)).maxHp).toBe(120);
      await page.evaluate(() => localStorage.setItem("emberwood:old-save", "keep-me"));
      await plantRecord(page, "emberwood:save", "old-game-save");

      // Fall until the recorded runs add up to the 2 points Max HP
      // level 1 costs (one run usually does it).
      let balance = 0;
      for (let run = 0; run < 3 && balance < 2; run++) {
        await fall(page);
        await expect
          .poll(async () => (await past(page)).pendingSave, { timeout: 10_000 })
          .toBe(false);
        balance = (await past(page)).points ?? 0;
        if (balance < 2) {
          await page.getByRole("button", { name: "Play again" }).click();
          await expect
            .poll(async () => (await past(page)).status, { timeout: 10_000 })
            .toBe("running");
        }
      }
      expect(balance).toBeGreaterThanOrEqual(2);
      await expect(page.locator(".past-points")).toContainText(`Points ${balance}`);
      await expect(page.locator(".past-defeat")).toContainText("creatures felled");
      await expectControlsFit(page, viewport.width, viewport.height);
      await page.screenshot({
        path: `test-results/past15-results-${viewport.width}x${viewport.height}.png`,
      });

      const buyMaxHp = page.getByRole("button", { name: /Max HP · Lv 0 → 1 · 2 points/ });
      await expect(buyMaxHp).toBeEnabled();
      await buyMaxHp.click();
      await expect(page.getByText("Max HP level 1 learned.")).toBeVisible({ timeout: 30_000 });
      await expect
        .poll(async () => (await past(page)).points, { timeout: 10_000 })
        .toBe(balance - 2);
      await expect(
        page.getByRole("button", { name: /Max HP · Lv 1 → 2 · 4 points/ }),
      ).toBeVisible();
      await page.screenshot({
        path: `test-results/past15-learned-${viewport.width}x${viewport.height}.png`,
      });

      // Start again: +10% max HP from the owned skill.
      await page.getByRole("button", { name: "Play again" }).click();
      await expect
        .poll(async () => (await past(page)).status, { timeout: 10_000 })
        .toBe("running");
      expect((await past(page)).maxHp).toBe(132);

      // Reload: still there, points unchanged, old keys untouched.
      await openPast(page);
      expect((await past(page)).maxHp).toBe(132);
      expect((await past(page)).points).toBe(balance - 2);
      expect(await page.evaluate(() => localStorage.getItem("emberwood:old-save"))).toBe("keep-me");
      expect(await readRecord(page, "emberwood:save")).toBe("old-game-save");
      expect(errors).toEqual([]);
    });

    // Card 1.6 acceptance 2+3: both ways to start, at this size with
    // its real input. A Standard gear run adds one past.run_ended;
    // a Free run with all 9 items adds none and earns no points.
    test("choose gear: Standard records, Free is practice", async ({ page }) => {
      test.setTimeout(300_000);
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(`console: ${message.text()}`);
      });
      const press = async (name: string | RegExp): Promise<void> => {
        const button = page.getByRole("button", { name });
        if (viewport.touch) await button.tap();
        else {
          await button.focus();
          await page.keyboard.press("Enter");
        }
      };
      const runEndedCount = async (): Promise<number> => {
        const worldId = await readRecord(page, "emberwood:next:world");
        if (!worldId) return 0;
        const text = (await readRecord(page, `emberwood:next:chronicle:${worldId}`)) ?? "";
        return text.split("past.run_ended").length - 1;
      };

      await page.goto("/past.html?seed=1");
      await page.waitForFunction(
        () =>
          document.body.dataset.ready === "true" &&
          (window as unknown as { __past?: unknown }).__past !== undefined,
      );
      await expect(page.getByRole("button", { name: "Set out", exact: true })).toBeVisible();
      await press("Choose gear");
      await expect(page.locator(".past-gear-item")).toHaveCount(9);
      await expectControlsFit(page, viewport.width, viewport.height);
      await page.screenshot({
        path: `test-results/past16-gear-${viewport.width}x${viewport.height}.png`,
      });

      // Standard: the second weapon replaces the first, a third
      // piece of gear is refused with the reason on screen.
      await press(/Iron Spear/);
      await press(/Charcoal-Tempered Blade/);
      await expect(page.getByRole("button", { name: /Iron Spear/ })).toHaveAttribute(
        "aria-pressed",
        "false",
      );
      await press(/Fur Cloak/);
      await press(/Iron Snow Boots/);
      await press(/Iron Lantern/);
      await expect(page.locator(".past-gear-note")).toContainText("2 pieces of gear");
      await expect(page.getByRole("button", { name: /Iron Lantern/ })).toHaveAttribute(
        "aria-pressed",
        "false",
      );
      await expect(page.locator(".past-gear-detail")).toContainText("Iron Lantern");
      await press("Set out");
      await expect
        .poll(async () => (await past(page)).started, { timeout: 10_000 })
        .toBe(true);
      let state = await past(page);
      expect(state.mode).toBe("standard");
      expect(state.gear).toEqual(["iron_blade", "fur_cloak", "iron_boots"]);
      // Fur cloak: health +50% on the 120 base.
      expect(state.maxHp).toBe(180);
      await page.screenshot({
        path: `test-results/past16-standard-${viewport.width}x${viewport.height}.png`,
      });

      await fall(page);
      await expect
        .poll(async () => (await past(page)).pendingSave, { timeout: 30_000 })
        .toBe(false);
      expect(await runEndedCount()).toBe(1);
      const pointsAfterStandard = (await past(page)).points ?? 0;
      await expect(page.locator(".past-gear-line")).toContainText("Fur Cloak");

      // Free: all 9 items, the practice warning before the run, and
      // nothing written when it ends.
      await press("Choose gear");
      await press("Free");
      await expect(page.locator(".past-gear-note")).toContainText(
        "not written to the chronicle and earns no points",
      );
      for (const name of [
        /Iron Spear/, /Wrought-Iron Breastplate/, /Heavy Wrought-Iron Helm/,
        /Wrought-Iron Buckler/, /Iron Lantern/, /Ember Lantern/,
      ]) {
        await press(name);
      }
      await expect(page.locator('.past-gear-item[aria-pressed="true"]')).toHaveCount(9);
      await expectControlsFit(page, viewport.width, viewport.height);
      await page.screenshot({
        path: `test-results/past16-free-${viewport.width}x${viewport.height}.png`,
      });
      await press("Set out");
      await expect
        .poll(async () => (await past(page)).mode, { timeout: 10_000 })
        .toBe("free");
      state = await past(page);
      expect(state.gear).toHaveLength(9);
      // Cloak +50%, breastplate and helm +33% each on the 120 base.
      expect(state.maxHp).toBeCloseTo(260, 0);

      await fall(page);
      await expect(page.locator(".past-defeat")).toContainText("practice, not recorded");
      expect((await past(page)).pendingSave).toBe(false);
      expect(await runEndedCount()).toBe(1);
      expect((await past(page)).points).toBe(pointsAfterStandard);
      expect(errors).toEqual([]);
    });
  });
}

// Card 1.5 acceptance 3: damaged saved text is unchanged after
// visiting the page, and the page says it cannot be read. Falling
// does not overwrite it either; the run stays unsaved with Retry.
test.describe("past damaged save", () => {
  test.use({ viewport: { width: 1280, height: 720 } });
  test("damaged chronicle is left unchanged and reported", async ({ page }) => {
    test.setTimeout(300_000);
    const worldId = "0123456789abcdef0123456789abcdef";
    const damaged = "{ this is not a chronicle";
    await openPast(page);
    await plantRecord(page, "emberwood:next:world", worldId);
    await plantRecord(page, `emberwood:next:chronicle:${worldId}`, damaged);
    await page.evaluate(() => localStorage.setItem("emberwood:old-save", "keep-me"));

    await openPast(page);
    await expect(page.locator(".past-save-note")).toContainText("cannot be read");
    await expect(page.locator(".past-save-note")).toContainText("left unchanged");
    expect((await past(page)).status).toBe("running");
    expect((await past(page)).points).toBeNull();
    expect(await readRecord(page, `emberwood:next:chronicle:${worldId}`)).toBe(damaged);
    await page.screenshot({ path: "test-results/past15-damaged-1280x720.png" });

    await fall(page);
    await expect(page.locator(".past-defeat")).toContainText("cannot be read");
    await expect
      .poll(async () => (await past(page)).pendingSave, { timeout: 10_000 })
      .toBe(true);
    await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
    await page.getByRole("button", { name: "Retry" }).click();
    await page.waitForTimeout(500);
    expect((await past(page)).pendingSave).toBe(true);
    expect(await readRecord(page, `emberwood:next:chronicle:${worldId}`)).toBe(damaged);
    expect(await readRecord(page, "emberwood:next:world")).toBe(worldId);
    expect(await page.evaluate(() => localStorage.getItem("emberwood:old-save"))).toBe("keep-me");
  });
});

// Card 1.4 acceptance 2: with reduced motion there is no shake and
// no flash, even when the hero is hurt and enemies are hit.
test.describe("past reduced motion", () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  test("shake and flash stay off", async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openPast(page);
    expect((await past(page)).reducedMotion).toBe(true);
    await stage(page, "spawn", "cinder_husk", 0, 0);
    await stage(page, "spawn", "ash_wolf", 30, 0);
    await fastForward(page, 6);
    const state = await past(page);
    expect(state.hp).toBeLessThan(state.maxHp);
    // Enemies were hit (damage numbers spawned) while shake and
    // flash stayed off: the zero counts are not an empty field.
    expect(state.feedback.damageNumbers).toBeGreaterThan(0);
    expect(state.feedback.shakes).toBe(0);
    expect(state.feedback.flashes).toBe(0);
  });
});
