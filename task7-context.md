This file is a merged representation of a subset of the codebase, containing specifically included files, combined into a single document by Repomix.

<file_summary>
This section contains a summary of this file.

<purpose>
This file contains a packed representation of a subset of the repository's contents that is considered the most important context.
It is designed to be easily consumable by AI systems for analysis, code review,
or other automated processes.
</purpose>

<file_format>
The content is organized as follows:
1. This summary section
2. Repository information
3. Directory structure
4. Repository files (if enabled)
5. Multiple file entries, each consisting of:
  - File path as an attribute
  - Full contents of the file
</file_format>

<usage_guidelines>
- This file should be treated as read-only. Any changes should be made to the
  original repository files, not this packed version.
- When processing this file, use the file path to distinguish
  between different files in the repository.
- Be aware that this file may contain sensitive information. Handle it with
  the same level of security as you would the original repository.
</usage_guidelines>

<notes>
- Some files may have been excluded based on .gitignore rules and Repomix's configuration
- Binary files are not included in this packed representation. Please refer to the Repository Structure section for a complete list of file paths, including binary files
- Only files matching these patterns are included: src/frontend/src/game/ui/store.ts, src/frontend/src/game/ui/commands.ts, src/frontend/src/game/ui/toastBridge.ts, src/frontend/src/game/session/activeRun.ts, src/frontend/src/game/createGame.ts, src/frontend/src/game/GameCanvas.tsx, src/frontend/src/App.tsx
- Files matching patterns in .gitignore are excluded
- Files matching default ignore patterns are excluded
- Files are sorted by Git change count (files with more changes are at the bottom)
</notes>

</file_summary>

<directory_structure>
src/
  frontend/
    src/
      game/
        session/
          activeRun.ts
        ui/
          commands.ts
          store.ts
          toastBridge.ts
        createGame.ts
        GameCanvas.tsx
      App.tsx
</directory_structure>

<files>
This section contains the contents of the repository's files.

<file path="src/frontend/src/game/GameCanvas.tsx">
import { useEffect, useRef } from "react";
import { createGame } from "./createGame";

/** Mounts one Phaser game into a full-viewport div; the effect cleanup destroys it (StrictMode-safe). */
export function GameCanvas() {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    return createGame(el);
  }, []);
  return <div ref={host} className="absolute inset-0 touch-none" />;
}
</file>

<file path="src/frontend/src/App.tsx">
import { GameCanvas } from "./game/GameCanvas";
import { GameUi } from "./game/ui/GameUi";

export default function App() {
  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-night">
      <GameCanvas />
      <GameUi />
    </main>
  );
}
</file>

<file path="src/frontend/src/game/ui/commands.ts">
import { beginRun, returnToTitle } from "../session/activeRun";
import { selectTitleHero } from "./titleInfo";

export interface DevEnemyOption {
  id: string;
  name: string;
}

export interface DevCommands {
  listEnemies(): DevEnemyOption[];
  isGodMode(): boolean;
  grantAllGear(): void;
  restoreAndReset(): void;
  simulateHit(): void;
  togglePhase(): void;
  toggleGodMode(): boolean;
  spawnEnemy(enemyId: string): boolean;
  clearEnemies(): void;
}

/** Eternal Mode loadout actions, bound by the game scene only during an eternal run. */
export interface EternalCommands {
  toggleEquipment(itemId: string): void;
  setLoadoutMode(mode: "standard" | "free"): void;
  selectAllEquipment(): void;
  clearEquipment(): void;
  startCombat(): void;
}

/** Actions the React UI can request. Scenes bind the ones they own and unbind on shutdown. */
export interface GameCommands {
  selectHero(heroId: string): void;
  newGame(difficultyContractIds?: readonly string[]): void;
  newEternal(): void;
  continueGame(): void;
  pause(): void;
  resume(): void;
  save(): Promise<boolean>;
  toTitle(discardUnsaved?: boolean): Promise<boolean>;
  restart(): void;
  viewRecipe(recipeId: string): void;
  craft(recipeId: string): void;
  quickUse(slot: number): void;
  interact(): void;
  attack(): void;
  selectBoon(id: string): void;
  openCraft(): void;
  closeCraft(): void;
  dev?: DevCommands;
  eternal?: EternalCommands;
}

