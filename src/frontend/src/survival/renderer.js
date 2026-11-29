import { drawEncounterProp } from "../game/textures/encounterProps.ts";
import { drawIceFishingHole } from "../game/textures/iceFishingArt.ts";
import { drawNightVisitor } from "../game/textures/nightVisitorArt.ts";
import { survivalAnimalFrame } from "../game/textures/survivalAnimalArt.ts";
import {
  drawBerryFeeder,
  drawFeedingTrough,
  drawHearthFixtures,
  drawRepairedWell,
  drawRestMat,
  drawStakeRing,
} from "../game/textures/survivalCampProjectArt.ts";
import { shoreMaterial } from "../game/textures/survivalShoreArt.ts";
import { despawnAlpha } from "../systems/combat/spawnRules.ts";
import { carriedCritterItem } from "../systems/survival/campCritterWork.ts";
import { critterHopHeight } from "../systems/survival/campCritters.ts";
import { hearth } from "../systems/survival/campProjects.ts";
import { encounterById } from "../systems/survival/encounterCatalog.ts";
import { getPlantDef } from "../systems/survival/plantSystem.ts";
import {
  COAL_VEIN,
  WORLD_MAX,
  WORLD_MIN,
  SURVIVAL_BIOMES as biomes,
  survivalCellCoordinates as cellCoordinates,
  survivalCellKey as cellKey,
  solidSurvivalTerrain as solidTerrain,
} from "../systems/survival/survivalBiomes.ts";
import { lerp, seededValue } from "../systems/survival/survivalNoise.ts";
import { hearthFixtures } from "./campTechAndCraft.js";
import {
  animalArt,
  animalFeedTime,
  createSealRunes,
  deep,
  dullSealRune,
  enemyArt,
  heroArt,
  heroCloth,
  ink,
  ivory,
  pedestalArt,
  shade,
  silver,
  slate,
} from "./characterSprites.js";
import {
  DROP_TIME,
  HEIGHT,
  SIZE,
  WIDTH,
  buildLightRadius,
  clamp,
  distance,
  easeOut,
  hash,
  point,
  tileColors,
} from "./config.js";
import { itemArt } from "./itemSprites.js";
import { makeCanvas, tone } from "./terrainSprites.js";
import { tilePoint } from "./worldMap.js";

const walkFrames = [
  [[-2, 0], [2, 0], 0, -0.28],
  [[-3, -1], [2, 1], -1, -0.09],
  [[-2, -2], [1, 0], 0, 0.18],
  [[-2, 0], [2, 0], 0, 0.3],
  [[-2, 1], [3, -1], -1, 0.07],
  [[-1, 0], [2, -2], 0, -0.14],
];

// Each frame is [reach from the body, shoulder height, tool angle, body lift].
const actionFrames = {
  attack: [
    [7, -6, -0.58, -1],
    [10, -5, 0, 0],
    [9, -4, 0.57, 0],
    [7, -3, 1.02, 1],
    [5, -4, 0.7, 0],
  ],
  shoot: [
    [7, -6, 0, -1],
    [8, -6, 0, -1],
    [7, -5, 0.12, 0],
    [5, -4, 0.44, 0],
  ],
  chop: [
    [8, -6, 0.12, 0],
    [10, -4, 0.85, 1],
    [7, -4, 1.25, 1],
    [5, -6, -0.7, 0],
    [5, -7, -1.03, -1],
  ],
  dig: [
    [8, -5, 0.58, 0],
    [10, -3, 1.04, 1],
    [9, -4, 0.77, 1],
    [5, -6, -0.45, 0],
  ],
  reach: [
    [5, -4, 0.8, 0],
    [8, -3, 1.27, 1],
    [9, -3, 1.36, 1],
    [5, -4, 0.7, 0],
  ],
  pour: [
    [6, -5, 0.62, 0],
    [8, -4, 1.16, 0],
    [8, -4, 1.65, 1],
    [7, -5, 1.5, 0],
    [5, -4, 0.52, 0],
  ],
  craft: [
    [5, -5, -0.6, 0],
    [6, -7, -0.92, -1],
    [9, -4, 0.5, 1],
    [7, -4, 1.07, 1],
    [5, -6, -0.54, 0],
    [8, -4, 0.82, 1],
    [6, -5, 0.34, 0],
  ],
};

const plotSoilArt = [false, true].map((wet) => {
  const canvas = makeCanvas(16, 16);
  const g = canvas.getContext("2d");
  g.fillStyle = "#302732";
  g.fillRect(0, 0, 16, 16);
  g.fillStyle = wet ? "#57413a" : "#79533e";
  g.fillRect(1, 2, 14, 12);
  for (let row = 4; row <= 12; row += 4) {
    g.fillStyle = "#382b2b";
    g.fillRect(2, row, 12, 1);
    g.fillStyle = wet ? "#71625a" : "#946f50";
    g.fillRect(3, row + 1, 8, 1);
    if (wet) {
      g.fillStyle = "#7f7c6b";
      g.fillRect(11, row + 1, 2, 1);
    }
  }
  return canvas;
});

// Thrown item arc: gravity, damped bounces, landing cushion (returns height and squash).
function bounceArc(t, v0, g = 560, restitution = 0.42) {
  let time = t;
  let v = v0;
  for (let n = 0; n < 4; n++) {
    const flight = (2 * v) / g;
    if (time < flight)
      return { z: v * time - 0.5 * g * time * time, since: -1 };
    time -= flight;
    v *= restitution;
    if (time < 0.07 && n < 3) return { z: 0, since: time };
  }
  return { z: 0, since: -1 };
}

