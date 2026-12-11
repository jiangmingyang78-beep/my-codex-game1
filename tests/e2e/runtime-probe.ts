/** Test-only instrumentation; FPS counts frames that actually issue canvas draws. */
export function installRuntimeProbe() {
  let stamp = 0;
  let lastDraw = -1;
  const probe = {
    canvas: null as HTMLCanvasElement | null,
    frames: 0,
    intervals: [] as number[],
    audio: [] as AudioContext[],
    gl: null as WebGLRenderingContext | null,
    reset() { probe.frames = 0; probe.intervals.length = 0; lastDraw = -1; },
  };
  Object.assign(window, { runtimeProbe: probe });
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (callback) => raf((time) => {
    stamp = time;
    callback(time);
  });
  const draw = (canvas: HTMLCanvasElement) => {
    if (canvas === probe.canvas && stamp !== lastDraw) {
      if (lastDraw >= 0) probe.intervals.push(stamp - lastDraw);
      lastDraw = stamp;
      probe.frames++;
    }
  };
  const fillRect = CanvasRenderingContext2D.prototype.fillRect;
  CanvasRenderingContext2D.prototype.fillRect = function (...args) {
    draw(this.canvas);
    return fillRect.apply(this, args);
  };
  for (const prototype of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype]) {
    const clear = prototype.clear;
    prototype.clear = function (mask: number) {
      if (this.canvas === probe.canvas) probe.gl = this;
      draw(this.canvas as HTMLCanvasElement);
      return clear.call(this, mask);
    };
  }
  window.AudioContext = new Proxy(window.AudioContext, {
    construct(target, args) {
      const context = Reflect.construct(target, args) as AudioContext;
      probe.audio.push(context);
      return context;
    },
  });
}

declare global {
  interface Window {
    runtimeProbe: {
      canvas: HTMLCanvasElement | null;
      frames: number;
      intervals: number[];
      audio: AudioContext[];
      gl: WebGLRenderingContext | null;
      reset: () => void;
    };
  }
}
