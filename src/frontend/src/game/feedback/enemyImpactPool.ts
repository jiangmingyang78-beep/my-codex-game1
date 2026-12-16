import type Phaser from "phaser";
import { RENDER_DEPTH } from "../renderDepth";
const stainKey = "ink:defeat-wash";

function registerWash(scene: Phaser.Scene): void {
  if (scene.textures.exists(stainKey)) return;
  const texture = scene.textures.createCanvas(stainKey, 28, 16);
  if (!texture) return;
  const ctx = texture.context;
  const pixels = ctx.createImageData(28, 16);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 28; x++) {
      const radius = Math.hypot((x - 13.5) / 14, (y - 7.5) / 8);
      const fiber = Math.sin(x * 7 + y * 1.7) * 0.08;
      const density = Math.max(0, Math.min(1, (1 - radius + fiber) * 1.8));
      const at = (y * 28 + x) * 4;
      pixels.data[at] = 48;
      pixels.data[at + 1] = 43;
      pixels.data[at + 2] = 49;
      pixels.data[at + 3] = Math.round(255 * density * density);
    }
  }
  ctx.putImageData(pixels, 0, 0);
  texture.refresh();
}

/** Fixed image slots. Only deaths consume a ground stain slot. */
export class EnemyImpactPool {
  private readonly drops;
  private readonly stains;
  private dropCursor = 0;
  private stainCursor = 0;

  constructor(scene: Phaser.Scene) {
    registerWash(scene);
    this.drops = Array.from({ length: 48 }, () => ({
      image: scene.add
        .image(0, 0, "__WHITE")
        .setTint(0xa34042)
        .setDepth(RENDER_DEPTH.combatParticles)
        .setVisible(false),
      vx: 0,
      vy: 0,
      life: 0,
    }));
    this.stains = Array.from({ length: 24 }, () => ({
      image: scene.add
        .image(0, 0, stainKey)
        .setDepth(RENDER_DEPTH.footprints + 0.02)
        .setVisible(false),
      life: 0,
    }));
  }

  spray(x: number, y: number, dx: number, dy: number): void {
    const angle = Math.atan2(dy, dx);
    for (let i = 0; i < 5; i++) {
      const slot = this.drops[this.dropCursor++ % this.drops.length];
      const ray = angle + (i - 2) * 0.43;
      slot.vx = Math.cos(ray) * (29 + i * 4);
      slot.vy = Math.sin(ray) * 28 - 13;
      slot.life = 0.23;
      slot.image
        .setPosition(x, y - 5)
        .setDisplaySize(2, 1)
        .setRotation(ray)
        .setAlpha(1)
        .setVisible(true);
    }
  }

  stain(x: number, y: number): void {
    for (let i = 0; i < 3; i++) {
      const slot = this.stains[this.stainCursor++ % this.stains.length];
      slot.life = 2.4;
      slot.image
        .setPosition(x + Math.cos(i * 2.1) * 3, y + Math.sin(i * 2.1) * 1.7)
        .setRotation(Math.sin(i * 3.8) * 0.3)
        .setScale(0.4)
        .setAlpha(0.15)
        .setVisible(true);
    }
  }

  update(dt: number): void {
    for (let i = 0; i < this.drops.length; i++) {
      const s = this.drops[i];
      if (s.life <= 0) continue;
      s.life = Math.max(0, s.life - dt);
      s.image
        .setPosition(s.image.x + s.vx * dt, s.image.y + s.vy * dt)
        .setAlpha(s.life / 0.23);
      const visible = s.life > 0;
      if (s.image.visible !== visible) s.image.setVisible(visible);
      s.vy += dt * 90;
    }
    for (let i = 0; i < this.stains.length; i++) {
      const s = this.stains[i];
      if (s.life <= 0) continue;
      s.life = Math.max(0, s.life - dt);
      const progress = 1 - s.life / 2.4;
      s.image
        .setScale(0.4 + 1.5 * Math.sqrt(progress))
        .setAlpha(0.18 * (1 - progress ** 2));
      const visible = s.life > 0;
      if (s.image.visible !== visible) s.image.setVisible(visible);
    }
  }
}
