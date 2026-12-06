import Phaser from "phaser";
import { bindAudioUnlock, syncMuteState } from "./audio/sfx";
import { lifecycleAudioContext, unlockAudioContext } from "./audio/zzfx";
import { defaultGameBridge } from "./bridge/gameBridge";
import { SCENE } from "./config";
import { safeFrameDelta } from "./runtime/frameDelta";
import { bindPageLifecycle } from "./runtime/pageLifecycle";
import { BootScene, TitleScene } from "./scenes/BootScene";
import { GameScene } from "./scenes/GameScene";
import { ToastScene } from "./scenes/ToastScene";
import { discardPendingRun } from "./session/activeRun";
import { preloadPixelFont } from "./ui/pixelFont";
import { uiStore } from "./ui/store";
import { refreshTitleInfo } from "./ui/titleInfo";

function installPhaserLifecycle(game: Phaser.Game): void {
  const step = game.step;
  const headlessStep = game.headlessStep;
  game.step = (time, delta) => step.call(game, time, safeFrameDelta(delta));
  game.headlessStep = (time, delta) =>
    headlessStep.call(game, time, safeFrameDelta(delta));
  let ownsPause = false;
  const lifecycle = bindPageLifecycle({
    canvas: game.canvas,
    rendererOwnsRestore: true,
    suspend() {
      ownsPause = !game.isPaused;
      game.pause();
    },
    resume() {
      game.loop.resetDelta();
      if (ownsPause) game.resume();
      ownsPause = false;
    },
    audioContexts() {
      const custom = lifecycleAudioContext();
      const native =
        game.sound instanceof Phaser.Sound.WebAudioSoundManager
          ? game.sound.context
          : undefined;
      return [custom, native].filter((ctx): ctx is AudioContext => !!ctx);
    },
    unlockAudio: unlockAudioContext,
  });
  game.renderer.on(
    Phaser.Renderer.Events.RESTORE_WEBGL,
    lifecycle.rendererRestored,
  );
  game.events.once(Phaser.Core.Events.DESTROY, () => {
    lifecycle.dispose();
    game.renderer.off(
      Phaser.Renderer.Events.RESTORE_WEBGL,
      lifecycle.rendererRestored,
    );
  });
}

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

/** Phaser destroys scenes without emitting SHUTDOWN when the whole game is destroyed. */
class HostedGame extends Phaser.Game {
  override destroy(removeCanvas: boolean, noReturn = false): void {
    // React can detach the host before scene cleanup restores the viewport size.
    if (this.renderer)
      this.scale.off(
        Phaser.Scale.Events.RESIZE,
        this.renderer.onResize,
        this.renderer,
      );
    for (const scene of this.scene.getScenes(false, true)) {
      const { status } = scene.sys.settings;
      if (status >= Phaser.Scenes.START && status < Phaser.Scenes.SHUTDOWN)
        this.scene.stop(scene);
    }
    super.destroy(removeCanvas, noReturn);
  }
}

function launch(
  parent: HTMLElement,
  type: number,
  onBoot: (game: Phaser.Game) => void,
): Phaser.Game {
  return new HostedGame({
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
      postBoot: onBoot,
    },
    scene: [BootScene, TitleScene, GameScene, ToastScene],
  });
}

/** Keeps the React title available when Phaser cannot launch. */
function launchSafely(
  parent: HTMLElement,
  onBoot: (game: Phaser.Game) => void,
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
  let game: Phaser.Game | null = null;
  let disposed = false;
  let unbindAudio: (() => void) | undefined;
  let uninstallHooks: (() => void) | undefined;
  let unsubscribeUi: (() => void) | undefined;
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

  function releaseAudio(): void {
    unbindAudio?.();
    unbindAudio = undefined;
  }

  const dispose = defaultGameBridge.mountGame(() => {
    disposed = true;
    resize.disconnect();
    releaseAudio();
    uninstallHooks?.();
    if (game) {
      game.destroy(true);
      game = null;
    }
    uiStore.reset();
    unsubscribeUi?.();
  });

  unsubscribeUi = uiStore.subscribe(() => defaultGameBridge.notifyUiChanged());
  unbindAudio = bindAudioUnlock();
  syncMuteState();
  refreshTitleInfo();
  void preloadPixelFont().then(() => {
    if (disposed) return;
    game = launchSafely(parent, (booted) => {
      if (disposed) return;
      releaseAudio();
      installPhaserLifecycle(booted);
      booted.scene
        .getScene(SCENE.game)
        .sys.events.once(Phaser.Scenes.Events.DESTROY, () => {
          if (disposed) return;
          discardPendingRun();
          defaultGameBridge.clearGameCommands();
        });
    });
    game?.events.once(Phaser.Core.Events.DESTROY, () => {
      game = null;
      dispose();
    });
    if (game) resize.observe(parent);
    if (import.meta.env.VITE_EXPOSE_TEST_HOOKS === "true") {
      void import("./dev/testHooks").then((hooks) => {
        if (disposed) return;
        hooks.installTestHooks(() => game);
        const installed = window.__EMBERWOOD_TEST__;
        uninstallHooks = () => {
          if (window.__EMBERWOOD_TEST__ === installed)
            hooks.uninstallTestHooks();
        };
      });
    }
  });
  return dispose;
}
