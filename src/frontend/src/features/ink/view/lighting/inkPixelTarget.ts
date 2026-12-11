import type Phaser from "phaser";

export const INK_COPY_FRAG_SHADER = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uMainSampler;
varying vec2 outTexCoord;
void main() {
  gl_FragColor = texture2D(uMainSampler, outTexCoord);
}
`;

type Pipeline = Phaser.Renderer.WebGL.Pipelines.PostFXPipeline;

function precedingBoundary(origin: number, step: number): number {
  return origin - Math.ceil(origin / step) * step;
}

export class InkPixelTarget {
  private texture: WebGLTexture | null = null;
  private framebuffer: WebGLFramebuffer | null = null;
  private width = 0;
  private height = 0;
  private columns = 1;
  private rows = 1;
  private screenScaleX = 1;
  private screenScaleY = 1;
  private startX = 0;
  private startY = 0;

  private resize(
    gl: WebGLRenderingContext,
    width: number,
    height: number,
  ): void {
    // A partial block at the viewport edge can need one extra texel.
    const cols = Math.ceil(width / 2) + 1;
    const rows = Math.ceil(height / 2) + 1;
    if (this.framebuffer && this.width === cols && this.height === rows) return;
    this.destroy(gl);
    const texture = gl.createTexture();
    const framebuffer = gl.createFramebuffer();
    if (!texture || !framebuffer) {
      gl.deleteTexture(texture);
      gl.deleteFramebuffer(framebuffer);
      throw new Error("Unable to allocate the ink pixel target");
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      cols,
      rows,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      null,
    );
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      texture,
      0,
    );
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      gl.deleteFramebuffer(framebuffer);
      gl.deleteTexture(texture);
      throw new Error("Incomplete ink pixel target");
    }
    this.texture = texture;
    this.framebuffer = framebuffer;
    this.width = cols;
    this.height = rows;
  }

  project(
    pipe: Pipeline,
    width: number,
    height: number,
    x: number,
    y: number,
    zx: number,
    zy: number,
  ): void {
    const blockWidth = 2 * Math.max(1, zx);
    const blockHeight = 2 * Math.max(1, zy);
    const left = precedingBoundary(x, blockWidth);
    const bottom = precedingBoundary(height - y, blockHeight);
    this.columns = Math.ceil((width - left) / blockWidth);
    this.rows = Math.ceil((height - bottom) / blockHeight);
    this.screenScaleX = blockWidth / width;
    this.screenScaleY = blockHeight / height;
    this.startX = left / width;
    this.startY = bottom / height;
    // Sample the center of the top-left logical pixel in each block.
    pipe.set4f(
      "uInkRaster",
      this.columns * this.screenScaleX,
      this.rows * this.screenScaleY,
      this.startX - this.screenScaleX * 0.25,
      this.startY + this.screenScaleY * 0.25,
    );
  }

  bind(gl: WebGLRenderingContext, width: number, height: number): void {
    this.resize(gl, width, height);
    // The camera target stays on Phaser's framebuffer stack for the final pop.
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
    gl.viewport(0, 0, this.columns, this.rows);
  }

  present(pipe: Pipeline, copy: Phaser.Renderer.WebGL.WebGLShader): void {
    const sx = 1 / (this.screenScaleX * this.width);
    const sy = 1 / (this.screenScaleY * this.height);
    pipe.set4f(
      "uInkRaster",
      sx,
      sy,
      -this.startX * sx,
      -this.startY * sy,
      copy,
    );
    copy.bind(true);
    const { gl } = pipe;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  contextLost(): void {
    this.texture = null;
    this.framebuffer = null;
  }

  destroy(gl: WebGLRenderingContext): void {
    gl.deleteFramebuffer(this.framebuffer);
    gl.deleteTexture(this.texture);
    this.contextLost();
  }
}