const noop = (): void => undefined;

/** Starting a run and returning to the title are handled by the store, never by a scene. */
function freshCommands(): GameCommands {
  return {
    selectHero: selectTitleHero,
    newGame: (difficultyContractIds) => beginRun("new", difficultyContractIds),
    newEternal: () => beginRun("eternal"),
    continueGame: () => beginRun("continue"),
    pause: noop,
    resume: noop,
    save: async () => false,
    toTitle: async () => {
      returnToTitle();
      return true;
    },
    restart: noop,
    viewRecipe: noop,
    craft: noop,
    quickUse: noop,
    interact: noop,
    attack: noop,
    selectBoon: noop,
    openCraft: noop,
    closeCraft: noop,
    dev: undefined,
    eternal: undefined,
  };
}

const defaults: GameCommands = freshCommands();
export const commands: GameCommands = freshCommands();

/** Binds handlers and returns a function that restores the no-ops for exactly those keys. */
export function bindCommands(handlers: Partial<GameCommands>): () => void {
  const keys = Object.keys(handlers) as (keyof GameCommands)[];
  const bound = new Map<keyof GameCommands, GameCommands[keyof GameCommands]>();
  for (const key of keys) {
    const handler = handlers[key];
    if (!handler) continue;
    (commands as unknown as Record<string, unknown>)[key] = handler;
    bound.set(key, handler);
  }
  return () => {
    for (const [key, handler] of bound) {
      if ((commands as unknown as Record<string, unknown>)[key] === handler) {
        (commands as unknown as Record<string, unknown>)[key] = defaults[key];
      }
    }
  };
}
</file>

<file path="src/frontend/src/game/session/activeRun.ts">
import { summarizeRunSnapshot } from "@/core/snapshot";
import { breadcrumb, captureDiagnostic } from "../diagnostics/report";
import { uiStore } from "../ui/store";
import { RunSession, type StartMode } from "./RunSession";

/** A run created by the React UI that the Phaser game scene has not attached to yet. */
let pending: RunSession | null = null;
const SCENE_ATTACH_TIMEOUT_MS = 5000;
let attachTimer: ReturnType<typeof setTimeout> | null = null;

export function hasPendingRun(): boolean {
  return pending !== null;
}

/** Hands the pending run to the game scene (once). */
export function takePendingRun(): RunSession | null {
  const run = pending;
  discardPendingRun();
  return run;
}

export function discardPendingRun(): void {
  if (attachTimer !== null) clearTimeout(attachTimer);
  attachTimer = null;
  pending = null;
}

/** Prepares the run. GameScene shows the gameplay UI once its input and rendering are ready. */
export function beginRun(
  mode: StartMode,
  difficultyContractIds?: readonly string[],
): void {
  if (pending || uiStore.get().screen !== "title" || uiStore.get().error)
    return;
  try {
    breadcrumb(`Start the game ${mode}`);
    const { title } = uiStore.get();
    const selected = title.heroes.find(
      ({ definition }) => definition.id === title.selectedHeroId,
    );
    if (mode !== "continue" && selected && !selected.unlocked) return;
    pending = new RunSession(
      mode,
      selected?.definition.id,
      title.savedAt,
      difficultyContractIds,
    );
    uiStore.set({ screen: "playing" });
    attachTimer = setTimeout(() => {
      reportFailure(
        "The game image is not started. Please return to the title and try again.",
      );
    }, SCENE_ATTACH_TIMEOUT_MS);
  } catch (error) {
    console.error(error);
    reportFailure(
      "Can not start game. Please return the title and try again.",
      error,
    );
  }
}

/** Shows the error screen with a return-to-title button. */
export function reportFailure(message: string, error?: unknown): void {
  const report = captureDiagnostic(
    message,
    error,
    pending ? summarizeRunSnapshot(pending.state, pending.eternal) : undefined,
  );
  discardPendingRun();
  uiStore.set({ error: report, prompt: null, craft: null });
}

/** Drops any run and shows the title menu again. */
export function returnToTitle(): void {
  discardPendingRun();
  uiStore.set({
    screen: "title",
    hud: null,
    prompt: null,
    nearCamp: false,
    craft: null,
    journal: null,
    boonOffer: null,
    result: null,
    toasts: [],
    error: null,
  });
}
</file>

