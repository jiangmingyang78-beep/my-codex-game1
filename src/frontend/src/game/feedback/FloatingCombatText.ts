import Phaser from "phaser";
import { RENDER_DEPTH } from "../renderDepth";
import { COMBAT_FEEL_PRESETS } from "./combatFeelPresets";

export type FloatingKind = "normal" | "crit" | "heal" | "heroHurt" | "block";

interface FloatingSlot {
  text: Phaser.GameObjects.Text;
  ageMs: number;
  lifeMs: number;
  x: number;
  y: number;
  risePx: number;
}

const FLOAT_STYLE: Record<
  FloatingKind,
  { color: string; lifeMs: number; risePx: number }
> = {
  normal: { color: "#ffffff", lifeMs: 520, risePx: 18 },
  crit: { color: "#ffd43b", lifeMs: 680, risePx: 26 },
  heal: { color: "#69db7c", lifeMs: 640, risePx: 20 },
  heroHurt: { color: "#ff6b6b", lifeMs: 640, risePx: 22 },
  block: { color: "#a5d8ff", lifeMs: 560, risePx: 16 },
};

export class FloatingCombatText {
  private readonly pool: FloatingSlot[] = [];
  private readonly active = new Set<FloatingSlot>();

  constructor(scene: Phaser.Scene) {
    const { qol } = COMBAT_FEEL_PRESETS;
    for (let i = 0; i < qol.damagePoolSize; i += 1) {
      const text = scene.add
        .text(0, 0, "", {
          fontFamily: qol.fontFamily,
          fontSize: qol.fontSize,
          color: "#ffffff",
          stroke: "#000000",
          strokeThickness: 3,
          resolution: 1,
        })
        .setOrigin(0.5, 1)
        .setDepth(RENDER_DEPTH.floatingText)
        .setVisible(false)
        .setActive(false);
      text.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
      this.pool.push({
        text,
        ageMs: 0,
        lifeMs: 0,
        x: 0,
        y: 0,
        risePx: 0,
      });
    }
  }

  spawn(x: number, y: number, text: string, kind: FloatingKind): void {
    if (this.pool.length === 0) return;
    let slot = this.pool.find((s) => !this.active.has(s));
    if (!slot) {
      slot = this.pool.reduce((oldest, cur) =>
        cur.ageMs > oldest.ageMs ? cur : oldest,
      );
    }
    const spec = FLOAT_STYLE[kind];
    this.active.add(slot);
    slot.ageMs = 0;
    slot.lifeMs = spec.lifeMs;
    slot.x = Math.round(x);
    slot.y = Math.round(y);
    slot.risePx = spec.risePx;

    const colorChanged = slot.text.style.color !== spec.color;
    slot.text.style.color = spec.color;
    if (slot.text.text !== text) slot.text.setText(text);
    else if (colorChanged) slot.text.updateText();
    slot.text.setAlpha(1).setVisible(true).setActive(true);
    // Place simultaneous nearby hits on separate lines so their digits do not merge.
    for (const other of this.pool) {
      if (other === slot || !this.active.has(other) || other.ageMs > 120)
        continue;
      const spacing = (slot.text.width + other.text.width) / 2 + 4;
      if (
        Math.abs(slot.x - other.x) < spacing &&
        Math.abs(slot.y - other.text.y) < slot.text.height + 4
      ) {
        slot.y = Math.floor(other.text.y) - other.text.height - 4;
      }
    }
    slot.text.setPosition(slot.x, slot.y);
  }

  update(dt: number): void {
    for (const slot of this.active) {
      slot.ageMs += dt;
      const t = Math.min(1, slot.ageMs / Math.max(1, slot.lifeMs));
      const eased = 1 - (1 - t) * (1 - t);
      slot.text.setPosition(slot.x, Math.round(slot.y - slot.risePx * eased));
      if (t > 0.6) {
        slot.text.setAlpha(Math.max(0, (1 - t) / 0.4));
      }
      if (t >= 1) {
        this.active.delete(slot);
        slot.text.setVisible(false).setActive(false);
      }
    }
  }

  destroy(): void {
    for (const slot of this.pool) slot.text.destroy();
    this.active.clear();
    this.pool.length = 0;
  }
}
