// Standalone Playwright run-code against the Vite development server.
async (page, baseURL = "http://127.0.0.1:4179/") => {
  const probe = (name, target) =>
    page.evaluate(async ({ name, target }) => {
      const probes = await import("/tests/adventure-probes.js");
      return probes[name](target);
    }, { name, target });
  const openAdventure = () => page.evaluate(() => { location.hash = "adventure"; });
  const check = (condition, label) => {
    if (!condition) throw new Error(label);
  };
  const key = async (name) => {
    const action = { Space: "attack", e: "interact", Escape: "pause" }[name];
    if (action === "interact") {
      // Wait for a simulation step before sending the one-shot interaction.
      const beforeStep = await page.evaluate(() => window.adventureQA.steps);
      await page.waitForFunction((step) => window.adventureQA.steps > step, beforeStep);
    }
    const before = await page.evaluate((action) => window.adventureQA.inputCounts[action], action);
    await page.keyboard.down(name);
    try {
      // The software reagent may have a single frame exceeding 90 ms, which is unwinded after receiving a game input confirmation.__.
      await page.waitForFunction(
        ({ action, before }) => window.adventureQA.inputCounts[action] > before,
        { action, before },
      );
    } finally {
      await page.keyboard.up(name);
    }
  };
  const start = () => page.locator('[data-ocid="title.new_game_button"]');
  const resume = () => page.locator('[data-ocid="title.continue_button"]');
  const button = (name) => page.getByRole("button", { name, exact: true });
  page.setDefaultTimeout(5000);
  const startRun = async () => {
    const existing = await resume().isEnabled();
    await start().click();
    if (existing) await button("Start new run").click();
  };
  const chooseBoon = async () => {
    const offer = page.getByRole("dialog", { name: "Choose an Ember Boon" });
    await offer.getByRole("button").first().click();
    await offer.waitFor({ state: "hidden" });
  };
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  // Observe the Vite modules used by the scene, including hot-reload URLs.
  const installProbe = () => probe("installProbe");
  const toast=(fragment)=>page.waitForFunction(text=>window.adventureQA.messages.some(label=>label.includes(text)),fragment);
  const resetProbe = () =>
    page.evaluate(() => {
      window.adventureQA.session = null;
      window.adventureQA.texture = "";
    });
  const waitRun = async (id) => {
    await page.waitForFunction((id) => window.adventureQA.session?.state.heroId === id, id, { timeout: 20000 });
    await page.waitForFunction((id) => ["hero:" + id, "hero_sheet:" + id].includes(window.adventureQA.texture) &&
      window.adventureQA.session?.state.heroId === id, id);
  };
  const toTitle = async () => {
    await key("Escape");
    await button("Return to title").click();
    await openAdventure();
    await start().waitFor();
    await resetProbe();
  };
  const teleport = (target) => probe("teleport", target);
  // Keep the live Vite module URLs available to the probes after lazy loading.
  await page.addInitScript(() => performance.setResourceTimingBufferSize(6000));
  await page.goto(baseURL);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.getByRole("heading", { name: "Emberwood: Last Torch" }).waitFor({ timeout: 30000 });
  await openAdventure();
  await start().waitFor();
  check(await resume().isDisabled(), "Please run the new wright browser session");
  await installProbe();
  check((await page.getByRole("button", { name: /Unlocked|Locked/ }).count()) === 5, "five title cards");
  await page.getByRole("button", { name: /Gale/ }).click();
  check(await start().isDisabled(), "locked new game");
  await page.locator("#hero-unlock-condition").filter({ hasText: /Old Mill Overseer/ }).waitFor();
  await page.getByRole("button", { name: /Lin/ }).click();
  await startRun();
  await start().waitFor({ state: "detached" });
  await waitRun("lin_tinder");
  check(
    await page.evaluate(() => {
      const i = window.adventureQA.session.state.inventory;
      return i.wood === 2 && i.stone === 1 && i.ration === 1;
    }),
    "Lin initial pack",
  );
  const shieldHp = await probe("shield");
  await key("Space");
  await toast("Frost Shield blocked");
  const shieldImpact = await page.evaluate(() => {
    const q = window.adventureQA;
    return {
      hp: q.session.state.enemiesById.camp_frost_rat.hp,
      guard: q.effects.some((e) => e.payload.kind === "guard" && e.payload.enemyId === "frost_rat"),
    };
  });
  check(
    shieldImpact.hp === shieldHp && shieldImpact.guard,
    `front shield HP and guard impact: ${shieldHp} HP before, ${JSON.stringify(shieldImpact)} after`,
  );
  await probe("prepareMill");
  await key("Space");
  await toast("Gale");
  await chooseBoon();
  await page.waitForFunction(() => window.adventureQA.session.state.seals.includes("old_mill_ember_seal"));
  await toTitle();
  await page.getByRole("button", { name: /Gale/ }).click();
  check(await start().isEnabled(), "Gale unlocked from normal boss hit");
  await startRun();
  await waitRun("gale_smith");
  check(
    await page.evaluate(() => {
      const { state } = window.adventureQA.session;
      return (
        state.inventory.wood === 1 &&
        state.inventory.iron_scrap === 2 &&
        state.inventory.charcoal === 1 &&
        state.hero.hp === 8
      );
    }),
    "Gale pack and HP",
  );
  await toTitle();
  const checkpoint = await page.evaluate(async () => {
    const { createMemoryStorage, createRun, getSystems, saveRun } = await import("/src/core/index.ts");
    const sys = getSystems();
    const state = createRun({ seed: 42, runId: "browser-playtest", systems: sys });
    state.inventory = { wood: 17, stone: 4, ingot: 1, ember_seal: 2 };
    state.seals = ["old_mill_ember_seal", "ice_gorge_ember_seal"];
    state.collectedPickups = [...state.seals];
    state.campLevel = 2;
    state.changesByObjectId.old_mill_gate = { opened: true };
    state.changesByObjectId.mill_overseer_spawn = { defeated: true };
    delete state.enemiesById.mill_overseer_spawn;
    const memory = createMemoryStorage();
    if (!saveRun(memory, state, sys).ok) throw new Error("Could not encode the playtest checkpoint");
    return memory.getItem(sys.data.balance.storage.runKey);
  });
  // Commit the fixture through the same revision journal as a player's save.
  const confirmation = await resume().isEnabled() ? "Replace Save" : "Confirm Import";
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    button("Import Save").click(),
  ]);
  await chooser.setFiles({
    name: "playtest-checkpoint.json",
    mimeType: "application/json",
    buffer: Buffer.from(checkpoint),
  });
  await button(confirmation).click();
  await page.getByText("Adventure save imported. Select Continue Game.", { exact: true }).waitFor();
  await page.reload();
  await openAdventure();
  await start().waitFor();
  await installProbe();
  await page.getByRole("button", { name: /Gale/ }).click();
  await resume().click();
  await waitRun("lin_tinder");
  check(
    await page.evaluate(() => {
      const s = window.adventureQA.session.state;
      return (
        s.schemaVersion === 4 &&
        s.inventory.wood === 17 &&
        s.seals.length === 2 &&
        s.changesByObjectId.old_mill_gate.opened
      );
    }),
    "continues the same-generation hero, pack, seal and gate",
  );
  await key("Escape");
  const previousSavedAt = await page.evaluate(() => {
    const { runKey } = window.adventureQA.session.sys.data.balance.storage;
    return JSON.parse(localStorage.getItem(runKey)).savedAt;
  });
  await button("Save progress").click();
  await page.waitForFunction((previousSavedAt) => {
    const { runKey } = window.adventureQA.session.sys.data.balance.storage;
    return JSON.parse(localStorage.getItem(runKey)).savedAt > previousSavedAt;
  }, previousSavedAt);
  check(
    await page.evaluate((previousSavedAt) => {
      const { runKey, runBackupKey } = window.adventureQA.session.sys.data.balance.storage;
      const run = JSON.parse(localStorage.getItem(runKey));
      const backup = JSON.parse(localStorage.getItem(runBackupKey));
      return (
        run.schemaVersion === 4 &&
        run.state.heroId === "lin_tinder" &&
        backup.state.runId === "browser-playtest" &&
        backup.savedAt === previousSavedAt &&
        backup.playtestGeneration === run.playtestGeneration
      );
    }, previousSavedAt),
    "same-generation save and backup",
  );
  await page.reload();
  await openAdventure();
  await start().waitFor();
  await installProbe();
  await resume().click();
  await waitRun("lin_tinder");
  await teleport({ x: 95.75 * 16, y: 24.5 * 16 });
  await page.keyboard.down("d");
  await page.waitForFunction(()=>window.adventureQA.session.state.regionId==="deep_woods");
  await page.keyboard.up("d");
  await toast("Entered: Shadowed Frost Bog");
  await teleport({ node: "herb", region: "deep_woods" });
  await key("e");
  await toast("Snow Herb");
  const raidDay = await page.evaluate(async () => {
    const { nextRaidDay } = await import("/src/core/cyclePressureSystem.ts");
    const { state, sys } = window.adventureQA.session;
    const { daySec, nightSec } = sys.data.balance.clock;
    const day = nextRaidDay(state.day);
    state.elapsedSec = (day - 1) * (daySec + nightSec) + daySec - 0.01;
    return day;
  });
  await page.waitForFunction((day) => {
    const raid = window.adventureQA.session.state.nightRaid;
    return raid?.round === day && raid.regionId === "deep_woods" && raid.spawnedIds.length === 1;
  }, raidDay);
  await teleport({ id: "frost_ridge_gate", dx: -17 });
  await key("e");
  await page.waitForFunction(() => window.adventureQA.session.state.changesByObjectId.frost_ridge_gate?.opened);
  await page.keyboard.down("d");
  await page.waitForFunction(() => window.adventureQA.session.state.regionId === "frost_ridge");
  await page.keyboard.up("d");
  await toast("Entered: Frost Ridge Trail");
  await teleport({ node: "ore", region: "ice_gorge" });
  await key("e");
  await toast("Iron Ore");
  await teleport({ id: "final_beacon", dx: -16 });
  await page.getByRole("button", { name: /Ridge Beacon: Ember Seals 1\/2/ }).waitFor();
  await key("e");
  await toast("Ember Seals: 1/2. Find 1 more.");
  await probe("prepareRidge");
  await page.waitForFunction(() => window.adventureQA.events.some(
    (e) => e.type === "enemy.aoe_detonated" && e.payload.enemyId === "summit_pyre_warden",
  ));
  check(
    await page.evaluate(() =>
      window.adventureQA.effects.some(
        (e) => e.payload.enemyId === "summit_pyre_warden" && e.payload.kind === "boss" && e.payload.radius > 0,
      ),
    ),
    "AoE detonation impact",
  );
  await page.evaluate(() => {
    const { state } = window.adventureQA.session;
    const boss = state.enemiesById.ridge_warden;
    Object.assign(boss, { phase: "recovery", phaseSec: 1, hp: 1 });
    Object.assign(state.hero, { x: boss.x - 16, y: boss.y, facingX: 1, facingY: 0, attackCooldownSec: 0 });
  });
  await key("Space");
  await page.getByText(/Objective: Upgrade the Campfire to Level 3/).waitFor();
  await toast("Alvin");
  await chooseBoon();
  check(
    await page.evaluate(() => window.adventureQA.session.state.inventory.ember_seal === 3),
    "legacy seal still present",
  );
  await teleport({ campfire: true, dx: -16 });
  await button("Campfire: Craft").click();
  const crafting = page.getByRole("dialog", { name: "Campfire crafting" });
  const upgrade = crafting.getByRole("listitem").filter({
    has: page.getByRole("heading", { name: "Upgrade Campfire to Level 3" }),
  });
  await upgrade.getByRole("button", { name: "Craft", exact: true }).click();
  await crafting.getByRole("button", { name: "Close" }).click();
  await page.getByText(/Objective: Reach the east end of the ridge and light the beacon/).waitFor();
  await teleport({ id: "final_beacon", dx: -16 });
  await key("e");
  const won = page.getByRole("heading", { name: "The Beacon Rekindled" });
  await won.waitFor();
  check(await won.evaluate((el) => el.classList.contains("text-ember")), "warm win heading");
  await page.getByText(/The firelight crossed the Frost Abyss/).waitFor();
  await page.waitForFunction(() => {
    const { runKey, runBackupKey } = window.adventureQA.session.sys.data.balance.storage;
    return localStorage.getItem(runKey) === null && localStorage.getItem(runBackupKey) === null;
  });
  check(
    await page.evaluate(() => {
      const { events, session } = window.adventureQA;
      return (
        session.state.changesByObjectId.final_beacon.lit &&
        events.filter((e) => e.type === "run.ended").length === 1 &&
        session.meta.notes.includes("beacon_restored")
      );
    }),
    "win settled once and unlocks camp note",
  );
  check(errors.length === 0, "page errors: " + errors.join(", "));
  return "Passed: hero selection, sprites and starting inventory, shield block, same-generation saves, gathering and raids in two regions, both Ember Seals, explosion effects, and victory.";
}
