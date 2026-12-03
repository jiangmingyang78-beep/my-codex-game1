import { summarizeRunSnapshot } from "@/core/snapshot";
import Phaser from "phaser";
import { fitAdventureViewport } from "../adventureViewport";
import { preloadIceImpact } from "../atmosphere/IceImpactLayer";
import { syncMuteState } from "../audio/sfx";
import { HUD_REFRESH_SEC, SCENE } from "../config";
import { breadcrumb, setSnapshotReader } from "../diagnostics/report";
import { touchInput } from "../input/touchInput";
import { RunSession, type StartMode } from "../session/RunSession";
import { reportFailure, takePendingRun } from "../session/activeRun";
import { buildCraftView } from "../session/craftView";
import { buildFieldJournal } from "../session/fieldJournal";
import { watchTab } from "../session/watchTab";
import { uiStore } from "../ui/store";
import { toast } from "../ui/toastBridge";
import { publishHud } from "../ui/uiSync";
import {
  preloadHeroSpritesheets,
  registerHeroAnimations,
} from "../world/heroAnimations";
import { GameSceneView } from "./GameSceneView";
import { SceneRunInput } from "./SceneRunInput";
import type { ToastScene } from "./ToastScene";
import { type PlayScreen, bindSceneCommands } from "./bindSceneCommands";
import { presentSceneOutput } from "./presentSceneOutput";
import { syncBoonOffer } from "./syncBoonOffer";

/** Samples input and presents the active simulation. */
export class GameScene extends Phaser.Scene {
  private mode: StartMode = "new";
  private heroId?: string;
  private difficultyContractIds?: readonly string[];
  private fromTitle = false;
  private session!: RunSession;
  private view: GameSceneView | null = null;
  private runInput = new SceneRunInput();
  private screen: PlayScreen = "playing";
  private cleanups: (() => void)[] = [];
  private queued = { interact: false, attack: false };
  private hudClock = 0;

  constructor() {
    super(SCENE.game);
  }

  init(data: {
    mode?: StartMode;
    fromTitle?: boolean;
    heroId?: string;
    difficultyContractIds?: readonly string[];
  }): void {
    this.mode = data.mode ?? "new";
    this.heroId = data.heroId;
    this.difficultyContractIds = data.difficultyContractIds;
    this.fromTitle = data.fromTitle ?? false;
  }

  preload(): void {
    preloadHeroSpritesheets(this);
    preloadIceImpact(this);
  }

