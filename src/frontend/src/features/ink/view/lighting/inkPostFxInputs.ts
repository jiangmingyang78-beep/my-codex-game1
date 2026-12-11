import type Phaser from "phaser";

export interface InkPostFxUniforms {
  stage: number;
  prevStage: number;
  originU: number;
  originV: number;
  waveRadius: number;
  revert: boolean;
  sealU: number;
  sealV: number;
  sealRadius: number;
  invertFlash: number;
  chromaSplit: number;
  brushDryness: number;
  lowQuality: boolean;
  worldX: number;
  worldY: number;
  worldWidth: number;
  worldHeight: number;
  impactFlash?: number;
  eclipseOriginX?: number;
  eclipseOriginY?: number;
  eclipseProgress?: number;
  heroVelX?: number;
  heroVelY?: number;
  heroSpeed?: number;
  riftIntensity?: number;
  timeSec?: number;
  letterbox?: number;
  lineBoil?: number;
  fluidStrength?: number;
  fluidCurlFallback?: boolean;
  radianceStrength?: number;
  polarityInvert?: boolean;
  radOriginX?: number;
  radOriginY?: number;
  radWorldW?: number;
  radWorldH?: number;
  radPxScale?: number;
  beatId?: number;
  beatProgress?: number;
  beatStrength?: number;
}

/** World-space inputs are projected by the camera at draw time. */
export class InkPostFxInputs {
  stage = 0;
  prevStage = 0;
  waveRadius = 2;
  revert = false;
  originX = 0;
  originY = 0;
  sealX = 0;
  sealY = 0;
  sealRadius = 0;
  invertFlash = 0;
  chromaSplit = 0;
  brushDryness = 0;
  lowQuality = false;
  impactFlash = 0;
  eclipseOriginX = 0;
  eclipseOriginY = 0;
  eclipseProgress = 1;
  heroVelX = 0;
  heroVelY = 0;
  heroSpeed = 0;
  riftIntensity = 0;
  timeSec = 0;
  letterbox = 0;
  lineBoil = 0;
  fluidStrength = 0;
  fluidCurlFallback = false;
  radianceStrength = 0;
  polarityInvert = false;
  radOriginX = 0;
  radOriginY = 0;
  radWorldW = 1;
  radWorldH = 1;
  radPxScale = 256;
  beatId = 0;
  beatProgress = 0;
  beatStrength = 0;
  paletteFrom = -1;
  paletteTo = -1;
  paletteBlend = 1;
  shatterDecay = 1;
  shatterStrength = 0;
  shatterX = 0;
  shatterY = 0;
  shatterSeed = 0;
  shatterOffset = 3;
  shatterDetail = true;
  miracleVermilion = 0;
  rayStrength = 0;
  raySteps = 0;
  rayX = 0;
  rayY = 0;
  rayFromSky = true;

  get needsCinematicShader(): boolean {
    return (
      this.waveRadius < 2 ||
      (this.eclipseProgress > 0.001 && this.eclipseProgress < 1) ||
      this.shatterStrength > 0.001 ||
      (this.rayStrength > 0.001 && this.raySteps > 0) ||
      (this.beatId > 0.5 && this.beatId < 2.5 && this.beatStrength > 0.001) ||
      this.impactFlash > 0.001 ||
      this.invertFlash > 0.001 ||
      this.invertFlash < 0 ||
      this.chromaSplit > 0.001
    );
  }

  private readonly legacy: InkPostFxUniforms = {
    stage: 0,
    prevStage: 0,
    originU: 0.5,
    originV: 0.5,
    waveRadius: 2,
    revert: false,
    sealU: 0.5,
    sealV: 0.5,
    sealRadius: 0,
    invertFlash: 0,
    chromaSplit: 0,
    brushDryness: 0,
    lowQuality: false,
    worldX: 0,
    worldY: 0,
    worldWidth: 1,
    worldHeight: 1,
    impactFlash: 0,
    eclipseOriginX: 0,
    eclipseOriginY: 0,
    eclipseProgress: 1,
    heroVelX: 0,
    heroVelY: 0,
    heroSpeed: 0,
    riftIntensity: 0,
    timeSec: 0,
    letterbox: 0,
    lineBoil: 0,
    fluidStrength: 0,
    fluidCurlFallback: false,
    radianceStrength: 0,
    polarityInvert: false,
    radOriginX: 0,
    radOriginY: 0,
    radWorldW: 1,
    radWorldH: 1,
    radPxScale: 256,
    beatId: 0,
    beatProgress: 0,
    beatStrength: 0,
  };

