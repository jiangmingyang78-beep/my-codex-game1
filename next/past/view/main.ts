import Phaser from "phaser";
import { cellIndex } from "../../shared/atlas";
import { createChronicle } from "../../shared/chronicle/chronicle";
import {
  type Atlas,
  type Biome,
  type ChronicleEvent,
  LANDMARKS,
  type LandmarkId,
  Surface,
  type WorldFacts,
} from "../../shared/contracts";
import { pastTileToCell } from "../../shared/coords";
import { FpsMeter } from "../../shared/platform/fpsMeter";
import { createIndexedDbStorage } from "../../shared/platform/indexedDbStorage";
import { loadAtlas } from "../../shared/platform/loadAtlas";
import { getWorldId } from "../../shared/platform/worldId";
import { attachKeyboard, type Direction } from "../../shared/platform/touchPad";
import { pastContent } from "../sim/combat/content";
import type { Ctx } from "../sim/combat/context";
import { dropGem } from "../sim/combat/damage";
import { Grid } from "../sim/combat/grid";
import { createPastSim } from "../sim/combat/sim";
import { spawnEnemy } from "../sim/combat/spawn";
import type { Card, DropId, PastCommand, PastState } from "../sim/combat/types";
import {
  addBonus,
  GEAR_ITEMS,
  gearBonus,
  type GearItem,
  type LoadoutMode,
  selectedOfKind,
  setLoadoutMode,
  STANDARD_LIMITS,
  toggleGear,
} from "../sim/gear";
import {
  buySkill,
  learningBonus,
  nextLevel,
  ownedLevels,
  points,
  SKILLS,
  type SkillId,
  skillLevels,
} from "../sim/learning";
import { landmarkPx, PAST_SIZE_TILES, PAST_TILE_PX, pastWorld } from "../sim/world";
import { PendingRuns } from "./pendingRuns";
import { PastRenderer } from "./render";
import { makeSprites, TILE_COLOURS } from "./sprites";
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
  enemyCount: number;
  reducedMotion: boolean;
  /** Card 1.5: points balance from the chronicle, null when it cannot be read. */
  points: number | null;
  pendingSave: boolean;
  /** Card 1.6: how the current run was started, and with what gear. */
  started: boolean;
  mode: LoadoutMode;
  gear: string[];
  feedback: { shakes: number; flashes: number; damageNumbers: number; puffs: number };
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

// Card 1.6: the start screen. Set out as before, or choose gear
// first. The run does not step until one of them starts it.
const startPanel = document.createElement("div");
startPanel.className = "past-start";
startPanel.hidden = true;
host.appendChild(startPanel);

// Card 1.5: a save that cannot be read, or a run not saved yet, is
// stated here until it is resolved. The record itself is never
// changed to make the message go away.
const saveNote = document.createElement("div");
saveNote.className = "past-save-note";
saveNote.hidden = true;
const saveNoteText = document.createElement("span");
const retryButton = document.createElement("button");
retryButton.type = "button";
retryButton.className = "control-button";
retryButton.textContent = "Retry";
saveNote.append(saveNoteText, retryButton);
host.appendChild(saveNote);

let keyboardDirection: Direction = { x: 0, y: 0 };
let padDirection: Direction = { x: 0, y: 0 };
let following = true;
let cameraFollowing = false;
/**
 * Moving while the start screen or gear choice is open sets out
 * (card 1.6): with no gear from the start screen, with the chosen
 * loadout from the gear panel. Set inside start().
 */
let startOnMove: (() => void) | null = null;
attachKeyboard((direction) => {
  keyboardDirection = direction;
  if (direction.x !== 0 || direction.y !== 0) {
    following = true;
    startOnMove?.();
  }
});
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Virtual stick (card 1.4): drag from the base, direction and speed
 * follow the thumb. The touch zone is wider than the base so a thumb
 * landing anywhere in it steers; keyboard movement is unchanged.
 */
