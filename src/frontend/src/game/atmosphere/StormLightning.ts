import { getPlayerFeedback } from "@/core/playerFeedback";
import type { DayPhase } from "@/core/types";
import type Phaser from "phaser";
import { AtmosphereAudio } from "../audio/atmosphereAudio";
import { RENDER_DEPTH } from "../renderDepth";

const FLASH_SEC = 0.16;
type Point = readonly [x: number, y: number];

function pixelOffsets(points: readonly Point[], side: number): Point[] {
  const offsets: Point[] = [];
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1];
    const [endX, endY] = points[i];
    const dx = endX - x;
    const dy = endY - y;
    const steps = Math.max(Math.abs(dx), Math.abs(dy));
    for (let step = 0; step <= steps; step++) {
      offsets.push([
        Math.round(side * (x + (step * dx) / steps)),
        Math.round(y + (step * dy) / steps),
      ]);
    }
  }
  return offsets;
}

const MAIN: readonly Point[] = [
  [0, 0],
  [-9, 9],
  [1, 16],
  [-12, 27],
];
const FORK: readonly Point[] = [
  [1, 16],
  [8, 22],
  [4, 30],
];
const bolt = (side: number) => ({
  main: pixelOffsets(MAIN, side),
  fork: pixelOffsets(FORK, side),
});
const LEFT_BOLT = bolt(-1);
const RIGHT_BOLT = bolt(1);

function drawPixelPath(
  graphics: Phaser.GameObjects.Graphics,
  offsets: readonly Point[],
  startX: number,
  thickness: number,
): void {
  for (const [x, y] of offsets)
    graphics.fillRect(startX + x, y, thickness, thickness);
}

export class StormLightning {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly camera: Phaser.Cameras.Scene2D.Camera;
  private nextStrike = Number.POSITIVE_INFINITY;
  private struckAt = Number.NEGATIVE_INFINITY;
  private side = 1;
  private mutedBolt: { side: number; startX: number } | undefined;

  constructor(
    scene: Phaser.Scene,
    private readonly reducedMotion: boolean,
    private readonly onStrike = AtmosphereAudio.thunder,
  ) {
    this.camera = scene.cameras.main;
    this.graphics = scene.add
      .graphics()
      .setScrollFactor(0)
      .setDepth(RENDER_DEPTH.stormLightning)
      .setVisible(false);
  }

  sync(
    playing: boolean,
    elapsed: number,
    phase: DayPhase,
    weather: string,
  ): void {
    if (weather !== "blizzard" || phase !== "night") {
      this.nextStrike = Number.POSITIVE_INFINITY;
      this.struckAt = Number.NEGATIVE_INFINITY;
    } else if (playing) {
      if (this.nextStrike === Number.POSITIVE_INFINITY)
        this.nextStrike = elapsed + 5 + Math.random() * 4;
      if (elapsed >= this.nextStrike) {
        this.side *= -1;
        this.struckAt = elapsed;
        this.nextStrike = elapsed + 14 + Math.random() * 8;
        this.onStrike();
      }
    }

    const age = elapsed - this.struckAt;
    const visible = playing && age >= 0 && age < FLASH_SEC;
    if (this.graphics.visible !== visible) this.graphics.setVisible(visible);
    if (!visible) return;

    const { camera, graphics } = this;
    const width = camera.width / camera.zoomX;
    const height = camera.height / camera.zoomY;
    const startX = Math.round(width * (this.side < 0 ? 0.18 : 0.77));
    const { main, fork } = this.side < 0 ? LEFT_BOLT : RIGHT_BOLT;
    const muted = this.reducedMotion || !getPlayerFeedback().heroFlashes;
    const opacity = muted ? 0.29 : 1 - age / FLASH_SEC;
    graphics.setPosition(
      Math.round((camera.width - width) / 2),
      Math.round((camera.height - height) / 2),
    );
    // The dim bolt has fixed opacity. Reuse its local geometry, even if the camera moved.
    if (
      muted &&
      this.mutedBolt?.startX === startX &&
      this.mutedBolt.side === this.side
    )
      return;
    this.mutedBolt = muted ? { side: this.side, startX } : undefined;
    graphics.clear();
    if (!muted) {
      graphics.fillStyle(0x6c9ecd, opacity * 0.28);
      drawPixelPath(graphics, main, startX, 4);
      drawPixelPath(graphics, fork, startX, 3);
    }
    graphics.fillStyle(muted ? 0x80a4c6 : 0xdcefff, opacity * 0.82);
    drawPixelPath(graphics, main, startX, 1);
    drawPixelPath(graphics, fork, startX, 1);
  }

  destroy(): void {
    this.graphics.destroy();
  }
}
