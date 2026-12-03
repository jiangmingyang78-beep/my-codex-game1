// @ts-check
import { setSnapshotReader } from "../game/diagnostics/report";
import { bindSurvivalInputs } from "./inputBindings.js";
import { bindSurvivalLifecycle } from "./survivalEntryLifecycle.js";

/** @param {import("./survivalRunContext").SurvivalRunContext} run */
export function launchSurvivalEntry(run) {
  bindSurvivalInputs({
    $: run.$,
    canvas: run.canvas,
    campReach: {
      getSurvivalCamp: () => run.survivalCamp,
      canReachCell: run.canReachCell,
    },
    keys: run.keys,
    autoAttackKey: run.autoAttackKey,
    terrainContent: run.terrainContent,
    oreTypes: run.oreTypes,
    getState: () => ({
      mode: run.mode,
      phase: run.phase,
      survival: run.survival,
      player: run.player,
      muted: run.muted,
      autoAttackEnabled: run.autoAttackEnabled,
      shakeEnabled: run.shakeEnabled,
      reducedMotion: run.reducedMotion,
      tick: run.tick,
    }),
    /** @param {NonNullable<typeof run.phase>} nextPhase */
    setPhase: (nextPhase) => {
      run.phase = nextPhase;
    },
    /** @param {NonNullable<typeof run.muted>} nextMuted */
    setMuted: (nextMuted) => {
      run.muted = nextMuted;
      run.setMuted(nextMuted);
    },
    /** @param {NonNullable<typeof run.autoAttackEnabled>} next */
    setAutoAttackEnabled: (next) => {
      run.autoAttackEnabled = next;
    },
    /** @param {NonNullable<typeof run.shakeEnabled>} next */
    setShakeEnabled: (next) => {
      run.shakeEnabled = next;
    },
    setReducedMotion: run.setReducedMotion,
    /** @param {NonNullable<typeof run.attackBuffer>} val */
    setAttackBuffer: (val) => {
      run.attackBuffer = val;
    },
    /** @param {NonNullable<typeof run.interactionBuffered>} val */
    setInteractionBuffered: (val) => {
      run.interactionBuffered = val;
    },
    clearDiscoveryTimer: () => clearTimeout(run.discoveryTimer),
    continueSurvival: () => run.continueSurvival(),
    togglePause: () => run.togglePause(),
    respawnSurvival: () => run.respawnSurvival(),
    modeMenu: () => run.modeMenu(),
    openTechTree: () => run.openTechTree(),
    closeTechTree: () => run.closeTechTree(),
    paintTechTree: () => run.paintTechTree(),
    /** @type {typeof run.researchTechnology} */
    researchTechnology: (key) => run.researchTechnology(key),
    /** @type {typeof run.contributeCampProject} */
    contributeCampProject: (id) => run.contributeCampProject(id),
    /** @param {string} route @param {number} day */
    deliverSupplyOrder: (route, day) => run.deliverSupplyOrder(route, day),
    openGear: () => run.openGear(),
    /** @type {typeof run.equipItem} */
    equipItem: (id) => run.equipItem(id),
    openPack: () => run.openPack(),
    /** @type {typeof run.beginCraft} */
    beginCraft: (id, batch) => run.beginCraft(id, batch),
    cancelCraft: () => run.cancelCraft(),
    /** @type {typeof run.consumeProvision} */
    consumeProvision: (id) => run.consumeProvision(id),
    /** @type {typeof run.exchangeFishingFind} */
    exchangeFishingFind: (id) => run.exchangeFishingFind(id),
    /** @type {typeof run.selectQuickSlot} */
    selectQuickSlot: (slot) => run.selectQuickSlot(slot),
    /** @type {typeof run.placementOptions} */
    placementOptions: (material) => run.placementOptions(material),
    heldMaterial: () => run.heldMaterial(),
    heldTool: () => run.heldTool(),
    cancelPointerAction: () => run.cancelPointerAction(),
    /** @type {typeof run.setChosenPlan} */
    setChosenPlan: (plan) => run.setChosenPlan(plan),
    closeBlueprintMenu: () => run.closeBlueprintMenu(),
    /** @type {typeof run.editableQuickSlot} */
    editableQuickSlot: (index) => run.editableQuickSlot(index),
    getPackQuickSlot: () => run.getPackQuickSlot(),
    /** @type {typeof run.setPackQuickSlot} */
    setPackQuickSlot: (index) => run.setPackQuickSlot(index),
    paintPackQuickbar: () => run.paintPackQuickbar(),
    /** @type {typeof run.assignQuickSlot} */
    assignQuickSlot: (index, id) => run.assignQuickSlot(index, id),
    eat: () => run.eat(),
    /** @type {typeof run.writeSave} */
    writeSave: (force) => run.writeSave(force),
    survivalHud: () => run.survivalHud(),
    invalidateHeatSources: () => run.invalidateHeatSources(),
    invalidateMiniLayer: () => run.invalidateMiniLayer(),
    /** @type {typeof run.setSelectedOre} */
    setSelectedOre: (ore) => run.setSelectedOre(ore),
    drawMini: () => run.drawMini(),
    paintNightForecast: () => run.paintNightForecast(),
    paintVisitorOffer: () => run.paintVisitorOffer(),
    cancelCampRaid: () => run.cancelCampRaid(),
    nearIceFishingSpot: () => run.nearIceFishingSpot(),
    /** @type {typeof run.fishAt} */
    fishAt: (spot) => run.fishAt(spot),
    nearNightVisitor: () => run.nearNightVisitor(),
    /** @type {typeof run.feedNightGuest} */
    feedNightGuest: (guest) => run.feedNightGuest(guest),
    openWorldPicker: () => run.openWorldPicker(),
    /** @type {typeof run.validWorldId} */
    validWorldId: (id) => run.validWorldId(id),
    /** @type {typeof run.changeMode} */
    changeMode: (next, worldId, preset) =>
      run.changeMode(next, worldId, preset),
    /** @type {typeof run.seedFromText} */
    seedFromText: (text) => run.seedFromText(text),
    /** @type {typeof run.worldCell} */
    worldCell: (actor) => run.worldCell(actor),
    /** @type {typeof run.saveLandmarkTarget} */
    saveLandmarkTarget: (id) => run.saveLandmarkTarget(id),
    paintLandmarkControls: () => run.paintLandmarkControls(),
    /** @param {string} message */
    setMessage: (message) => run.setMessage(message),
    clearGameplayInput: () => run.clearGameplayInput(),
    /** @type {typeof run.canvasTile} */
    canvasTile: (x, y) => run.canvasTile(x, y),
    /** @type {typeof run.tappedTerrainAction} */
    tappedTerrainAction: (press, cell) => run.tappedTerrainAction(press, cell),
    getCraftJob: () => run.getCraftJob(),
    getPointerPress: () => run.getPointerPress(),
    /** @type {typeof run.setPointerPress} */
    setPointerPress: (next) => run.setPointerPress(next),
    /** @type {typeof run.setMousePosition} */
    setMousePosition: (pos) => run.setMousePosition(pos),
    /** @type {typeof run.setPointerSelection} */
    setPointerSelection: (cell, tool) => run.setPointerSelection(cell, tool),
    refreshCrossModeUnlocks: () => run.refreshCrossModeUnlocks(),
  });

  setSnapshotReader(() => ({
    mode: "Survival",
    schemaVersion: run.SAVE_VERSION,
    phase: run.phase,
    seed: run.survival?.seed,
    ageSec: run.survival ? Math.floor(run.survival.age) : undefined,
    day: run.dailyClock?.day,
    weather: run.weatherMods?.name,
    raidStage: run.survival?.raid?.stage,
    hero: run.player
      ? {
          x: Math.round(run.player.x),
          y: Math.round(run.player.y),
          hp: run.player.hp,
        }
      : undefined,
  }));

  run.changeMode("survival");

  bindSurvivalLifecycle(run);

  requestAnimationFrame(run.frame);
}
