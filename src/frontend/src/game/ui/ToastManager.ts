import Phaser from "phaser";
import { loadPixelFont } from "./pixelFont";
import {
  createToastVisual,
  dismissToastVisual,
  layoutToastChannel,
  playPopFeedback,
  playShakeFeedback,
} from "./toastMotion";
import { ToastQueue } from "./toastQueue";
import {
  type ToastChannel,
  type ToastConfig,
  type ToastItem,
  type ToastOptions,
  type ToastPushInput,
  type ToastTheme,
  formatToastText,
  resolveToastConfig,
  resolveToastTheme,
} from "./toastTheme";

export type {
  ToastChannel,
  ToastItem,
  ToastOptions,
  ToastPushInput,
  ToastTheme,
} from "./toastTheme";

const CHANNELS: readonly ToastChannel[] = ["loot", "feedback"];

/** Drive the loot stack and the single feedback toast from scene events. */
export class ToastManager {
  private scene: Phaser.Scene | null;
  private destroyed = false;
  private readonly theme: ToastTheme;
  private readonly config: ToastConfig;
  private readonly queue: ToastQueue;
  private readonly channels: ToastQueue["channels"];

  constructor(scene: Phaser.Scene, options: ToastOptions = {}) {
    this.scene = scene;
    this.theme = resolveToastTheme(options);
    this.config = resolveToastConfig(options);
    this.queue = new ToastQueue(this.config, (item, fast) => {
      if (!this.scene) return this.queue.remove(item);
      dismissToastVisual(this.scene, item, fast, () => this.queue.remove(item));
    });
    this.channels = this.queue.channels;
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.onUpdate, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
    scene.events.once(Phaser.Scenes.Events.DESTROY, this.destroy, this);
    scene.scale.on(Phaser.Scale.Events.RESIZE, this.onResize, this);
    void loadPixelFont().then((loaded) => {
      if (!loaded || this.destroyed) return;
      for (const channel of CHANNELS) {
        for (const item of this.channels[channel])
          item.textObj?.style.update(true);
        this.layoutChannel(channel);
      }
    });
  }

  /** Bounds of the toast boxes in the unscaled screen overlay. */
  getVisibleBounds(): DOMRect[] {
    const boxes: DOMRect[] = [];
    for (const channel of CHANNELS) {
      for (const item of this.channels[channel]) {
        const container = item.container;
        if (!container || container.alpha <= 0.1) continue;
        boxes.push(
          new DOMRect(
            channel === "feedback" ? container.x - item.width / 2 : container.x,
            container.y - item.height / 2,
            item.width,
            item.height,
          ),
        );
      }
    }
    return boxes;
  }

  /** Reposition both channels when the HUD changes size. */
  setAnchors(x: number, y: number, feedbackOffsetY?: number): void {
    const nextX = Math.round(x);
    const nextY = Math.round(y);
    const nextFb =
      feedbackOffsetY !== undefined
        ? Math.round(feedbackOffsetY)
        : this.config.feedbackOffsetY;
    if (
      nextX === this.config.lootAnchorX &&
      nextY === this.config.lootAnchorY &&
      nextFb === this.config.feedbackOffsetY
    ) {
      return;
    }
    this.config.lootAnchorX = nextX;
    this.config.lootAnchorY = nextY;
    this.config.feedbackOffsetY = nextFb;
    if (!this.destroyed && this.scene?.sys?.isActive()) {
      this.layoutChannel("loot");
      this.layoutChannel("feedback");
    }
  }

  /** Merge repeated pickups by item ID. */
  loot(
    itemId: string,
    label: string,
    delta = 1,
    iconKey: string | null = null,
  ): ToastItem | null {
    return this.push({
      key: `pickup:${itemId}`,
      channel: "loot",
      type: "gain",
      iconKey,
      label,
      delta,
      duration: this.config.defaultLootDuration,
    });
  }

  warn(label: string, key: string | null = null): ToastItem | null {
    return this.feedback("warn", label, key);
  }

  error(label: string, key: string | null = null): ToastItem | null {
    return this.feedback("error", label, key);
  }

  info(label: string, key: string | null = null): ToastItem | null {
    return this.feedback("system", label, key);
  }

  gain(label: string, key: string | null = null): ToastItem | null {
    return this.feedback("gain", label, key);
  }

  private feedback(
    type: ToastItem["type"],
    label: string,
    key: string | null,
  ): ToastItem | null {
    return this.push({
      key: key || `${type === "system" ? "sys" : type}:${label}`,
      channel: "feedback",
      type,
      label,
      duration: this.config.defaultFeedbackDuration,
    });
  }

  show(
    label: string,
    tone: "info" | "good" | "warn" | "error" = "info",
  ): ToastItem | null {
    if (tone === "warn") return this.warn(label);
    if (tone === "error") return this.error(label);
    if (tone === "good") return this.gain(label);
    return this.info(label);
  }

  push(input: ToastPushInput): ToastItem | null {
    const scene = this.scene;
    if (this.destroyed || !scene?.sys?.isActive()) return null;
    const { action, item } = this.queue.prepare(input);
    if (action === "pop") {
      this.refreshVisualContent(item);
      playPopFeedback(scene, item);
    } else if (action === "shake") {
      playShakeFeedback(scene, item);
    } else {
      createToastVisual(scene, item, this.theme, this.config.depth);
      this.queue.insert(item);
      this.layoutChannel(item.channel, item.id);
    }
    return item;
  }

  private refreshVisualContent(item: ToastItem): void {
    if (!item.textObj || !item.bg) return;
    item.textObj.setText(formatToastText(item));
    item.textObj.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.layoutChannel(item.channel);
  }

  private layoutChannel(
    channel: ToastChannel,
    newlyCreatedId: number | null = null,
  ): void {
    if (!this.scene) return;
    layoutToastChannel(
      this.scene,
      this.channels[channel],
      channel,
      this.config,
      this.theme,
      newlyCreatedId,
    );
  }

  private onUpdate(_time: number, delta: number): void {
    if (this.destroyed) return;
    for (const channel of CHANNELS) {
      if (this.queue.advance(channel, delta)) this.layoutChannel(channel);
    }
  }

  private onResize(): void {
    if (this.destroyed) return;
    this.layoutChannel("loot");
    this.layoutChannel("feedback");
  }

  clear(): void {
    for (const channel of CHANNELS) {
      const list = this.channels[channel];
      while (list.length > 0) {
        const item = list.pop();
        if (item?.container) {
          this.scene?.tweens.killTweensOf(item.container);
          item.container.destroy(true);
        }
      }
    }
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.clear();
    if (this.scene?.events) {
      this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.onUpdate, this);
      this.scene.events.off(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
      this.scene.events.off(Phaser.Scenes.Events.DESTROY, this.destroy, this);
    }
    if (this.scene?.scale) {
      this.scene.scale.off(Phaser.Scale.Events.RESIZE, this.onResize, this);
    }
    this.scene = null;
  }
}
