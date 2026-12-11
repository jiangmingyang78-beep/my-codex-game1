import type { RunState, Systems } from "@/core/types";
import { INK_GESTURE } from "@/features/ink/sim/inkAbilityConfig";
import type { InkWorldState } from "@/features/ink/sim/inkPolarity";
import Phaser from "phaser";
import { RENDER_DEPTH } from "../../../../game/renderDepth";
import { drawInkBrushSweep } from "./inkBrushSweep";
import { InkRiftHints } from "./inkRiftHints";

/** Retains Phaser geometry independently of per-frame opacity and transforms. */
export class InkOverlay {
  private readonly rifts: InkRiftHints;
  private sealRadius = 0;
  private brushWidth = 0;
  private brushHeight = 0;
  private readonly mainCamera: Phaser.Cameras.Scene2D.Camera;
  private readonly overlayCam: Phaser.Cameras.Scene2D.Camera;
  private readonly brushOverlay: Phaser.GameObjects.Graphics;
  private readonly sealGraphic: Phaser.GameObjects.Graphics;
  private readonly spellGraphic: Phaser.GameObjects.Graphics;
  private spellRadius = 0;
  private readonly scarGraphic: Phaser.GameObjects.Graphics;
  private readonly drawnScars = new Set<string>();
  private readonly screenText = new Set<
    Phaser.GameObjects.Text | Phaser.GameObjects.BitmapText
  >();
  private readonly routeWorldObject = (
    object: Phaser.GameObjects.GameObject,
  ) => {
    if (
      "gl" in this.scene.game.renderer &&
      (object instanceof Phaser.GameObjects.Text ||
        object instanceof Phaser.GameObjects.BitmapText)
    ) {
      this.screenText.add(object);
      this.mainCamera.ignore(object);
    } else this.overlayCam.ignore(object);
  };
  private readonly removeWorldObject = (
    object: Phaser.GameObjects.GameObject,
  ) => {
    if (
      (object instanceof Phaser.GameObjects.Text ||
        object instanceof Phaser.GameObjects.BitmapText) &&
      this.screenText.delete(object)
    )
      object.cameraFilter &= ~this.mainCamera.id;
  };

