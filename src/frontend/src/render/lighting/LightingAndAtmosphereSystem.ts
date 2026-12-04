import Phaser from "phaser";
export interface Lamp {
  x: number;
  y: number;
  radius: number;
  color: readonly number[];
  id: string;
}
export class LightingAndAtmosphereSystem {
  private game?: Phaser.Game;
  private scene?: Phaser.Scene;
  private texture?: Phaser.Textures.CanvasTexture;
  private pool: Phaser.GameObjects.Light[] = [];
  private readonly tints: number[] = [];
  private ambientRGB?: number;
  private host = document.createElement("div");
  private lost = false;
  constructor(
    private diffuse: HTMLCanvasElement,
    normal: HTMLCanvasElement,
  ) {
    if (new URLSearchParams(location.search).get("renderer") === "canvas") {
      this.lost = true;
      return;
    }
    this.host.hidden = true;
    document.body.append(this.host);
    const owner = this;
    class LightingScene extends Phaser.Scene {
      create() {
        this.lights.enable();
        const t = this.textures.addCanvas("survival-world", diffuse);
        if (!t) return;
        t.setDataSource(normal);
        t.setFilter(Phaser.Textures.FilterMode.NEAREST);
        t.dataSource[0].setFilter(Phaser.Textures.FilterMode.NEAREST);
        this.add.image(0, 0, t.key).setOrigin(0).setPipeline("Light2D");
        owner.texture = t;
        owner.scene = this;
        for (let i = 0; i < this.lights.maxLights; i++)
          owner.pool.push(this.lights.addLight(-9999, -9999, 1, 0xffffff, 0));
        this.game.loop.sleep();
      }
    }
    try {
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl", {
        alpha: true,
        antialias: false,
        premultipliedAlpha: true,
        stencil: true,
      });
      if (!gl) {
        this.host.remove();
        this.lost = true;
        return;
      }
      canvas.addEventListener("webglcontextlost", this.onLoss);
      const game = new Phaser.Game({
        canvas,
        type: Phaser.WEBGL,
        parent: this.host,
        width: diffuse.width,
        height: diffuse.height,
        banner: false,
        audio: { noAudio: true },
        input: { keyboard: false, mouse: false, touch: false, gamepad: false },
        render: {
          pixelArt: true,
          roundPixels: true,
          antialias: false,
          maxLights: 8,
        },
        scene: LightingScene,
      });
      this.game = game;
    } catch {
      this.lost = true;
      this.host.remove();
    }
  }
  private onLoss = () => {
    this.lost = true;
  };
  get ready() {
    return !!this.texture && !this.lost;
  }
  render(
    ctx: CanvasRenderingContext2D,
    ambient: number,
    lamps: readonly Lamp[],
    cx: number,
    cy: number,
    time: number,
    reduce = false,
    glow = 1,
    uploadTextures = true,
  ) {
    const { game, scene, texture } = this;
    if (!this.ready || !scene || !game || !texture) return false;
    try {
      if (this.ambientRGB !== ambient) {
        scene.lights.setAmbientColor(ambient);
        this.ambientRGB = ambient;
      }
      let used = 0;
      for (let i = 0; i < lamps.length && used < this.pool.length; i++) {
        const a = lamps[i];
        const x = a.x - cx;
        const y = a.y - cy;
        const r = a.radius;
        if (
          x + r < 0 ||
          y + r < 0 ||
          x - r > this.diffuse.width ||
          y - r > this.diffuse.height
        )
          continue;
        const pulse = reduce
          ? 0
          : Math.sin(time * 5.3 + x * 0.013) * 0.035 +
            Math.sin(time * 8.7 + y * 0.017) * 0.018;
        const light = this.pool[used];
        if (!light.visible) light.setVisible(true);
        if (light.x !== x || light.y !== y) light.setPosition(x, y);
        const radius = r * (1 + pulse);
        if (light.radius !== radius) light.setRadius(radius);
        const intensity = glow * (1 + pulse);
        if (light.intensity !== intensity) light.setIntensity(intensity);
        const tint = (a.color[0] << 16) | (a.color[1] << 8) | a.color[2];
        if (this.tints[used] !== tint) {
          light.setColor(tint);
          this.tints[used] = tint;
        }
        used++;
      }
      for (let i = used; i < this.pool.length; i++) {
        const light = this.pool[i];
        if (light.visible) light.setVisible(false);
      }
      if (uploadTextures) {
        texture.refresh();
        texture.dataSource[0].update();
      }
      game.step(time * 1000, 16);
      ctx.drawImage(game.canvas, 0, 0);
      return true;
    } catch (error) {
      console.warn("Survival Light2D unavailable", error);
      this.lost = true;
      return false;
    }
  }
  destroy() {
    this.lost = true;
    if (this.game) {
      this.game.canvas?.removeEventListener("webglcontextlost", this.onLoss);
      this.game.destroy(true);
      this.game.loop.wake();
    }
    this.host.remove();
  }
}