function createStick(parent: HTMLElement): void {
  const zone = document.createElement("div");
  zone.className = "past-stick-zone";
  zone.setAttribute("role", "button");
  zone.setAttribute(
    "aria-label",
    "Move east, north, south or west with the virtual stick",
  );
  const base = document.createElement("div");
  base.className = "past-stick-base";
  const knob = document.createElement("div");
  knob.className = "past-stick-knob";
  base.appendChild(knob);
  zone.appendChild(base);
  parent.appendChild(zone);

  let pointerId: number | null = null;
  const steer = (event: PointerEvent): void => {
    const rect = base.getBoundingClientRect();
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    const length = Math.hypot(dx, dy);
    const max = rect.width / 2;
    const clamped = Math.min(length, max);
    const nx = length === 0 ? 0 : dx / length;
    const ny = length === 0 ? 0 : dy / length;
    knob.style.transform = `translate(${nx * clamped * 0.55}px, ${ny * clamped * 0.55}px)`;
    const magnitude = length < 6 ? 0 : Math.min(1, length / max);
    padDirection = { x: nx * magnitude, y: ny * magnitude };
    if (magnitude > 0) {
      following = true;
      startOnMove?.();
    }
  };
  const release = (): void => {
    pointerId = null;
    padDirection = { x: 0, y: 0 };
    knob.style.transform = "";
  };
  zone.addEventListener("pointerdown", (event) => {
    pointerId = event.pointerId;
    zone.setPointerCapture(event.pointerId);
    steer(event);
    event.preventDefault();
  });
  zone.addEventListener("pointermove", (event) => {
    if (event.pointerId === pointerId) steer(event);
  });
  zone.addEventListener("pointerup", release);
  zone.addEventListener("pointercancel", release);
}
createStick(controlsHost);

function tileIndex(atlas: Atlas, tileX: number, tileY: number): number {
  const cell = pastTileToCell({ x: tileX, y: tileY });
  const index = cellIndex(cell);
  const surface = atlas.surface[index];
  if (surface === Surface.Sea) return 2;
  if (surface === Surface.Fresh) return 1;
  return landTile(atlas.biome[index] as Biome, atlas.tree[index]);
}

/**
 * 16px ground tiles (card 1.4). Frozen water, sea and trunks differ
 * by shape without colour: straight crack lines, wave rows, and a
 * trunk with a canopy. Snow is dotted, plain ground is speckled.
 */
export const TILE_PATTERNS = ["speckle", "cracks", "waves", "snow-dots", "trunk"] as const;

function makeTileset(scene: Phaser.Scene): void {
  const texture = scene.textures.createCanvas("tiles", TILE * 5, TILE);
  if (!texture) throw new Error("could not create tile texture");
  const ctx = texture.getContext();
  const fills = [TILE_COLOURS.ground, TILE_COLOURS.fresh, TILE_COLOURS.sea, TILE_COLOURS.snow, TILE_COLOURS.forest];
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = fills[i];
    ctx.fillRect(i * TILE, 0, TILE, TILE);
  }
  const px = (tile: number, x: number, y: number, colour: string): void => {
    ctx.fillStyle = colour;
    ctx.fillRect(tile * TILE + x, y, 1, 1);
  };
  // 0 ground: cold speckle.
  for (const [x, y] of [[3, 5], [12, 9], [6, 13]] as const) px(0, x, y, TILE_COLOURS.speckleLight);
  for (const [x, y] of [[10, 3], [2, 11]] as const) px(0, x, y, TILE_COLOURS.speckleDark);
  // 1 frozen fresh water: straight horizontal crack lines.
  for (const y of [3, 8, 13])
    for (let x = 1; x < 15; x++) if ((x + y) % 5 !== 0) px(1, x, y, TILE_COLOURS.crack);
  for (const [x, y] of [[4, 5], [11, 10]] as const) px(1, x, y, TILE_COLOURS.wave);
  // 2 sea: wave rows, offset crests.
  for (const y of [3, 8, 13])
    for (let x = 0; x < 16; x++) {
      const waveY = y + (x % 8 < 4 ? 0 : 1);
      if (waveY < 16) px(2, x, waveY, TILE_COLOURS.wave);
    }
  // 3 snow: pale dots on pale ground.
  for (const [x, y] of [[3, 4], [11, 7], [6, 12], [13, 13], [8, 2], [1, 9]] as const) {
    px(3, x, y, TILE_COLOURS.snowDot);
    px(3, x + 1, y, TILE_COLOURS.snowDot);
  }
  // 4 forest: canopy triangle over a trunk, centred on the tile.
  for (let y = 1; y <= 9; y++) {
    const half = Math.floor((y - 1) / 2);
    for (let x = 8 - half; x <= 7 + half; x++) px(4, x, y, y % 3 === 0 ? TILE_COLOURS.canopyLight : TILE_COLOURS.canopyDark);
  }
  for (let y = 10; y < 16; y++) {
    px(4, 7, y, TILE_COLOURS.trunk);
    px(4, 8, y, TILE_COLOURS.trunkDark);
  }
  texture.refresh();
}

