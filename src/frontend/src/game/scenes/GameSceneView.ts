import { EVT } from "@/core/events";
import type { GameEvent } from "@/core/types";
import { getInkState } from "@/systems/ink/inkPolarity";
import { darknessAt } from "@/systems/world/runLight";
import Phaser from "phaser";
import { installShowcaseShortcut } from "../../render/lighting/ShowcaseShortcut";
import type { CombatMotionVfxLayer } from "../atmosphere/CombatMotionVfxLayer";
import type { IceImpactLayer } from "../atmosphere/IceImpactLayer";
import type { TorchStancePulse } from "../atmosphere/TorchStancePulse";
import { InkVfxAudioController } from "../atmosphere/inkVfxAudio";
import { REGISTRY } from "../config";
import { SnowTorchStudy, StrikePoseStudy } from "../dev/SnowTorchStudy";
import type { CombatFeelController } from "../feedback/CombatFeelController";
import type { JuiceBus } from "../feedback/juiceBus";
import { InputController } from "../input/InputController";
import type { RunSession } from "../session/RunSession";
import { lockNearestFilter } from "../textures/pixelFilter";
import type { TextureGenerator } from "../textures/registerTextures";
import { currentPrompt, publishPrompt } from "../ui/uiSync";
import { createEmbercrestCrossbill } from "../world/EmbercrestCrossbillView";
import { EntityViews } from "../world/EntityViews";
import {
  createFrostbarkNuthatch,
  createFrostquillPorcupine,
} from "../world/FrostbarkNuthatch";
import { Scenery, prefersReducedMotion } from "../world/Scenery";
import {
  addMineRouteMarkers,
  addOldMillLamp,
  addWinterCottage,
} from "../world/WinterCottage";
import { configureCamera } from "../world/cameraRig";
import { AtmosphereRig, CombatPresentationRig } from "./AtmosphereRig";
import { createAdventureTransparency } from "./adventureTransparency";
import type { PlayScreen } from "./bindSceneCommands";

