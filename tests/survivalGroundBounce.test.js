import assert from "node:assert/strict";
import test from "node:test";

const documentBefore = Object.getOwnPropertyDescriptor(globalThis, "document");
Object.defineProperty(globalThis, "document", {
  configurable: true,
  value: {
    createElement: () => ({
      toDataURL: () => "data:image/png;base64,",
      getContext: () => ({
        fillRect() {},
        putImageData() {},
        getImageData: (_x, _y, width, height) => ({
          data: new Uint8ClampedArray(width * height * 4),
        }),
      }),
    }),
  },
});
let bounceArc;
try {
  ({ bounceArc } = await import("@/survival/rendererGroundItems.js"));
} finally {
  if (documentBefore)
    Object.defineProperty(globalThis, "document", documentBefore);
  else Reflect.deleteProperty(globalThis, "document");
}

function original(t, v0, g, restitution) {
  let time = t;
  let v = v0;
  for (let n = 0; n < 4; n++) {
    const flight = (2 * v) / g;
    if (time < flight)
      return { z: v * time - 0.5 * g * time * time, since: -1 };
    time -= flight;
    v *= restitution;
    if (time < 0.07 && n < 3) return { z: 0, since: time };
  }
  return { z: 0, since: -1 };
}

test("loose-item bounce keeps exact heights and cushioning at flight boundaries", () => {
  const speeds = [88, 94, 100, 106, 112];
  for (const speed of speeds) {
    for (const [g, damping] of [[560, 0.42], [440, 0.6]]) {
      const firstLanding = (2 * speed) / g;
      const boundary = [0, -0, firstLanding, firstLanding + 0.07];
      for (let frame = 0; frame < 240; frame++) boundary.push(frame / 180);
      for (const time of boundary)
        assert.deepEqual(
          bounceArc(time, speed, g, damping),
          original(time, speed, g, damping),
        );
    }
  }
  const publicResult = bounceArc(0.1, 88);
  assert.notEqual(publicResult, bounceArc(0.1, 88));
  bounceArc(10, 120);
  assert.deepEqual(publicResult, original(0.1, 88, 560, 0.42));
});
