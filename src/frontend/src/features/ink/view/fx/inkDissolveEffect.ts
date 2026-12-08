import Phaser from "phaser";

const DISSOLVE_MS = 350;
const BURN_WIDTH = 1.6;
const framePixels = new WeakMap<Phaser.Textures.Frame, Uint8ClampedArray>();

function inkNoise(x: number, y: number): number {
  const sx = x / 5;
  const sy = y / 5;
  const ix = Math.floor(sx);
  const iy = Math.floor(sy);
  const fx = sx - ix;
  const fy = sy - iy;
  const a = grain(ix, iy) * (1 - fx) + grain(ix + 1, iy) * fx;
  const b = grain(ix, iy + 1) * (1 - fx) + grain(ix + 1, iy + 1) * fx;
  return a * (1 - fy) + b * fy;
}

function grain(x: number, y: number): number {
  const h = Math.imul(x + 81, 1597334677) ^ Math.imul(y + 47, 3812015801);
  return ((h ^ (h >>> 11)) & 255) / 255;
}

class DissolveSlot {
  readonly image: Phaser.GameObjects.Image;
  private pixels: ImageData;
  private field: Float32Array;
  private pigment: Uint8ClampedArray;
  private coverage: Uint8ClampedArray;
  private min = 0;
  private max = 0;
  private lastCut = Number.NEGATIVE_INFINITY;
  started = Number.NEGATIVE_INFINITY;

  constructor(
    scene: Phaser.Scene,
    private readonly texture: Phaser.Textures.CanvasTexture,
  ) {
    this.image = scene.add.image(0, 0, texture).setVisible(false);
    this.pixels = texture.context.createImageData(
      texture.width,
      texture.height,
    );
    this.field = new Float32Array(texture.width * texture.height);
    this.pigment = new Uint8ClampedArray(this.field.length);
    this.coverage = new Uint8ClampedArray(this.field.length);
    texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
  }

