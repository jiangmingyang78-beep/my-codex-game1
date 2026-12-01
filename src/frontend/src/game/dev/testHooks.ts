import type Phaser from "phaser";
import { uiStore } from "../ui/store";

export interface EmberwoodTestHook {
  getState: () => {
    screen: ReturnType<typeof uiStore.get>["screen"];
    hud: ReturnType<typeof uiStore.get>["hud"];
    error: string | null;
    gameRunning: boolean;
    fps: number;
    activeScenes: string[];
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
  window.__EMBERWOOD_TEST__ = {
    getState() {
      const ui = uiStore.get();
      const game = getPhaserGame();
      const activeScenes = game
        ? game.scene.getScenes(true).map((s) => s.scene.key)
        : [];
      return {
        screen: ui.screen,
        hud: ui.hud,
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
