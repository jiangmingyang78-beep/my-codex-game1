import type { GameEvent } from "@/core/types";
import { torchProfile } from "@/systems/world/torchStance";
import { TILE } from "@/systems/world/worldTypes";
import Phaser from "phaser";
import { CombatMotionVfxLayer } from "../atmosphere/CombatMotionVfxLayer";
import { IceImpactLayer } from "../atmosphere/IceImpactLayer";
import { PlayerTorchLight } from "../atmosphere/PlayerTorchLight";
import { SnowFootprintLayer } from "../atmosphere/SnowFootprintLayer";
import { StormLightning } from "../atmosphere/StormLightning";
import { TorchStancePulse } from "../atmosphere/TorchStancePulse";
import { TorchlightAtmosphereLayer } from "../atmosphere/TorchlightAtmosphereLayer";
import { REGISTRY } from "../config";
import { SnowTorchStudy } from "../dev/SnowTorchStudy";
import { StrikePoseStudy } from "../dev/StrikePoseStudy";
import { CombatFeelController } from "../feedback/CombatFeelController";
import { TelegraphLayer } from "../feedback/TelegraphLayer";
import { JuiceBus } from "../feedback/juiceBus";
import { InputController } from "../input/InputController";
import type { RunSession } from "../session/RunSession";
import { lockNearestFilter } from "../textures/pixelFilter";
import {
  type TextureGenerator,
  light2DEnabled,
} from "../textures/registerTextures";
import { currentPrompt, publishPrompt } from "../ui/uiSync";
import { EntityViews } from "../world/EntityViews";
import { addMineRouteMarkers } from "../world/MineRouteMarkers";
import { addOldMillLamp } from "../world/OldMillLamp";
import { Scenery, prefersReducedMotion } from "../world/Scenery";
import { addWinterCottage } from "../world/WinterCottage";
import { configureCamera } from "../world/cameraRig";
import { darknessAt } from "../world/darkness";
import type { PlayScreen } from "./bindSceneCommands";

const SNOW_TILE_IDS: ReadonlySet<number> = new Set([TILE.snow]);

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
  private readonly lightning: StormLightning | null;
  private readonly telegraphLayer: TelegraphLayer;
  private readonly torchlight: TorchlightAtmosphereLayer;
  private readonly playerTorch: PlayerTorchLight | null;
  private readonly snowFootprints: SnowFootprintLayer;
  private readonly poseStudy?: StrikePoseStudy;
  private readonly snowTorchStudy?: SnowTorchStudy;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly session: RunSession,
    onCleanup: (cleanup: () => void) => void,
  ) {
    const { state, sys, eternal } = session;
    const gen = scene.registry.get(
      REGISTRY.textureGenerator,
    ) as TextureGenerator;
    const reducedMotion = prefersReducedMotion();
    const playerTorch = light2DEnabled(scene)
      ? new PlayerTorchLight(scene, reducedMotion)
      : null;
    this.playerTorch = playerTorch;
    if (playerTorch) onCleanup(() => playerTorch.destroy());

    this.scenery = new Scenery(scene, sys, gen, state, !eternal);
    onCleanup(() => this.scenery.destroy());
    if (!eternal) {
      addOldMillLamp(scene, sys.world);
      addMineRouteMarkers(scene, sys.world);
    }
    this.entities = new EntityViews(
      scene,
      sys,
      gen,
      state.heroId,
      playerTorch !== null,
      eternal ? undefined : addWinterCottage(scene, sys.world),
    );
    this.telegraphLayer = new TelegraphLayer(scene, {
      windupTimerMode: "remaining",
      iceRamLane: !eternal,
    });
    onCleanup(() => this.telegraphLayer.destroy());
    this.torchlight = new TorchlightAtmosphereLayer(scene, { reducedMotion });
    onCleanup(() => this.torchlight.destroy());
    this.torchStancePulse = new TorchStancePulse(scene, reducedMotion);
    onCleanup(() => this.torchStancePulse.destroy());
    this.combatMotion = new CombatMotionVfxLayer(scene, {
      reducedMotion,
      highlightSlashes: !eternal,
    });
    onCleanup(() => this.combatMotion.destroy());
    this.iceImpacts = new IceImpactLayer(scene, reducedMotion);
    onCleanup(() => this.iceImpacts.destroy());
    this.lightning = eternal ? null : new StormLightning(scene, reducedMotion);
    if (this.lightning) onCleanup(() => this.lightning?.destroy());
    this.snowFootprints = new SnowFootprintLayer(scene, {
      reducedMotion,
      snowTileIds: SNOW_TILE_IDS,
    });
    onCleanup(() => this.snowFootprints.destroy());
    this.combatFeel = new CombatFeelController(scene, { reducedMotion });
    onCleanup(() => this.combatFeel.destroy());
    this.combatFeel.setHeroTarget(this.entities.hero);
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
    this.juice = new JuiceBus(this.combatFeel, this.scenery.fx.emit);
    this.keys = new InputController(scene);
    onCleanup(lockNearestFilter(scene));
    onCleanup(
      configureCamera(scene, sys, this.entities.hero, eternal ? undefined : 1),
    );
  }

  processCombatEvents(events: readonly GameEvent[]): void {
    this.combatFeel.processEvents(events);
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
    this.poseStudy?.afterSync(timeMs, this.entities);
    const visibleLight = this.torchlight.sync(state, sys, sec, timeSec);
    this.combatMotion.syncRiposteAura(state, timeSec);
    this.combatMotion.syncDashAfterimage(
      state,
      screen === "playing" && this.session.playing ? this.entities.hero : null,
      deltaMs,
    );
    this.snowFootprints.sync(state, sys, sec);
    this.telegraphLayer.syncFromState(state, sys, timeSec);
    this.torchStancePulse.update(sec);
    this.iceImpacts.update(sec);
    this.lightning?.sync(
      screen === "playing" && this.session.playing,
      state.elapsedSec,
      state.phase,
      state.weather.weatherId,
    );
    const target = this.combatFeel.syncHudOverlays(state, sys, timeSec);
    this.scenery.update(state, sec, darkness, visibleLight);
    if (this.playerTorch) {
      const { hero } = state;
      const maxLight = sys.data.balance.stats.light.max;
      const blockLight =
        this.scenery.overlay.grid?.getLightLevel(hero.x, hero.y - 12).block ??
        0;
      this.playerTorch.sync(
        this.entities.torchOrigin,
        maxLight > 0 ? Phaser.Math.Clamp(hero.light / maxLight, 0, 1) : 0,
        darkness,
        blockLight,
        timeSec,
        torchProfile(state),
      );
    }
    if (this.snowTorchStudy && visibleLight) {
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
