import Phaser from "phaser";
import { cellIndex } from "../../shared/atlas";
import {
  type Atlas,
  type Biome,
  LANDMARKS,
  type LandmarkId,
  Surface,
  type WorldFacts,
} from "../../shared/contracts";
import { pastTileToCell } from "../../shared/coords";
import { FpsMeter } from "../../shared/platform/fpsMeter";
import { loadAtlas } from "../../shared/platform/loadAtlas";
import { attachKeyboard, createTouchPad, type Direction } from "../../shared/platform/touchPad";
import { pastContent } from "../sim/combat/content";
import type { Ctx } from "../sim/combat/context";
import { dropGem } from "../sim/combat/damage";
import { Grid } from "../sim/combat/grid";
import { createPastSim } from "../sim/combat/sim";
import { spawnEnemy } from "../sim/combat/spawn";
import type { Card, DropId, PastCommand, PastState } from "../sim/combat/types";
import { landmarkPx, PAST_SIZE_TILES, PAST_TILE_PX, pastWorld } from "../sim/world";
import { drawDynamic } from "./render";
import { landTile } from "./tileChoice";

const TILE = PAST_TILE_PX;
const STEP_MS = 1000 / 60;
const LABELS: Record<LandmarkId, string> = {
  camp: "Camp", dais: "Dais", sluice: "Sluice", mill: "Mill",
  lighthouse: "Lighthouse", ancient_tree: "Ancient tree",
  relay_fire: "Relay fire", stele: "Stele",
};
const NO_FACTS: WorldFacts = {
  runs: 0, knowledge: [], relics: [], names: [], canal: null, mill: null,
  grove: null, hearth: null, structures: [], sitesRead: [], longColdsPassed: 0,
};

interface GrayboxHook {
  ready: boolean;
  landmarks: Record<string, { x: number; y: number }>;
  player: { x: number; y: number } | null;
  heading?: number;
  focus: (id: string) => Promise<void>;
}

interface PastHook {
  status: PastState["status"];
  time: number;
  level: number;
  hp: number;
  maxHp: number;
  wood: number;
  charcoal: number;
  xp: number;
  enemies: string[];
  gems: string[];
  fires: { id: string; fuel: number }[];
  fastForward: (seconds: number) => { status: PastState["status"]; time: number };
  /** Test hooks (card 1.3): place a creature or a drop by the hero. */
  spawn: (type: string, dx: number, dy: number) => boolean;
  placeDrop: (kind: string, dx: number, dy: number) => void;
}

declare global {
  interface Window {
    __graybox?: GrayboxHook;
    __past?: PastHook;
  }
}

function required<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`missing ${selector}`);
  return element;
}

const sceneHost = required<HTMLDivElement>("#scene");
const labelsHost = required<HTMLDivElement>("#labels");
const controlsHost = required<HTMLDivElement>("#controls");
const fps = new FpsMeter(required<HTMLDivElement>("#fps"));
const host = sceneHost.parentElement!;

const labelElements = new Map<LandmarkId, HTMLDivElement>();
for (const id of Object.keys(LANDMARKS) as LandmarkId[]) {
  const label = document.createElement("div");
  label.className = "landmark-label";
  label.textContent = LABELS[id];
  labelsHost.appendChild(label);
  labelElements.set(id, label);
}

const hud = document.createElement("div");
hud.className = "past-hud";
hud.innerHTML =
  '<div class="past-hp"><div class="past-hp-fill"></div><span class="past-hp-text"></span></div>' +
  '<div class="past-hud-line"></div>';
host.appendChild(hud);
const hpFill = hud.querySelector<HTMLDivElement>(".past-hp-fill")!;
const hpText = hud.querySelector<HTMLSpanElement>(".past-hp-text")!;
const hudLine = hud.querySelector<HTMLDivElement>(".past-hud-line")!;

const banner = document.createElement("div");
banner.className = "past-banner";
banner.hidden = true;
host.appendChild(banner);

const cardsHost = document.createElement("div");
cardsHost.className = "past-cards";
cardsHost.hidden = true;
host.appendChild(cardsHost);

const defeat = document.createElement("div");
defeat.className = "past-defeat";
defeat.hidden = true;
host.appendChild(defeat);

