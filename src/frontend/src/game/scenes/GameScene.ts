import { liveWorld } from "@/adapters/liveWorld";
import { encodeRun } from "@/core/runArchive";
import { summarizeRunSnapshot } from "@/core/snapshot";
import Phaser from "phaser";
import { preloadIceImpact } from "../atmosphere/IceImpactLayer";
import { HUD_REFRESH_SEC, SCENE } from "../config";
import { breadcrumb, setSnapshotReader } from "../diagnostics/report";
import { touchInput } from "../input/touchInput";
import { devFrame } from "../runtime/frameDelta";
import type { RunSession } from "../session/RunSession";
import { reportFailure } from "../session/activeRun";
import { prepareWorldTexture } from "../textures/prepareWorldTexture";
import { claimHud } from "../ui/hudLifetime";
import { uiStore } from "../ui/store";
import {
  preloadHeroSpritesheets,
  registerHeroAnimations,
} from "../world/heroAnimations";
import { GameSceneView } from "./GameSceneView";
import { SceneRunInput } from "./SceneRunInput";
import { type PlayScreen, bindSceneCommands } from "./bindSceneCommands";
import {
  clearGameplayToasts,
  enterGameplay,
  publishGameplayHud,
  publishGameplayResult,
  publishPlayScreen,
  refreshSceneCraft,
  showGameplayNotice,
} from "./gameplayPresentation";
import {
  fitAdventureViewport,
  presentSceneOutput,
  syncBoonOffer,
  watchTab,
} from "./presentSceneOutput";
import { type SceneStartOptions, attachSceneRun } from "./sceneRunStart";

/** Samples input and presents the active simulation. */
export class GameScene extends Phaser.Scene {
  private start: SceneStartOptions = {};
  private session!: RunSession;
  private view: GameSceneView | null = null;
  private loading: Promise<boolean> | undefined;
  private runInput = new SceneRunInput();
  private screen: PlayScreen = "playing";
  private cleanups: (() => void)[] = [];
  private queued = { interact: false, attack: false };
  private hudClock = 0;
  constructor() {
    super(SCENE.game);
  }

  init(data: SceneStartOptions): void {
    this.start = data ?? {};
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
    void this.startView().catch((error) => {
      console.error(error);
      reportFailure(
        "Playground is starting unsuccessfully. Please return the title and try again.",
        error,
      );
      this.teardown();
    });
  }
  private async startView(): Promise<void> {
    registerHeroAnimations(this);
    const session = attachSceneRun(this.start);
    if (!session) return;
    this.cleanups.push(() => session.release());
    const bake = prepareWorldTexture(this, session.sys.world);
    if (bake) {
      this.loading = bake;
      if (!(await bake) || this.loading !== bake) return;
      this.loading = undefined;
    }
    this.session = session;
    this.view = this.build();
    const world = liveWorld;
    if (world) {
      this.view.render(this.screen, this.time.now / 1000, 0, 0);
      this.game.events.once(Phaser.Core.Events.POST_RENDER, () => {
        if (this.view && this.session === session)
          world.painted(this.game.canvas, () =>
            encodeRun(session.state, Date.now(), true),
          );
      });
    }
  }
  private build(): GameSceneView {
    const { state, eternal } = this.session;
    this.cleanups.push(
      claimHud(this.session),
      setSnapshotReader(() => summarizeRunSnapshot(state, eternal)),
    );
    if (!eternal) this.cleanups.push(fitAdventureViewport(this.scale));
    const view = new GameSceneView(
      this,
      this.session,
      (cleanup) => this.cleanups.push(cleanup),
      () =>
        this.screen === "playing" &&
        this.session.playing &&
        (!import.meta.env.DEV || !devFrame.paused),
    );
    if (import.meta.env.DEV)
      void import("../dev/statefulHmr").then(({ attachDevRun }) => {
        if (this.view === view)
          this.cleanups.push(attachDevRun(this, this.session));
      });
    this.cleanups.push(
      this.bindUi(),
      watchTab(() => this.away()),
    );
    this.cameras.main.centerOn(state.hero.x, state.hero.y);
    this.screen = "playing";
    enterGameplay(this);
    this.syncBoonOffer();
    publishGameplayHud(this, this.session);
    showGameplayNotice(this.session.startNotice);
    return view;
  }
  update(time: number, deltaMs: number): void {
    const view = this.view;
    if (!view) {
      if (!this.loading && !uiStore.get().error) this.scene.start(SCENE.title);
      return;
    }
    if (liveWorld?.frozen) return;
    const sec = Math.min(deltaMs / 1000, 0.1);
    if (import.meta.env.DEV && devFrame.paused && !devFrame.stepping) {
      view.render(this.screen, time / 1000, 0, 0);
      return;
    }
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
      publishGameplayHud(this, this.session);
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
        ended: () => {
          this.view?.iceImpacts.clear();
          this.setScreen("result");
          publishGameplayResult(this.session);
        },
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
    if (screen !== this.screen) {
      this.view?.keys.resetAttack();
      this.view?.keys.resetActions();
    }
    this.session.setPaused(screen !== "playing");
    if (screen !== "playing") {
      this.view?.inkGesture.cancel();
      this.runInput.clear();
      touchInput.clear();
      this.queued = { interact: false, attack: false };
    }
    this.screen = screen;
    publishPlayScreen(this.session, screen);
  }

  private togglePause(): void {
    if (this.screen === "playing") this.setScreen("paused");
    else if (this.screen === "paused") this.setScreen("playing");
    else if (this.screen === "craft") this.closeCraft();
  }

  private openCraft(): void {
    if (this.screen !== "playing") return;
    this.setScreen("craft");
    refreshSceneCraft(this.session);
  }

  private closeCraft(): void {
    if (this.screen === "craft") this.setScreen("playing");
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
      refreshCraft: () => refreshSceneCraft(this.session),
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
        publishGameplayHud(this, this.session);
      },
      pushHud: () => publishGameplayHud(this, this.session),
      toTitleScene: () => {
        this.scene.start(SCENE.title);
      },
      restartScene: (data) => {
        if (liveWorld) {
          location.reload();
          return;
        }
        this.scene.restart(data);
      },
    });
  }
  private away(): void {
    this.view?.keys.resetActions();
    if (liveWorld?.frozen || !this.session.playing) return;
    void this.session.save();
    if (this.screen === "playing" && (!import.meta.env.DEV || !devFrame.paused))
      this.setScreen("paused");
  }
  private teardown(): void {
    this.events.off(Phaser.Scenes.Events.SHUTDOWN, this.teardown, this);
    touchInput.clear();
    clearGameplayToasts(this);
    this.runInput.clear();
    this.view = null;
    this.loading = undefined;
    for (const cleanup of this.cleanups.splice(0)) cleanup();
  }
}
