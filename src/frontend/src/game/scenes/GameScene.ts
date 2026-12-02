import { EVT, type StepInputState } from "@/core";
import { summarizeRunSnapshot } from "@/core/snapshot";
import { campRadiusPx } from "@/systems/campCircle";
import { boonRank } from "@/systems/combat/emberBoons";
import { isPostureBroken } from "@/systems/combat/riposte";
import { releasePopulation } from "@/systems/combat/spawnPopulation";
import { getDashCooldownState } from "@/systems/movement";
import { nearestInteractable } from "@/systems/world/interact";
import Phaser from "phaser";
import { fitAdventureViewport } from "../adventureViewport";
import { preloadIceImpact } from "../atmosphere/IceImpactLayer";
import { syncMuteState } from "../audio/sfx";
import { HUD_REFRESH_SEC, SCENE } from "../config";
import { breadcrumb, setSnapshotReader } from "../diagnostics/report";
import { CombatInputBuffer } from "../feedback/InputBuffer";
import { touchInput } from "../input/touchInput";
import { RunSession, type StartMode } from "../session/RunSession";
import { reportFailure, takePendingRun } from "../session/activeRun";
import { buildCraftView } from "../session/craftView";
import { buildFieldJournal } from "../session/fieldJournal";
import { handleOutput } from "../session/outputHandler";
import { watchTab } from "../session/watchTab";
import { uiStore } from "../ui/store";
import { toast } from "../ui/toastBridge";
import { publishHud } from "../ui/uiSync";
import {
  preloadHeroSpritesheets,
  registerHeroAnimations,
} from "../world/heroAnimations";
import { GameSceneView } from "./GameSceneView";
import type { ToastScene } from "./ToastScene";
import { type PlayScreen, bindSceneCommands } from "./bindSceneCommands";

/**
 * The playable scene. Time only advances through `session.advance`, which is called solely
 * while the screen is "playing"; pause, panels, the result screen and a hidden tab never step.
 */
