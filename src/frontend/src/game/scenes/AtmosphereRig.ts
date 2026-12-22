import type { GameEvent, RunState, Systems } from "@/core/types";
import type { VfxEvent } from "@/core/vfxBridge";
import type { LightGrid } from "@/systems/world/lightGrid";
import { torchProfile } from "@/systems/world/torchStance";
import { TILE } from "@/systems/world/worldTypes";
import Phaser from "phaser";
import { CombatMotionVfxLayer } from "../atmosphere/CombatMotionVfxLayer";
import { GroundResponseLayer } from "../atmosphere/GroundResponseLayer";
import { IceImpactLayer } from "../atmosphere/IceImpactLayer";
import { PlayerTorchLight } from "../atmosphere/PlayerTorchLight";
import {
  SnowFootprintLayer,
  type WaterPixelQuery,
} from "../atmosphere/SnowFootprintLayer";
import { StormLightning } from "../atmosphere/StormLightning";
import { TorchStancePulse } from "../atmosphere/TorchStancePulse";
import { TorchlightAtmosphereLayer } from "../atmosphere/TorchlightAtmosphereLayer";
import { CombatFeelController } from "../feedback/CombatFeelController";
import { TelegraphLayer } from "../feedback/TelegraphLayer";
import { JuiceBus } from "../feedback/juiceBus";
import { light2DEnabled } from "../textures/registerTextures";
import type { EntityViews } from "../world/EntityViews";
import type { NightOverlay } from "../world/NightOverlay";

const SNOW_TILE_IDS: ReadonlySet<number> = new Set([TILE.snow]);

/** Owns the atmosphere stages interleaved with world and combat presentation. */
export class AtmosphereRig {
  private playerTorch: PlayerTorchLight | null = null;
  private torchlight!: TorchlightAtmosphereLayer;
  private torchStancePulse!: TorchStancePulse;
  private lightning: StormLightning | null = null;
  private ground!: GroundResponseLayer;
  private readonly motion = globalThis.matchMedia?.(
    "(prefers-reduced-motion: reduce)",
  );
  private frame?: RunState;
  private world?: Systems["world"];
  private snowFootprints!: SnowFootprintLayer;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly reducedMotion: boolean,
    private readonly eternal: boolean,
    private readonly onCleanup: (cleanup: () => void) => void,
  ) {}

  createPlayerTorch(): boolean {
    if (!light2DEnabled(this.scene)) return false;
    const torch = new PlayerTorchLight(this.scene, this.reducedMotion);
    this.playerTorch = torch;
    this.onCleanup(() => torch.destroy());
    return true;
  }

  createTorchEffects(): TorchStancePulse {
    const { scene, reducedMotion } = this;
    const torchlight = new TorchlightAtmosphereLayer(scene, { reducedMotion });
    this.torchlight = torchlight;
    this.onCleanup(() => torchlight.destroy());
    const pulse = new TorchStancePulse(scene, reducedMotion);
    this.torchStancePulse = pulse;
    this.onCleanup(() => pulse.destroy());
    return pulse;
  }

  createWeatherEffects(): void {
    const { scene, reducedMotion } = this;
    if (!this.eternal) {
      const lightning = new StormLightning(scene, reducedMotion);
      this.lightning = lightning;
      this.onCleanup(() => lightning.destroy());
    }
    const ground = new GroundResponseLayer(
      (depth) => scene.add.graphics().setDepth(depth),
      this.eternal,
    );
    this.ground = ground;
    this.onCleanup(() => {
      this.frame = undefined;
      this.world = undefined;
      ground.destroy();
    });
    const footprints = new SnowFootprintLayer(scene, {
      reducedMotion,
      snowTileIds: SNOW_TILE_IDS,
    });
    this.snowFootprints = footprints;
    this.onCleanup(() => footprints.destroy());
  }

  torchRadius(): number {
    return this.torchlight.visibleRadius;
  }

  syncTorchlight(
    state: RunState,
    sys: Systems,
    sec: number,
    timeSec: number,
  ): LightGrid | undefined {
    return this.torchlight.sync(state, sys, sec, timeSec);
  }

  sampleFootprints(state: RunState, sys: Systems, sec: number): void {
    this.frame = state;
    this.world = sys.world;
    this.snowFootprints.sample(state, sys, sec);
  }

  drawFootprints(isWaterPixel: WaterPixelQuery): void {
    if (this.frame && this.world)
      this.ground.sync(
        this.frame,
        this.world,
        this.scene.cameras.main.worldView,
        isWaterPixel,
        this.motion?.matches ?? this.reducedMotion,
      );
    this.snowFootprints.draw(isWaterPixel);
  }

  updateStancePulse(sec: number): void {
    this.torchStancePulse.update(sec);
  }

  syncLightning(state: RunState, playing: boolean): void {
    this.lightning?.sync(
      playing,
      state.elapsedSec,
      state.phase,
      state.weather.weatherId,
    );
  }

  syncPlayerTorch(
    state: RunState,
    sys: Systems,
    entities: EntityViews,
    overlay: NightOverlay,
    darkness: number,
    timeSec: number,
  ): void {
    if (!this.playerTorch) return;
    const { hero } = state;
    const maxLight = sys.data.balance.stats.light.max;
    const blockLight =
      overlay.grid?.getLightLevel(hero.x, hero.y - 12).block ?? 0;
    this.playerTorch.sync(
      entities.torchOrigin,
      maxLight > 0 ? Phaser.Math.Clamp(hero.light / maxLight, 0, 1) : 0,
      darkness,
      blockLight,
      timeSec,
      torchProfile(state),
    );
  }
}