let keyboardDirection: Direction = { x: 0, y: 0 };
let padDirection: Direction = { x: 0, y: 0 };
let following = true;
let cameraFollowing = false;
attachKeyboard((direction) => {
  keyboardDirection = direction;
  if (direction.x !== 0 || direction.y !== 0) following = true;
});
createTouchPad(controlsHost, (direction) => {
  padDirection = direction;
  if (direction.x !== 0 || direction.y !== 0) following = true;
});

function tileIndex(atlas: Atlas, tileX: number, tileY: number): number {
  const cell = pastTileToCell({ x: tileX, y: tileY });
  const index = cellIndex(cell);
  const surface = atlas.surface[index];
  if (surface === Surface.Sea) return 2;
  if (surface === Surface.Fresh) return 1;
  return landTile(atlas.biome[index] as Biome, atlas.tree[index]);
}

/** Tile patterns differ by shape, not colour alone: waves, lines, dots. */
function makeTileset(scene: Phaser.Scene): void {
  const texture = scene.textures.createCanvas("tiles", TILE * 5, TILE);
  if (!texture) throw new Error("could not create tile texture");
  const ctx = texture.getContext();
  const fills = ["#39434f", "#274b5c", "#16283d", "#aeb9c4", "#2c3a3a"];
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = fills[i];
    ctx.fillRect(i * TILE, 0, TILE, TILE);
  }
  ctx.strokeStyle = "#bfe6f2";
  ctx.lineWidth = 1.5;
  for (const y of [4, 9, 14]) {
    ctx.beginPath();
    ctx.moveTo(TILE + 1, y);
    ctx.lineTo(TILE + 15, y);
    ctx.stroke();
  }
  ctx.strokeStyle = "#7fb2c9";
  for (const y of [4, 9, 14]) {
    ctx.beginPath();
    ctx.moveTo(TILE * 2 + 1, y);
    ctx.quadraticCurveTo(TILE * 2 + 5, y - 3, TILE * 2 + 8, y);
    ctx.quadraticCurveTo(TILE * 2 + 11, y + 3, TILE * 2 + 15, y);
    ctx.stroke();
  }
  ctx.fillStyle = "#e8eef4";
  for (const [x, y] of [[3, 4], [11, 7], [6, 12], [13, 13]] as const) ctx.fillRect(TILE * 3 + x, y, 2, 2);
  ctx.fillStyle = "#17251f";
  for (const x of [3, 10]) {
    ctx.beginPath();
    ctx.moveTo(TILE * 4 + x + 2, 2);
    ctx.lineTo(TILE * 4 + x + 5, 13);
    ctx.lineTo(TILE * 4 + x - 1, 13);
    ctx.closePath();
    ctx.fill();
  }
  texture.refresh();
}

function makeGlow(scene: Phaser.Scene): void {
  const size = 192;
  const texture = scene.textures.createCanvas("glow", size, size);
  if (!texture) throw new Error("could not create glow texture");
  const ctx = texture.getContext();
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, "rgba(255,166,66,0.55)");
  gradient.addColorStop(0.55, "rgba(255,120,40,0.22)");
  gradient.addColorStop(1, "rgba(255,100,30,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  texture.refresh();
}

