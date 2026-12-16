import { brushCutoff } from "@/audio/proceduralSounds";
import { EVT } from "@/core/events";
import type { GameEvent } from "@/core/types";
import { getInkState } from "@/features/ink/sim/inkPolarity";
import { InkGestureInput } from "@/features/ink/view/input/inkGestureInput";
import { darknessAt } from "@/systems/world/runLight";
import Phaser from "phaser";
import { installShowcaseShortcut } from "../../render/lighting/ShowcaseShortcut";
import type { CombatMotionVfxLayer } from "../atmosphere/CombatMotionVfxLayer";
import { DirectorAtmosphere } from "../atmosphere/DirectorAtmosphere";
import type { IceImpactLayer } from "../atmosphere/IceImpactLayer";
import type { TorchStancePulse } from "../atmosphere/TorchStancePulse";
import { playProceduralSfx } from "../audio/sfx";
import { HUD_REFRESH_SEC, REGISTRY } from "../config";
import { SnowTorchStudy, StrikePoseStudy } from "../dev/SnowTorchStudy";
import { FeatureViews, featureVisual } from "../features/viewFeatureRegistry";
import { VISUAL } from "../features/visualAttributes";
import type { CombatFeelController } from "../feedback/CombatFeelController";
import type { JuiceBus } from "../feedback/juiceBus";
import { InputController } from "../input/InputController";
import type { RunSession } from "../session/RunSession";
import { lockNearestFilter } from "../textures/pixelFilter";
import type { TextureGenerator } from "../textures/registerTextures";
import { currentPrompt, publishPrompt } from "../ui/uiSync";
import { EntityViews } from "../world/EntityViews";
import { pastAnchorView } from "../world/PastAnchorView";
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
  readonly anchor: ReturnType<typeof pastAnchorView>;
  private nextPromptAt = 0;
  readonly scenery: Scenery;
  readonly entities: EntityViews;
  readonly keys: InputController;
  readonly inkGesture: InkGestureInput;
  readonly combatFeel: CombatFeelController;
  readonly juice: JuiceBus;
  readonly combatMotion: CombatMotionVfxLayer;
  readonly torchStancePulse: TorchStancePulse;
  readonly iceImpacts: IceImpactLayer;
  readonly features: FeatureViews;
  private readonly transparency: ReturnType<typeof createAdventureTransparency>;
  private readonly atmosphere: AtmosphereRig;
  private readonly pressure?: DirectorAtmosphere;
  private readonly combat: CombatPresentationRig;
  private readonly poseStudy?: StrikePoseStudy;
  private readonly snowTorchStudy?: SnowTorchStudy;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly session: RunSession,
    onCleanup: (cleanup: () => void) => void,
    canDrawInk: () => boolean,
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
    if (!eternal) {
      addOldMillLamp(scene, sys.world);
      addMineRouteMarkers(scene, sys.world);
    }
    this.anchor = pastAnchorView(scene, session);
    if (this.anchor) onCleanup(this.anchor.destroy);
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
    this.features = new FeatureViews({
      scene,
      session,
      reducedMotion,
      combatFeel: this.combatFeel,
      holdTerrain: () => this.scenery.holdTerrain(),
      flushTerrain: () => this.scenery.flushTerrain(),
    });
    onCleanup(() => this.features.dispose());
    if (!eternal) {
      this.pressure = new DirectorAtmosphere(scene, this.features);
      onCleanup(() => this.pressure?.destroy());
    }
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
    this.inkGesture = new InkGestureInput({
      canvas: scene.game.canvas,
      brushSound: (speed) =>
        playProceduralSfx("inkBrush", { cutoff: brushCutoff(speed) }),
      canUse: canDrawInk,
      ready: () => getInkState(state).reshapeCooldownSec <= 0,
      tileSize: sys.world.tileSize,
      toWorld: (x, y) => {
        const bounds = scene.game.canvas.getBoundingClientRect();
        return scene.cameras.main.getWorldPoint(
          ((x - bounds.left) * scene.scale.gameSize.width) / bounds.width,
          ((y - bounds.top) * scene.scale.gameSize.height) / bounds.height,
        );
      },
    });
    onCleanup(() => this.inkGesture.destroy());
    this.transparency = createAdventureTransparency(scene, session);
    onCleanup(this.transparency.destroy);
    onCleanup(lockNearestFilter(scene));
    onCleanup(
      configureCamera(scene, sys, this.entities.hero, eternal ? undefined : 1),
    );
  }

  processCombatEvents(events: readonly GameEvent[]): void {
    const state = this.session.state;
    const dissolve = featureVisual(state, VISUAL.dissolveEnemies) > 0;
    for (const ev of events) {
      if (
        ev.type === EVT.enemyDefeated &&
        typeof ev.payload.id === "string" &&
        ev.x !== null &&
        ev.y !== null
      ) {
        this.entities.enemyDefeated(ev.payload.id, ev.x, ev.y, state, dissolve);
        this.features.enemyDefeated(ev.x, ev.y);
      }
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
    if (this.pressure)
      this.combatFeel.setDirectorBreath(
        this.pressure.update(
          state,
          this.atmosphere.torchRadius(),
          sec,
          timeSec,
          screen === "playing" && this.session.playing,
        ),
      );
    const target = this.combat.syncHudOverlays(state, sys, timeSec);
    this.scenery.update(state, sec, darkness, visibleLight);
    this.features.render(sec, timeSec, deltaMs, this.entities.torchOrigin);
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
    if (screen !== "playing") this.nextPromptAt = 0;
    else if (timeSec >= this.nextPromptAt) {
      this.nextPromptAt = timeSec + HUD_REFRESH_SEC;
      this.anchor?.update(target?.id);
      publishPrompt(currentPrompt(state, sys, this.scene.cameras.main, target));
    }
  }
}
