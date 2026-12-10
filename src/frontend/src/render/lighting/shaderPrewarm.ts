type ShaderContext = WebGLRenderingContext;
type ParallelCompile = { COMPLETION_STATUS_KHR: number };
export type ShaderSource = readonly [vertex: string, fragment: string];

export function linkUnverified(
  gl: ShaderContext,
  [vertex, fragment]: ShaderSource,
) {
  const program = gl.createProgram();
  if (!program) return null;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) {
      gl.deleteProgram(program);
      return null;
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  return program;
}

const programs = new WeakMap<ShaderContext, Map<string, WebGLProgram>>();
const key = ([vertex, fragment]: ShaderSource) => `${vertex}\0${fragment}`;
const GL_USE_PROGRAM = "useProgram" as const;

export function warmedShader(gl: ShaderContext, source: ShaderSource) {
  return programs.get(gl)?.get(key(source));
}

export function rememberShader(
  gl: ShaderContext,
  source: ShaderSource,
  program: WebGLProgram,
) {
  let current = programs.get(gl);
  if (!current) {
    current = new Map();
    programs.set(gl, current);
  }
  current.set(key(source), program);
}

export function disposeWarmedShaders(gl: ShaderContext) {
  for (const program of programs.get(gl)?.values() ?? [])
    gl.deleteProgram(program);
  programs.delete(gl);
}

export function parallelShaderCompile(gl: ShaderContext) {
  return gl.getExtension(
    "KHR_parallel_shader_compile",
  ) as ParallelCompile | null;
}

/** Submit a real draw to an independent 1px target. The renderer rebinds its pipeline afterward. */
export function drawWarmPixel(gl: ShaderContext, program: WebGLProgram) {
  const target = gl.createFramebuffer();
  const color = gl.createTexture();
  const input = gl.createTexture();
  const mesh = gl.createBuffer();
  if (!target || !color || !input || !mesh) {
    gl.deleteFramebuffer(target);
    gl.deleteTexture(color);
    gl.deleteTexture(input);
    gl.deleteBuffer(mesh);
    return false;
  }

  const previousFramebuffer = gl.getParameter(gl.FRAMEBUFFER_BINDING);
  const previousProgram = gl.getParameter(gl.CURRENT_PROGRAM);
  const previousBuffer = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
  const viewport = gl.getParameter(gl.VIEWPORT) as Int32Array;
  const activeTexture = gl.getParameter(gl.ACTIVE_TEXTURE);
  const scissor = gl.isEnabled(gl.SCISSOR_TEST);
  const units = gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) as number;
  const textures: (WebGLTexture | null)[] = [];
  for (let unit = 0; unit < units; unit++) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    textures.push(gl.getParameter(gl.TEXTURE_BINDING_2D));
    gl.bindTexture(gl.TEXTURE_2D, input);
  }

  const encodePixel = (pixels: Uint8Array | null) => {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      pixels,
    );
  };
  encodePixel(new Uint8Array([128, 128, 128, 255]));
  gl.bindTexture(gl.TEXTURE_2D, color);
  encodePixel(null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, target);
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,
    gl.TEXTURE_2D,
    color,
    0,
  );
  gl.bindTexture(gl.TEXTURE_2D, input);

  const undoAttributes: (() => void)[] = [];
  const projection = gl.getUniformLocation(program, "uProjectionMatrix");
  const previousProjection = projection
    ? (gl.getUniform(program, projection) as Float32Array)
    : null;
  const complete =
    gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  if (complete) {
    gl.viewport(0, 0, 1, 1);
    gl.disable(gl.SCISSOR_TEST);
    gl[GL_USE_PROGRAM](program);
    if (projection)
      gl.uniformMatrix4fv(
        projection,
        false,
        [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
      );
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 0, 0, 3, -1, 2, 0, -1, 3, 0, 2]),
      gl.STATIC_DRAW,
    );
    const count = gl.getProgramParameter(
      program,
      gl.ACTIVE_ATTRIBUTES,
    ) as number;
    for (let i = 0; i < count; i++) {
      const name = gl.getActiveAttrib(program, i)?.name;
      if (!name) continue;
      const slot = gl.getAttribLocation(program, name);
      const active = gl.getVertexAttrib(slot, gl.VERTEX_ATTRIB_ARRAY_ENABLED);
      const bound = gl.getVertexAttrib(
        slot,
        gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING,
      );
      const size = gl.getVertexAttrib(slot, gl.VERTEX_ATTRIB_ARRAY_SIZE);
      const type = gl.getVertexAttrib(slot, gl.VERTEX_ATTRIB_ARRAY_TYPE);
      const normalized = gl.getVertexAttrib(
        slot,
        gl.VERTEX_ATTRIB_ARRAY_NORMALIZED,
      );
      const stride = gl.getVertexAttrib(slot, gl.VERTEX_ATTRIB_ARRAY_STRIDE);
      const offset = gl.getVertexAttribOffset(
        slot,
        gl.VERTEX_ATTRIB_ARRAY_POINTER,
      );
      undoAttributes.push(() => {
        if (bound) {
          gl.bindBuffer(gl.ARRAY_BUFFER, bound);
          gl.vertexAttribPointer(slot, size, type, normalized, stride, offset);
        }
        if (active) gl.enableVertexAttribArray(slot);
        else gl.disableVertexAttribArray(slot);
      });
      if (/pos|coord|uv/i.test(name)) {
        gl.enableVertexAttribArray(slot);
        gl.vertexAttribPointer(
          slot,
          2,
          gl.FLOAT,
          false,
          16,
          /pos/i.test(name) ? 0 : 8,
        );
      } else gl.disableVertexAttribArray(slot);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (projection && previousProjection)
      gl.uniformMatrix4fv(projection, false, previousProjection);
  }

  for (const undo of undoAttributes) undo();
  for (let unit = 0; unit < textures.length; unit++) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, textures[unit]);
  }
  gl.activeTexture(activeTexture);
  gl.bindFramebuffer(gl.FRAMEBUFFER, previousFramebuffer);
  gl.bindBuffer(gl.ARRAY_BUFFER, previousBuffer);
  gl[GL_USE_PROGRAM](previousProgram);
  gl.viewport(viewport[0], viewport[1], viewport[2], viewport[3]);
  if (scissor) gl.enable(gl.SCISSOR_TEST);
  gl.deleteFramebuffer(target);
  gl.deleteTexture(color);
  gl.deleteTexture(input);
  gl.deleteBuffer(mesh);
  return complete;
}