<file path="src/frontend/src/game/ui/toastBridge.ts">
import type Phaser from "phaser";
import { TEX } from "../textures/textureKeys";
import type { ToastManager } from "./ToastManager";

type QueuedCall = (
  manager: ToastManager,
  textures: Phaser.Textures.TextureManager,
) => void;

let activeManager: ToastManager | null = null;
let activeTextures: Phaser.Textures.TextureManager | null = null;
const pending: QueuedCall[] = [];

/** Priority matches the existing program-based texture (take point texture - > ground fall texture) which returns when not available to / / / triggers a silent retreat. / / / / ///. */
function resolveItemIconKey(
  itemId: string,
  textures: Phaser.Textures.TextureManager | null,
): string | null {
  if (!textures || !itemId) return null;
  const candidates = [TEX.node(itemId), TEX.lootByItem(itemId)];
  for (const key of candidates) {
    if (textures.exists(key) && textures.get(key).key !== "__MISSING") {
      return key;
    }
  }
  return null;
}

/** ToastManager, which binds the current active scene, and swipes the hints that are stored during the start-up of the scene. */
export function attachToastManager(
  manager: ToastManager,
  textures: Phaser.Textures.TextureManager,
): void {
  activeManager = manager;
  activeTextures = textures;
  while (pending.length > 0) {
    const fn = pending.shift();
    if (fn) fn(manager, textures);
  }
}

/** The scene was removed from the chain when it was destroyed to prevent cross-site references. */
export function detachToastManager(manager: ToastManager): void {
  if (activeManager !== manager) return;
  activeManager = null;
  activeTextures = null;
}

/** Determines whether the harr side of ToastManager is mounted. */
export function hasToastManager(): boolean {
  return activeManager !== null;
}

export function getToastBounds(): DOMRect[] {
  return activeManager?.getVisibleBounds() ?? [];
}

function dispatch(fn: QueuedCall): void {
  if (activeManager && activeTextures) {
    fn(activeManager, activeTextures);
    return;
  }
  pending.push(fn);
  if (pending.length > 16) pending.shift();
}

/** A light-point door for the same scene, session events and React command level. */
export const toast = {
  loot(
    itemId: string,
    label: string,
    delta = 1,
    iconKey?: string | null,
  ): void {
    dispatch((mgr, textures) => {
      const resolved =
        iconKey !== undefined ? iconKey : resolveItemIconKey(itemId, textures);
      mgr.loot(itemId, label, delta, resolved);
    });
  },
  warn(label: string, key: string | null = null): void {
    dispatch((mgr) => {
      mgr.warn(label, key);
    });
  },
  error(label: string, key: string | null = null): void {
    dispatch((mgr) => {
      mgr.error(label, key);
    });
  },
  info(label: string, key: string | null = null): void {
    dispatch((mgr) => {
      mgr.info(label, key);
    });
  },
  gain(label: string, key: string | null = null): void {
    dispatch((mgr) => {
      mgr.gain(label, key);
    });
  },
  /** Compatibility with old versions of common signatures (tern, ts). */
  show(label: string, tone: "info" | "good" | "warn" | "error" = "info"): void {
    dispatch((mgr) => {
      mgr.show(label, tone);
    });
  },
  clear(): void {
    pending.length = 0;
    activeManager?.clear();
  },
};
</file>

<file path="src/frontend/src/game/ui/store.ts">
import type { HeroDef, HudModel } from "@/core";
import { useSyncExternalStore } from "react";
import { type DiagnosticReport, breadcrumb } from "../diagnostics/report";
import type { FieldJournal } from "../session/fieldJournal";
import type { BoonOfferView } from "./BoonSelectOverlay";
import { hasToastManager, toast } from "./toastBridge";

export type Screen =
  | "title"
  | "playing"
  | "paused"
  | "craft"
  | "boon"
  | "result";
export type ToastTone = "info" | "good" | "warn";

interface Toast {
  id: number;
  text: string;
  tone: ToastTone;
}

interface MaterialRow {
  itemId: string;
  name: string;
  need: number;
  have: number;
}

export type RecipeCategory = "equipment" | "supply" | "camp";