  sync(next: Partial<InkPostFxUniforms>): void {
    const u = Object.assign(this.legacy, next);
    this.stage = u.stage;
    this.prevStage = u.prevStage;
    this.waveRadius = u.waveRadius;
    this.revert = u.revert;
    this.originX = u.worldX + u.originU * u.worldWidth;
    this.originY = u.worldY + (1 - u.originV) * u.worldHeight;
    this.sealX = u.worldX + u.sealU * u.worldWidth;
    this.sealY = u.worldY + (1 - u.sealV) * u.worldHeight;
    this.sealRadius = u.sealRadius * u.worldHeight;
    this.invertFlash = u.invertFlash;
    this.chromaSplit = u.chromaSplit;
    this.brushDryness = u.brushDryness;
    this.lowQuality = u.lowQuality;
    this.impactFlash = u.impactFlash ?? 0;
    this.eclipseOriginX = u.eclipseOriginX ?? this.originX;
    this.eclipseOriginY = u.eclipseOriginY ?? this.originY;
    this.eclipseProgress = u.eclipseProgress ?? 1;
    this.heroVelX = u.heroVelX ?? 0;
    this.heroVelY = u.heroVelY ?? 0;
    this.heroSpeed = u.heroSpeed ?? 0;
    this.riftIntensity = u.riftIntensity ?? 0;
    this.timeSec = u.timeSec ?? 0;
    this.letterbox = u.letterbox ?? 0;
    this.lineBoil = u.lineBoil ?? 0;
    this.fluidStrength = u.fluidStrength ?? 0;
    this.fluidCurlFallback = u.fluidCurlFallback ?? false;
    this.radianceStrength = u.radianceStrength ?? 0;
    this.polarityInvert = u.polarityInvert ?? false;
    this.radOriginX = u.radOriginX ?? 0;
    this.radOriginY = u.radOriginY ?? 0;
    this.radWorldW = u.radWorldW ?? 1;
    this.radWorldH = u.radWorldH ?? 1;
    this.radPxScale = u.radPxScale ?? 256;
    this.beatId = u.beatId ?? 0;
    this.beatProgress = u.beatProgress ?? 0;
    this.beatStrength = u.beatStrength ?? 0;
  }
}

/** Project S4 anchors through the same rounded camera transform as the wave and seal. */
export function writeInkMiracleUniforms(
  pipe: Phaser.Renderer.WebGL.Pipelines.PostFXPipeline,
  u: InkPostFxInputs,
  x: number,
  y: number,
  zx: number,
  zy: number,
  width: number,
  height: number,
): void {
  pipe.set4f(
    "uInkParams0",
    u.paletteFrom,
    u.paletteTo,
    u.paletteBlend,
    u.shatterStrength > 0.001 ? u.shatterDecay : 1,
  );
  pipe.set4f(
    "uShatter",
    u.shatterStrength,
    u.shatterSeed,
    u.shatterOffset,
    +u.shatterDetail,
  );
  if (u.shatterStrength > 0.001) {
    pipe.set2f(
      "uShatterOrigin",
      (u.shatterX * zx + x) / width,
      1 - (u.shatterY * zy + y) / height,
    );
  }
  pipe.set4f(
    "uMiracleRays",
    u.rayStrength,
    u.raySteps,
    u.miracleVermilion,
    +!u.rayFromSky,
  );
  if (u.rayStrength > 0.001) {
    const rx = (u.rayX * zx + x) / width;
    const ry = 1 - (u.rayY * zy + y) / height;
    pipe.set2f(
      "uRayOrigin",
      u.rayFromSky ? Math.max(0.13, Math.min(0.87, rx)) : rx,
      u.rayFromSky ? 1.08 : ry,
    );
  }
}
