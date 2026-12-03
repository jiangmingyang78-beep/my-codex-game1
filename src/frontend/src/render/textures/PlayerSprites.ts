import art from "../../data/survivalSprites.json";
import { Surface } from "./PixelDrawPrimitives";
import { type Sprite, cached, finish, stamp } from "./SpritePaint";
type Face = "up" | "down" | "left" | "right";
const cache = cached<Sprite>(256);
export function playerSprite(
  face: Face,
  pose: "idle" | "walk" | "use",
  frame: number,
  armor: string,
  hit = false,
) {
  const f = frame % (pose === "walk" ? 4 : pose === "use" ? 3 : 2);
  const side = face === "left" ? -1 : 1;
  const lift = pose === "use" ? [1, -1, 0][f] : [0, 1, 0, -1][f];
  return cache([face, pose, f, armor, hit].join("/"), () => {
    const s = new Surface(32);
    s.shadow(16, 28, 9);
    const step = pose === "walk" ? [0, 2, 0, -2][f] : 0;
    s.bevel(10, 23 + step, 5, 4, "wood");
    s.bevel(18, 23 - step, 5, 4, "wood");
    const pattern =
      art.heroPatterns[
        face === "up" ? "back" : face === "down" ? "front" : "side"
      ];
    stamp(
      s,
      pattern,
      armor === "mail" ? "metal" : armor === "leather" ? "wood" : "grass",
      3,
      1 + lift,
      2,
      side < 0,
    );
    return finish(s, hit);
  });
}