  create(): void {
    breadcrumb(`Scene ${SCENE.game}`);
    this.view = null;
    this.queued = { interact: false, attack: false };
    this.hudClock = 0;
    this.runInput = new SceneRunInput();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.teardown, this);
    try {
      registerHeroAnimations(this);
      const attached = takePendingRun();
      if (this.fromTitle && !attached) return;
      this.view = this.build(attached);
    } catch (error) {
      console.error(error);
      reportFailure(
        "Playground is starting unsuccessfully. Please return the title and try again.",
        error,
      );
      this.teardown();
    }
  }

  private build(attached: RunSession | null): GameSceneView {
    this.session =
      attached ??
      new RunSession(
        this.mode,
        this.heroId,
        undefined,
        this.difficultyContractIds,
      );
    const { state, eternal } = this.session;
    this.cleanups.push(
      setSnapshotReader(() => summarizeRunSnapshot(state, eternal)),
      () => this.session.release(),
    );
    if (!eternal) this.cleanups.push(fitAdventureViewport(this.scale));
    const view = new GameSceneView(this, this.session, (cleanup) => {
      this.cleanups.push(cleanup);
    });
    this.cleanups.push(this.bindUi());
    this.cleanups.push(watchTab(() => this.away()));
    this.cameras.main.centerOn(state.hero.x, state.hero.y);
    this.screen = "playing";
    syncMuteState();
    uiStore.set({
      screen: "playing",
      craft: null,
      boonOffer: null,
      result: null,
      prompt: null,
      nearCamp: false,
      error: null,
      toasts: [],
    });
    toast.clear();
    if (!this.scene.isActive(SCENE.toast)) this.scene.launch(SCENE.toast);
    this.scene.bringToTop(SCENE.toast);
    this.syncBoonOffer();
    this.pushHud();
    if (this.session.startNotice)
      toast.warn(this.session.startNotice, "warn:start_notice");
    return view;
  }

  update(time: number, deltaMs: number): void {
    const view = this.view;
    if (!view) {
      if (!uiStore.get().error) this.scene.start(SCENE.title);
      return;
    }
    const sec = Math.min(deltaMs / 1000, 0.1);
    const input = view.keys.poll();
    if (input.pausePressed) this.togglePause();
    if (this.screen === "playing" && this.session.playing) {
      if (input.slot !== null) this.quickUse(input.slot);
      this.runInput.advance(
        this.session,
        view,
        this.cameras.main,
        input,
        this.queued,
        deltaMs,
        (output, before) => this.present(output, before),
      );
    }
    view.render(this.screen, time / 1000, sec, deltaMs);
    this.hudClock += sec;
    if (this.hudClock >= HUD_REFRESH_SEC) {
      this.hudClock = 0;
      this.pushHud();
    }
  }

  private present(
    output: ReturnType<RunSession["advance"]>,
    before?: { x: number; y: number },
  ): void {
    if (!this.view) return;
    presentSceneOutput(
      this.view,
      this.session,
      output,
      {
        openCraft: () => this.openCraft(),
        ended: () => this.showResult(),
        syncBoonOffer: () => this.syncBoonOffer(),
        isResult: () => this.screen === "result",
      },
      before,
    );
  }

  private syncBoonOffer(): void {
    syncBoonOffer(
      this.session,
      this.screen,
      (screen) => this.setScreen(screen),
      () => this.view?.keys.flush(),
    );
  }

  private setScreen(screen: PlayScreen): void {
    this.session.setPaused(screen !== "playing");
    if (screen !== "playing") {
      this.runInput.clear();
      touchInput.clear();
      this.queued = { interact: false, attack: false };
    }
    this.screen = screen;
    const journal =
      screen === "paused" && !this.session.eternal
        ? buildFieldJournal(
            this.session.state,
            this.session.sys,
            this.session.meta.notes,
          )
        : null;
    uiStore.set({ screen, journal });
  }

  private togglePause(): void {
    if (this.screen === "playing") this.setScreen("paused");
    else if (this.screen === "paused") this.setScreen("playing");
    else if (this.screen === "craft") this.closeCraft();
  }

  private openCraft(): void {
    if (this.screen !== "playing") return;
    this.setScreen("craft");
    this.refreshCraft();
  }

  private closeCraft(): void {
    if (this.screen === "craft") this.setScreen("playing");
  }

  private refreshCraft(): void {
    uiStore.set({
      craft: buildCraftView(this.session.state, this.session.sys),
    });
  }

  private showResult(): void {
    this.view?.iceImpacts.clear();
    this.setScreen("result");
    uiStore.set({
      result: this.session.result(),
      prompt: null,
      boonOffer: null,
    });
  }

  private quickUse(slot: number): void {
    const itemId = this.session.sys.data.balance.hero.quickUseItemIds[slot - 1];
    if (itemId && this.screen === "playing" && this.session.playing)
      this.present(this.session.consumeItem(itemId));
  }

  private bindUi(): () => void {
    return bindSceneCommands({
      session: this.session,
      getScreen: () => this.screen,
      setScreen: (s) => this.setScreen(s),
      openCraft: () => this.openCraft(),
      closeCraft: () => this.closeCraft(),
      refreshCraft: () => this.refreshCraft(),
      quickUse: (slot) => this.quickUse(slot),
      queueInteract: () => {
        this.queued.interact = true;
      },
      queueAttack: () => {
        this.queued.attack = true;
      },
      present: (out) => this.present(out),
      syncDevVisuals: () => {
        this.view?.entities.sync(this.session.state, this.time.now / 1000);
        this.pushHud();
      },
      pushHud: () => this.pushHud(),
      toTitleScene: () => {
        this.scene.start(SCENE.title);
      },
      restartScene: (data) => {
        this.scene.restart(data);
      },
    });
  }

  private pushHud(): void {
    const { state, sys } = this.session;
    const hud = this.session.hud();
    publishHud(hud, state, sys);
    if (this.scene.isActive(SCENE.toast)) {
      const overlay = this.scene.get(SCENE.toast) as ToastScene;
      overlay.setHudEquipmentCount(hud.equipment.length);
    }
  }

  private away(): void {
    if (!this.session.playing) return;
    void this.session.save();
    if (this.screen === "playing") this.setScreen("paused");
  }

  private teardown(): void {
    this.events.off(Phaser.Scenes.Events.SHUTDOWN, this.teardown, this);
    touchInput.clear();
    toast.clear();
    if (this.scene.isActive(SCENE.toast)) this.scene.stop(SCENE.toast);
    this.runInput.clear();
    this.view = null;
    const cleanups = this.cleanups;
    this.cleanups = [];
    for (const cleanup of cleanups) cleanup();
  }
}
