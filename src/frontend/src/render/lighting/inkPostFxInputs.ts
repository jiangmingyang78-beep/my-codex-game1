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
  }
}
