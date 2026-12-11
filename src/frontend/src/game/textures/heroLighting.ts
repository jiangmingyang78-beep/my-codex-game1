import Phaser from "phaser";
import { light2DEnabled } from "./registerTextures";

const PIPELINE = "Light2D";
const configured = new WeakSet<Phaser.Renderer.WebGL.Pipelines.LightPipeline>();
const litHeroes = new WeakSet<Phaser.GameObjects.Sprite>();
const mirroredNormals = new WeakMap<
  Phaser.Textures.Texture,
  Phaser.Textures.TextureSource
>();

/** Use the same lights and shader for terrain and heroes, including mirrored normals. */
export function registerHeroLighting(scene: Phaser.Scene): void {
  if (!light2DEnabled(scene)) return;
  const renderer = scene.game.renderer;
  if (!("pipelines" in renderer)) return;
  const pipeline = renderer.pipelines.get(PIPELINE);
  if (
    !(pipeline instanceof Phaser.Renderer.WebGL.Pipelines.LightPipeline) ||
    configured.has(pipeline)
  )
    return;
  const normalMap = pipeline.getNormalMap.bind(pipeline);
  pipeline.getNormalMap = (object) => {
    if (
      object instanceof Phaser.GameObjects.Sprite &&
      object.flipX &&
      litHeroes.has(object)
    ) {
      const mirror = mirroredNormals.get(object.texture);
      if (mirror?.glTexture) return mirror.glTexture;
    }
    return normalMap(object);
  };
  configured.add(pipeline);
}

export function setHeroLighting(hero: Phaser.GameObjects.Sprite): void {
  const { texture } = hero;
  const diffuse = texture.source[0];
  const normal = texture.dataSource[0]?.source;
  if (
    !(normal instanceof HTMLImageElement) ||
    normal.naturalWidth !== diffuse.width ||
    normal.naturalHeight !== diffuse.height
  ) {
    litHeroes.delete(hero);
    hero.resetPipeline();
    return;
  }

  if (!mirroredNormals.has(texture)) {
    const canvas = document.createElement("canvas");
    canvas.width = diffuse.width;
    canvas.height = diffuse.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas 2D is unavailable for hero normals.");
    context.drawImage(normal, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    for (let p = 0; p < pixels.data.length; p += 4) {
      if (pixels.data[p + 3]) pixels.data[p] = 255 - pixels.data[p];
    }
    context.putImageData(pixels, 0, 0);
    // Give Phaser ownership of the extra upload, including context recovery and disposal.
    const index = texture.dataSource.length;
    texture.setDataSource(canvas);
    texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    mirroredNormals.set(texture, texture.dataSource[index]);
  }
  litHeroes.add(hero);
  hero.setPipeline(PIPELINE);
}