export interface RecipeRow {
  unlocked: boolean;
  unread: boolean;
  hint: string;
  id: string;
  name: string;
  description: string;
  category: RecipeCategory;
  materials: MaterialRow[];
  /** Campfire level change for upgrade recipes, or null for other recipes. */
  levelChange: string | null;
  minCampLevel: number;
  /** Reason the Craft button is disabled, or null when craftable. */
  blockedReason: string | null;
  /** "Line is missing Xi; `ch but nope */
  shortfallText: string | null;
}

export interface CraftView {
  campLevel: number;
  maxCampLevel: number;
  rows: RecipeRow[];
  relayKits: number;
  unlitRelays: number;
}

export interface ResultView {
  status: "won" | "dead" | "storm_lost";
  /** "Thenna" for eternity ; alkowtz it list */
  mode?: "eternal";
  title: string;
  cause: string;
  advice?: string;
  epilogue: string;
  stats: { label: string; value: string }[];
  notes: string[];
  eternal?: { newRecord: boolean };
}

interface TitleHero {
  definition: HeroDef;
  unlocked: boolean;
  unlockText: string;
}

interface TitleView {
  crossModeUnlockCount: number;
  crossModeUnlockTotal: number;
  worldTagline: string;
  heroes: TitleHero[];
  selectedHeroId: string;
  hasSave: boolean;
  savedAt: number | null;
  checkpoint: {
    when: string;
    region: string;
    hero: string;
    campLevel: number;
    seals: string;
  } | null;
  /** Eternal Mode personal bests (undefined until a run has been settled). */
  eternalBestSec?: number;
  eternalBestKills?: number;
  notice: string | null;
  notes: { id: string; title: string; body: string }[];
}

export interface Prompt {
  text: string;
  x: number;
  y: number;
}

export interface UiState {
  screen: Screen;
  hud: HudModel | null;
  objective: string;
  /** Interaction prompt with its screen position in CSS pixels. */
  prompt: Prompt | null;
  nearCamp: boolean;
  toasts: Toast[];
  muted: boolean;
  title: TitleView;
  craft: CraftView | null;
  journal: FieldJournal | null;
  boonOffer: BoonOfferView | null;
  result: ResultView | null;
  error: DiagnosticReport | null;
}

const initial: UiState = {
  screen: "title",
  hud: null,
  objective: "",
  prompt: null,
  nearCamp: false,
  toasts: [],
  muted: false,
  title: {
    crossModeUnlockCount: 0,
    crossModeUnlockTotal: 0,
    hasSave: false,
    savedAt: null,
    checkpoint: null,
    notice: null,
    notes: [],
    heroes: [],
    selectedHeroId: "",
    worldTagline: "",
  },
  craft: null,
  journal: null,
  boonOffer: null,
  result: null,
  error: null,
};

let state: UiState = initial;
let toastId = 0;
const listeners = new Set<() => void>();
const MAX_TOASTS = 4;
const TOAST_MS = 3200;
const timers = new Map<number, ReturnType<typeof setTimeout>>();

function emit(): void {
  for (const listener of listeners) listener();
}

export const uiStore = {
  get: (): UiState => state,
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  set(patch: Partial<UiState>): void {
    if (patch.screen && patch.screen !== state.screen)
      breadcrumb(`Interface ${state.screen} → ${patch.screen}`);
    state = { ...state, ...patch };
    emit();
  },
  /** Compatible with old version of the generic reminder signature: nar ToastManager is ready to go straight to the two-channel manager, otherwise it returns safely. */
  toast(text: string, tone: ToastTone = "info"): void {
    if (hasToastManager()) {
      toast.show(text, tone);
      return;
    }
    const id = ++toastId;
    const next = [...state.toasts, { id, text, tone }].slice(-MAX_TOASTS);
    state = { ...state, toasts: next };
    timers.set(
      id,
      setTimeout(() => uiStore.dismissToast(id), TOAST_MS),
    );
    emit();
  },
  dismissToast(id: number): void {
    const timer = timers.get(id);
    if (timer) clearTimeout(timer);
    timers.delete(id);
    if (!state.toasts.some((t) => t.id === id)) return;
    state = { ...state, toasts: state.toasts.filter((t) => t.id !== id) };
    emit();
  },
  /** Back to a clean title state (used when the Phaser game is destroyed). */
  reset(): void {
    toast.clear();
    for (const timer of timers.values()) clearTimeout(timer);
    timers.clear();
    state = { ...initial, muted: state.muted, title: state.title };
    emit();
  },
};

