import { normals } from "../textures/NormalMapBaker";

const pairs = new WeakMap<CanvasImageSource, CanvasImageSource>();
export function associate(
  diffuse: CanvasImageSource,
  normal: CanvasImageSource,
) {
  pairs.set(diffuse, normal);
}

export function normalImage(image: CanvasImageSource, solid = false) {
  const paired = pairs.get(image);
  if (paired) return paired;
  if (
    !(image instanceof HTMLCanvasElement || image instanceof HTMLImageElement)
  )
    return;
  const width =
    image instanceof HTMLCanvasElement ? image.width : image.naturalWidth;
  const height =
    image instanceof HTMLCanvasElement ? image.height : image.naturalHeight;
  if (!width || !height) return;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const painter = canvas.getContext("2d")!;
  painter.drawImage(image, 0, 0);
  if (width <= 64 && height <= 64 && image instanceof HTMLCanvasElement) {
    const pixels = painter.getImageData(0, 0, width, height);
    painter.putImageData(normals(pixels, solid), 0, 0);
  } else {
    painter.globalCompositeOperation = "source-in";
    painter.fillStyle = "#8080ff";
    painter.fillRect(0, 0, width, height);
  }
  associate(image, canvas);
  return canvas;
}

export function normalSurface(ctx: CanvasRenderingContext2D) {
  const canvas = document.createElement("canvas");
  canvas.width = ctx.canvas.width;
  canvas.height = ctx.canvas.height;
  const n = canvas.getContext("2d")!;
  n.imageSmoothingEnabled = false;
  let activeDraw = ctx.drawImage;
  let activeFill = ctx.fillRect;
  let transformDirty = true;
  const transforms = (
    [
      "translate",
      "scale",
      "rotate",
      "transform",
      "setTransform",
      "resetTransform",
      "restore",
    ] as const
  ).map((name) => ({
    name,
    original: ctx[name],
    tracked: new Proxy(ctx[name], {
      apply(target, source, args) {
        transformDirty = true;
        return Reflect.apply(target, source, args);
      },
    }),
  }));
  function syncPaint() {
    if (transformDirty) {
      n.setTransform(ctx.getTransform());
      transformDirty = false;
    }
    n.globalAlpha = ctx.globalAlpha;
  }
  const paintRect = (x: number, y: number, w: number, h: number) => {
    activeFill.call(ctx, x, y, w, h);
    syncPaint();
    n.fillRect(x, y, w, h);
  };

  let capture = false;
  const paintImage = ((
    image: CanvasImageSource,
    a: number,
    b: number,
    c?: number,
    d?: number,
    e?: number,
    f?: number,
    g?: number,
    h?: number,
  ) => {
    const normal = normalImage(image);
    if (normal) {
      syncPaint();
      if (h !== undefined) n.drawImage(normal, a, b, c!, d!, e!, f!, g!, h);
      else if (d !== undefined) n.drawImage(normal, a, b, c!, d);
      else n.drawImage(normal, a, b);
    }
    if (h !== undefined)
      activeDraw.call(ctx, image, a, b, c!, d!, e!, f!, g!, h);
    else if (d !== undefined)
      (
        activeDraw as (
          this: CanvasRenderingContext2D,
          i: CanvasImageSource,
          x: number,
          y: number,
          w: number,
          h: number,
        ) => void
      ).call(ctx, image, a, b, c!, d);
    else
      (
        activeDraw as (
          this: CanvasRenderingContext2D,
          i: CanvasImageSource,
          x: number,
          y: number,
        ) => void
      ).call(ctx, image, a, b);
  }) as typeof ctx.drawImage;
  return {
    canvas,
    begin() {
      if (!capture) {
        activeDraw = ctx.drawImage;
        activeFill = ctx.fillRect;
      }
      ctx.drawImage = paintImage;
      ctx.fillRect = paintRect;
      for (const method of transforms)
        Reflect.set(ctx, method.name, method.tracked);
      capture = true;
      transformDirty = true;
      n.resetTransform();
      n.globalAlpha = 1;
      n.fillStyle = "#8080ff";
      n.fillRect(0, 0, canvas.width, canvas.height);
    },
    end() {
      if (!capture) return;
      ctx.drawImage = activeDraw;
      ctx.fillRect = activeFill;
      for (const method of transforms)
        Reflect.set(ctx, method.name, method.original);
      capture = false;
    },
  };
}
