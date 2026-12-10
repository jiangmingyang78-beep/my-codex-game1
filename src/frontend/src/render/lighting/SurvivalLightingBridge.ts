import type {
  Lamp,
  LightingAndAtmosphereSystem,
} from "./LightingAndAtmosphereSystem";
import { normalSurface } from "./NormalSurface";
import { SurvivalPostFX } from "./SurvivalPostFX";
import { touchSoftwareRenderer } from "./softwareRenderer";

const passes = new WeakMap<
  CanvasRenderingContext2D,
  ReturnType<typeof create>
>();

export function beginWorld(ctx: CanvasRenderingContext2D) {
  let pass = passes.get(ctx);
  if (!pass) {
    pass = create(ctx);
    passes.set(ctx, pass);
  }
  pass.begin();
}

export function currentPass(ctx: CanvasRenderingContext2D) {
  return passes.get(ctx);
}

function create(ctx: CanvasRenderingContext2D) {
  const renderer = new URLSearchParams(location.search).get("renderer");
  const lightweight =
    renderer === "canvas" || (renderer !== "webgl" && touchSoftwareRenderer());
  const capture = lightweight ? undefined : normalSurface(ctx);
  const postFX = new SurvivalPostFX();
  let webgl: LightingAndAtmosphereSystem | undefined;
  let disposed = false;
  let count = 0;
  const minerals: Lamp[] = Array.from({ length: 8 }, () => ({
    x: 0,
    y: 0,
    radius: 36,
    id: "crystal",
    color: [104, 198, 238],
  }));
  const visibleLamps: Lamp[] = [];

  if (capture) {
    void import("./LightingAndAtmosphereSystem")
      .then(({ LightingAndAtmosphereSystem }) => {
        if (!disposed)
          webgl = new LightingAndAtmosphereSystem(ctx.canvas, capture.canvas);
      })
      .catch((error: unknown) => {
        console.warn("Survival Light2D unavailable.", error);
      });
  }

  function release(event: PageTransitionEvent) {
    if (event.persisted) return;
    disposed = true;
    capture?.end();
    webgl?.destroy();
    passes.delete(ctx);
    window.removeEventListener("pagehide", release);
  }
  window.addEventListener("pagehide", release);

  return {
    get active() {
      return webgl?.ready === true;
    },
    begin() {
      const backend = this.active ? "Light2D" : "lightGrid";
      if (ctx.canvas.dataset.lighting !== backend) {
        ctx.canvas.dataset.lighting = backend;
      }
      count = 0;
      if (this.active) capture?.begin();
    },
    ore(x: number, y: number) {
      if (this.active && count < minerals.length) {
        const lamp = minerals[count++];
        lamp.x = x;
        lamp.y = y;
      }
    },
    light(
      lamps: readonly Lamp[],
      camera: { x: number; y: number },
      time: number,
      ambient: readonly number[],
      glow: number,
      reduced: boolean,
    ) {
      capture?.end();
      if (!this.active) return false;
      visibleLamps.length = 0;
      if (count) {
        for (const lamp of lamps) visibleLamps.push(lamp);
        for (let i = 0; i < count; i++) visibleLamps.push(minerals[i]);
      }
      return (
        webgl?.render(
          ctx,
          (ambient[0] << 16) | (ambient[1] << 8) | ambient[2],
          count ? visibleLamps : lamps,
          camera.x,
          camera.y,
          time,
          reduced,
          glow,
        ) ?? false
      );
    },
    post(time: number, cold: number, sanity: number, reduced: boolean) {
      // The existing weather renderer owns rain and snow on the game canvas.
      postFX.draw(ctx, time, false, cold, sanity, reduced || lightweight);
    },
  };
}