  capture(
    sprite: Phaser.GameObjects.Sprite,
    x: number,
    y: number,
    dx: number,
    dy: number,
    now: number,
  ): void {
    const { texture } = this;
    const frame = sprite.frame;
    const w = frame.realWidth;
    const h = frame.realHeight;
    if (texture.width !== w || texture.height !== h) {
      texture.setSize(w, h);
      this.pixels = texture.context.createImageData(w, h);
      this.field = new Float32Array(w * h);
      this.pigment = new Uint8ClampedArray(w * h);
      this.coverage = new Uint8ClampedArray(w * h);
    }
    let rgba = framePixels.get(frame);
    if (!rgba) {
      const context = texture.context;
      context.clearRect(0, 0, w, h);
      const source = frame.source.image;
      if (source instanceof Uint8Array) return;
      context.drawImage(
        source,
        frame.cutX,
        frame.cutY,
        frame.cutWidth,
        frame.cutHeight,
        frame.x,
        frame.y,
        frame.cutWidth,
        frame.cutHeight,
      );
      rgba = context.getImageData(0, 0, w, h).data;
      framePixels.set(frame, rgba);
    }
    const length = Math.hypot(dx, dy) || 1;
    const side = (dx / length) * 0.72 * (sprite.flipX ? -1 : 1);
    const down = (0.86 + (0.48 * dy) / length) * (sprite.flipY ? -1 : 1);
    const gradient = Math.hypot(side, down);
    this.min = Number.POSITIVE_INFINITY;
    this.max = Number.NEGATIVE_INFINITY;
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const p = j * w + i;
        const at = p * 4;
        const alpha = rgba[at + 3];
        this.coverage[p] = alpha;
        if (!alpha) continue;
        this.pigment[p] =
          20 +
          (rgba[at] * 0.21 + rgba[at + 1] * 0.72 + rgba[at + 2] * 0.07) * 0.32;
        const value =
          (i * side + j * down) / gradient + (inkNoise(i, j) - 0.5) * 5;
        this.field[p] = value;
        this.min = Math.min(this.min, value);
        this.max = Math.max(this.max, value);
      }
    }
    if (!Number.isFinite(this.min)) return;
    this.started = now;
    this.lastCut = Number.NEGATIVE_INFINITY;
    this.image
      .setSizeToFrame()
      .setPosition(x, y)
      .setOrigin(sprite.originX, sprite.originY)
      .setFlip(sprite.flipX, sprite.flipY)
      .setScale(sprite.scaleX, sprite.scaleY)
      .setRotation(sprite.rotation)
      .setDepth(sprite.depth)
      .setVisible(true);
    this.update(now);
  }

  update(now: number): void {
    const elapsed = now - this.started;
    if (elapsed >= DISSOLVE_MS) {
      this.started = Number.NEGATIVE_INFINITY;
      this.image.setVisible(false);
      return;
    }
    const start = this.min - BURN_WIDTH;
    const threshold =
      Math.floor(
        (start + ((this.max + 0.7 - start) * elapsed) / DISSOLVE_MS) * 2,
      ) / 2;
    if (this.lastCut === threshold) return;
    this.lastCut = threshold;
    const rgba = this.pixels.data;
    for (let i = 0; i < this.field.length; i++) {
      const at = i * 4;
      const d = this.field[i] - threshold;
      rgba[at + 3] = d < 0 ? 0 : this.coverage[i];
      if (!rgba[at + 3]) continue;
      const pigment = this.pigment[i];
      const glow = d < BURN_WIDTH;
      const rim = d < 0.8;
      rgba[at] = glow ? (rim ? 237 : 104) : pigment;
      rgba[at + 1] = glow ? (rim ? 50 : 34) : pigment - 5;
      rgba[at + 2] = glow ? (rim ? 42 : 31) : pigment - 2;
    }
    this.texture.context.putImageData(this.pixels, 0, 0);
    this.upload();
  }

  private upload(): void {
    const source = this.texture.source[0];
    const peer = source.glTexture;
    if (!peer || peer.gl.isContextLost()) return;
    const { gl } = peer;
    const bound = gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture | null;
    const premultiply = gl.getParameter(
      gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,
    ) as boolean;
    const flip = gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL) as boolean;
    // The CanvasTexture already owns storage. Update its pixels in place.
    gl.bindTexture(gl.TEXTURE_2D, peer.webGLTexture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, Number(peer.pma));
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, Number(peer.flipY));
    gl.texSubImage2D(
      gl.TEXTURE_2D,
      0,
      0,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      this.texture.canvas,
    );
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, Number(premultiply));
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, Number(flip));
    gl.bindTexture(gl.TEXTURE_2D, bound);
  }

  destroy(): void {
    const manager = this.texture.manager;
    this.image.destroy();
    manager.remove(this.texture);
  }
}

/** Copies the last enemy frame so recycling an enemy view cannot cut off the erosion. */
export class InkDissolveEffect {
  private readonly slots: DissolveSlot[] = [];

  constructor(private readonly scene: Phaser.Scene) {
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
    scene.events.once(Phaser.Scenes.Events.DESTROY, this.destroy, this);
  }

  play(
    sprite: Phaser.GameObjects.Sprite,
    x: number,
    y: number,
    dx: number,
    dy: number,
  ): void {
    const now = this.scene.time.now;
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (slot.started > Number.NEGATIVE_INFINITY) continue;
      slot.capture(sprite, x, y, dx, dy, now);
      return;
    }
    const key = `ink-dissolve:${this.scene.sys.settings.key}:${this.slots.length}`;
    const texture = this.scene.textures.createCanvas(
      key,
      sprite.frame.realWidth,
      sprite.frame.realHeight,
    );
    if (!texture) throw new Error(`Could not register ${key}`);
    const slot = new DissolveSlot(this.scene, texture);
    this.slots.push(slot);
    slot.capture(sprite, x, y, dx, dy, now);
  }

  update(): void {
    const now = this.scene.time.now;
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (slot.started > Number.NEGATIVE_INFINITY) slot.update(now);
    }
  }

  private destroy(): void {
    this.scene.events.off(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
    this.scene.events.off(Phaser.Scenes.Events.DESTROY, this.destroy, this);
    for (const slot of this.slots) slot.destroy();
    this.slots.length = 0;
  }
}