function prettyName(id: string): string {
  return id.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function cardLabel(card: Card): string {
  if (card.kind === "heal") return "Rest by the fire (heal)";
  return `${prettyName(card.id)} · Lv ${card.level}`;
}

async function start(): Promise<void> {
  const atlas = await loadAtlas();
  const world = pastWorld(atlas);
  const sim = createPastSim({ content: pastContent, world });
  const seedParam = Number(new URLSearchParams(window.location.search).get("seed"));
  let seed = Number.isFinite(seedParam) && seedParam > 0 ? Math.floor(seedParam) : 1;
  let runs = 0;
  let state: PastState = sim.create(seed, NO_FACTS);
  const queue: PastCommand[] = [];
  let accumulator = 0;
  let bannerUntil = 0;

  const landmarkPxMap = new Map<LandmarkId, { x: number; y: number }>();
  for (const id of Object.keys(LANDMARKS) as LandmarkId[]) landmarkPxMap.set(id, landmarkPx(id));

  let sceneRef: Phaser.Scene | null = null;
  let heroObject: Phaser.GameObjects.Arc | null = null;
  let dynamic: Phaser.GameObjects.Graphics | null = null;
  const fireGlows = new Map<string, Phaser.GameObjects.Image>();
  let focusPx: { x: number; y: number } | null = null;
  const centreOnFocus = (): void => {
    if (!sceneRef || !focusPx || following) return;
    sceneRef.cameras.main.centerOn(focusPx.x, focusPx.y);
  };

  const screenPosition = (id: LandmarkId): { x: number; y: number } => {
    const point = landmarkPxMap.get(id);
    if (!point || !sceneRef) return { x: -1000, y: -1000 };
    const camera = sceneRef.cameras.main;
    return {
      x: (point.x - camera.worldView.x) * camera.zoom,
      y: (point.y - camera.worldView.y) * camera.zoom,
    };
  };

  const updateLabels = (): void => {
    for (const id of Object.keys(LANDMARKS) as LandmarkId[]) {
      const pos = screenPosition(id);
      const label = labelElements.get(id);
      if (!label) continue;
      const inside = pos.x >= 0 && pos.x <= window.innerWidth && pos.y >= 0 && pos.y <= window.innerHeight;
      label.style.display = inside ? "block" : "none";
      if (inside) {
        label.style.left = `${Math.min(window.innerWidth - 44, Math.max(44, pos.x))}px`;
        label.style.top = `${Math.min(window.innerHeight - 8, Math.max(24, pos.y))}px`;
      }
    }
  };

  const stepOnce = (): void => {
    const commands: PastCommand[] = queue.splice(0);
    const move =
      keyboardDirection.x !== 0 || keyboardDirection.y !== 0 ? keyboardDirection : padDirection;
    commands.push({ type: "move", x: move.x, y: move.y });
    sim.step(state, commands, 1 / 60);
    for (const event of state.events) {
      if (event.type === "bossWarning") {
        banner.textContent = `${prettyName(event.boss)} approaches`;
        banner.hidden = false;
        bannerUntil = performance.now() + 3000;
      }
    }
  };

  const playAgain = (): void => {
    runs++;
    seed++;
    state = sim.create(seed, { ...NO_FACTS, runs });
    queue.length = 0;
    accumulator = 0;
    following = true;
    defeat.hidden = true;
    cardsHost.hidden = true;
  };

  let shownCards = "";
  const updateOverlays = (): void => {
    const minutes = Math.floor(state.time / 60);
    const seconds = Math.floor(state.time % 60);
    hpFill.style.width = `${Math.max(0, (state.hero.hp / state.hero.maxHp) * 100)}%`;
    hpText.textContent = `${Math.ceil(state.hero.hp)} / ${Math.round(state.hero.maxHp)}`;
    const camp = state.fires.find((fire) => fire.id === "camp");
    const relay = state.fires.find((fire) => fire.id === "relay_fire");
    hudLine.textContent =
      `Lv ${state.level} · ${minutes}:${String(seconds).padStart(2, "0")} · ` +
      `Camp fire ${Math.round(camp?.fuel ?? 0)} · Relay ${Math.round(relay?.fuel ?? 0)} · Wood ${state.wood} · Charcoal ${state.charcoal}`;
    if (bannerUntil && performance.now() > bannerUntil) banner.hidden = true;

    if (state.status === "choosing") {
      const key = state.cards.map(cardLabel).join("|");
      if (key !== shownCards) {
        shownCards = key;
        cardsHost.replaceChildren();
        state.cards.forEach((card, index) => {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "past-card";
          button.textContent = cardLabel(card);
          button.addEventListener("click", () => queue.push({ type: "choose", index }));
          cardsHost.appendChild(button);
        });
      }
      cardsHost.hidden = false;
    } else {
      cardsHost.hidden = true;
      shownCards = "";
    }

    if (state.status === "dead" && defeat.hidden) {
      defeat.replaceChildren();
      const title = document.createElement("p");
      title.className = "past-defeat-title";
      title.textContent = "The hero falls";
      const detail = document.createElement("p");
      detail.textContent =
        `Survived ${minutes}:${String(seconds).padStart(2, "0")} · Level ${state.level} · ${state.felled} felled`;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "control-button";
      button.textContent = "Play again";
      button.addEventListener("click", playAgain);
      defeat.append(title, detail, button);
      defeat.hidden = false;
    }
  };

  window.addEventListener("keydown", (event) => {
    if (state.status === "choosing" && ["1", "2", "3", "4"].includes(event.key)) {
      queue.push({ type: "choose", index: Number(event.key) - 1 });
    } else if (state.status === "dead" && event.key === "Enter") {
      playAgain();
    }
  });

  class PastScene extends Phaser.Scene {
    create(): void {
      sceneRef = this;
      makeTileset(this);
      makeGlow(this);
      const data: number[][] = [];
      for (let y = 0; y < PAST_SIZE_TILES; y++) {
        const row: number[] = [];
        for (let x = 0; x < PAST_SIZE_TILES; x++) row.push(tileIndex(atlas, x, y));
        data.push(row);
      }
      const map = this.make.tilemap({ data, tileWidth: TILE, tileHeight: TILE });
      const tileset = map.addTilesetImage("tiles", "tiles", TILE, TILE);
      if (!tileset) throw new Error("could not add tileset");
      map.createLayer(0, tileset, 0, 0);

      for (const id of Object.keys(LANDMARKS) as LandmarkId[]) {
        const point = landmarkPxMap.get(id);
        if (!point) continue;
        const { x, y } = point;
        if (id === "lighthouse") {
          this.add.rectangle(x, y - 34, 16, 76, 0xd8dde2).setStrokeStyle(2, 0x14181d);
          this.add.circle(x, y - 58, 15).setStrokeStyle(5, 0xffb347);
          this.add.circle(x, y - 72, 6, 0xffd27a);
        } else if (id === "camp" || id === "relay_fire") {
          fireGlows.set(id, this.add.image(x, y, "glow").setBlendMode(Phaser.BlendModes.ADD));
          this.add.triangle(x, y, 0, 10, 7, -8, 14, 10, 0xff9a3c);
        } else if (id === "ancient_tree") {
          this.add.circle(x, y - 12, 15, 0x24382c).setStrokeStyle(2, 0x0f1712);
          this.add.rectangle(x, y + 4, 6, 18, 0x4a3826);
        } else {
          this.add.rectangle(x, y - 8, 18, 24, 0x8b95a1).setStrokeStyle(2, 0x14181d);
        }
      }

      dynamic = this.add.graphics();
      heroObject = this.add.circle(state.hero.x, state.hero.y, 1, 0x000000, 0);
      const camera = this.cameras.main;
      camera.setBounds(0, 0, world.width, world.height);
      camera.setZoom(2);
      camera.startFollow(heroObject, true, 1, 1);
      cameraFollowing = true;
      this.scale.on("resize", () => {
        centreOnFocus();
        updateLabels();
      });
      document.body.dataset.ready = "true";
      if (window.__graybox) window.__graybox.ready = true;
    }

    update(_time: number, deltaMs: number): void {
      fps.frame(performance.now());
      accumulator += Math.min(deltaMs, 250);
      while (accumulator >= STEP_MS) {
        accumulator -= STEP_MS;
        stepOnce();
        if (state.status !== "running") {
          accumulator = 0;
          break;
        }
      }
      if (heroObject) heroObject.setPosition(state.hero.x, state.hero.y);
      if (dynamic) drawDynamic(dynamic, state);
      for (const fire of state.fires) {
        const glow = fireGlows.get(fire.id);
        if (!glow) continue;
        const fraction = Math.max(0, fire.fuel / pastContent.light.maxFuel);
        glow.setScale(0.5 + fraction * 0.9);
        glow.setAlpha(fraction <= 0 ? 0 : 0.15 + fraction * 0.35);
      }
      const camera = this.cameras.main;
      if (following) focusPx = null;
      if (following && heroObject && !cameraFollowing) {
        camera.startFollow(heroObject, true, 1, 1);
        cameraFollowing = true;
      } else if (!following && cameraFollowing) {
        camera.stopFollow();
        cameraFollowing = false;
      }
      updateLabels();
      updateOverlays();
    }
  }

  const focusLandmark = (id: string): Promise<void> =>
    new Promise<void>((resolve, reject) => {
      const point = landmarkPxMap.get(id as LandmarkId);
      if (!point || !(id in LANDMARKS)) {
        reject(new Error(`unknown landmark ${id}`));
        return;
      }
      if (!sceneRef) {
        reject(new Error("scene not ready"));
        return;
      }
      following = false;
      cameraFollowing = false;
      focusPx = point;
      const camera = sceneRef.cameras.main;
      camera.stopFollow();
      centreOnFocus();
      const deadline = performance.now() + 2000;
      const check = () => {
        centreOnFocus();
        const pos = screenPosition(id as LandmarkId);
        if (pos.x >= 0 && pos.x <= window.innerWidth && pos.y >= 0 && pos.y <= window.innerHeight) {
          updateLabels();
          resolve();
        } else if (performance.now() > deadline) {
          reject(new Error(`focus ${id} timed out`));
        } else {
          setTimeout(check, 16);
        }
      };
      check();
    });

  const buttons = document.createElement("div");
  buttons.className = "control-buttons";
  const goButton = document.createElement("button");
  goButton.type = "button";
  goButton.className = "control-button";
  goButton.textContent = "Go to lighthouse";
  goButton.addEventListener("click", () => void focusLandmark("lighthouse"));
  buttons.appendChild(goButton);
  controlsHost.appendChild(buttons);

  window.__graybox = {
    ready: false,
    get landmarks() {
      const result: Record<string, { x: number; y: number }> = {};
      for (const id of Object.keys(LANDMARKS) as LandmarkId[]) result[id] = screenPosition(id);
      return result;
    },
    get player() {
      return pastTileToCell({
        x: Math.floor(state.hero.x / TILE),
        y: Math.floor(state.hero.y / TILE),
      });
    },
    focus: focusLandmark,
  };
  window.__past = {
      get status() { return state.status; },
      get time() { return state.time; },
      get level() { return state.level; },
      get hp() { return state.hero.hp; },
      get maxHp() { return state.hero.maxHp; },
      get wood() { return state.wood; },
      get charcoal() { return state.charcoal; },
      get xp() { return state.xpEarned; },
      get enemies() { return state.enemies.filter((enemy) => !enemy.dead).map((enemy) => enemy.type); },
      get gems() { return state.gems.map((gem) => gem.kind); },
      get fires() { return state.fires.map((fire) => ({ id: fire.id, fuel: fire.fuel })); },
      spawn(type: string, dx: number, dy: number) {
        if (!(type in pastContent.enemies)) throw new Error(`unknown creature ${type}`);
        const ctx: Ctx = { content: pastContent, world, grid: new Grid(world.width, world.height), state };
        return spawnEnemy(ctx, type, { x: state.hero.x + dx, y: state.hero.y + dy }) !== null;
      },
      placeDrop(kind: string, dx: number, dy: number) {
        if (!(kind in pastContent.drops)) throw new Error(`unknown drop ${kind}`);
        const ctx: Ctx = { content: pastContent, world, grid: new Grid(world.width, world.height), state };
        dropGem(ctx, kind as DropId, state.hero.x + dx, state.hero.y + dy, pastContent.drops[kind as DropId].value);
      },
      // Test hook: advance the fixed-step sim without wall-clock waiting.
      fastForward(seconds: number) {
        const steps = Math.min(Math.floor(seconds * 60), 60 * 1800);
        for (let i = 0; i < steps && state.status === "running"; i++) stepOnce();
        updateOverlays();
        return { status: state.status, time: state.time };
      },
  };

  new Phaser.Game({
    type: Phaser.AUTO,
    parent: sceneHost,
    backgroundColor: "#11161d",
    pixelArt: true,
    roundPixels: true,
    scale: { mode: Phaser.Scale.RESIZE, parent: sceneHost, width: "100%", height: "100%" },
    render: { antialias: false },
    scene: PastScene,
    fps: { target: 60 },
  });
}

start().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  const errorBanner = document.createElement("p");
  errorBanner.textContent = `Could not load the atlas: ${message}`;
  sceneHost.appendChild(errorBanner);
  throw error;
});
