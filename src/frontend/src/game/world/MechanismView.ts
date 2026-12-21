import type { LiveWorld } from "@/adapters/liveWorld";
import { token } from "@/adapters/storage/lock";
import { withSoundEffect } from "@/audio/audioRuntime";
import { reserveVoice } from "@/audio/voiceBudget";
import { createWorldContent } from "@/core/features/flags";
import { encodeRun } from "@/core/runArchive";
import { pastCommand, pastTool } from "@/systems/combat/weaponActions";
import type Phaser from "phaser";
import type { RunSession } from "../session/RunSession";

function channelTrace(scene: Phaser.Scene, x: number, y: number) {
  const trace = scene.add
    .graphics()
    .setPosition(x, y)
    .setDepth(y + 30);
  trace
    .lineStyle(2, 0x9ddfff)
    .beginPath()
    .moveTo(-36, -5)
    .lineTo(-12, -5)
    .lineTo(2, 9)
    .lineTo(38, 9)
    .strokePath();
  trace.fillStyle(0xb8ecff);
  for (const [dx, dy] of [
    [-7, -10],
    [4, -6],
    [-4, 4],
    [8, -1],
  ])
    trace.fillRect(dx, dy, 2, 2);
  scene.time.delayedCall(2000, () => trace.destroy());
  withSoundEffect((ctx, output) => {
    for (const [start, end, duration] of [
      [620, 1100, 0.1],
      [130, 78, 0.45],
    ]) {
      const voice = reserveVoice(ctx, `channel${start}`);
      if (!voice) continue;
      const tone = ctx.createOscillator();
      const gain = ctx.createGain();
      const now = ctx.currentTime;
      tone.frequency.setValueAtTime(start, now);
      tone.frequency.exponentialRampToValueAtTime(end, now + duration);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      tone.connect(gain).connect(output);
      tone.onended = voice.release;
      tone.start(now);
      tone.stop(now + duration);
    }
  });
}

export function mechanismView(
  scene: Phaser.Scene,
  session: RunSession,
  live: LiveWorld,
) {
  const { state, sys } = session;
  const flags = createWorldContent(live)(live.journal);
  const zh = document.documentElement.lang.startsWith("zh");
  const button = document.createElement("button");
  // A static status avoids reward styling and motion even during reduced motion.
  const status = document.createElement("span");
  status.setAttribute("role", "status");
  button.type = "button";
  button.style.cssText =
    "background:#20313a;color:#b8ecff;font:inherit;padding:6px";
  let pending = false;
  let disposed = false;
  function update() {
    if (pending || disposed) return;
    const tool = live.frozen ? null : pastTool(flags, live.journal, state, sys);
    if (!tool) return button.remove();
    const label =
      tool === "canalHook"
        ? zh
          ? "引渠钩 · 拉开淤石"
          : "Canal hook · Pull stone"
        : zh
          ? "余烬灯芯 · 点亮"
          : "Ember wick · Light";
    if (button.textContent !== label) button.textContent = label;
    if (!button.isConnected)
      document.querySelector("[data-world-menu]")?.prepend(button);
  }
  button.onclick = async () => {
    if (pending || disposed || live.frozen) return;
    const command = pastCommand(flags, live.journal, state, sys, token());
    if (!command) return;
    pending = button.disabled = true;
    try {
      if (
        !(await live.save(encodeRun(state, Date.now(), true), [command])) ||
        disposed
      )
        return;
      const hook = command.kind === "past.silt_cleared";
      const relay = sys.world.objects.get("old_mill_relay");
      if (hook && relay) channelTrace(scene, relay.x, relay.y);
      status.textContent = hook
        ? zh
          ? "淤石下露出旧渠线。"
          : "A channel runs beneath the stone."
        : zh
          ? "灯芯亮起。归返营地确认。"
          : "The wick is lit. Confirm at camp.";
      button.before(status);
    } catch (error) {
      live.fail(error);
    } finally {
      pending = button.disabled = false;
      update();
    }
  };
  return {
    update,
    destroy() {
      disposed = true;
      status.remove();
      button.remove();
    },
  };
}
