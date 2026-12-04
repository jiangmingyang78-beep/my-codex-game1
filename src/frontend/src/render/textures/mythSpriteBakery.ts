import { mythFacilities } from "./MythFacilitySprites";
import { mythIcons, paintMythIcon } from "./MythItemSprites";
import { mythTrees } from "./MythTreeSprites";
import { mythWeather } from "./MythWeatherSprites";
import { Surface } from "./PixelDrawPrimitives";
import { type Sprite, finish } from "./SpritePaint";

const frameCount = 4;
type Painter = (s: Surface, active: boolean, frame: number) => void;
type Size = (id: string) => number;

function framesFor(
  painters: Readonly<Record<string, Painter>>,
  sizeFor: Size,
  anchorY: (size: number) => number,
  variants: number,
) {
  const baked = new Map<string, Sprite[]>();
  return (id: string, active: boolean, frame: number) => {
    if (!Object.hasOwn(painters, id)) return;
    let frames = baked.get(id);
    if (!frames) {
      const size = sizeFor(id);
      frames = [];
      for (let state = 0; state < variants; state++) {
        for (let i = 0; i < frameCount; i++) {
          const surface = new Surface(size);
          painters[id](surface, state === 1, i);
          const pair = finish(surface);
          pair.anchorX = size / 2;
          pair.anchorY = anchorY(size);
          frames.push(pair);
        }
      }
      baked.set(id, frames);
    }
    return frames[(active ? frameCount : 0) + (frame % frameCount)];
  };
}

export const mythTreeFrame = framesFor(
  mythTrees,
  (id) => (id === "ashvattha_banyan" ? 40 : 32),
  (size) => size - 6,
  2,
);

export const mythFacilityFrame = framesFor(
  mythFacilities,
  () => 24,
  () => 17,
  2,
);

const weatherPainters = Object.fromEntries(
  Object.entries(mythWeather).map(([id, paint]) => [
    id,
    (surface: Surface, _active: boolean, frame: number) =>
      paint(surface, frame),
  ]),
);
const weatherFrame = framesFor(
  weatherPainters,
  () => 32,
  () => 16,
  1,
);

export function mythWeatherFrame(id: string, frame: number) {
  return weatherFrame(id, false, frame);
}

const icons = new Map<string, Sprite>();
export function mythItemFrame(id: string) {
  if (!Object.hasOwn(mythIcons, id)) return;
  let icon = icons.get(id);
  if (!icon) {
    const surface = new Surface(16);
    paintMythIcon(surface, mythIcons[id]);
    icon = finish(surface);
    // Existing loose items are positioned from the top-left of a twelve-pixel icon.
    icon.anchorX = 2;
    icon.anchorY = 2;
    icons.set(id, icon);
  }
  return icon;
}

export const mythItemIds = Object.keys(mythIcons);
