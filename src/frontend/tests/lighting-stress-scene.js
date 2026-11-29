import heroSheets from "../src/data/heroSprites.json";
import { RENDER_DEPTH, entityDepthAt } from "../src/game/renderDepth";
import { GameScene } from "../src/game/scenes/GameScene";
import { setHeroLighting } from "../src/game/textures/heroLighting";
import { HeroArtLayers } from "../src/game/world/HeroArtLayers";
import { getEternalRuntime, skipEternalPrep } from "../src/systems/eternal/eternalDirector";

export const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
export const enemyCount = 84;
const surfaces = ["clear", "scorched", "melted", "frost"];
const names = ["snow", "scorched", "water", "ice"];

async function titleButton(id) {
  const selector = `[data-ocid="title.${id}_button"]`;
  const deadline = performance.now() + 15_000;
  while (performance.now() < deadline) {
    const button = document.querySelector(selector);
    if (button && !button.disabled) return button;
    await nextFrame();
  }
  throw new Error(`Missing title button: ${id}`);
}

async function startEternal() {
  const adventure = await titleButton("adventure");
  adventure.click();
  const eternal = await titleButton("eternal");
  const original = GameScene.prototype.create;
  let scene;
  GameScene.prototype.create = function (...args) {
    original.apply(this, args);
    scene = this;
  };
  try {
    eternal.click();
    const deadline = performance.now() + 20_000;
    while (!scene?.view && performance.now() < deadline) await nextFrame();
    if (!scene?.view || !scene.session.eternal) throw new Error("Eternal failed to start");
    return scene;
  } finally {
    GameScene.prototype.create = original;
  }
}

function terrainFixture(scene) {
  const { world } = scene.session.sys;
  const { tileSize } = world;
  const event = (tx, ty, surface) => ({
    type: "element.changed", x: (tx + 0.5) * tileSize, y: (ty + 0.5) * tileSize,
    payload: { tx, ty, surface },
  });
  const field = [];
  for (let ty = 14; ty <= 25; ty++) {
    for (let tx = 7; tx <= 24; tx++) {
      if (ty >= 23 && tx >= 10 && tx <= 21) continue;
      field.push({ tx, ty, index: (tx + ty * 3) % surfaces.length });
    }
  }
  const batches = surfaces.map((_, phase) => field.map(({ tx, ty, index }) =>
    event(tx, ty, surfaces[(index + phase) % surfaces.length]),
  ));
  const swatches = surfaces.map((surface, index) => {
    const tx = 10 + index * 3;
    const events = [];
    for (let y = 23; y <= 25; y++) {
      for (let x = tx; x < tx + 3; x++) events.push(event(x, y, surface));
    }
    return { name: names[index], x: (tx + 1.5) * tileSize, y: 24.5 * tileSize, events };
  });
  scene.view.scenery.emit(swatches.flatMap(({ events }) => events).concat(batches[0]));
  return { batches, swatches };
}

function addHeroes(scene) {
  const { entities, playerTorch } = scene.view;
  const { state, sys } = scene.session;
  const { x, y } = state.hero;
  return Object.keys(heroSheets).map((id, index) => {
    if (id === state.heroId) return { id, sprite: entities.hero, art: entities.heroArt, player: true };
    const offset = [-36, 36, -72, 72][index - 1];
    const { originX, originY } = heroSheets[id];
    const sprite = scene.add.sprite(x + offset, y, `hero_sheet:${id}`, 9)
      .setOrigin(originX, originY)
      .setDepth(entityDepthAt(y, sys.world.heightTiles * sys.world.tileSize));
    if (playerTorch) setHeroLighting(sprite);
    const art = new HeroArtLayers(scene, sprite, false);
    return { id, sprite, art, player: false };
  });
}

export async function openLightingScene() {
  const scene = await startEternal();
  scene.screen = "paused";
  const { state, sys } = scene.session;
  if (state.heroId !== "lin_tinder") throw new Error("Start with Lin selected");
  const { x, y } = state.hero;
  state.elapsedSec = 380;
  state.phase = "night";
  state.rngState = 42;
  state.hero.light = sys.data.balance.stats.light.max;
  state.hero.invulnerableSec = 0;
  state.hero.attackAnimSec = 1;
  const camera = scene.cameras.main;
  camera.stopFollow().centerOn(x, y + 12);
  const { batches, swatches } = terrainFixture(scene);
  const roster = addHeroes(scene);
  const syncFacing = (facing) => {
    state.hero.facingX = facing;
    for (const { id, sprite, art, player } of roster) {
      if (player) continue;
      sprite.setFlipX(facing < 0);
      art.sync(`hero_emissive:${id}`, false, true);
    }
  };
  syncFacing(1);
  await nextFrame();
  await nextFrame();
  const sprite = scene.view.entities.hero;
  const frame = sprite.anims.currentAnim?.frames.find(({ frame }) => String(frame.name) === "9");
  if (!frame) throw new Error("Missing Lin attack frame 9");
  sprite.anims.pause(frame);
  return { scene, roster, batches, swatches, syncFacing };
}

export function addEnemies(scene) {
  const { state } = scene.session;
  skipEternalPrep(state);
  // Avoid extra director spawns in the other comparison windows on the same time scale.
  getEternalRuntime(state).spawnTimerSec = 60;
  for (let i = 0; i < enemyCount; i++) {
    const x = state.hero.x + ((i % 12) - 5.5) * 11;
    const y = state.hero.y + (Math.floor(i / 12) - 3) * 14;
    const id = `stress${i}`;
    state.enemiesById[id] = {
      id, enemyId: "frost_rat", spawnId: "eternal", x, y, homeX: x, homeY: y,
      hp: 500, nightRound: 1, phase: "chase", phaseSec: 0, cooldownSec: 0,
      dirX: 1, dirY: 0, moveIndex: 0, hitDone: false, persistent: true,
    };
  }
}

export function renderBindings({ scene, roster }) {
  const scenery = scene.view.scenery;
  const terrain = scenery.view.terrain;
  const layers = terrain.map.layers.map(({ name, tilemapLayer }) => ({
    name, pipeline: tilemapLayer?.pipeline?.name, normal: !!tilemapLayer?.tileset[0]?.image.dataSource[0]?.glTexture,
  }));
  const heroes = roster.map(({ id, sprite, art }) => {
    const fx = art.emissive;
    const selected = sprite.pipeline?.getNormalMap?.(sprite);
    const normalSlot = selected ? sprite.texture.dataSource.findIndex(({ glTexture }) => glTexture === selected) : -1;
    return {
      id, pipeline: sprite.pipeline?.name, normals: sprite.texture.dataSource.length,
      normalSlot,
      aligned: fx?.visible && fx.x === sprite.x && fx.y === sprite.y && fx.frame.name === sprite.frame.name &&
        fx.flipX === sprite.flipX && fx.originX === sprite.originX && fx.originY === sprite.originY && fx.depth === RENDER_DEPTH.heroFlame,
    };
  });
  return { layers, heroes, darkness: scenery.overlay.darkness };
}
