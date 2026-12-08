// Run from any directory. Vite only loads the same TypeScript rule modules used by the game.
import { createServer } from "../src/frontend/node_modules/vite/dist/node/index.js";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { createHash } from "node:crypto";

const root = fileURLToPath(new URL("../", import.meta.url));
const server = await createServer({ configFile: false, root, appType: "custom",
  resolve: { alias: { "@": resolve(root, "src/frontend/src") } },
  server: { middlewareMode: true, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true, include: [] } });
try {
  const load = path => server.ssrLoadModule("/src/frontend/src/" + path + ".ts");
  const { Simulation } = await load("core/simulation");
  const { createRun } = await load("core/run");
  const { getSystems, systemsForArena } = await load("core/systems");
  const { encodeRun, parseSnapshot, parseEnvelope } = await load("core/runSaveEnvelope");
  const { getInkState } = await load("features/ink/sim/inkPolarity");
  const { INK_LIMITS, INK_STAGES } = await load("features/ink/sim/inkAbilityConfig");
  const { solidAt } = await load("systems/world/collision");
  const { chooseAdventureBoon } = await load("systems/combat/adventureBoonRewards");
  const { EVT } = await load("core/events");
  // Reference mode changes only this SSR process, so both reports can be replayed from this checkout.
  const reference = process.argv.includes("--reference");
  if (reference) INK_LIMITS.sealRadiusTiles = 3.5;
  const base = getSystems();
  const strategies = ["baseline", "aggressive", "reshape", "stress"];
  const runs = 250, hz = 60, ticks = hz * 24, decision = 12;
  const firstSeed = 224500;
  const hash = createHash("sha256");
  const groups = strategies.map(() => []);
  const round = n => Number(n.toFixed(4));

  function battle(seed, sys, policy) {
    const config = { seed, systems: sys, runId: "ink-bench-" + seed };
    let run = createRun(config);
    const { world, data } = sys, size = world.tileSize;
    // Shared field checkpoint: start outside camp at dusk or midnight.
    const angle = seed * 2.399963229728653;
    for (let i = 0; i < 64; i++) {
      const tx = Math.floor(world.campfire.x / size + 9 * Math.cos(angle + i / 8));
      const ty = Math.floor(world.campfire.y / size + 9 * Math.sin(angle + i / 8));
      if (solidAt(world, run.changesByObjectId, tx, ty)) continue;
      run.hero.x = (tx + 0.5) * size;
      run.hero.y = (ty + 0.5) * size;
      break;
    }
    run.elapsedSec = data.balance.clock.daySec + (seed % 2 ? 70 : 5);
    run.phase = "night";
    run.hero.inFire = false;
    run.hero.hunger = seed % 4 === 0 ? 2 : 35;
    run.hero.light = seed % 4 === 1 ? 3 : 40;
    run.inventory.resin_torch = 2;
    let sim = new Simulation(run, sys);
    let played = 0, casts = 0, attempts = 0, written = 0, kills = 0, torn = 0;
    let reloads = 0, early = 0, lastCast = -Infinity, cause = null, stage4At = null;
    const dwell = [0, 0, 0, 0, 0], newlySafe = new Set();
    const moves = [[1,0],[0,1],[-1,0],[0,-1]];
    while (played < ticks && run.status === "playing") {
      const frame = played / decision;
      const ink = getInkState(run);
      if (run.emberBoons?.offers.length)
        chooseAdventureBoon(run, sys, run.emberBoons.offers[0]);
      const [moveX,moveY] = moves[(Math.floor(frame / 7) + seed) % 4];
      const input = {moveX, moveY, attackPressed: true};
      if (policy === "aggressive") {
        if (ink.stage < (frame < 15 ? 2 : 3)) input.inkAction = "step_stage";
        if (frame === 15 || frame === 60) input.itemId = "resin_torch";
      } else if (policy !== "baseline") {
        if (ink.stage < 4) input.inkAction = "step_stage";
        else if (policy === "reshape" && !ink.seal?.active) input.inkAction = "toggle_seal";
        else if (policy === "stress" || frame % 9 === 0) {
          input.inkAction = casts % 2 ? "reshape_invert" : "reshape";
          attempts++;
        }
        input.interactPressed = ink.stage === 4;
      }
      if (policy === "stress" && casts > reloads && reloads < 4 && played - lastCast === decision) {
        const decoded = parseEnvelope(encodeRun(run, played, true));
        if (!decoded.ok) throw Error(decoded.reason);
        const saved = parseSnapshot(decoded, sys);
        if (!saved.ok) throw Error(saved.reason);
        run = createRun(config, saved.snapshot);
        sim = new Simulation(run, sys);
        reloads++;
      }
      // Count actual live ticks; stop at death even inside a decision interval.
      sim.advanceFrame(1/hz,input);
      let live = 1;
      for (; live < decision && run.status === "playing"; live++) sim.stepTicks(1);
      const stage = getInkState(run).stage;
      dwell[stage] += live;
      if (stage === 4 && stage4At === null) stage4At = played;
      const events = sim.state.drainEvents();
      const cast = events.find(e => e.type === EVT.inkWorldReshaped);
      for (const e of events) {
        if (e.type === EVT.hit && e.payload.kind === "hurt" && e.payload.hp === 0) cause = e.payload.cause;
        if (e.type === EVT.enemyDefeated) kills++;
        if (e.type === EVT.notice && e.payload.message?.startsWith("Tore an Ink Rift")) torn++;
        if (cast && e.type === "element.steam") newlySafe.add(e.x + "," + e.y);
      }
      if (cast) {
        if ((played-lastCast)/hz + 1e-6 < INK_LIMITS.reshapeCooldownSec) early++;
        lastCast = played;
        casts++;
        written += cast.payload.modifiedCells;
      }
      played += live;
    }
    if (!(run.status === "dead" || (run.status === "playing" && played === ticks)))
      throw Error("Unexpected or censored endpoint: " + run.status);
    const ink = getInkState(run);
    return { seed, seconds: played/hz, dead: run.status === "dead", cause,
      hpCapLoss: ink.maxHpPenalty, written, casts, attempts, early, reloads, kills, torn,
      distinctMeltPositions: newlySafe.size, scars: ink.scarMask.size,
      coveragePct: 100*ink.scarMask.size/(world.widthTiles * world.heightTiles),
      stage4At, dwell };
  }

  for (let i = 0; i < runs; i++) {
    const seed = firstSeed + i;
    const sys = systemsForArena(base, seed);
    for (const [index, policy] of strategies.entries()) {
      const row = battle(seed, sys, policy);
      groups[index].push(row);
      hash.update(JSON.stringify([policy,row])+"\n");
    }
  }
  function summarize(rows) {
    const mean = key => round(rows.reduce((sum,r) => sum+r[key],0)/rows.length);
    const deaths = rows.filter(r => r.dead);
    const causes = {};
    for (const row of deaths) {
      const cause = row.cause ?? "unattributed";
      causes[cause] = (causes[cause] ?? 0) + 1;
    }
    const deathShare = key => deaths.length ? round(100*(causes[key] ?? 0)/deaths.length) : null;
    const entered = rows.filter(r => r.stage4At !== null);
    const quick = entered.filter(r => r.dead && r.seconds - r.stage4At/hz <= 3);
    return { runs: rows.length, survivedHorizon: rows.length-deaths.length,
      meanSurvivalSec: mean("seconds"), meanHpCapLoss: mean("hpCapLoss"),
      deathsByFinalHit: causes, hungerPctOfDeaths: deathShare("hunger"),
      torchPctOfDeaths: deathShare("darkness"), meanKills: mean("kills"),
      meanWrittenCells: mean("written"), meanScarCoveragePct: mean("coveragePct"),
      meanScars: mean("scars"), meanDistinctSteamPositionsDuringCast: mean("distinctMeltPositions"),
      meanRifts: mean("torn"), meanAttempts: mean("attempts"), meanCasts: mean("casts"),
      meanReloads: mean("reloads"), meanCastsInsideCooldown: mean("early"),
      stage4Entries: entered.length, deathsWithin3sOfStage4: quick.length,
      meanSecondsByStage: [0,1,2,3,4].map(i=>round(rows.reduce((s,r)=>s+r.dwell[i],0)/hz/rows.length)) };
  }
  const results = Object.fromEntries(strategies.map((s,i)=>[s,summarize(groups[i])]));
  const {baseline,aggressive,reshape,stress} = results;
  const warnings = {
    sustainedStageDominates: [aggressive, reshape].some(r=>
      (r.meanSurvivalSec >= baseline.meanSurvivalSec * 1.1 && r.meanKills >= baseline.meanKills) ||
      (r.meanKills >= baseline.meanKills + Math.max(0.25, baseline.meanKills * 0.1) && r.meanSurvivalSec >= baseline.meanSurvivalSec)),
    stage4AlwaysFatalWithin3s: reshape.stage4Entries > 0 && reshape.stage4Entries === reshape.deathsWithin3sOfStage4,
    allUnsealedStressRunsDeadByHorizon: stress.survivedHorizon === 0,
    reloadBypassesCooldown: stress.meanCastsInsideCooldown > 0,
  };
  console.log(JSON.stringify({ sealRadiusTiles: INK_LIMITS.sealRadiusTiles, firstSeed, runsPerPolicy:runs, hz, horizonSec:ticks/hz, decisionTicks:decision,
    stageDrain:[0,1,2,3,4].map(i=>INK_STAGES[i].hpDrainPerSec), paperSoulDrain:INK_LIMITS.paperSoulDrainPerSec,
    results,warnings, traceSha256:hash.digest("hex") },null,2));
} finally { await server.close(); }
