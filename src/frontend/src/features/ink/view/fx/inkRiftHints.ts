import type { RunState, Systems } from "@/core/types";
import {
  canHarvestInkRift,
  collectInkLights,
  sampleInkPolarity,
} from "@/features/ink/sim/inkPolarity";
import { solidAt } from "@/systems/world/collision";
import type Phaser from "phaser";

/** Small world-space marks on the clean overlay, sharing the interaction rules. */
function visibleRifts(
  state: RunState,
  sys: Systems,
  cx: number,
  cy: number,
): number {
  const lights = collectInkLights(state, sys);
  if (sampleInkPolarity(state, sys, cx, cy, lights).polarity !== "INK_BLACK")
    return 0;
  let mask = 0;
  for (let y = -2; y <= 2; y++) {
    for (let x = -2; x <= 2; x++) {
      const tx = cx + x;
      const ty = cy + y;
      const seed = (Math.imul(tx, 73856093) ^ Math.imul(ty, 19349663)) >>> 0;
      if ((x || y) && (x * x + y * y > 4 || seed % 3 !== 1)) continue;
      if (
        solidAt(sys.world, state.changesByObjectId, tx, ty) ||
        !canHarvestInkRift(state, sys, tx, ty, lights)
      )
        continue;
      mask |= 1 << ((y + 2) * 5 + x + 2);
    }
  }
  return mask;
}

export class InkRiftHints {
  private mask = 0;
  private cx = 0;
  private cy = 0;
  private size = 0;

  constructor(private readonly g: Phaser.GameObjects.Graphics) {}

  update(
    state: RunState,
    sys: Systems,
    active: boolean,
    pulse: number,
  ): boolean {
    if (!active && !this.mask) return false;
    const size = sys.world.tileSize;
    const cx = Math.floor(state.hero.x / size);
    const cy = Math.floor(state.hero.y / size);
    const mask = active ? visibleRifts(state, sys, cx, cy) : 0;
    if (mask) this.g.setAlpha(pulse);
    if (
      mask !== this.mask ||
      (mask && (cx !== this.cx || cy !== this.cy || size !== this.size))
    ) {
      this.g.clear();
      this.mask = mask;
      this.cx = cx;
      this.cy = cy;
      this.size = size;
      for (let i = 0; i < 25; i++) {
        if (!(mask & (1 << i))) continue;
        const tx = cx + (i % 5) - 2;
        const ty = cy + Math.floor(i / 5) - 2;
        const px = (tx + 0.5) * size;
        const py = (ty + 0.62) * size;
        const sign = (tx ^ ty) & 1 ? 1 : -1;
        this.g
          .lineStyle(1, 0xcd5748, 1)
          .beginPath()
          .moveTo(px - 4, py + sign)
          .lineTo(px - 1, py)
          .lineTo(px, py - sign * 2)
          .lineTo(px + 3, py - sign * 3)
          .moveTo(px - 1, py)
          .lineTo(px + 2, py + sign)
          .strokePath();
      }
    }
    return mask !== 0;
  }
  forEachActiveRift(cb: (wx: number, wy: number, sign: number) => void): void {
    if (!this.mask || !this.size) return;
    for (let i = 0; i < 25; i++) {
      if (!(this.mask & (1 << i))) continue;
      const tx = this.cx + (i % 5) - 2;
      const ty = this.cy + Math.floor(i / 5) - 2;
      cb(
        (tx + 0.5) * this.size,
        (ty + 0.62) * this.size,
        (tx ^ ty) & 1 ? 1 : -1,
      );
    }
  }
  destroy(): void {
    this.g.destroy();
  }
}
