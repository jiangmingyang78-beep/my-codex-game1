import { entryImports } from "./survivalEntryImports.js";
import { bindSurvivalLifecycle } from "./survivalEntryLifecycle.js";

const { setSnapshotReader, bindSurvivalInputs } = entryImports;

export function launchSurvivalEntry(run) {
  bindSurvivalInputs({
    $: run.$,
    canvas: run.canvas,
    getSurvivalCamp: () => run.survivalCamp,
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
    setPhase: (nextPhase) => {
      run.phase = nextPhase;
    },
    setMuted: (nextMuted) => {
      run.muted = nextMuted;
      run.setMuted(nextMuted);
    },
    setAutoAttackEnabled: (next) => {
      run.autoAttackEnabled = next;
    },
    setShakeEnabled: (next) => {
      run.shakeEnabled = next;
    },
    setReducedMotion: run.setReducedMotion,
    setAttackBuffer: (val) => {
      run.attackBuffer = val;
    },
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
    researchTechnology: (key) => run.researchTechnology(key),
    contributeCampProject: (id) => run.contributeCampProject(id),
    openGear: () => run.openGear(),
    equipItem: (id) => run.equipItem(id),
    openPack: () => run.openPack(),
    beginCraft: (id) => run.beginCraft(id),
    cancelCraft: () => run.cancelCraft(),
    consumeProvision: (id) => run.consumeProvision(id),
    exchangeFishingFind: (id) => run.exchangeFishingFind(id),
    selectQuickSlot: (slot) => run.selectQuickSlot(slot),
    placementOptions: (material) => run.placementOptions(material),
    heldMaterial: () => run.heldMaterial(),
    heldTool: () => run.heldTool(),
    cancelPointerAction: () => run.cancelPointerAction(),
    setChosenPlan: (plan) => run.setChosenPlan(plan),
    closeBlueprintMenu: () => run.closeBlueprintMenu(),
    editableQuickSlot: (index) => run.editableQuickSlot(index),
    getPackQuickSlot: () => run.getPackQuickSlot(),
    setPackQuickSlot: (index) => run.setPackQuickSlot(index),
    paintPackQuickbar: () => run.paintPackQuickbar(),
    assignQuickSlot: (index, id) => run.assignQuickSlot(index, id),
    eat: () => run.eat(),
    writeSave: (force) => run.writeSave(force),
    survivalHud: () => run.survivalHud(),
    invalidateHeatSources: () => run.invalidateHeatSources(),
    invalidateMiniLayer: () => run.invalidateMiniLayer(),
    setSelectedOre: (ore) => run.setSelectedOre(ore),
    drawMini: () => run.drawMini(),
    paintNightForecast: () => run.paintNightForecast(),
    paintVisitorOffer: () => run.paintVisitorOffer(),
    cancelCampRaid: () => run.cancelCampRaid(),
    nearIceFishingSpot: () => run.nearIceFishingSpot(),
    fishAt: (spot) => run.fishAt(spot),
    nearNightVisitor: () => run.nearNightVisitor(),
    feedNightGuest: (guest) => run.feedNightGuest(guest),
    openWorldPicker: () => run.openWorldPicker(),
    validWorldId: (id) => run.validWorldId(id),
    changeMode: (next, worldId, preset) =>
      run.changeMode(next, worldId, preset),
    seedFromText: (text) => run.seedFromText(text),
    worldCell: (actor) => run.worldCell(actor),
    saveLandmarkTarget: (id) => run.saveLandmarkTarget(id),
    paintLandmarkControls: () => run.paintLandmarkControls(),
    clearGameplayInput: () => run.clearGameplayInput(),
    canvasTile: (x, y) => run.canvasTile(x, y),
    tappedTerrainAction: (press, cell) => run.tappedTerrainAction(press, cell),
    getCraftJob: () => run.getCraftJob(),
    getPointerPress: () => run.getPointerPress(),
    setPointerPress: (next) => run.setPointerPress(next),
    setMousePosition: (pos) => run.setMousePosition(pos),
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
