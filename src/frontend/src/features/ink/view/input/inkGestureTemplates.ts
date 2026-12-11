import type { InkGesture } from "@/core/inkGestureCommand";

type Coordinates = readonly (readonly [number, number])[];
const templates: { gesture: InkGesture; coordinates: Coordinates }[] = [];

function template(gesture: InkGesture, coordinates: Coordinates): void {
  templates.push({ gesture, coordinates });
}

for (let i = 0; i < 8; i++) {
  const angle = (i * Math.PI) / 4;
  template("slash", [
    [0, 0],
    [Math.cos(angle), Math.sin(angle)],
  ]);
}
for (const direction of [1, -1]) {
  for (const phase of [0, Math.PI / 4]) {
    template(
      "circle",
      Array.from({ length: 33 }, (_, i) => {
        const angle = phase + (direction * i * 2 * Math.PI) / 32;
        return [Math.cos(angle), Math.sin(angle)];
      }),
    );
  }
}
for (const sign of [1, -1]) {
  for (const depth of [0.95, 1.45, 2]) {
    template("seal", [
      [-1, 0],
      [0, depth * sign],
      [1, 0],
    ]);
  }
  template("seal", [
    [-1, 0],
    [0.7, 0],
    [0.7, sign],
    [0, sign * 0.65],
  ]);
  template("seal", [
    [1, 0],
    [-0.7, 0],
    [-0.7, sign],
    [0, sign * 0.65],
  ]);
  template("seal", [
    [-1, sign],
    [0, -sign],
    [1, sign],
    [-1, sign],
  ]);
  template("seal", [
    [-1, -sign],
    [1, 0],
    [-1, sign],
    [-1, -sign],
  ]);
}

export const inkGestureTemplates = templates;
