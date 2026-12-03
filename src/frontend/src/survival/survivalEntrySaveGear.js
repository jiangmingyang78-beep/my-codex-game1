import { entryImports } from "./survivalEntryImports.js";
import { bindSurvivalWorldFiles } from "./survivalWorldFiles.js";

const { createAdventureGear, createSurvivalSave } = entryImports;

export function wireSurvivalSaveGear(run) {
  let files;
  ({
    files,
    SAVE_VERSION: run.SAVE_VERSION,
    validWorldId: run.validWorldId,
    getActiveWorld: run.getActiveWorld,
    setActiveWorld: run.setActiveWorld,
    worldLabel: run.worldLabel,
    randomWorldId: run.randomWorldId,
    seedFromText: run.seedFromText,
    quickItem: run.quickItem,
    makeSurvival: run.saveHelperMakeSurvival,
    writeSave: run.writeSave,
    readSave: run.readSave,
    registerWorld: run.registerWorld,
    openWorldPicker: run.openWorldPicker,
  } = createSurvivalSave({
    $: run.$,
    mode: run.mode,
    contentById: run.contentById,
    contentId: run.contentId,
    initialStock: run.initialStock,
    stockLabels: run.stockLabels,
    defaultQuickbar: run.defaultQuickbar,
    terrainTile: (x, y) => run.terrainTile(x, y),
    wateringCanId: run.wateringCanId,
    plotId: run.plotId,
    wheatCropId: run.wheatCropId,
    henId: run.henId,
    sheepId: run.sheepId,
    tuning: run.tuning,
    getState: () => ({
      survival: run.survival,
      player: run.player,
      enemies: run.enemies,
      fishing: run.getFishingState().fishing,
      elementGrid: run.elementGrid,
      weatherState: run.weatherState,
      plantRegistry: run.plantRegistry,
      survivalViews: run.survivalViews,
      critterWork: run.getCritterWork(),
      phase: run.phase,
      craftJob: run.getCraftJob(),
    }),
    setPhase: (nextPhase) => {
      run.phase = nextPhase;
    },
    setMessage: (msg) => run.setMessage(msg),
    clearGameplayInput: () => run.clearGameplayInput(),
  }));

  bindSurvivalWorldFiles(run.$, files, (id) => run.changeMode("survival", id));

  ({
    itemValue: run.itemValue,
    loadout: run.loadout,
    maxHealth: run.maxHealth,
    combatWeapon: run.combatWeapon,
    renderAdventureQuests: run.renderAdventureQuests,
    interactCommissions: run.interactCommissions,
    discoverLandmark: run.discoverLandmark,
    interactLoot: run.interactLoot,
    equipItem: run.equipItem,
    updateGearHud: run.updateGearHud,
    openGear: run.openGear,
    adventureMini: run.adventureMini,
    addGearActors: run.addGearActors,
    actionTiles: run.actionTiles,
  } = createAdventureGear({
    $: run.$,
    mini: run.mini,
    defineContent: run.defineContent,
    defineContentGroup: run.defineContentGroup,
    commissionBoard: run.commissionBoard,
    landmarks: run.landmarks,
    getState: () => ({
      mode: run.mode,
      phase: run.phase,
      player: run.player,
      enemies: run.enemies,
      lit: run.lit,
      tick: run.tick,
      survival: run.survival,
    }),
    setPhase: (nextPhase) => {
      run.phase = nextPhase;
    },
    say: (...args) => run.say(...args),
    sparks: (...args) => run.sparks(...args),
    renderHud: () => run.renderHud(),
    drawMini: () => run.drawMini(),
    inView: (x, y) => run.inView(x, y),
    castShadow: (...args) => run.castShadow(...args),
    shadow: (...args) => run.shadow(...args),
    sprite: (...args) => run.sprite(...args),
    rect: (...args) => run.rect(...args),
    clearAdventureInput: () => {
      run.keys.clear();
      run.interactionBuffered = false;
      run.attackBuffer = 0;
      run.clearPointer();
    },
  }));
}
