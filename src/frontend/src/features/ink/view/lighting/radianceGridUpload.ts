/** WebGL 1 takes tightly packed rows. These work buffers survive every repaint. */
export class RadianceGridUpload {
  private readonly previous: Uint8Array;
  private readonly patch: Uint8Array;
  private initial = true;

  constructor(private readonly size: number) {
    this.previous = new Uint8Array(size * size * 4);
    this.patch = new Uint8Array(this.previous.length);
  }

  reset(): void {
    this.initial = true;
  }

  write(
    gl: WebGLRenderingContext,
    texture: WebGLTexture,
    data: Uint8Array,
  ): void {
    const { size, previous, patch } = this;
    let left = size;
    let top = size;
    let right = 0;
    let bottom = 0;

    if (this.initial) {
      left = top = 0;
      right = bottom = size;
      this.initial = false;
    } else {
      for (let y = 0, i = 0; y < size; y++) {
        for (let x = 0; x < size; x++, i += 4) {
          if (
            data[i] === previous[i] &&
            data[i + 1] === previous[i + 1] &&
            data[i + 2] === previous[i + 2] &&
            data[i + 3] === previous[i + 3]
          )
            continue;
          if (x < left) left = x;
          if (x >= right) right = x + 1;
          if (y < top) top = y;
          bottom = y + 1;
        }
      }
    }
    if (left >= right || top >= bottom) return;

    const width = right - left;
    const height = bottom - top;
    let pixels = data;
    if (width === size && height === size) previous.set(data);
    else {
      for (let y = top, to = 0; y < bottom; y++) {
        let from = (y * size + left) * 4;
        const end = from + width * 4;
        for (; from < end; from++) {
          const value = data[from];
          previous[from] = value;
          patch[to++] = value;
        }
      }
      pixels = patch;
    }

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texSubImage2D(
      gl.TEXTURE_2D,
      0,
      left,
      top,
      width,
      height,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      pixels,
    );
  }
}
