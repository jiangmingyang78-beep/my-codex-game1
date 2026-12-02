import { getPlayerFeedback } from "@/core/playerFeedback";
import type { DayPhase } from "@/core/types";
import type Phaser from "phaser";
import { playSfx } from "../audio/sfx";
import { RENDER_DEPTH } from "../renderDepth";

const FLASH_SEC = 0.16;
type Point = readonly [x: number, y: number];

function drawPixelPath(
  graphics: Phaser.GameObjects.Graphics,
  points: readonly Point[],
  thickness: number,
): void {
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1];
    const [endX, endY] = points[i];
    const dx = endX - x;
    const dy = endY - y;
    const steps = Math.max(Math.abs(dx), Math.abs(dy));
    for (let step = 0; step <= steps; step++) {
      graphics.fillRect(
        Math.round(x + (step * dx) / steps),
        Math.round(y + (step * dy) / steps),
        thickness,
        thickness,
      );
    }
  }
}

export class StormLightning {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly camera: Phaser.Cameras.Scene2D.Camera;
  private nextStrike = Number.POSITIVE_INFINITY;
  private struckAt = Number.NEGATIVE_INFINITY;
  private side = 1;

  constructor(
    scene: Phaser.Scene,
    private readonly reducedMotion: boolean,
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
        playSfx("distantThunder");
      }
    }

    const age = elapsed - this.struckAt;
    const visible = playing && age >= 0 && age < FLASH_SEC;
    this.graphics.setVisible(visible);
    if (!visible) return;

    const { camera, graphics } = this;
    const width = camera.width / camera.zoomX;
    const height = camera.height / camera.zoomY;
    const startX = Math.round(width * (this.side < 0 ? 0.18 : 0.77));
    const x = (offset: number) => startX + this.side * offset;
    const main = [
      [x(0), 0],
      [x(-9), 9],
      [x(1), 16],
      [x(-12), 27],
    ] as const;
    const fork = [
      [x(1), 16],
      [x(8), 22],
      [x(4), 30],
    ] as const;
    const muted = this.reducedMotion || !getPlayerFeedback().heroFlashes;
    const opacity = muted ? 0.29 : 1 - age / FLASH_SEC;
    graphics.setPosition(
      Math.round((camera.width - width) / 2),
      Math.round((camera.height - height) / 2),
    );
    graphics.clear();
    if (!muted) {
      graphics.fillStyle(0x6c9ecd, opacity * 0.28);
      drawPixelPath(graphics, main, 4);
      drawPixelPath(graphics, fork, 3);
    }
    graphics.fillStyle(muted ? 0x80a4c6 : 0xdcefff, opacity * 0.82);
    drawPixelPath(graphics, main, 1);
    drawPixelPath(graphics, fork, 1);
  }

  destroy(): void {
    this.graphics.destroy();
  }
}