function prettyName(id: string): string {
  return id.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function cardLabel(card: Card): string {
  if (card.kind === "heal") return "Rest by the fire (heal)";
  return `${prettyName(card.id)} · Lv ${card.level}`;
}

const SKILL_LABELS: Record<SkillId, string> = {
  max_hp: "Max HP",
  attack: "Attack",
  area: "Area",
  speed: "Speed",
  resistance: "Resistance",
};

function skillEffectText(skill: SkillId, level: number): string {
  const effect = skillLevels(skill)[level - 1].effect;
  if (skill === "resistance") return `+${Math.round(effect * 100)} resistance`;
  return `+${Math.round(effect * 100)}% ${SKILL_LABELS[skill].toLowerCase()}`;
}

/** What an item does in the Past, from its bonus numbers (card 1.6). */
function gearEffectText(item: GearItem): string {
  const bonus = item.bonus;
  const parts: string[] = [];
  const share = (value: number | undefined, label: string): void => {
    if (value !== undefined) parts.push(`${value > 0 ? "+" : ""}${Math.round(value * 100)}% ${label}`);
  };
  share(bonus.attack, "attack");
  share(bonus.area, "area");
  share(bonus.maxHp, "health");
  share(bonus.resistance, "resistance");
  share(bonus.speed, "speed");
  if (bonus.iframes !== undefined) {
    parts.push(`${bonus.iframes} s more invulnerability after a hit`);
  }
  if (bonus.blockEverySec !== undefined) {
    parts.push(`blocks one hit every ${bonus.blockEverySec} s`);
  }
  share(bonus.lightRadius, "fire light");
  if (bonus.fuelBurn !== undefined) {
    parts.push(`fires burn fuel ${Math.round(-bonus.fuelBurn * 100)}% slower`);
  }
  return parts.join(" · ");
}

async function start(): Promise<void> {
  const atlas = await loadAtlas();
  const world = pastWorld(atlas);

  // Between-runs progress (card 1.5): the chronicle is the only
  // record. Points and owned skills are computed from its events;
  // owned skills become the sim's bonus for the next run.
  const storage = createIndexedDbStorage();
  const chronicle = createChronicle(storage);
  type Save =
    | { kind: "ready"; worldId: string; events: readonly ChronicleEvent[]; facts: WorldFacts }
    | { kind: "blocked"; message: string };
  const resolveSave = async (): Promise<Save> => {
    const worldResult = await getWorldId(storage);
    if (!worldResult.ok) {
      return {
        kind: "blocked",
        message:
          worldResult.reason === "invalid"
            ? "The stored world ID is not valid. Nothing was changed."
            : "The saved record could not be opened.",
      };
    }
    const loaded = await chronicle.load(worldResult.worldId);
    if (!loaded.ok) {
      return {
        kind: "blocked",
        message:
          loaded.reason === "corrupt"
            ? "The saved record cannot be read. It has been left unchanged."
            : "The saved record could not be opened.",
      };
    }
    return { kind: "ready", worldId: worldResult.worldId, events: loaded.events, facts: loaded.facts };
  };
  let save: Save = await resolveSave();
  let facts: WorldFacts = save.kind === "ready" ? save.facts : NO_FACTS;
  // Loadout (card 1.6): the gear being chosen, and the mode and gear
  // the current run started with. Gear adds to what has been learned.
  // A Free run is practice: it is not written to the chronicle.
  let loadoutMode: LoadoutMode = "standard";
  let selectedGear: string[] = [];
  let runMode: LoadoutMode = "standard";
  let runGear: string[] = [];
  let started = false;
  let hasStarted = false;
  const bonus = () =>
    addBonus(save.kind === "ready" ? learningBonus(save.events) : {}, gearBonus(runGear));
  let sim = createPastSim({ content: pastContent, world, bonus: bonus() });
  const seedParam = Number(new URLSearchParams(window.location.search).get("seed"));
  let seed = Number.isFinite(seedParam) && seedParam > 0 ? Math.floor(seedParam) : 1;
  let state: PastState = sim.create(seed, facts);
  /**
   * Run drafts not yet appended, kept in page memory until the append
   * succeeds. The owner accepted on 2027-01-02 that refreshing before
   * a successful append loses the unsaved draft. Each draft gets a
   * one-time random key suffix so tabs and replays cannot collide.
   */
  let suffixCount = 0;
  const pendingDrafts = new PendingRuns(() => {
    suffixCount++;
    try {
      const bytes = new Uint8Array(6);
      crypto.getRandomValues(bytes);
      const random = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
      return `${suffixCount}-${random}`;
    } catch {
      return `${suffixCount}-${Math.floor(Math.random() * 1e12).toString(36)}`;
    }
  });
  let buying = false;
  let saveMessage = "";
  const queue: PastCommand[] = [];
  let accumulator = 0;
  let bannerUntil = 0;

  const updateSaveNote = (): void => {
    if (pendingDrafts.length > 0) {
      saveNoteText.textContent = "This run is not saved yet.";
      saveNote.hidden = false;
    } else if (save.kind === "blocked") {
      saveNoteText.textContent = save.message;
      saveNote.hidden = false;
    } else {
      saveNote.hidden = true;
    }
  };

  /**
   * Append every kept run draft, batch by snapshot batch: a run that
   * ends while an append is in flight stays queued and is appended by
   * the next round, never cleared with the earlier batch. On failure
   * the drafts stay kept, with Retry.
   */
  const flushPending = async (): Promise<void> => {
    try {
      await pendingDrafts.flush(
        async (batch) => {
          if (save.kind === "blocked") save = await resolveSave();
          if (save.kind !== "ready") {
            saveMessage = save.message;
            return false;
          }
          const appended = await chronicle.append(save.worldId, batch);
          if (appended.ok) {
            saveMessage = "Run recorded.";
            return true;
          }
          saveMessage =
            appended.reason === "corrupt"
              ? "The saved record cannot be read. It has been left unchanged."
              : "This run could not be saved yet.";
          if (appended.reason === "corrupt") {
            save = { kind: "blocked", message: saveMessage };
          }
          return false;
        },
        async () => {
          // Refresh before the batch leaves the queue, so the panel
          // never shows the run as saved with points that exclude it.
          save = await resolveSave();
          if (save.kind === "ready") facts = save.facts;
        },
      );
    } finally {
      updateSaveNote();
      if (state.status === "dead" && !defeat.hidden) renderDefeat();
    }
  };
  retryButton.addEventListener("click", () => {
    if (pendingDrafts.length > 0) {
      void flushPending();
    } else {
      void resolveSave().then((resolved) => {
        save = resolved;
        if (save.kind === "ready") facts = save.facts;
        updateSaveNote();
        if (state.status === "dead" && !defeat.hidden) renderDefeat();
      });
    }
  });

  const buy = async (skill: SkillId): Promise<void> => {
    if (buying || save.kind !== "ready" || pendingDrafts.length > 0) return;
    buying = true;
    renderDefeat();
    try {
      const result = await buySkill(chronicle, save.worldId, skill, state.run);
      if (result.ok) {
        saveMessage = `${SKILL_LABELS[skill]} level ${result.level} learned.`;
        save = await resolveSave();
        if (save.kind === "ready") facts = save.facts;
      } else if (result.reason === "too_few_points") {
        saveMessage = "Not enough points for that level.";
      } else if (result.reason === "complete") {
        saveMessage = `${SKILL_LABELS[skill]} has no level left to learn.`;
      } else {
        saveMessage = "That could not be saved yet.";
        save = await resolveSave();
      }
    } finally {
      buying = false;
      updateSaveNote();
      renderDefeat();
    }
  };

  const landmarkPxMap = new Map<LandmarkId, { x: number; y: number }>();
  for (const id of Object.keys(LANDMARKS) as LandmarkId[]) landmarkPxMap.set(id, landmarkPx(id));

  let sceneRef: Phaser.Scene | null = null;
  let heroObject: Phaser.GameObjects.Arc | null = null;
  let renderer: PastRenderer | null = null;
  // ?stress=300 keeps that many enemies alive for the owner's
  // frame-rate check (card 1.4). View-side harness only: it tops the
  // field up and keeps the hero standing, it changes no sim rules.
  const stressParam = Number(new URLSearchParams(window.location.search).get("stress"));
  const stressTarget =
    Number.isFinite(stressParam) && stressParam > 0 ? Math.min(400, Math.floor(stressParam)) : 0;
  let stressSpawned = 0;
  const stressTypes = Object.keys(pastContent.enemies);
  const topUpStress = (): void => {
    if (!started || stressTarget === 0 || state.status !== "running") return;
    state.hero.hp = state.hero.maxHp;
    let alive = state.enemies.filter((enemy) => !enemy.dead).length;
    const ctx: Ctx = { content: pastContent, world, grid: new Grid(world.width, world.height), state };
    while (alive < stressTarget) {
      const angle = stressSpawned * 2.399963;
      const radius = 150 + (stressSpawned % 7) * 28;
      const type = stressTypes[stressSpawned % stressTypes.length];
      stressSpawned++;
      const enemy = spawnEnemy(ctx, type, {
        x: state.hero.x + Math.cos(angle) * radius,
        y: state.hero.y + Math.sin(angle) * radius,
      });
      if (!enemy) break;
      enemy.hp = enemy.maxHp = 1_000_000;
      alive++;
    }
  };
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
    // The start screen holds the run still until Set out or a gear
    // choice starts it (card 1.6).
    if (!started) return;
    const commands: PastCommand[] = queue.splice(0);
    const move =
      keyboardDirection.x !== 0 || keyboardDirection.y !== 0 ? keyboardDirection : padDirection;
    commands.push({ type: "move", x: move.x, y: move.y });
    const drafts = sim.step(state, commands, 1 / 60);
    for (const draft of drafts) {
      // A Free run is practice: its draft is never kept or appended,
      // so it earns no points (card 1.6).
      if (runMode === "free") continue;
      if (draft.body.type === "past.run_ended" && pendingDrafts.enqueue(draft)) {
        updateSaveNote();
        void flushPending();
      }
    }
    renderer?.onEvents(state.events, state, performance.now());
    for (const event of state.events) {
      if (event.type === "bossWarning") {
        banner.textContent = `${prettyName(event.boss)} approaches`;
        banner.hidden = false;
        bannerUntil = performance.now() + 3000;
      }
    }
  };

  let starting = false;
  /**
   * Start a run in a mode with a loadout (card 1.6). Set out is
   * Standard with no gear, as before; Play again repeats the mode
   * and gear of the run that just ended.
   */
  async function beginRun(mode: LoadoutMode, gearIds: readonly string[]): Promise<void> {
    if (starting) return;
    starting = true;
    try {
      // Fresh events decide the bonus and the run number. A record
      // that cannot be read is left as it is; the run still starts.
      save = await resolveSave();
      if (save.kind === "ready") facts = save.facts;
      if (hasStarted) seed++;
      hasStarted = true;
      runMode = mode;
      runGear = [...gearIds];
      sim = createPastSim({ content: pastContent, world, bonus: bonus() });
      state = sim.create(seed, facts);
      queue.length = 0;
      accumulator = 0;
      following = true;
      started = true;
      startPanel.hidden = true;
      hud.style.display = "";
      defeat.hidden = true;
      cardsHost.hidden = true;
      saveMessage = "";
      updateSaveNote();
      if (pendingDrafts.length > 0) void flushPending();
    } finally {
      starting = false;
    }
  }

  async function playAgain(): Promise<void> {
    await beginRun(runMode, runGear);
  }

  let gearMessage = "";
  let gearDetail = "";
  let panelView: "start" | "gear" = "start";

  /**
   * Start screen and gear choice (card 1.6). All 9 items are
   * available. Standard allows at most 1 weapon and 2 pieces of
   * gear; Free allows any number and is practice, stated before the
   * run starts. Switching to Standard drops the extras.
   */
  function renderStartPanel(view: "start" | "gear"): void {
    panelView = view;
    startPanel.replaceChildren();
    hud.style.display = "none";
    startPanel.hidden = false;
    const title = document.createElement("p");
    title.className = "past-start-title";
    title.textContent = view === "start" ? "Past" : "Choose gear";
    startPanel.appendChild(title);

    if (view === "start") {
      const line = document.createElement("p");
      line.className = "past-start-line";
      line.textContent = "Set out as before, or choose gear first. Moving also sets out.";
      const row = document.createElement("div");
      row.className = "past-start-row";
      const setOut = document.createElement("button");
      setOut.type = "button";
      setOut.className = "control-button";
      setOut.textContent = "Set out";
      setOut.addEventListener("click", () => void beginRun("standard", []));
      const choose = document.createElement("button");
      choose.type = "button";
      choose.className = "control-button";
      choose.textContent = "Choose gear";
      choose.addEventListener("click", () => renderStartPanel("gear"));
      row.append(setOut, choose);
      startPanel.append(line, row);
      return;
    }

    const header = document.createElement("div");
    header.className = "past-gear-header";
    const modes = document.createElement("div");
    modes.className = "past-start-row";
    for (const mode of ["standard", "free"] as const) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "past-mode";
      button.textContent = mode === "standard" ? "Standard" : "Free";
      button.setAttribute("aria-pressed", String(loadoutMode === mode));
      button.addEventListener("click", () => {
        loadoutMode = mode;
        selectedGear = setLoadoutMode(selectedGear, mode);
        gearMessage = "";
        renderStartPanel("gear");
      });
      modes.appendChild(button);
    }
    const quota = document.createElement("span");
    quota.className = "past-gear-quota";
    quota.textContent =
      loadoutMode === "standard"
        ? `Weapon ${selectedOfKind(selectedGear, "weapon").length}/${STANDARD_LIMITS.weapon}` +
          ` · Gear ${selectedOfKind(selectedGear, "gear").length}/${STANDARD_LIMITS.gear}`
        : "Any number";
    header.append(modes, quota);
    startPanel.appendChild(header);

    const grid = document.createElement("div");
    grid.className = "past-gear-grid";
    for (const item of GEAR_ITEMS) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "past-gear-item";
      button.setAttribute("aria-pressed", String(selectedGear.includes(item.id)));
      const name = document.createElement("span");
      name.className = "past-gear-name";
      name.textContent = item.name;
      const effect = document.createElement("span");
      effect.className = "past-gear-effect";
      effect.textContent = gearEffectText(item);
      button.append(name, effect);
      const showDetail = (): void => {
        gearDetail = `${item.name} — ${item.description}`;
        const detail = startPanel.querySelector(".past-gear-detail");
        if (detail) detail.textContent = gearDetail;
      };
      button.addEventListener("focus", showDetail);
      button.addEventListener("pointerenter", showDetail);
      button.addEventListener("click", () => {
        const result = toggleGear(selectedGear, loadoutMode, item.id);
        selectedGear = result.selected;
        gearMessage = result.message ?? "";
        gearDetail = `${item.name} — ${item.description}`;
        renderStartPanel("gear");
      });
      grid.appendChild(button);
    }
    startPanel.appendChild(grid);

    const detail = document.createElement("p");
    detail.className = "past-gear-detail";
    detail.textContent = gearDetail;
    startPanel.appendChild(detail);

    const note = document.createElement("p");
    note.className = "past-start-line past-gear-note";
    note.textContent =
      gearMessage ||
      ((loadoutMode === "free"
        ? "A Free run is practice. It is not written to the chronicle and earns no points."
        : "A Standard run is written to the chronicle and earns points.") +
        " Moving also sets out.");
    startPanel.appendChild(note);

    const row = document.createElement("div");
    row.className = "past-start-row past-gear-footer";
    const back = document.createElement("button");
    back.type = "button";
    back.className = "control-button";
    back.textContent = "Back";
    back.addEventListener("click", () => {
      if (hasStarted) {
        // Opened from the results panel: back to those results.
        startPanel.hidden = true;
        hud.style.display = "";
        renderDefeat();
        defeat.hidden = false;
      } else {
        renderStartPanel("start");
      }
    });
    const setOut = document.createElement("button");
    setOut.type = "button";
    setOut.className = "control-button";
    setOut.textContent = "Set out";
    setOut.addEventListener("click", () => void beginRun(loadoutMode, selectedGear));
    row.append(back, setOut);
    startPanel.appendChild(row);
  }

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

    // The gear choice opened from the results panel replaces it
    // until the next run starts (card 1.6).
    if (state.status === "dead" && defeat.hidden && startPanel.hidden) {
      renderDefeat();
      defeat.hidden = false;
    }
  };

  /**
   * Results panel (card 1.5): time, creatures felled, points and the
   * skills on offer. Facts only: no praise, blame or rating.
   */
  function renderDefeat(): void {
    const minutes = Math.floor(state.time / 60);
    const seconds = Math.floor(state.time % 60);
    const runPoints = Math.floor(state.time / 30) + Math.floor(state.felled / 100);
    defeat.replaceChildren();
    const title = document.createElement("p");
    title.className = "past-defeat-title";
    title.textContent = "The hero falls";
    const detail = document.createElement("p");
    detail.className = "past-results-line";
    detail.textContent =
      runMode === "free"
        ? `Time ${minutes}:${String(seconds).padStart(2, "0")} · Level ${state.level} · ` +
          `${state.felled} creatures felled · Free run: practice, not recorded, no points`
        : `Time ${minutes}:${String(seconds).padStart(2, "0")} · Level ${state.level} · ` +
          `${state.felled} creatures felled · ${runPoints} points from this run`;
    defeat.append(title, detail);
    if (runGear.length > 0) {
      const gearLine = document.createElement("p");
      gearLine.className = "past-results-line past-gear-line";
      const names = GEAR_ITEMS.filter((item) => runGear.includes(item.id)).map(
        (item) => item.name,
      );
      gearLine.textContent = `Gear: ${names.join(", ")} (${runMode === "free" ? "Free" : "Standard"})`;
      defeat.appendChild(gearLine);
    }

    if (save.kind === "ready") {
      const totals = points(save.events);
      const line = document.createElement("p");
      line.className = "past-results-line past-points";
      line.textContent =
        `Points ${totals.balance} (earned ${totals.earned} · spent ${totals.spent})` +
        (pendingDrafts.length > 0 ? " · this run is not saved yet" : "");
      defeat.appendChild(line);

      const skills = document.createElement("div");
      skills.className = "past-skills";
      for (const skill of SKILLS) {
        const owned = ownedLevels(save.events, skill);
        const current = owned.size === 0 ? 0 : Math.max(...owned);
        const next = nextLevel(save.events, skill);
        const button = document.createElement("button");
        button.type = "button";
        button.className = "past-skill";
        if (next === null) {
          button.textContent = `${SKILL_LABELS[skill]} · Lv ${current} · complete`;
          button.disabled = true;
        } else {
          const cost = skillLevels(skill)[next - 1].cost;
          button.textContent =
            `${SKILL_LABELS[skill]} · Lv ${current} → ${next} · ${cost} points · ` +
            skillEffectText(skill, next);
          button.disabled = buying || pendingDrafts.length > 0 || totals.balance < cost;
          button.addEventListener("click", () => void buy(skill));
        }
        skills.appendChild(button);
      }
      defeat.appendChild(skills);
    } else {
      const line = document.createElement("p");
      line.className = "past-results-line past-points";
      line.textContent = save.message;
      defeat.appendChild(line);
    }

    if (saveMessage) {
      const message = document.createElement("p");
      message.className = "past-results-line past-save-message";
      message.textContent = saveMessage;
      defeat.appendChild(message);
    }
    const row = document.createElement("div");
    row.className = "past-start-row";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "control-button";
    button.textContent = "Play again";
    button.addEventListener("click", () => void playAgain());
    const choose = document.createElement("button");
    choose.type = "button";
    choose.className = "control-button";
    choose.textContent = "Choose gear";
    choose.addEventListener("click", () => {
      // Start from the loadout this run used; switching mode or
      // items there decides the next run only.
      loadoutMode = runMode;
      selectedGear = [...runGear];
      gearMessage = "";
      defeat.hidden = true;
      renderStartPanel("gear");
    });
    row.append(button, choose);
    defeat.appendChild(row);
  }

  window.addEventListener("keydown", (event) => {
    if (state.status === "choosing" && ["1", "2", "3", "4"].includes(event.key)) {
      queue.push({ type: "choose", index: Number(event.key) - 1 });
    } else if (
      state.status === "dead" &&
      event.key === "Enter" &&
      startPanel.hidden &&
      // Enter on a focused button activates that button only; it
      // must not also play again behind Choose gear (card 1.6).
      !(event.target instanceof HTMLButtonElement)
    ) {
      playAgain();
    }
  });

  class PastScene extends Phaser.Scene {
    create(): void {
      sceneRef = this;
      makeTileset(this);
      makeSprites(this);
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

      const landmarkScale: Partial<Record<LandmarkId, number>> = {
        lighthouse: 4, ancient_tree: 3, mill: 2.4, sluice: 2, dais: 2, stele: 2,
      };
      for (const id of Object.keys(LANDMARKS) as LandmarkId[]) {
        const point = landmarkPxMap.get(id);
        if (!point || id === "camp" || id === "relay_fire") continue;
        const scale = landmarkScale[id] ?? 2;
        this.add
          .image(point.x, point.y - 8 * scale + 16, `px-${id}`)
          .setScale(scale)
          .setDepth(5);
      }

      renderer = new PastRenderer(this, reducedMotion);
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
      topUpStress();
      if (heroObject) heroObject.setPosition(state.hero.x, state.hero.y);
      renderer?.update(state, performance.now());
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
      get enemyCount() { return state.enemies.filter((enemy) => !enemy.dead).length; },
      get reducedMotion() { return reducedMotion; },
      get points() { return save.kind === "ready" ? points(save.events).balance : null; },
      get pendingSave() { return pendingDrafts.length > 0; },
      get started() { return started; },
      get mode() { return runMode; },
      get gear() { return [...runGear]; },
      get feedback() {
        return renderer
          ? { ...renderer.feedback }
          : { shakes: 0, flashes: 0, damageNumbers: 0, puffs: 0 };
      },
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

  updateSaveNote();
  startOnMove = () => {
    if (startPanel.hidden) return;
    if (panelView === "gear") void beginRun(loadoutMode, selectedGear);
    else void beginRun("standard", []);
  };
  renderStartPanel("start");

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