/** Owns the combat presentation stages in the scene's frame sequence. */
export class CombatPresentationRig {
  private telegraphLayer!: TelegraphLayer;
  private combatMotion!: CombatMotionVfxLayer;
  private iceImpacts!: IceImpactLayer;
  private combatFeel!: CombatFeelController;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly reducedMotion: boolean,
    private readonly eternal: boolean,
    private readonly onCleanup: (cleanup: () => void) => void,
  ) {}

  createTelegraph(): void {
    const telegraph = new TelegraphLayer(this.scene, {
      windupTimerMode: "remaining",
      iceRamLane: !this.eternal,
    });
    this.telegraphLayer = telegraph;
    this.onCleanup(() => telegraph.destroy());
  }

  createMotionEffects(): {
    combatMotion: CombatMotionVfxLayer;
    iceImpacts: IceImpactLayer;
  } {
    const { scene, reducedMotion } = this;
    const combatMotion = new CombatMotionVfxLayer(scene, {
      reducedMotion,
      highlightSlashes: !this.eternal,
    });
    this.combatMotion = combatMotion;
    this.onCleanup(() => combatMotion.destroy());
    const iceImpacts = new IceImpactLayer(scene, reducedMotion);
    this.iceImpacts = iceImpacts;
    this.onCleanup(() => iceImpacts.destroy());
    return { combatMotion, iceImpacts };
  }

  createFeel(hero: Phaser.GameObjects.Sprite): CombatFeelController {
    const combatFeel = new CombatFeelController(this.scene, {
      reducedMotion: this.reducedMotion,
    });
    this.combatFeel = combatFeel;
    this.onCleanup(() => combatFeel.destroy());
    combatFeel.setHeroTarget(hero);
    return combatFeel;
  }

  createJuice(emitParticles: (event: VfxEvent) => void): JuiceBus {
    return new JuiceBus(this.combatFeel, emitParticles);
  }

  processEvents(events: readonly GameEvent[]): void {
    this.combatFeel.processEvents(events);
  }

  syncRiposteAura(state: RunState, timeSec: number): void {
    this.combatMotion.syncRiposteAura(state, timeSec);
  }

  syncDashAfterimage(
    state: RunState,
    hero: Phaser.GameObjects.Sprite | null,
    deltaMs: number,
  ): void {
    this.combatMotion.syncDashAfterimage(state, hero, deltaMs);
  }

  syncTelegraphs(state: RunState, sys: Systems, timeSec: number): void {
    this.telegraphLayer.syncFromState(state, sys, timeSec);
  }

  updateIceImpacts(sec: number): void {
    this.iceImpacts.update(sec);
  }

  syncHudOverlays(state: RunState, sys: Systems, timeSec: number) {
    return this.combatFeel.syncHudOverlays(state, sys, timeSec);
  }
}
