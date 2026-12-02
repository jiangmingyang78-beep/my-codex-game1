import Phaser from "phaser";
import { lifecycleAudioContext, unlockAudioContext } from "../audio/zzfx";
import { safeFrameDelta } from "./frameDelta";
import { bindPageLifecycle } from "./pageLifecycle";

/** Called after renderer boot, before Phaser binds its loop callback. */
export function installPhaserLifecycle(game: Phaser.Game): void {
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
