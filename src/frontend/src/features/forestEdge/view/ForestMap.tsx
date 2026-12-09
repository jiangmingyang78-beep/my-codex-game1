import Phaser from "phaser";
import { useEffect, useRef } from "react";
import { height, width } from "../sim/state";
import { makePainter } from "./mapPainter";
import { tileSize } from "./pixelArt";
import type { ForestSession } from "./session";

const mapWidth = width * tileSize;
const mapHeight = height * tileSize;

export function ForestMap({ session }: { session: ForestSession }) {
  const parent = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const game = new Phaser.Game({
      type: Phaser.CANVAS,
      parent: parent.current!,
      width: mapWidth,
      height: mapHeight,
      pixelArt: true,
      banner: false,
      input: { keyboard: false, gamepad: false },
      audio: { noAudio: true },
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      fps: { target: 30, limit: 30 },
      scene: {
        create(this: Phaser.Scene) {
          const texture = this.textures.createCanvas(
            "forest-edge",
            mapWidth,
            mapHeight,
          )!;
          const paint = makePainter(texture.getCanvas());
          const image = this.add.image(0, 0, texture).setOrigin(0);
          image
            .setInteractive()
            .on("pointerup", (pointer: Phaser.Input.Pointer) => {
              if (pointer.getDistance() > tileSize / 2) return;
              session.go({
                x: Math.floor(pointer.x / tileSize),
                y: Math.floor(pointer.y / tileSize),
              });
            });
          let previous: ReturnType<ForestSession["getSnapshot"]> | undefined;
          let previousFrame = -1;
          const draw = (now: number) => {
            const snapshot = session.getSnapshot();
            const frame = motion.matches ? 0 : Math.floor(now / 125);
            if (previous === snapshot && previousFrame === frame) return;
            paint(snapshot.state, snapshot.target, frame / 8);
            previous = snapshot;
            previousFrame = frame;
          };
          draw(0);
          this.events.on(Phaser.Scenes.Events.UPDATE, draw);
        },
      },
    });
    return () => {
      game.destroy(true);
    };
  }, [session]);

  return <div className="forest-map" ref={parent} aria-hidden="true" />;
}
