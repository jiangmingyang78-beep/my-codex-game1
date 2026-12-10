export class SurvivalPostFX {
  private readonly seeds = Float32Array.from(
    { length: 64 },
    (_, i) => ((i * 2654435761) >>> 0) / 4294967296,
  );
  draw(
    ctx: CanvasRenderingContext2D,
    time: number,
    rain: boolean,
    cold: number,
    sanity: number,
    reduced: boolean,
  ) {
    const w = ctx.canvas.width;
    const h = ctx.canvas.height;
    ctx.save();
    if (rain) {
      ctx.fillStyle = cold > 0.5 ? "#d0dce2" : "#8cb7c5";
      ctx.globalAlpha = 0.65;
      for (let i = 0; i < this.seeds.length; i++) {
        const y = (this.seeds[i] * h + time * (cold > 0.5 ? 16 : 95)) % h;
        const x = (i * 61 + Math.floor(y * 0.17)) % w;
        ctx.fillRect(x, Math.floor(y), 1, cold > 0.5 ? 1 : 3);
        if (y > h - 8) ctx.fillRect(x - 1, Math.floor(y), 4, 1);
      }
    }
    const tier = sanity < 15 ? 3 : sanity < 30 ? 2 : sanity < 60 ? 1 : 0;
    if (tier >= 2 && !reduced) {
      const shift = Math.round(
        Math.sin(time * 4.7) * (tier === 3 ? 1.4 : 0.65),
      );
      if (shift) {
        ctx.drawImage(ctx.canvas, 0, 0, w, 6, shift, 0, w, 6);
        ctx.drawImage(ctx.canvas, 0, h - 6, w, 6, -shift, h - 6, w, 6);
      }
    }
    if (cold || tier) {
      for (let j = 0; j < 12; j += reduced ? 3 : 1) {
        ctx.strokeStyle = tier ? "#412d53" : "#bfdee3";
        ctx.globalAlpha =
          (1 - j / 12) *
          Math.max(cold * 0.3, tier * 0.1) *
          (reduced ? 1 : 0.84 + 0.16 * Math.sin(time * 2));
        ctx.strokeRect(j + 0.5, j + 0.5, w - 2 * j - 1, h - 2 * j - 1);
        if (cold)
          for (let k = 0; k < 4; k++) {
            const x = k % 2 ? w - j - 2 : j;
            const y = k < 2 ? j : h - j - 2;
            ctx.fillStyle = "#d6ece7";
            ctx.fillRect(x, y, 2, 1);
          }
      }
      if (tier >= 2 && !reduced) {
        ctx.globalAlpha = 0.17;
        ctx.fillStyle = tier === 3 ? "#a85c74" : "#7971ac";
        ctx.fillRect(Math.round(Math.sin(time * 7)), 0, 2, h);
      }
    }
    ctx.restore();
  }
}
