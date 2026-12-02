import type { RunState, Systems } from "@/core/types";
import type { LightGrid } from "@/systems/world/lightGrid";
import { torchProfile } from "@/systems/world/torchStance";
import { TILE } from "@/systems/world/worldTypes";
import Phaser from "phaser";
import { PlayerTorchLight } from "../atmosphere/PlayerTorchLight";
import { SnowFootprintLayer } from "../atmosphere/SnowFootprintLayer";
import { StormLightning } from "../atmosphere/StormLightning";
import { TorchStancePulse } from "../atmosphere/TorchStancePulse";
import { TorchlightAtmosphereLayer } from "../atmosphere/TorchlightAtmosphereLayer";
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
    const footprints = new SnowFootprintLayer(scene, {
      reducedMotion,
      snowTileIds: SNOW_TILE_IDS,
    });
    this.snowFootprints = footprints;
    this.onCleanup(() => footprints.destroy());
  }

  syncTorchlight(
    state: RunState,
    sys: Systems,
    sec: number,
    timeSec: number,
  ): LightGrid | undefined {
    return this.torchlight.sync(state, sys, sec, timeSec);
  }

  syncFootprints(state: RunState, sys: Systems, sec: number): void {
    this.snowFootprints.sync(state, sys, sec);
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