export class GameScene extends Phaser.Scene {
  private mode: StartMode = "new";
  private heroId?: string;
  private difficultyContractIds?: readonly string[];
  private fromTitle = false;
  private session!: RunSession;
  private view: GameSceneView | null = null;
  private wasFrozen = false;
  private pendingTorchStance: StepInputState["torchStancePressed"];
  private inputBuffer!: CombatInputBuffer;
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
    this.pendingTorchStance = undefined;
    this.wasFrozen = false;
    this.queued = { interact: false, attack: false };
    this.hudClock = 0;
    this.inputBuffer = new CombatInputBuffer();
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
      () => releasePopulation(state),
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
      // Failed to build: once the player leaves the error screen, go back to the title scene.
      if (!uiStore.get().error) this.scene.start(SCENE.title);
      return;
    }
    const sec = Math.min(deltaMs / 1000, 0.1);
    const input = view.keys.poll();
    if (input.pausePressed) this.togglePause();
    if (this.screen === "playing" && this.session.playing) {
      if (input.slot !== null) this.quickUse(input.slot);
      const touch = touchInput.poll();
      this.pendingTorchStance =
        input.torchStancePressed ?? this.pendingTorchStance;
      const rawStep: StepInputState = {
        moveX: Math.sign(input.moveX + touch.x),
        moveY: Math.sign(input.moveY + touch.y),
        attackPressed:
          input.attackPressed || touch.attack || this.queued.attack,
        interactPressed: input.interactPressed || this.queued.interact,
        itemId: null,
        pausePressed: false,
        dashPressed:
          (input.dashPressed || touch.dash) &&
          !isPostureBroken(this.session.state),
        torchStancePressed: this.pendingTorchStance,
      };
      this.queued = { interact: false, attack: false };
      const stepDtMs = view.combatFeel.consumeStepDt(deltaMs);
      // Keep a one-frame key edge until simulation resumes after hit stop.
      this.inputBuffer.record(rawStep, this.wasFrozen ? 0 : stepDtMs);
      this.wasFrozen = stepDtMs <= 0;
      const { state, sys } = this.session;
      const cam = this.cameras.main;
      const zoom = view.combatFeel.baseCameraZoom;
      sys.spawnView = {
        x: cam.scrollX + (cam.width - cam.width / zoom) / 2,
        y: cam.scrollY + (cam.height - cam.height / zoom) / 2,
        width: cam.width / zoom,
        height: cam.height / zoom,
      };
      if (stepDtMs > 0) {
        this.pendingTorchStance = undefined;
        const resolved = this.inputBuffer.resolve(rawStep, {
          canAttack: state.hero.attackCooldownSec <= 0,
          canDash:
            this.inputBuffer.hasPendingDash &&
            !isPostureBroken(state) &&
            getDashCooldownState(state, sys).remainingSec <= 0,
          canInteract:
            this.inputBuffer.hasPendingInteract &&
            nearestInteractable(state, sys) !== null,
        });
        this.step(Math.min(stepDtMs / 1000, 0.1), resolved, view);
      }
    }
    view.render(this.screen, time / 1000, sec, deltaMs);
    this.hudClock += sec;
    if (this.hudClock >= HUD_REFRESH_SEC) {
      this.hudClock = 0;
      this.pushHud();
    }
  }

  private step(sec: number, input: StepInputState, view: GameSceneView): void {
    const { state, sys, eternal } = this.session;
    const preHero = {
      x: state.hero.x,
      y: state.hero.y,
    };
    const out = this.session.advance(sec, input, undefined);
    this.present(out, preHero, view);
    if (!eternal) {
      const camp = sys.world.campfire;
      const radius = campRadiusPx(state, sys);
      if (
        Math.hypot(state.hero.x - camp.x, state.hero.y - camp.y) <= radius &&
        Math.hypot(preHero.x - camp.x, preHero.y - camp.y) > radius
      ) {
        view.juice.emitCampEntered(camp);
      }
    }
  }

  private present(
    out: ReturnType<RunSession["advance"]>,
    preHero?: { x: number; y: number },
    view = this.view,
  ): void {
    if (!view) return;
    handleOutput(
      out,
      this.session,
      view.scenery,
      {
        openCraft: () => this.openCraft(),
        ended: () => this.showResult(),
        hurt: () => undefined,
      },
      view.juice,
    );
    if (
      out.events.some(
        (e) => e.type === EVT.boonOffered || e.type === EVT.boonSelected,
      )
    )
      this.syncBoonOffer();
    view.combatFeel.processEvents(out.events);
    if (this.screen !== "result") view.iceImpacts.emit(out.events);
    const riposte = out.events.some(
      (e) => e.type === EVT.COMBAT_RIPOSTE_STRIKE,
    );
    for (const e of out.events) {
      if (e.type === EVT.swing && !riposte) {
        view.combatMotion.triggerHeroSlash(
          this.session.state,
          this.session.sys,
        );
      }
      if (
        e.type === EVT.torchStance &&
        (e.payload.stance === "flare" || e.payload.stance === "dim") &&
        e.x !== null &&
        e.y !== null
      ) {
        view.torchStancePulse.start(e.payload.stance, e.x, e.y);
      }
      if (e.type !== EVT.COMBAT_RIPOSTE_STRIKE) continue;
      const { dirX, dirY, rangePx } = e.payload;
      if (
        typeof dirX === "number" &&
        typeof dirY === "number" &&
        typeof rangePx === "number"
      ) {
        view.combatMotion.triggerCounterThrust(
          e.x ?? this.session.state.hero.x,
          e.y ?? this.session.state.hero.y,
          dirX,
          dirY,
          rangePx,
          view.entities.hero,
          preHero,
        );
      }
    }
  }

  private syncBoonOffer(): void {
    if (!this.session.playing) return;
    const { state, sys } = this.session;
    const progress = state.emberBoons;
    const offer = progress?.offers[0];
    if (offer && progress) {
      this.setScreen("boon");
      uiStore.set({
        boonOffer: {
          source: offer.source,
          cards: offer.ids.map((id) => ({
            boon: sys.data.emberBoons.get(id)!,
            rank: boonRank(progress, id),
          })),
        },
      });
    } else if (this.screen === "boon") {
      this.view?.keys.flush();
      uiStore.set({ boonOffer: null });
      this.setScreen("playing");
    }
  }

  private setScreen(screen: PlayScreen): void {
    if (screen !== "playing") {
      this.inputBuffer.clear();
      touchInput.clear();
      this.pendingTorchStance = undefined;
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

  /** Pauses (and saves, outside Eternal Mode) when the tab is hidden or the window loses focus. */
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
    this.inputBuffer.clear();
    this.view = null;
    const cleanups = this.cleanups;
    this.cleanups = [];
    for (const cleanup of cleanups) cleanup();
  }
}