/** Assembles the Phaser view and synchronizes it from the current run. */
export class GameSceneView {
  readonly scenery: Scenery;
  readonly entities: EntityViews;
  readonly keys: InputController;
  readonly combatFeel: CombatFeelController;
  readonly juice: JuiceBus;
  readonly combatMotion: CombatMotionVfxLayer;
  readonly torchStancePulse: TorchStancePulse;
  readonly iceImpacts: IceImpactLayer;
  readonly inkVfx: InkVfxAudioController;
  private readonly transparency: ReturnType<typeof createAdventureTransparency>;
  private readonly atmosphere: AtmosphereRig;
  private readonly combat: CombatPresentationRig;
  private readonly nuthatch: ReturnType<typeof createFrostbarkNuthatch>;
  private readonly porcupine: ReturnType<typeof createFrostquillPorcupine>;
  private readonly poseStudy?: StrikePoseStudy;
  private readonly snowTorchStudy?: SnowTorchStudy;
  private readonly crossbill: ReturnType<typeof createEmbercrestCrossbill>;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly session: RunSession,
    onCleanup: (cleanup: () => void) => void,
  ) {
    onCleanup(installShowcaseShortcut());
    const { state, sys, eternal } = session;
    const gen = scene.registry.get(
      REGISTRY.textureGenerator,
    ) as TextureGenerator;
    const reducedMotion = prefersReducedMotion();
    this.atmosphere = new AtmosphereRig(
      scene,
      reducedMotion,
      eternal,
      onCleanup,
    );
    const playerTorchEnabled = this.atmosphere.createPlayerTorch();

    this.scenery = new Scenery(scene, sys, gen, state, !eternal);
    onCleanup(() => this.scenery.destroy());
    this.porcupine = eternal
      ? null
      : createFrostquillPorcupine(scene, sys.world, gen, reducedMotion);
    onCleanup(() => this.porcupine?.destroy());
    this.nuthatch = eternal
      ? null
      : createFrostbarkNuthatch(scene, sys.world, gen, reducedMotion);
    onCleanup(() => this.nuthatch?.destroy());
    if (!eternal) {
      addOldMillLamp(scene, sys.world);
      addMineRouteMarkers(scene, sys.world);
    }
    this.entities = new EntityViews(
      scene,
      sys,
      gen,
      state.heroId,
      playerTorchEnabled,
      eternal ? undefined : addWinterCottage(scene, sys.world),
    );
    this.combat = new CombatPresentationRig(
      scene,
      reducedMotion,
      eternal,
      onCleanup,
    );
    this.combat.createTelegraph();
    this.torchStancePulse = this.atmosphere.createTorchEffects();
    const { combatMotion, iceImpacts } = this.combat.createMotionEffects();
    this.combatMotion = combatMotion;
    this.iceImpacts = iceImpacts;
    this.atmosphere.createWeatherEffects();
    this.combatFeel = this.combat.createFeel(this.entities.hero);
    this.inkVfx = new InkVfxAudioController(
      scene,
      this.combatFeel,
      () => this.scenery.flushTerrain(),
      reducedMotion,
    );
    onCleanup(() => this.inkVfx.destroy());
    if (import.meta.env.DEV && !eternal) {
      const query = new URLSearchParams(window.location.search);
      if (!reducedMotion && query.get("poseStudy") === "50") {
        const study = new StrikePoseStudy();
        this.poseStudy = study;
        onCleanup(() => study.release());
      }
      if (query.get("snowTorchStudy") === "bands") {
        const study = new SnowTorchStudy(scene);
        this.snowTorchStudy = study;
        onCleanup(() => study.destroy());
      }
    }
    this.juice = this.combat.createJuice(this.scenery.fx.emit);
    this.keys = new InputController(scene);
    this.transparency = createAdventureTransparency(scene, session);
    this.crossbill = eternal
      ? null
      : createEmbercrestCrossbill(scene, sys.world, gen, reducedMotion);
    onCleanup(() => this.crossbill?.destroy());
    onCleanup(this.transparency.destroy);
    onCleanup(lockNearestFilter(scene));
    onCleanup(
      configureCamera(scene, sys, this.entities.hero, eternal ? undefined : 1),
    );
  }

  processCombatEvents(events: readonly GameEvent[]): void {
    const state = this.session.state;
    for (const ev of events) {
      if (
        ev.type === EVT.enemyDefeated &&
        typeof ev.payload.id === "string" &&
        ev.x !== null &&
        ev.y !== null
      )
        this.entities.enemyDefeated(
          ev.payload.id,
          ev.x,
          ev.y,
          state,
          getInkState(state).stage === 4,
        );
    }
    this.combat.processEvents(events);
    this.poseStudy?.observe(events);
  }

  render(
    screen: PlayScreen,
    timeSec: number,
    sec: number,
    deltaMs: number,
  ): void {
    const { state, sys } = this.session;
    const darkness = darknessAt(state.elapsedSec, sys.data.balance.clock);
    const timeMs = timeSec * 1000;
    this.entities.sync(state, timeSec, this.poseStudy?.beforeSync(timeMs));
    this.transparency.update(screen, timeMs);
    this.poseStudy?.afterSync(timeMs, this.entities);
    this.porcupine?.sync(state);
    this.nuthatch?.sync(state);
    const visibleLight = this.atmosphere.syncTorchlight(
      state,
      sys,
      sec,
      timeSec,
    );
    this.combat.syncRiposteAura(state, timeSec);
    this.combat.syncDashAfterimage(
      state,
      screen === "playing" && this.session.playing ? this.entities.hero : null,
      deltaMs,
    );
    this.atmosphere.syncFootprints(state, sys, sec);
    this.combat.syncTelegraphs(state, sys, timeSec);
    this.atmosphere.updateStancePulse(sec);
    this.combat.updateIceImpacts(sec);
    this.atmosphere.syncLightning(
      state,
      screen === "playing" && this.session.playing,
    );
    const target = this.combat.syncHudOverlays(state, sys, timeSec);
    this.scenery.update(state, sec, darkness, visibleLight);
    this.inkVfx.update(state, sys, sec, timeSec);
    this.crossbill?.sync(state);
    this.atmosphere.syncPlayerTorch(
      state,
      sys,
      this.entities,
      this.scenery.overlay,
      darkness,
      timeSec,
    );
    if (import.meta.env.DEV && this.snowTorchStudy && visibleLight) {
      const maxLight = sys.data.balance.stats.light.max;
      const fuel = Phaser.Math.Clamp(state.hero.light / maxLight, 0, 1);
      this.snowTorchStudy.sync(
        sys.world,
        visibleLight,
        this.entities.torchOrigin,
        darkness,
        fuel,
      );
    }
    if (screen === "playing")
      publishPrompt(currentPrompt(state, sys, this.scene.cameras.main, target));
  }
}