  private hasScreenText(): boolean {
    for (const text of this.screenText) if (text.visible) return true;
    return false;
  }
  private readonly alignOverlay = (
    cam: Phaser.Cameras.Scene2D.Camera,
  ): void => {
    if (!this.overlayCam.visible) return;
    if (
      this.overlayCam.scrollX !== cam.scrollX ||
      this.overlayCam.scrollY !== cam.scrollY
    )
      this.overlayCam.setScroll(cam.scrollX, cam.scrollY);
    if (this.overlayCam.zoom !== cam.zoom) this.overlayCam.setZoom(cam.zoom);
    if (
      this.overlayCam.width !== cam.width ||
      this.overlayCam.height !== cam.height
    )
      this.overlayCam.setSize(cam.width, cam.height);
  };

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly reducedMotion: boolean,
  ) {
    const { width, height } = scene.scale;
    this.mainCamera = scene.cameras.main;
    this.overlayCam = scene.cameras.add(
      0,
      0,
      width,
      height,
      false,
      "inkOverlay",
    );
    this.overlayCam.setBackgroundColor("rgba(0,0,0,0)");
    this.overlayCam.setRoundPixels(true);
    this.mainCamera.on(
      Phaser.Cameras.Scene2D.Events.PRE_RENDER,
      this.alignOverlay,
    );

    this.scarGraphic = scene.add
      .graphics()
      .setDepth(RENDER_DEPTH.footprints + 0.05);
    this.sealGraphic = scene.add
      .graphics()
      .setDepth(RENDER_DEPTH.torchStancePulse + 0.1);
    this.spellGraphic = scene.add
      .graphics()
      .setDepth(RENDER_DEPTH.torchStancePulse + 0.1);
    this.brushOverlay = scene.add
      .graphics()
      .setScrollFactor(0)
      .setDepth(RENDER_DEPTH.toast - 5);

    const riftGraphic = scene.add
      .graphics()
      .setDepth(RENDER_DEPTH.torchStancePulse + 0.1);
    this.rifts = new InkRiftHints(riftGraphic);
    for (const object of scene.children.list) {
      if (
        object !== this.sealGraphic &&
        object !== this.spellGraphic &&
        object !== this.brushOverlay &&
        object !== riftGraphic
      )
        this.routeWorldObject(object);
    }
    this.mainCamera.ignore([
      this.sealGraphic,
      this.spellGraphic,
      this.brushOverlay,
      riftGraphic,
    ]);

    scene.events.on(Phaser.Scenes.Events.ADDED_TO_SCENE, this.routeWorldObject);
    scene.events.on(
      Phaser.Scenes.Events.REMOVED_FROM_SCENE,
      this.removeWorldObject,
    );
  }

  update(
    state: RunState,
    sys: Systems,
    ink: InkWorldState,
    timeSec: number,
    brushActive: boolean,
  ): number {
    const seal = ink.seal;
    const radius = seal?.active
      ? (seal.radiusTiles +
          (ink.sealBoostSec ? INK_GESTURE.sealBonusTiles : 0)) *
        sys.world.tileSize
      : 0;
    const spell = ink.spellSeal;
    const stampRadius = (spell?.radiusTiles ?? 0) * sys.world.tileSize;
    if (stampRadius !== this.spellRadius) {
      this.spellRadius = stampRadius;
      this.spellGraphic.clear();
      if (stampRadius)
        this.spellGraphic
          .lineStyle(1, 0xd82820, 0.56)
          .strokeCircle(0, 0, stampRadius)
          .strokeRect(-4, -4, 8, 8);
    }
    if (spell)
      this.spellGraphic
        .setPosition(spell.x, spell.y)
        .setAlpha(Math.min(1, spell.remaining));
    if (radius !== this.sealRadius) {
      this.sealRadius = radius;
      this.sealGraphic.clear();
      if (radius)
        this.sealGraphic
          .lineStyle(1.5, 0xd82820, 1)
          .strokeCircle(0, 0, radius)
          .lineStyle(1, 0xd82820, 1)
          .strokeRect(-4, -4, 8, 8);
    }
    if (radius && seal)
      this.sealGraphic
        .setPosition(seal.x, seal.y)
        .setAlpha(
          this.reducedMotion ? 0.72 : 0.72 + Math.sin(timeSec * 3.2) * 0.18,
        );
    const stageFour = ink.stage === 4;
    const hints = this.rifts.update(
      state,
      sys,
      stageFour,
      stageFour && !this.reducedMotion
        ? 0.42 + 0.13 * Math.sin(timeSec * 2.6)
        : 0.43,
    );
    this.overlayCam.visible =
      !!(radius || stampRadius) ||
      hints ||
      this.hasScreenText() ||
      (brushActive && !this.reducedMotion);
    if (ink.scarMask.size > this.drawnScars.size) {
      for (const key of ink.scarMask) {
        if (this.drawnScars.has(key)) continue;
        const [tx, ty] = key.split(",").map(Number);
        this.addScar(key, tx, ty, sys.world.tileSize);
      }
    }

    return radius;
  }

  brush(progress: number): void {
    if (this.reducedMotion) return;
    const { width: w, height: h } = this.scene.scale;
    this.brushOverlay.setVisible(progress < 1);
    if (progress >= 1) return;
    if (w !== this.brushWidth || h !== this.brushHeight) {
      this.brushWidth = w;
      this.brushHeight = h;
      this.brushOverlay.clear();
      drawInkBrushSweep(this.brushOverlay, w, h);
    }
    this.brushOverlay
      .setX(w * (-0.3 + progress * 1.6))
      .setAlpha(Math.sin(progress * Math.PI));
  }

  drawScarTiles(tiles: { tx: number; ty: number }[], size: number): void {
    for (const { tx, ty } of tiles) {
      const key = `${tx},${ty}`;
      if (!this.drawnScars.has(key)) this.addScar(key, tx, ty, size);
    }
  }

  forEachRift(cb: (wx: number, wy: number, sign: number) => void): void {
    this.rifts.forEachActiveRift(cb);
  }

  private addScar(key: string, tx: number, ty: number, size: number): void {
    this.drawnScars.add(key);
    const x = tx * size;
    const y = ty * size;
    this.scarGraphic
      .lineStyle(1, 0xf0ead8, 0.78)
      .lineBetween(x + 1, y + 2, x + size - 2, y + 1)
      .lineBetween(x + 2, y + size - 1, x + size - 1, y + size - 3);
  }

  destroy(): void {
    this.scarGraphic.destroy();
    this.rifts.destroy();
    this.sealGraphic.destroy();
    this.spellGraphic.destroy();
    this.brushOverlay.destroy();
    this.scene.events.off(
      Phaser.Scenes.Events.ADDED_TO_SCENE,
      this.routeWorldObject,
    );
    this.scene.events.off(
      Phaser.Scenes.Events.REMOVED_FROM_SCENE,
      this.removeWorldObject,
    );
    for (const text of this.screenText)
      text.cameraFilter &= ~this.mainCamera.id;
    this.screenText.clear();
    this.mainCamera.off(
      Phaser.Cameras.Scene2D.Events.PRE_RENDER,
      this.alignOverlay,
    );
    this.scene.cameras.remove(this.overlayCam);
  }
}
