type Point = { x: number; y: number };
type Image = Point & {
  width: number;
  height: number;
  depth: number;
  originX: number;
  originY: number;
  texture: { key: string };
  setTexture(key: string): void;
  setOrigin(x: number, y: number): void;
  setDepth(depth: number): void;
  setPosition(x: number, y: number): void;
  setCrop(x?: number, y?: number, width?: number, height?: number): void;
  setVisible(visible: boolean): void;
  destroy(): void;
};
type Bend = { crown: Image; offset: number; target: number };

// Both 26x30 pine textures share the (13,23) anchor. Leave the trunk
// and the lowest boughs on the original image, including the root shadow.
const SPLIT = 18;
const REACH = 28;

export class PineContact {
  private readonly active = new Map<Image, Bend>();
  private readonly spare: Image[] = [];

  constructor(
    private readonly tileSize: number,
    private readonly lookup: (tx: number, ty: number) => Image | undefined,
    private readonly makeCrown: (tree: Image) => Image,
  ) {}

  private bend(tree: Image, target: number): void {
    const existing = this.active.get(tree);
    if (existing) {
      existing.target = target;
      return;
    }
    const crown = this.spare.pop() ?? this.makeCrown(tree);
    crown.setTexture(tree.texture.key);
    crown.setOrigin(tree.originX, tree.originY);
    crown.setDepth(tree.depth);
    crown.setCrop(0, 0, tree.width, SPLIT);
    crown.setVisible(true);
    tree.setCrop(0, SPLIT, tree.width, tree.height - SPLIT);
    this.active.set(tree, { crown, offset: 0, target });
  }

  private release(tree: Image, crown: Image): void {
    tree.setCrop();
    crown.setVisible(false);
    this.spare.push(crown);
    this.active.delete(tree);
  }

  sync(hero: Point, deltaMs: number, reducedMotion: boolean): void {
    if (reducedMotion) {
      for (const [tree, bend] of this.active) this.release(tree, bend.crown);
      return;
    }

    // Aim at tile centers, not the lower anchor of the sprite.
    const size = this.tileSize;
    const x0 = Math.floor((hero.x - REACH) / size);
    const x1 = Math.floor((hero.x + REACH) / size);
    const y0 = Math.floor((hero.y - REACH) / size);
    const y1 = Math.floor((hero.y + REACH) / size);
    for (let ty = y0; ty <= y1; ty++) {
      const dy = (ty + 0.5) * size - hero.y;
      for (let tx = x0; tx <= x1; tx++) {
        const tree = this.lookup(tx, ty);
        if (!tree) continue;
        const dx = tree.x - hero.x;
        const distance = Math.hypot(dx, dy);
        if (distance >= REACH) continue;
        const pressure = Math.min(1, (REACH - distance) / size);
        const side = Math.sign(dx) || 1;
        this.bend(tree, side * 2.5 * pressure);
      }
    }

    // A previous contact can still be settling outside the lookup window.
    const step = 1 - Math.exp(-Math.min(100, deltaMs) / 70);
    for (const [tree, bend] of this.active) {
      bend.offset += (bend.target - bend.offset) * step;
      if (!bend.target && Math.abs(bend.offset) < 0.05) {
        this.release(tree, bend.crown);
        continue;
      }
      bend.crown.setPosition(tree.x + bend.offset, tree.y);
      bend.target = 0;
    }
  }

  destroy(): void {
    for (const [tree, bend] of this.active) this.release(tree, bend.crown);
    for (const crown of this.spare) crown.destroy();
    this.spare.length = 0;
  }
}
