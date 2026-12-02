import Phaser from "phaser";
import { bindAudioUnlock, syncMuteState } from "./audio/sfx";
import { installPhaserLifecycle } from "./runtime/phaserLifecycle";
import { BootScene } from "./scenes/BootScene";
import { GameScene } from "./scenes/GameScene";
import { TitleScene } from "./scenes/TitleScene";
import { ToastScene } from "./scenes/ToastScene";
import { discardPendingRun } from "./session/activeRun";
import { preloadPixelFont } from "./ui/pixelFont";
import { uiStore } from "./ui/store";
import { refreshTitleInfo } from "./ui/titleInfo";

/** True when the browser can create a WebGL context; otherwise Phaser must use the 2D canvas renderer. */
function webglAvailable(): boolean {
  try {
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2") ?? probe.getContext("webgl");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return gl !== null;
  } catch {
    return false;
  }
}

function launch(
  parent: HTMLElement,
  type: number,
  onBoot: () => void,
): Phaser.Game {
  return new Phaser.Game({
    type,
    parent,
    backgroundColor: "#0b0f1e",
    render: { pixelArt: true, roundPixels: true, antialias: false },
    canvasStyle: "image-rendering: pixelated;",
    disableContextMenu: true,
    banner: false,
    physics: { default: "arcade", arcade: { gravity: { x: 0, y: 0 } } },
    // Phaser 3.90 uses logical canvas pixels. Never multiply by devicePixelRatio.
    scale: {
      mode: Phaser.Scale.RESIZE,
      width: "100%",
      height: "100%",
      zoom: 1,
    },
    callbacks: {
      postBoot(game) {
        onBoot();
        installPhaserLifecycle(game);
      },
    },
    scene: [BootScene, TitleScene, GameScene, ToastScene],
  });
}

/** Keeps the React title available when Phaser cannot launch. */
function launchSafely(
  parent: HTMLElement,
  onBoot: () => void,
): Phaser.Game | null {
  const first = webglAvailable() ? Phaser.AUTO : Phaser.CANVAS;
  try {
    return launch(parent, first, onBoot);
  } catch (error) {
    console.error(error);
  }
  if (first === Phaser.CANVAS) return null;
  parent.replaceChildren();
  try {
    return launch(parent, Phaser.CANVAS, onBoot);
  } catch (error) {
    console.error(error);
    return null;
  }
}

/** Creates the Phaser game inside `parent`. Returns a disposer that destroys it (StrictMode-safe). */
export function createGame(parent: HTMLElement): () => void {
  const unbindAudio = bindAudioUnlock();
  syncMuteState();
  refreshTitleInfo();
  let game: Phaser.Game | null = null;
  let disposed = false;
  const resize = new ResizeObserver(() => {
    if (!game?.isRunning || game.scale.scaleMode !== Phaser.Scale.RESIZE)
      return;
    const { clientWidth: width, clientHeight: height } = parent;
    if (
      width > 0 &&
      height > 0 &&
      (width !== game.scale.width || height !== game.scale.height)
    ) {
      game.scale.setParentSize(width, height);
    }
  });
  void preloadPixelFont().then(() => {
    if (disposed) return;
    game = launchSafely(parent, unbindAudio);
    if (game) resize.observe(parent);
    if (import.meta.env.VITE_EXPOSE_TEST_HOOKS === "true") {
      void import("./dev/testHooks").then(({ installTestHooks }) => {
        if (!disposed) installTestHooks(() => game);
      });
    }
  });
  return () => {
    disposed = true;
    resize.disconnect();
    unbindAudio();
    if (import.meta.env.VITE_EXPOSE_TEST_HOOKS === "true") {
      void import("./dev/testHooks").then(({ uninstallTestHooks }) => {
        uninstallTestHooks();
      });
    }
    game?.destroy(true);
    discardPendingRun();
    uiStore.reset();
  };
}