export function createSurvivalRenderer(deps) {
  const {
    ctx,
    canvas,
    camp,
    getWell,
    altars,
    gate,
    core,
    enemyProjectiles,
    enemyAoeZones,
    tuning,
    contentId,
    paintElementRect,
    survivalViews,
    weatherRenderer,
    rainArt,
    wildPlants,
    oreTypes,
    rockArt,
    plantArt,
    cultivatedPlantArt,
    cultivatedPlantStages,
    wildAnimalArt,
    wildSpeciesById,
    getState,
    unloadDistantChunks,
    containsTile,
    terrainTile,
    biomeAt,
    spawnView,
    drawRaidMarker,
    applyLighting,
    postProcess,
    drawParticles,
    castShadow,
    campProjectDone,
    campProjectPoint,
    drawCampProject,
    fenceNeighbors,
    getTerrainHelpers,
    windAt,
    iceFishingSpotAt,
    rockMaterial,
    wildPlantAt,
    veinAt,
    cultivatedAt,
    harvestResource,
    harvestable,
    canReachCell,
    hoverCell,
    facingCell,
    canvasTile,
    heldQuickItem,
    heldTool,
    heldMaterial,
    getChosenPlan,
    checkBuildPlacement,
    loadout,
    combatWeapon,
    target,
    shieldRaised,
    drawArrows,
    addGearActors,
    drawMini,
    resetMiniClock,
    nightGuests,
    getCampCritters,
    getCritterWork,
    getCritterGiftBubble,
    getFishingState,
    getCraftJob,
    getNaturalHits,
    getDropMotion,
    getWildlife,
    getPointerPress,
  } = deps;

  const sealRunes = createSealRunes(altars);
  let visibleCells = null;
  let camSX = null;
  let camSY = null;

  function rect(color, x, y, w, h) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }

  function sprite(art, x, y, mirror = false) {
    const left = Math.round(x) - art.anchorX;
    const top = Math.round(y) - art.anchorY;
    if (!mirror) {
      ctx.drawImage(art.image, left, top);
      return;
    }
    ctx.save();
    ctx.translate(2 * Math.round(x) + 1, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(art.image, left, top);
    ctx.restore();
  }

  function tiles() {
    const { mode, survival, seededWorld, camera, tick } = getState();
    const {
      drawShores,
      groundTexture,
      waterTexture,
      tuftSprite,
      drawTree,
      getFoliage,
      edgeInfo,
      edgeDither,
    } = getTerrainHelpers();
    const x0 = Math.floor(camera.x / SIZE) - 1;
    const x1 = Math.floor((camera.x + 384) / SIZE) + 1;
    const y0 = Math.floor(camera.y / SIZE) - 1;
    const y1 = Math.floor((camera.y + 224) / SIZE) + 1;
    const trees = [];
    const tufts = [];
    const waterFrame = Math.floor(tick * 3.4) & 3;
    const naturalHits = getNaturalHits();
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (!containsTile(tx, ty)) continue;
        const type = terrainTile(tx, ty);
        const x = tx * SIZE;
        const y = ty * SIZE;
        const r = hash(tx, ty);
        const biome = biomeAt(tx, ty);
        const icyBank = type === 4 && iceFishingSpotAt({ x: tx, y: ty });
        const land =
          type === 5
            ? tileColors[5]
            : icyBank
              ? tileColors[4]
              : seededWorld && type === 2
                ? "#52614e"
                : (biome?.land ?? tileColors[type]);
        const detail = icyBank
          ? "#7597a6"
          : (biome?.detail ??
            (type === 2 ? "#526348" : type === 4 ? "#34606a" : "#3d5840"));
        const variant = Math.floor(hash(tx, ty, 11) * 6);
        if (type === 5) {
          ctx.drawImage(waterTexture(variant & 1, waterFrame), x, y);
        } else {
          ctx.drawImage(
            groundTexture(
              land,
              detail,
              icyBank ? 4 : (biome?.floor ?? type),
              variant,
            ),
            x,
            y,
          );
        }
        const edge = edgeInfo(tx, ty, land, type);
        if (type !== 5) {
          for (let i = 0; i < 4; i++) {
            if (edge.dith[i]) ctx.drawImage(edgeDither(edge.dith[i], i), x, y);
          }
        }
        drawShores(
          ctx,
          x,
          y,
          type,
          edge,
          waterFrame,
          icyBank ? biomes[4] : biome,
          variant,
        );
        if (type === 5) {
          continue;
        }
        if (type === 9) {
          rect("#444752", x, y, 16, 16);
          rect("#838792", x, y + 1, 14, 3);
          rect("#30333a", x + 2, y + 11, 14, 4);
        } else if (type === 6 || type === COAL_VEIN) {
          const material = rockMaterial(tx, ty, type, biome);
          const rockVariant = seededValue(survival?.seed ?? 0, tx, ty, 104);
          const hits = naturalHits.get(cellKey(tx, ty)) ?? 0;
          ctx.drawImage(rockArt.frame(material, rockVariant, hits), x, y);
        } else if (
          (!biome && (type === 3 || type === 7)) ||
          (seededWorld && type === 7)
        ) {
          rect(type === 3 ? "#4d4b45" : "#5d505e", x + 1, y + 1, 14, 1);
          rect("#2a2b34", x, y + 15, 16, 1);
          rect("#282936", x + (ty % 2 ? 4 : 12), y + 2, 1, 9);
          if (r > 0.67) rect("#786450", x + 3, y + 11, 2, 1);
        } else {
          if (type === 1 && r > 0.9) {
            rect("#e9bf7f", x + 9, y + 4, 2, 2);
            rect("#c78e78", x + 5, y + 12, 2, 2);
            rect("#fff0c4", x + 9, y + 4, 1, 1);
          }
          if (biome === biomes[4] && r > 0.54) {
            rect("#9caaab", x + 10, y + 3, 3, 1);
            rect("#dbe8ea", x + 10, y + 3, 1, 1);
          }
          if (biome === biomes[7] && r > 0.62) {
            rect("#e0a59e", x + 4, y + 5, 2, 2);
            rect("#dfc481", x + 11, y + 10, 2, 2);
            rect("#fff0e0", x + 4, y + 5, 1, 1);
          }
          if (type === 0 && (r > 0.25 || mode === "survival")) {
            trees.push([x, y, r, biome]);
          } else if (biome && biome.floor !== 3 && hash(tx, ty, 41) > 0.38) {
            tufts.push([tx, ty, x, y, biome]);
          }
          const wildPlant = wildPlantAt(tx, ty, type, biome);
          if (wildPlant) sprite(plantArt[wildPlant], x + 8, y + 9);
        }
      }
    }
    for (const [tx, ty, x, y, biome] of tufts) {
      const f = getFoliage(tx, ty);
      const wind = windAt(x, y) * 1.2 + (f ? f.x : 0);
      const lean = Math.round(clamp(wind, -3, 3));
      const ox = Math.floor(hash(tx, ty, 42) * 9);
      const oy = Math.floor(hash(tx, ty, 43) * 6);
      const color =
        hash(tx, ty, 44) > 0.5 ? tone(biome.detail, 0.12) : biome.detail;
      ctx.drawImage(tuftSprite(color, lean), x + ox - 3, y + oy + 3);
    }
    for (const [x, y, r] of trees) {
      const ty = y / SIZE;
      const tx = x / SIZE;
      if (
        [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ].some(([dx, dy]) => !solidTerrain(terrainTile(tx + dx, ty + dy)))
      ) {
        castShadow(x + 8, y + 11, 10, 4, r * 0.5 + 0.5);
      }
    }
    for (const [x, y, r, biome] of trees) {
      drawTree(x, y, r, biomes.indexOf(biome), x / SIZE, y / SIZE);
    }
  }

  function shadow(x, y, w) {
    castShadow(x, y + 3, w * 0.67, 3, 0.55);
    rect("#121c25", x - w / 2, y + 3, w, 3);
  }

  function altarDraw(a, i) {
    const { lit } = getState();
    const { flame } = getTerrainHelpers();
    const { x, y } = point(a.x, a.y);
    if (!inView(x, y)) return;
    const active = lit.has(a.sealId);
    castShadow(x, y + 3, 13, 4, 0.63);
    sprite(pedestalArt, x, y);
    sprite(active ? sealRunes[i] : dullSealRune, x, y - 4);
    if (active) flame(x, y - 15, a.color);
  }

  function gateDraw() {
    const { lit, tick } = getState();
    const { x, y } = point(gate.x, gate.y);
    for (let offset = -24; offset <= 24; offset += 48) {
      const postY = y + offset;
      castShadow(x, postY + 6, 11, 3, 0.6);
      rect("#171a27", x - 6, postY - 8, 13, 16);
      rect("#252938", x - 5, postY - 7, 11, 14);
      rect("#2f3448", x - 5, postY - 7, 3, 14);
      rect("#1c2030", x + 3, postY - 7, 3, 14);
      rect("#736077", x - 4, postY - 9, 9, 5);
      rect("#8f7c93", x - 4, postY - 9, 9, 1);
      rect("#4f4056", x - 4, postY - 5, 9, 1);
      rect("#b79ab0", x - 2, postY - 10, 5, 2);
      rect("#e0cde0", x - 2, postY - 10, 2, 1);
    }
    if (lit.size < 3) {
      const pulse = 0.5 + 0.5 * Math.sin(tick * 3.2);
      rect("#1b1624", x - 5, y - 23, 11, 48);
      rect("#2b2335", x - 4, y - 22, 9, 46);
      rect("#3a3048", x - 4, y - 22, 2, 46);
      for (let i = 0; i < 7; i++) {
        rect("#5f5480", x - 4, y - 17 + i * 6, 9, 1);
        rect("#877aa9", x - 4, y - 19 + i * 6, 9, 2);
        rect("#a89cc8", x - 4, y - 19 + i * 6, 9, 1);
        rect(i % 2 ? "#e7a8e4" : "#b4abfc", x, y - 20 + i * 6, 2, 3);
        ctx.globalAlpha = 0.25 + pulse * 0.3;
        rect("#fff4ff", x, y - 20 + i * 6, 1, 1);
        ctx.globalAlpha = 1;
      }
    }
  }

  function startAction(kind, duration, dx, dy, tool) {
    const { player } = getState();
    player.action = { kind, duration, elapsed: 0, dx, dy, tool };
    if (tool && tool !== "hand") {
      player.action.contentId = contentId(
        tool === "copperPick" ? "stock" : "tool",
        tool,
      );
    }
  }

  function actionAt(kind, at, tool) {
    const { player } = getState();
    const dx = at.x - player.x;
    const dy = at.y - player.y;
    const d = Math.hypot(dx, dy);
    startAction(
      kind,
      kind === "chop" ? 0.29 : 0.25,
      d ? dx / d : player.dx,
      d ? dy / d : player.dy,
      tool,
    );
  }

  function heldWeapon(weapon, x, y, side, angle) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const at = (color, dx, dy) => {
      const horizontal = dx * side;
      const vertical = dy - 6;
      rect(
        color,
        x + horizontal * cos - vertical * sin,
        y + horizontal * sin + vertical * cos,
        1,
        1,
      );
    };
    if (weapon === "hand") return;
    if (weapon === "can") {
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) at(i === 0 ? silver : shade, j - 1, i + 4);
      }
      at(slate, 2, 5);
      at(silver, 3, 4);
      at("#abc1c4", 3, 3);
      return;
    }
    if (weapon === "pan") {
      for (let i = -2; i < 2; i++) at(silver, i, 4);
      for (let i = -1; i < 3; i++) at(deep, i, 5);
      at(slate, 4, 5);
      at("#a98969", 5, 5);
      return;
    }
    if (weapon === "bow") {
      for (let i = 0; i < 9; i++) at("#dac29a", 0, i);
      for (const [dx, dy] of [
        [1, 0],
        [2, 1],
        [3, 2],
        [4, 3],
        [4, 4],
        [4, 5],
        [3, 6],
        [2, 7],
        [1, 8],
      ]) {
        at(dy < 5 ? "#c29862" : "#895e46", dx, dy);
      }
      at(ivory, 3, 4);
      return;
    }
    const work = ["axe", "pick", "hoe", "hammer", "copperPick"].includes(
      weapon,
    );
    const ember = weapon === "emberBlade";
    const height = weapon === "dagger" ? 6 : weapon === "spear" ? 11 : 8;
    for (let i = 0; i < height; i++) {
      at(ink, 0, i - 1);
      at(
        weapon === "spear" || work
          ? "#ad8053"
          : i < height - 3
            ? ember
              ? "#ff8a4c"
              : silver
            : "#8b6149",
        1,
        i - 1,
      );
      if (i < height - 3 && weapon !== "spear" && !work) at(ivory, 2, i - 1);
      if ((weapon === "sword" || ember) && i > 0 && i < height - 3) {
        at(ember ? "#b24e42" : slate, 3, i - 1);
      }
    }
    if (weapon === "axe") {
      for (const [dx, dy] of [
        [1, -2],
        [2, -3],
        [3, -3],
        [4, -2],
        [4, -1],
        [3, 0],
        [2, 0],
      ]) {
        at(dx === 4 ? ivory : slate, dx, dy);
      }
    } else if (work) {
      for (let n = -2; n <= 3; n++) {
        at(weapon === "copperPick" ? "#cc8b61" : n < 1 ? silver : slate, n, -2);
      }
      if (weapon === "pick" || weapon === "copperPick") {
        at(weapon === "copperPick" ? "#e3a87c" : ivory, -2, -1);
        at(slate, 3, -1);
      } else {
        at(slate, 2, -1);
        at(silver, 3, -1);
      }
    } else if (weapon === "spear") {
      at(ivory, 1, -4);
      at(silver, 2, -3);
      at(ivory, 1, -3);
      at(slate, 2, -2);
      at(silver, 1, -2);
    } else {
      for (let n = -1; n <= 3; n++) at("#d7ac72", n, height - 4);
    }
  }

  function hero() {
    const { mode, survival, player, tick, flash } = getState();
    const { x, y } = player;
    if (player.hurt > 0 && flash === 0 && Math.floor(tick * 13) % 2 === 0)
      return;
    const action = player.action;
    const dx = action?.dx ?? player.dx;
    const dy = action?.dy ?? player.dy;
    const side = dx < 0 ? -1 : 1;
    const face =
      Math.abs(dy) > Math.abs(dx) ? (dy < 0 ? "back" : "front") : "side";
    const [left, right, bob, arm] =
      walkFrames[
        player.moving ? Math.floor((player.walk / 40) * walkFrames.length) : 0
      ];
    const poses = action && actionFrames[action.kind];
    const progress = action ? action.elapsed / action.duration : 0;
    const pose =
      poses?.[Math.min(poses.length - 1, Math.floor(progress * poses.length))];
    const gear = loadout();
    const equipped = (slot) =>
      gear?.inventory.find((item) => item.id === gear.equipped[slot])?.base;
    const idleTool =
      mode === "survival" && heldTool() === "water" ? "can" : null;
    const heldItem =
      mode === "survival" && !idleTool && !action ? heldQuickItem() : null;
    const blade =
      equipped("weapon") ??
      (survival?.stock.emberBlade > 0
        ? "emberBlade"
        : survival?.stock.ironEdge > 0
          ? "sword"
          : "worn");
    const weaponId = (action ? action.tool : idleTool) ?? blade;
    const armor = flash > 0.13 ? "hurt" : (equipped("armor") ?? "cloak");
    const boot = equipped("boots");
    const bootColor =
      boot === "runner"
        ? "#a47754"
        : boot === "swift"
          ? "#8eb8c2"
          : mode === "survival" && survival?.stock.trailBoots > 0
            ? "#d1b780"
            : "#a9bbb6";
    shadow(x, y, 15);
    const lift = pose?.[3] ?? bob;
    const handX = pose
      ? x + dx * pose[0] + (face === "side" ? 0 : 3)
      : x + side * 5;
    const handY = pose ? y + dy * pose[0] * 0.63 + pose[1] : y - 3 + bob;
    const angle = pose
      ? Math.atan2(dy, dx) + Math.PI / 2 + pose[2]
      : side * arm;
    const drawHand = () => {
      if (pose) {
        const shoulderX = x + Math.sign(handX - x) * 3;
        const shoulderY = y - 4 + lift;
        for (let i = 1; i <= 3; i++) {
          rect(
            ink,
            lerp(shoulderX, handX, i / 4) - 1,
            lerp(shoulderY, handY, i / 4) - 1,
            3,
            3,
          );
          rect(
            heroCloth[armor].b,
            lerp(shoulderX, handX, i / 4),
            lerp(shoulderY, handY, i / 4) - 1,
            2,
            2,
          );
        }
      }
      if (heldItem) {
        ctx.drawImage(
          itemArt[heldItem.key].image,
          Math.round(handX) - 4,
          Math.round(handY) - 5,
          8,
          8,
        );
      } else heldWeapon(weaponId, handX, handY, side, angle);
      rect("#dba27d", handX - 1, handY - 1, 2, 2);
    };
    if (face === "back") drawHand();
    for (const [offsetX, offsetY] of [left, right]) {
      const footY = y + 1 + (pose ? 0 : offsetY);
      const footX = x + offsetX - 1 + (face === "side" ? side : 0);
      rect(ink, footX - 1, footY - 2, 4, 5);
      rect(deep, footX, footY - 2, 2, 2);
      rect(bootColor, footX, footY, 3, 1);
      rect(slate, footX, footY + 1, 3, 1);
    }
    sprite(
      heroArt[armor][face],
      x + (pose ? Math.round(dx * lift) : 0),
      y + lift,
      face === "side" && side < 0,
    );
    if (face !== "back") drawHand();
    const weapon = combatWeapon();
    if (action?.kind === "attack" && progress < 0.7) {
      const heading = Math.atan2(dy, dx);
      const span = weapon.arc > 0.4 ? 1.25 : weapon.arc < 0 ? 2.55 : 1.92;
      ctx.save();
      ctx.globalAlpha = 1 - progress / 0.7;
      for (let i = 0; i < 11; i++) {
        const edge = i / 10;
        const swingAngle =
          heading + (edge - 0.5) * span + (progress - 0.12) * 0.7;
        const radius = weapon.range * (0.48 + progress * 0.32 + edge * 0.07);
        rect(
          i > 5 ? ivory : weapon.color,
          x + Math.cos(swingAngle) * radius,
          y - 5 + Math.sin(swingAngle) * radius,
          2,
          i > 5 ? 2 : 1,
        );
      }
      ctx.restore();
    }
  }

  function drawSeedTelegraph(e) {
    const { attack } = e._def;
    ctx.save();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "#ff985f";
    ctx.fillStyle = "rgba(246,120,90,.20)";
    ctx.beginPath();
    if (e.seedType === "lunge") {
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(
        e.x + e.dirX * attack.distanceTiles * SIZE,
        e.y + e.dirY * attack.distanceTiles * SIZE,
      );
    } else if (e.seedType === "stalk_melee") {
      const { x, y } = e;
      const reach = attack.reachTiles * SIZE;
      ctx.ellipse(x, y, reach, reach * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.aimX !== undefined && e.aimY !== undefined) {
      if (attack.mode === "projectile") {
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.aimX, e.aimY);
        ctx.moveTo(e.aimX + 5, e.aimY);
        ctx.arc(e.aimX, e.aimY, 5, 0, Math.PI * 2);
      } else {
        const radius = (attack.radiusTiles ?? 1.2) * SIZE;
        ctx.arc(e.aimX, e.aimY, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawEnemyThreats() {
    ctx.save();
    for (const zone of enemyAoeZones) {
      if (!inView(zone.x, zone.y, zone.radius + 2)) continue;
      ctx.globalAlpha = clamp(zone.remaining / 0.28, 0, 1);
      ctx.strokeStyle = "#ffe0a4";
      ctx.fillStyle = "rgba(248,122,91,.36)";
      ctx.beginPath();
      ctx.arc(zone.x, zone.y, zone.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const shot of enemyProjectiles) {
      if (!inView(shot.x, shot.y, 8)) continue;
      rect("#bba4ec", shot.x - 2, shot.y - 6, 5, 4);
      rect("#fff4d3", shot.x - 1, shot.y - 5, 3, 2);
    }
    ctx.restore();
  }

  function drawEnemy(e) {
    const { player, lit, tick } = getState();
    if (e.hp <= 0 || !inView(e.x, e.y) || (e.id === "keeper" && lit.size < 3)) {
      return;
    }
    if (e._def) {
      const alpha = despawnAlpha(e, player, tuning.despawnRadius * SIZE, SIZE);
      ctx.save();
      ctx.globalAlpha *= alpha;
    }
    const { x, y } = e;
    const boss = e.id === "keeper";
    const bat = e.id === "bat";
    const shield = e.id === "shield";
    const elite = e.max > 2;
    const bob = Math.floor(tick * 7 + e.index) % 2;
    shadow(x, y, boss ? 21 : 14);
    if (e._def && e.phase === "windup") drawSeedTelegraph(e);
    if (e.wind > 0) {
      for (let i = 0; i < 8; i++) {
        rect(
          "#f7ae72",
          x + Math.cos(i * 0.785) * 13,
          y + Math.sin(i * 0.785) * 9,
          2,
          1,
        );
      }
    }
    const art =
      enemyArt[e.enemyId] ??
      enemyArt[bat ? (bob ? "batUp" : "batDown") : shield ? "stone" : e.id];
    const hurt = (e.hurtTimer ?? e.stun) > 0;
    sprite(
      hurt ? art.hit : art.normal,
      x,
      y - (bat ? 3 : 0) - bob,
      e._def ? e.dirX < 0 : !boss && !bat && player.x < x,
    );
    if (shield) {
      const angle = e.shieldAngle ?? Math.PI;
      const raised = shieldRaised(e);
      const sx = x + Math.cos(angle) * (raised ? 8 : 10);
      const sy = y + Math.sin(angle) * 5 - (raised ? 9 : 5);
      rect("#272a36", sx - 3, sy - 2, 8, 11);
      rect("#775e50", sx - 2, sy - 1, 6, 9);
      rect(raised ? "#ddd5b3" : "#929184", sx - 1, sy, 4, 6);
      rect("#8b786c", sx + 1, sy + 1, 2, 6);
      if (!raised) rect("#f2a477", x - 2, y - 16, 4, 2);
    }
    if (elite || e.hp < e.max) {
      const w = boss ? 26 : 15;
      const barX = x - w / 2;
      const barY = y - (boss ? 25 : 20);
      rect("#211923", barX, barY, w, 3);
      rect("#ed927a", barX, barY, Math.round((w * e.hp) / e.max), 2);
    }
    if (e._def) ctx.restore();
  }

  function drawImpactRings() {
    const { impactRings } = getState();
    for (const ring of impactRings) {
      const k = ring.age / 0.28;
      const fade = 1 - k;
      const radius = 4 + easeOut(k) * (11 + ring.power * 17);
      for (let pass = 0; pass < 2; pass++) {
        const r = radius - pass * 3.5;
        if (r < 2) continue;
        ctx.globalAlpha = (pass ? 0.45 : 1) * fade * fade;
        for (let i = 0; i < 16; i++) {
          const a = (i * Math.PI) / 8 + pass * 0.2;
          const odd = i % 2;
          const accent = i % 4 === 0;
          const edge = r + odd * 1.4;
          const x = ring.x + Math.cos(a) * edge;
          const y = ring.y + Math.sin(a) * edge * 0.72;
          rect(ring.color, x, y, odd || pass ? 1 : 2, 1 + (accent && !pass));
          if (ring.age < 0.05 && accent) rect("#fff3cd", x, y, 1, 1);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  function landRain(screenX, screenY) {
    const { camera } = getState();
    const x = screenX + camera.x;
    const y = screenY + camera.y;
    const tx = Math.floor(x / SIZE);
    const ty = Math.floor(y / SIZE);
    if (!containsTile(tx, ty)) return;
    const tile = terrainTile(tx, ty);
    const surface =
      tile === 5
        ? "water"
        : [3, 6, 7, COAL_VEIN].includes(tile)
          ? "rock"
          : shoreMaterial(biomeAt(tx, ty), tile);
    rainArt.land(x, y, surface);
  }

  function squashed(cx, cy, sx, sy, fn) {
    const transform = !(Math.abs(sx - 1) < 0.02 && Math.abs(sy - 1) < 0.02);
    if (transform) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(sx, sy);
      ctx.translate(-cx, -cy);
    }
    fn();
    if (transform) ctx.restore();
  }

  function drawBuildBounce(id, at, paint) {
    const { shakeEnabled } = getState();
    const scale = shakeEnabled && survivalViews.buildScale(id);
    if (scale) squashed(at.x, at.y + 4, scale.scaleX, scale.scaleY, paint);
    else paint();
  }

  function inView(x, y, margin = 36) {
    const { camera } = getState();
    return (
      x > camera.x - margin &&
      x < camera.x + 384 + margin &&
      y > camera.y - margin &&
      y < camera.y + 224 + margin
    );
  }

  function visibleSurvivalCells() {
    const { camera, survival } = getState();
    const x = Math.floor(camera.x / SIZE);
    const y = Math.floor(camera.y / SIZE);
    if (visibleCells?.x === x && visibleCells.y === y) return visibleCells;
    const builds = [];
    const plots = [];
    const piles = [];
    // Pad the tile cache for lights whose centers can be outside the viewport.
    const pad = Math.ceil(buildLightRadius.miniBeacon / SIZE) + 1;
    const left = x - pad;
    const right = x + 24 + pad;
    const bottom = y + 14 + pad;
    for (let ty = y - pad; ty <= bottom; ty++) {
      for (let tx = left; tx <= right; tx++) {
        const id = cellKey(tx, ty);
        const kind = survival.builds[id];
        const plot = survival.plots[id];
        const pile = survival.groundItems[id];
        if (kind) builds.push([id, kind]);
        if (plot) plots.push([id, plot]);
        if (pile) piles.push([id, pile]);
      }
    }
    visibleCells = { x, y, builds, plots, piles };
    return visibleCells;
  }

  function drawPlots() {
    const { wheatStages } = getTerrainHelpers();
    for (const [id, plot] of visibleSurvivalCells().plots) {
      const { x, y } = tilePoint(id);
      if (!inView(x, y)) continue;
      const left = x - 8;
      const top = y - 8;
      ctx.drawImage(plotSoilArt[Number(plot.water > 0)], left, top);
      if (!plot.crop) continue;
      const stage =
        plot.growth >= 24
          ? 3
          : plot.growth >= 15
            ? 2
            : plot.growth >= 6
              ? 1
              : 0;
      ctx.drawImage(wheatStages[stage], left, top);
    }
  }

  function drawGroundItems() {
    const { survival, tick } = getState();
    const dropMotion = getDropMotion();
    for (const [key, pile] of visibleSurvivalCells().piles) {
      const { x, y } = tilePoint(key);
      if (!inView(x, y)) continue;
      const motion = dropMotion.get(pile);
      const age = motion ? survival.age - motion.age : 0;
      const items = Object.keys(pile.items);
      const itemCount = items.length;
      const settled = !motion || age >= DROP_TIME + 0.6;
      const slide = settled
        ? 0
        : easeOut(clamp(age / (DROP_TIME * 1.05), 0, 1));
      const roll =
        !settled && age > DROP_TIME
          ? Math.exp(-(age - DROP_TIME) * 9) *
            Math.sin((age - DROP_TIME) * 22) *
            1.5
          : 0;
      ctx.globalAlpha = 0.55;
      rect(
        "#0d1618",
        x - Math.min(7, itemCount * 3 + 1),
        y + 3,
        Math.min(14, itemCount * 6 + 2),
        2,
      );
      ctx.globalAlpha = 1;
      const landingY = y - 9;
      const moving = !settled && itemCount > 0;
      const startX = moving ? motion.x - 6 : 0;
      const startY = moving ? motion.y - 9 : 0;
      for (let i = 0; i < itemCount; i++) {
        const row = Math.floor(i / 3);
        const columns = Math.min(3, itemCount - row * 3);
        const dx = ((i % 3) - (columns - 1) / 2) * 8;
        const finalX = x + dx - 6;
        const finalY = landingY - row * 8;
        let ix = finalX;
        let iy = finalY;
        let sx = 1;
        let sy = 1;
        if (moving) {
          ix = lerp(startX, finalX, slide) + roll * (i % 2 ? 1 : -1);
          iy = lerp(startY, finalY, slide);
          const arc = bounceArc(Math.max(0, age), 88 + i * 6);
          iy -= arc.z;
          if (arc.since >= 0) {
            const k = 1 - arc.since / 0.07;
            sx = 1 + 0.2 * k;
            sy = 1 - 0.2 * k;
          } else if (arc.z > 2) {
            sx = 0.92;
            sy = 1.1;
          }
        } else iy -= Math.floor(tick * 4 + i) % 2;
        const art = itemArt[items[i]];
        const ax = ix + 6;
        const ay = iy + 9;
        if (sx === 1 && sy === 1) sprite(art, ax, ay);
        else {
          const w = art.image.width;
          const h = art.image.height;
          ctx.drawImage(
            art.image,
            Math.round(ax - art.anchorX * sx),
            Math.round(ay - art.anchorY * sy + (h - art.anchorY) * (1 - sy)),
            Math.round(w * sx),
            Math.round(h * sy),
          );
        }
      }
    }
  }

  function drawStructure(kind, id) {
    const { survival } = getState();
    const { fenceTexture, flame } = getTerrainHelpers();
    const { x, y } = tilePoint(id);
    if (!inView(x, y)) return;
    if (kind === "floor") {
      rect("#543f35", x - 8, y - 8, 16, 16);
      for (let dy = -7; dy < 8; dy += 4) {
        rect("#8f6a4b", x - 7, y + dy, 14, 3);
        rect("#a68158", x - 6, y + dy, 10, 1);
        rect("#6f5140", x + (dy % 3) * 2, y + dy, 1, 3);
        rect("#78583f", x + 3, y + dy + 2, 3, 1);
      }
      return;
    }
    if (kind === "torch") {
      rect("#493633", x - 2, y - 1, 4, 7);
      rect("#9c7851", x - 1, y, 2, 5);
      flame(x, y - 5, "#f8ab62");
      rect("#bd925b", x - 2, y + 1, 4, 1);
      return;
    }
    castShadow(x, y + 4, 13, 4, 0.62);
    if (kind === "researchDesk") {
      rect("#513a32", x - 7, y - 8, 14, 12);
      rect("#a2704a", x - 8, y - 9, 16, 4);
      rect("#d9ae75", x - 7, y - 10, 14, 2);
      rect("#b27e56", x - 6, y - 5, 3, 9);
      rect("#b27e56", x + 3, y - 5, 3, 9);
      rect("#3f484d", x - 4, y - 12, 9, 3);
      rect("#e5d3a7", x - 4, y - 12, 8, 2);
      rect("#557a72", x, y - 12, 1, 2);
    } else if (kind === "brazier") {
      rect("#51474c", x - 7, y - 5, 14, 9);
      rect("#9c8b7a", x - 7, y - 5, 14, 2);
      rect("#75585a", x - 6, y - 2, 12, 4);
      rect("#d58b61", x - 5, y - 4, 10, 2);
      rect("#a0958c", x - 5, y + 1, 2, 4);
      rect("#a0958c", x + 3, y + 1, 2, 4);
      flame(x, y - 6, "#ffd383", 1.25);
    } else if (kind === "emberBrazier") {
      rect("#242031", x - 8, y - 7, 16, 11);
      rect("#6c5355", x - 8, y - 7, 16, 2);
      rect("#444050", x - 6, y - 3, 12, 5);
      rect("#9c5f4e", x - 5, y - 5, 10, 2);
      flame(x - 3, y - 8, "#ff8a4c", 0.85);
      flame(x + 3, y - 8, "#ffc06f", 0.85);
    } else if (kind === "miniBeacon") {
      rect("#2a2638", x - 8, y, 16, 5);
      rect("#4f4553", x - 6, y - 11, 12, 13);
      rect("#85706d", x - 4, y - 10, 2, 11);
      rect("#b07a61", x - 7, y - 13, 14, 3);
      rect("#f5a45f", x - 5, y - 12, 10, 1);
      flame(x, y - 15, "#ff8650", 1.55);
    } else if (kind === "wall") {
      rect("#44342e", x - 8, y - 10, 16, 16);
      rect("#bd9062", x - 7, y - 11, 14, 4);
      for (let dy = -6; dy <= 2; dy += 4) {
        rect("#856448", x - 7, y + dy, 14, 3);
        rect("#a58257", x - 6, y + dy, 9, 1);
        rect("#5f453a", x + (dy === -2 ? 2 : -3), y + dy, 1, 3);
      }
    } else if (kind === "fence" || kind === "gate") {
      const [tx, ty] = cellCoordinates(id);
      const rails = fenceTexture(
        kind,
        fenceNeighbors(tx, ty),
        kind === "gate" && Boolean(survival.open[id]),
      );
      ctx.drawImage(rails, x - 8, y - 8);
    } else if (kind === "coop") {
      rect("#5b443b", x - 7, y - 9, 14, 14);
      rect("#b88f61", x - 6, y - 5, 12, 8);
      rect("#372d34", x - 2, y - 3, 4, 7);
      rect("#754c4b", x - 9, y - 10, 18, 4);
      rect("#9c6562", x - 7, y - 13, 14, 4);
      rect("#c48b75", x - 4, y - 15, 8, 3);
      rect("#caa674", x - 3, y + 4, 6, 2);
      rect("#dfaa83", x - 3, y - 14, 5, 1);
      rect("#573b44", x - 7, y - 8, 14, 1);
      rect("#907052", x - 5, y - 5, 1, 8);
      rect("#907052", x + 4, y - 5, 1, 8);
      rect("#d7b480", x - 5, y - 2, 2, 2);
    } else if (kind === "bed") {
      rect("#5b443d", x - 7, y - 5, 14, 10);
      rect("#b56960", x - 2, y - 4, 8, 7);
      rect("#cfad8f", x - 6, y - 4, 4, 7);
      rect("#f0d6af", x - 6, y - 3, 3, 4);
      rect("#e3987d", x + 1, y - 4, 1, 7);
      rect("#8b504e", x - 1, y + 2, 6, 1);
    }
  }

  function drawAnimal(a) {
    const { survival, henId, tick } = getState();
    const { x, y } = a;
    if (!inView(x, y)) return;
    shadow(x, y, 10);
    const hen = a.kind === henId;
    const kind = hen ? "hen" : "sheep";
    const frame = survivalAnimalFrame(kind, animalFeedTime[kind] - a.feed);
    const glance =
      hen && frame === 0 && Math.floor((survival.age + a.home.x) / 3) % 2 === 1;
    sprite(animalArt[kind][frame], x, y, glance);
    if (a.ready) {
      sprite(
        itemArt[hen ? "egg" : "wool"],
        x - 6,
        y - 22 - (Math.floor(tick * 4) % 2),
      );
    }
  }

  function drawWildAnimal(animal) {
    const { survival, tick } = getState();
    const { x, y } = animal;
    if (!inView(x, y)) return;
    const species = wildSpeciesById.get(animal.kind);
    const lift = species.hover ? 4 + Math.sin(survival.age * 8) * 2 : 0;
    shadow(x, y, 8);
    sprite(
      wildAnimalArt[animal.kind],
      x,
      y - lift,
      Math.sin(survival.age * 0.8 + animal.cycle) < 0,
    );
    if (survival.wildFeed[animal.id] <= survival.age) {
      sprite(
        itemArt[species.yield],
        x - 6,
        y - 19 - lift - (Math.floor(tick * 4) % 2),
      );
    }
  }

  function drawCultivatedPlant(plant, x, y) {
    const { tick } = getState();
    const early =
      !plant.stump && cultivatedPlantStages.get(plant.plantId)?.[plant.stage];
    const scale =
      early || plant.stump || plant.stage === 2
        ? 1
        : plant.stage === 1
          ? 0.72
          : 0.6;
    const art =
      early ||
      cultivatedPlantArt[
        plant.stump ? "stump" : plant.stage === 0 ? "sapling" : plant.plantId
      ];
    const sway =
      plant.hitShakeSec > 0
        ? Math.round(Math.sin(tick * 72) * plant.hitShakeSec * 10)
        : 0;
    castShadow(x, y + 3, plant.stage === 2 && !plant.stump ? 13 : 8, 2, 0.38);
    const drawX = x + sway;
    squashed(drawX, y, scale, scale, () => sprite(art, drawX, y));
  }

  function addSurvivalActors(actors) {
    const { survival, player, seededWorld, plantRegistry, shakeEnabled } =
      getState();
    const well = getWell();
    for (const site of seededWorld?.encounters ?? []) {
      const def = encounterById.get(site.templateId);
      const spent = survival.encounterProgress.spent.includes(site.id);
      for (const p of site.props) {
        const at = point(p.x, p.y);
        if (!inView(at.x, at.y)) continue;
        actors.push({
          y: at.y,
          draw: () => {
            drawEncounterProp(
              ctx,
              at.x,
              at.y,
              p.kind,
              def.color,
              p.interactive,
              spent && p.interactive,
            );
            if (p.interactive && !spent && distance(player, at) < SIZE * 2) {
              ctx.save();
              ctx.font = "bold 8px monospace";
              ctx.textAlign = "center";
              ctx.fillStyle = "#ffe5a6";
              ctx.fillText("E", at.x, at.y - 14);
              ctx.restore();
            }
          },
        });
      }
    }
    for (const plant of plantRegistry.values()) {
      const at = point(plant.tx, plant.ty);
      if (inView(at.x, at.y)) {
        actors.push({
          y: at.y,
          draw: () => drawCultivatedPlant(plant, at.x, at.y),
        });
      }
    }
    const { x, y } = point(well.x, well.y);
    actors.push({
      y,
      draw: () => {
        castShadow(x, y + 4, 13, 4, 0.7);
        rect("#57636b", x - 7, y - 5, 14, 11);
        rect("#91a2a0", x - 8, y - 7, 16, 4);
        rect("#243c4a", x - 5, y - 5, 10, 5);
        rect("#508b9e", x - 4, y - 3, 8, 2);
        rect("#acc0b5", x - 6, y - 7, 10, 1);
        rect("#87c1c4", x - 3, y - 3, 4, 1);
        rect("#394954", x - 7, y + 2, 14, 1);
        rect("#758287", x - 3, y + 3, 1, 2);
        if (campProjectDone("wellhead")) {
          drawCampProject("wellhead", () => drawRepairedWell(rect, x, y));
        }
      },
    });
    for (const [id, kind] of visibleSurvivalCells().builds) {
      const at = tilePoint(id);
      if (!inView(at.x, at.y)) continue;
      const paint = () =>
        drawBuildBounce(id, at, () => drawStructure(kind, id));
      if (kind === "floor") paint();
      else actors.push({ y: at.y, draw: paint });
    }
    for (const a of survival.animals) {
      if (inView(a.x, a.y)) actors.push({ y: a.y, draw: () => drawAnimal(a) });
    }
    for (const a of getWildlife()) {
      if (inView(a.x, a.y)) {
        actors.push({ y: a.y, draw: () => drawWildAnimal(a) });
      }
    }
    const campX = point(camp.x, camp.y).x;
    for (const guest of nightGuests()) {
      if (inView(guest.x, guest.y)) {
        actors.push({
          y: guest.y,
          draw: () => drawNightVisitor(rect, guest, survival.age, campX),
        });
      }
    }
    const critterWork = getCritterWork();
    for (const [worker, a] of getCampCritters().entries()) {
      if (inView(a.x, a.y)) {
        actors.push({
          y: a.y,
          draw: () => {
            const carrying = carriedCritterItem(critterWork, worker);
            const left = a.vx < 0;
            const working = critterWork.chore?.worker === worker;
            const bob =
              working && shakeEnabled
                ? Math.round(Math.abs(Math.sin(survival.age * 14)) * 2)
                : 0;
            const at = {
              x: a.x,
              y: a.y - critterHopHeight(a.hop) - bob,
            };
            castShadow(a.x, a.y + 1, 7, 2, 0.55);
            sprite(animalArt[a.kind], at.x, at.y, left);
            survivalViews.drawCritterWork(
              ctx,
              worker,
              survival.age,
              at,
              left,
              itemArt[carrying]?.image,
            );
          },
        });
      }
    }
    const gift = getCritterGiftBubble();
    if (gift && gift.until > survival.age) {
      actors.push({
        y: gift.y,
        draw: () => {
          ctx.save();
          ctx.globalAlpha = Math.min(1, (gift.until - survival.age) * 2);
          rect("#493b3b", gift.x - 10, gift.y - 26, 20, 12);
          rect("#70605a", gift.x - 2, gift.y - 14, 4, 2);
          sprite(itemArt[gift.item], gift.x - 4, gift.y - 21);
          ctx.font = "7px monospace";
          ctx.fillStyle = "#ffebbc";
          ctx.textAlign = "left";
          ctx.fillText("+1", gift.x, gift.y - 17);
          ctx.restore();
        },
      });
    }
  }

  function drawFencePreview(cell, type, reach, x, y) {
    const { fenceTexture } = getTerrainHelpers();
    const chosenPlan = getChosenPlan();
    if (getCraftJob() || (chosenPlan !== "fence" && chosenPlan !== "gate")) {
      return;
    }
    const material = heldMaterial();
    if (!material) return;
    const allowed =
      reach && Boolean(checkBuildPlacement(cell, type, material).cost);
    const art = fenceTexture(
      chosenPlan,
      fenceNeighbors(cell.x, cell.y, false),
      false,
    );
    ctx.save();
    ctx.globalAlpha = allowed ? 0.65 : 0.36;
    ctx.drawImage(art, x, y);
    ctx.restore();
    if (!allowed) {
      ctx.save();
      ctx.strokeStyle = "#ff9c91";
      ctx.beginPath();
      ctx.moveTo(x + 5.5, y + 5.5);
      ctx.lineTo(x + 10.5, y + 10.5);
      ctx.moveTo(x + 10.5, y + 5.5);
      ctx.lineTo(x + 5.5, y + 10.5);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawTileCursor() {
    const { phase, camera } = getState();
    if (phase !== "play") return;
    const pointerPress = getPointerPress();
    const touch = pointerPress?.touch && pointerPress.position;
    const cell =
      (touch ? canvasTile(touch.x, touch.y) : hoverCell()) ?? facingCell();
    if (!containsTile(cell.x, cell.y)) return;
    const type = terrainTile(cell.x, cell.y);
    const reach = canReachCell(cell);
    const harvest = harvestable(type);
    const x = cell.x * SIZE - camera.x;
    const y = cell.y * SIZE - camera.y;
    drawFencePreview(cell, type, reach, x, y);
    const color = reach ? "#fee4a3" : "#ad7d75";
    ctx.strokeStyle = "#151f28";
    ctx.strokeRect(x - 0.5, y - 0.5, SIZE + 1, SIZE + 1);
    ctx.strokeStyle = color;
    ctx.strokeRect(x + 0.5, y + 0.5, SIZE - 1, SIZE - 1);
    const id = cellKey(cell.x, cell.y);
    const animal = getWildlife().find((a) => a.id === id);
    const plant = wildPlantAt(cell.x, cell.y, type);
    const ore = veinAt(cell.x, cell.y, type);
    const cultivated = cultivatedAt(cell.x, cell.y);
    const name = iceFishingSpotAt(cell)
      ? "Ice Fishing"
      : cultivated
        ? `${getPlantDef(cultivated.plantId).name}${cultivated.stump ? "Tree stump" : cultivated.stage < 2 ? "Young" : ""}`
        : animal
          ? wildSpeciesById.get(animal.kind).name
          : plant
            ? wildPlants[plant].name
            : oreTypes[ore]?.name;
    if (name) {
      const left = clamp(
        x + 8 - name.length * 4 - 3,
        1,
        383 - name.length * 8 - 6,
      );
      const top = clamp(y - 12, 1, 211);
      rect("#101923", left, top, name.length * 8 + 6, 11);
      ctx.font = "8px Microsoft YaHei, sans-serif";
      ctx.textAlign = "left";
      ctx.fillStyle = color;
      ctx.fillText(name, left + 3, top + 8);
    }
    if (heldTool() === "hand" && harvest) {
      const hits = getNaturalHits().get(id) ?? 0;
      const need = harvestResource(type).hits;
      if (hits) {
        rect("#202630", x + 2, y + 12, 12, 2);
        rect(color, x + 2, y + 12, (12 * hits) / need, 2);
      }
    }
  }

  function draw() {
    const {
      mode,
      phase,
      survival,
      player,
      enemies,
      drops,
      camera,
      tick,
      clock,
      flash,
      frameDt,
      trauma,
      impulseX,
      impulseY,
      shakeEnabled,
      snowTracks,
      weatherMods,
      elementMarks,
    } = getState();
    const { flame } = getTerrainHelpers();
    unloadDistantChunks();
    const shaking = shakeEnabled ? trauma * trauma : 0;
    const min = mode === "survival" ? WORLD_MIN * SIZE : 0;
    const right = (mode === "survival" ? WORLD_MAX : WIDTH) * SIZE;
    const bottom = (mode === "survival" ? WORLD_MAX : HEIGHT) * SIZE;
    const camTX = clamp(player.x - 192, min, right - 384);
    const camTY = clamp(player.y - 112, min, bottom - 224);
    if (
      camSX === null ||
      Math.abs(camTX - camSX) > 110 ||
      Math.abs(camTY - camSY) > 110
    ) {
      camSX = camTX;
      camSY = camTY;
    } else {
      const follow = 1 - Math.exp(-frameDt * 10);
      camSX += (camTX - camSX) * follow;
      camSY += (camTY - camSY) * follow;
    }
    camera.x = Math.round(
      camSX +
        (shakeEnabled ? impulseX : 0) +
        Math.sin(tick * 61) * 6.5 * shaking,
    );
    camera.y = Math.round(
      camSY +
        (shakeEnabled ? impulseY : 0) +
        Math.sin(tick * 47 + 1.2) * 5 * shaking,
    );
    rect(tileColors[0], 0, 0, 384, 224);
    ctx.save();
    ctx.translate(-camera.x, -camera.y);
    tiles();
    if (survival) {
      elementMarks.draw(paintElementRect, spawnView());
      drawRaidMarker();
      const { fishing, fishingSpot, fishingSpots } = getFishingState();
      for (const spot of fishingSpots) {
        const at = point(spot.x, spot.y);
        if (inView(at.x, at.y)) {
          drawIceFishingHole(
            ctx,
            at.x,
            at.y,
            spot === fishingSpot ? fishing.phase : "idle",
            tick,
            !shakeEnabled,
          );
        }
      }
    }
    if (survival) rainArt.updateAndDraw(ctx, phase === "play" ? frameDt : 0);
    for (const mark of snowTracks) {
      const alpha = Math.max(0, 1 - (tick - mark.born) / 6);
      if (alpha > 0) {
        ctx.globalAlpha = alpha * 0.55;
        rect("#617889", Math.floor(mark.x), Math.floor(mark.y), 3, 2);
      }
    }
    ctx.globalAlpha = 1;
    const c = point(camp.x, camp.y);
    if (survival && campProjectDone("restCorner")) {
      drawCampProject("restCorner", () => drawRestMat(rect, c.x, c.y));
    }
    if (survival) {
      for (const id of hearthFixtures) {
        if (campProjectDone(id)) {
          drawCampProject(id, () =>
            drawHearthFixtures(rect, c.x, c.y, (key) => key === id),
          );
        }
      }
    }
    if (!survival || survival.fuel > 0) flame(c.x, c.y, "#f49a59");
    else rect("#605658", c.x - 5, c.y, 10, 3);
    if (survival && campProjectDone("watchPyre")) {
      const p = point(
        camp.x + hearth.beaconOffsetTiles[0],
        camp.y + hearth.beaconOffsetTiles[1],
      );
      drawCampProject("watchPyre", () => {
        rect("#80684e", p.x - 2, p.y - 9, 4, 11);
        if (survival.fuel > 0) flame(p.x, p.y - 9, "#f4bb73", 0.7);
      });
    }
    if (survival && campProjectDone("stakes")) {
      drawCampProject("stakes", () =>
        drawStakeRing(rect, c.x, c.y, hearth.stakeInnerTiles * SIZE),
      );
    }
    if (survival && campProjectDone("feedingTrough")) {
      drawCampProject("feedingTrough", () =>
        drawFeedingTrough(rect, c.x + 1, c.y + 1),
      );
    }
    if (survival && campProjectDone("berryFeeder")) {
      const feeder = campProjectPoint("berryFeeder");
      drawCampProject("berryFeeder", () =>
        drawBerryFeeder(rect, feeder.x, feeder.y),
      );
    }
    if (mode === "adventure") {
      for (let i = 0; i < altars.length; i++) altarDraw(altars[i], i);
      gateDraw();
      const p = point(core.x, core.y);
      rect("#9a7774", p.x - 7, p.y + 2, 14, 5);
      flame(p.x, p.y - 4, "#ffaf72");
    } else if (survival) {
      drawPlots();
      drawGroundItems();
    }
    for (const drop of drops) {
      if (!drop.taken) {
        const y = drop.y - 6 + (Math.floor(tick * 5) % 2);
        sprite(itemArt.heal, drop.x - 4, y);
      }
    }
    const actors = enemies.map((e) => ({
      y: e.y,
      draw: () => {
        const hit = Math.min(1, (e.hurtTimer ?? e.stun ?? 0) * 3.5);
        squashed(e.x, e.y + 4, 1 + 0.1 * hit, 1 - 0.1 * hit, () =>
          drawEnemy(e),
        );
      },
    }));
    if (mode === "survival" && survival) addSurvivalActors(actors);
    else addGearActors(actors);
    actors.push({
      y: player.y,
      draw: () =>
        squashed(
          player.x,
          player.y + 3,
          player.sqx ?? 1,
          player.sqy ?? 1,
          hero,
        ),
    });
    for (const actor of actors.sort((a, b) => a.y - b.y)) actor.draw();
    if (survival) {
      survivalViews.drawPickups((id, x, y) => sprite(itemArt[id], x, y));
    }
    drawArrows();
    drawEnemyThreats();
    drawParticles();
    ctx.restore();
    applyLighting();
    ctx.save();
    ctx.translate(-camera.x, -camera.y);
    drawImpactRings();
    drawParticles(true);
    ctx.restore();
    postProcess();
    const rain = weatherMods.particleKind === "rain";
    weatherRenderer.updateAndDraw(
      ctx,
      canvas.width,
      canvas.height,
      rain && phase !== "play" ? 0 : frameDt,
      weatherMods,
      !shakeEnabled,
      rain && survival ? landRain : undefined,
      survivalViews.screenShelter(camera),
    );
    if (survival) survivalViews.drawWarmText(ctx, camera);
    if (mode === "survival" && survival) drawTileCursor();
    else if (phase === "play") {
      const nearby = target();
      if (nearby) {
        const at = point(nearby.x, nearby.y);
        const x = clamp(at.x - camera.x, 19, 365);
        const y = clamp(at.y - camera.y - 22, 7, 199);
        rect("#111b26", x - 7, y, 14, 12);
        ctx.strokeStyle = "#d9b878";
        ctx.strokeRect(x - 6.5, y + 0.5, 13, 11);
        ctx.font = "bold 8px monospace";
        ctx.fillStyle = "#ffe8a9";
        ctx.textAlign = "center";
        ctx.fillText("E", x, y + 9);
        if (
          ["blessing", "treasure", "board", "landmark"].includes(nearby.type)
        ) {
          const labelX = clamp(x, 34, 350);
          ctx.font = "8px Microsoft YaHei, sans-serif";
          const width = Math.ceil(ctx.measureText(nearby.name).width) + 6;
          rect("#111b26", labelX - width / 2, y - 12, width, 11);
          ctx.fillStyle = nearby.color ?? "#f6d6a1";
          ctx.fillText(nearby.name, labelX, y - 4);
        }
      }
    }
    if (flash > 0) {
      ctx.strokeStyle = `rgba(252,99,108,${Math.min(0.84, flash * 3)})`;
      ctx.lineWidth = 3;
      ctx.strokeRect(1, 1, 382, 222);
      ctx.lineWidth = 1;
    }
    if (clock >= 0.12) {
      drawMini();
      resetMiniClock();
    }
  }

  return {
    rect,
    sprite,
    tiles,
    shadow,
    altarDraw,
    gateDraw,
    startAction,
    actionAt,
    heldWeapon,
    hero,
    drawSeedTelegraph,
    drawEnemyThreats,
    drawEnemy,
    drawImpactRings,
    landRain,
    squashed,
    drawBuildBounce,
    inView,
    visibleSurvivalCells,
    clearVisibleCells: () => {
      visibleCells = null;
    },
    bounceArc,
    drawGroundItems,
    drawStructure,
    drawAnimal,
    drawWildAnimal,
    drawCultivatedPlant,
    addSurvivalActors,
    drawFencePreview,
    drawTileCursor,
    draw,
    resetCamera: () => {
      camSX = null;
      camSY = null;
    },
  };
}