export function useUi<T>(selector: (s: UiState) => T): T {
  return useSyncExternalStore(uiStore.subscribe, () => selector(uiStore.get()));
}
</file>

<file path="src/frontend/src/game/createGame.ts">
import Phaser from "phaser";
import { bindAudioUnlock, syncMuteState } from "./audio/sfx";
import { installPhaserLifecycle } from "./runtime/phaserLifecycle";
import { BootScene } from "./scenes/BootScene";
import { GameScene } from "./scenes/GameScene";
import { TitleScene } from "./scenes/TitleScene";
import { ToastScene } from "./scenes/ToastScene";
import { discardPendingRun } from "./session/activeRun";
import { preloadPixelFont } from "./ui/pixelFont";
import { uiStore } from "./ui/store";
import { refreshTitleInfo } from "./ui/titleInfo";

/** True when the browser can create a WebGL context; otherwise Phaser must use the 2D canvas renderer. */
function webglAvailable(): boolean {
  try {
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2") ?? probe.getContext("webgl");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return gl !== null;
  } catch {
    return false;
  }
}

function launch(
  parent: HTMLElement,
  type: number,
  onBoot: () => void,
): Phaser.Game {
  return new Phaser.Game({
    type,
    parent,
    backgroundColor: "#0b0f1e",
    render: { pixelArt: true, roundPixels: true, antialias: false },
    canvasStyle: "image-rendering: pixelated;",
    disableContextMenu: true,
    banner: false,
    physics: { default: "arcade", arcade: { gravity: { x: 0, y: 0 } } },
    // Phaser 3.90 uses logical canvas pixels. Never multiply by devicePixelRatio.
    scale: {
      mode: Phaser.Scale.RESIZE,
      width: "100%",
      height: "100%",
      zoom: 1,
    },
    callbacks: {
      postBoot(game) {
        onBoot();
        installPhaserLifecycle(game);
      },
    },
    scene: [BootScene, TitleScene, GameScene, ToastScene],
  });
}

/** Keeps the React title available when Phaser cannot launch. */
function launchSafely(
  parent: HTMLElement,
  onBoot: () => void,
): Phaser.Game | null {
  const first = webglAvailable() ? Phaser.AUTO : Phaser.CANVAS;
  try {
    return launch(parent, first, onBoot);
  } catch (error) {
    console.error(error);
  }
  if (first === Phaser.CANVAS) return null;
  parent.replaceChildren();
  try {
    return launch(parent, Phaser.CANVAS, onBoot);
  } catch (error) {
    console.error(error);
    return null;
  }
}

/** Creates the Phaser game inside `parent`. Returns a disposer that destroys it (StrictMode-safe). */
export function createGame(parent: HTMLElement): () => void {
  const unbindAudio = bindAudioUnlock();
  syncMuteState();
  refreshTitleInfo();
  let game: Phaser.Game | null = null;
  let disposed = false;
  const resize = new ResizeObserver(() => {
    if (!game?.isRunning || game.scale.scaleMode !== Phaser.Scale.RESIZE)
      return;
    const { clientWidth: width, clientHeight: height } = parent;
    if (
      width > 0 &&
      height > 0 &&
      (width !== game.scale.width || height !== game.scale.height)
    ) {
      game.scale.setParentSize(width, height);
    }
  });
  void preloadPixelFont().then(() => {
    if (disposed) return;
    game = launchSafely(parent, unbindAudio);
    if (game) resize.observe(parent);
    if (import.meta.env.VITE_EXPOSE_TEST_HOOKS === "true") {
      void import("./dev/testHooks").then(({ installTestHooks }) => {
        if (!disposed) installTestHooks(() => game);
      });
    }
  });
  return () => {
    disposed = true;
    resize.disconnect();
    unbindAudio();
    if (import.meta.env.VITE_EXPOSE_TEST_HOOKS === "true") {
      void import("./dev/testHooks").then(({ uninstallTestHooks }) => {
        uninstallTestHooks();
      });
    }
    game?.destroy(true);
    discardPendingRun();
    uiStore.reset();
  };
}
</file>

</files>
