import {
  HUD_ENTITY,
  PlayerVitalsTrait,
  WorldCycleTrait,
  hudWorld,
} from "@/core/ecs/hudTraits";
import { InkStatusTrait } from "@/features/ink/sim/inkStatusTrait";
import type Phaser from "phaser";
import { SCENE } from "../config";
import { uiStore } from "../ui/store";
import { snowGpuProfile } from "./snowGpuTimer";

interface EmberwoodTestHook {
  getAdventureScene?: () => Phaser.Scene | undefined;
  getSnowGpuProfile?: () => ReturnType<typeof snowGpuProfile>;
  getState: () => {
    screen: ReturnType<typeof uiStore.get>["screen"];
    hud: ReturnType<typeof readTestHud>;
    error: string | null;
    gameRunning: boolean;
    fps: number;
    activeScenes: string[];
  };
}

function readTestHud() {
  const vitals = hudWorld.read(HUD_ENTITY, PlayerVitalsTrait);
  if (!vitals) return null;
  return {
    ...vitals,
    phase: hudWorld.read(HUD_ENTITY, WorldCycleTrait)?.phase,
    ink: hudWorld.read(HUD_ENTITY, InkStatusTrait),
  };
}

declare global {
  interface Window {
    __EMBERWOOD_TEST__?: EmberwoodTestHook;
  }
}

/** Exposes read-only runtime state for Playwright headless smoke checks. */
export function installTestHooks(
  getPhaserGame: () => Phaser.Game | null,
): void {
  const getAdventureScene = () => getPhaserGame()?.scene.getScene(SCENE.game);
  window.__EMBERWOOD_TEST__ = {
    ...(import.meta.env.DEV
      ? {
          getAdventureScene,
          getSnowGpuProfile: () => {
            const scene = getAdventureScene();
            return scene && snowGpuProfile(scene);
          },
        }
      : {}),
    getState() {
      const ui = uiStore.get();
      const game = getPhaserGame();
      const activeScenes = game
        ? game.scene.getScenes(true).map((s) => s.scene.key)
        : [];
      return {
        screen: ui.screen,
        hud: readTestHud(),
        error: ui.error ? ui.error.message : null,
        gameRunning: Boolean(game?.isRunning),
        fps: game?.loop ? Math.round(game.loop.actualFps) : 0,
        activeScenes,
      };
    },
  };
}

export function uninstallTestHooks(): void {
  window.__EMBERWOOD_TEST__ = undefined;
}
