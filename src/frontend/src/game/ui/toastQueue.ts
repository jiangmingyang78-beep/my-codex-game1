import {
  type ToastChannel,
  type ToastConfig,
  type ToastItem,
  type ToastPushInput,
  createToastItem,
} from "./toastTheme";

type ToastChange = { action: "pop" | "shake" | "create"; item: ToastItem };

/** Outgoing items stay in the list until their exit completes, but never consume a slot. */
export class ToastQueue {
  private idSeq = 0;
  readonly channels: Record<ToastChannel, ToastItem[]> = {
    loot: [],
    feedback: [],
  };

  constructor(
    private readonly config: ToastConfig,
    private readonly onDismiss: (item: ToastItem, fast: boolean) => void,
  ) {}

  /** New items are inserted only after their visual has been created. */
  prepare(input: ToastPushInput): ToastChange {
    const channel: ToastChannel =
      input.channel === "feedback" ? "feedback" : "loot";
    const type = input.type ?? (channel === "loot" ? "gain" : "system");
    const list = this.channels[channel];
    const hold =
      input.duration ??
      (channel === "loot"
        ? this.config.defaultLootDuration
        : this.config.defaultFeedbackDuration);
    let activeCount = 0;
    for (const item of list) {
      if (item.state === "out") continue;
      activeCount++;
      if (!input.key || item.key !== input.key) continue;
      item.remaining = hold;
      if (typeof input.delta === "number" && typeof item.count === "number") {
        item.count += input.delta;
        return { action: "pop", item };
      }
      return { action: "shake", item };
    }
    const maxVisible = channel === "feedback" ? 1 : this.config.lootMaxVisible;
    // Dismiss can synchronously remove an entry with no visuals.
    for (let i = list.length - 1; i >= 0 && activeCount >= maxVisible; i--) {
      const oldest = list[i];
      if (oldest.state === "out") continue;
      this.dismiss(oldest, true);
      activeCount--;
    }
    const item = createToastItem(++this.idSeq, channel, type, input, hold);
    return { action: "create", item };
  }

  insert(item: ToastItem): void {
    this.channels[item.channel].unshift(item);
  }

  advance(channel: ToastChannel, delta: number): boolean {
    const dt = Math.min(delta, 100);
    const list = this.channels[channel];
    let removedAny = false;
    for (let i = list.length - 1; i >= 0; i--) {
      const item = list[i];
      if (item.state === "out") continue;
      item.remaining -= dt;
      if (item.remaining <= 0) {
        this.dismiss(item, false);
        removedAny = true;
      }
    }
    return removedAny;
  }

  private dismiss(item: ToastItem, fast: boolean): void {
    item.state = "out";
    this.onDismiss(item, fast);
  }

  remove(item: ToastItem): void {
    const list = this.channels[item.channel];
    const idx = list.indexOf(item);
    if (idx !== -1) list.splice(idx, 1);
  }
}
