import { vertex, evolve, scene, coast } from "./shaders.js";
import { W, H, world } from "./field.js";

export function renderer(canvas, art, forceByte = false) {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false });
  if (!gl) throw Error("WebGL 2 is unavailable. Check browser hardware acceleration.");
  gl.disable(gl.DITHER);
  const F = gl.FRAMEBUFFER;
  const T = gl.TEXTURE_2D;
  let draws = 0;
  function texture(w, h, data = null, half = false, one = false) {
    const tex = gl.createTexture();
    gl.bindTexture(T, tex);
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(T, p, gl.NEAREST);
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(T, p, gl.CLAMP_TO_EDGE);
    gl.texImage2D(
      T,
      0,
      one ? gl.R8 : half ? gl.RGBA16F : gl.RGBA8,
      w,
      h,
      0,
      one ? gl.RED : gl.RGBA,
      half ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE,
      data,
    );
    return tex;
  }
  function destroy(target) {
    gl.deleteTexture(target.tex);
    gl.deleteFramebuffer(target.fb);
  }
  function target(half) {
    const tex = texture(W, H, null, half);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(F, fb);
    gl.framebufferTexture2D(F, gl.COLOR_ATTACHMENT0, T, tex, 0);
    if (gl.checkFramebufferStatus(F) !== gl.FRAMEBUFFER_COMPLETE) {
      destroy({ fb, tex });
      return null;
    }
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { fb, tex };
  }
  function program(fragment) {
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    const locations = new Map();
    function loc(key) {
      if (!locations.has(key)) locations.set(key, gl.getUniformLocation(program, key));
      return locations.get(key);
    }
    return (fb, inputs, ints, floats, vectors = {}) => {
      gl.bindFramebuffer(F, fb);
      gl.useProgram(program);
      let unit = 0;
      for (const [key, tex] of Object.entries(inputs)) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(T, tex);
        gl.uniform1i(loc(key), unit++);
      }
      for (const [key, n] of Object.entries(ints)) gl.uniform1i(loc(key), Number(n));
      for (const [key, n] of Object.entries(floats)) gl.uniform1f(loc(key), n);
      for (const [key, v] of Object.entries(vectors)) {
        if (v.length === 2) gl.uniform2fv(loc(key), v);
        else gl.uniform3fv(loc(key), v);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      draws++;
    };
  }
  const ground = texture(world, H, art.land);
  const leaves = texture(world, H, art.crown);
  const light = texture(world, H);
  const ramp = texture(5, 11);
  const tracks = texture(W, H, null, false, true);
  const image = target(false);
  if (!image) throw Error("RGBA8 framebuffer unavailable");
  const step = program(evolve);
  const draw = program(art.meadow ?? scene);
  const finish = program(coast);
  const debug = gl.getExtension("WEBGL_debug_renderer_info");
  const device = gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  let canFloat = !forceByte && !!gl.getExtension("EXT_color_buffer_float") && !!gl.HALF_FLOAT;
  let ring = [];
  let oldPan = 0;
  let half;
  function allocate(want) {
    for (const target of ring) destroy(target);
    half = want && canFloat;
    ring = [target(half), target(half)];
    if (ring.some((x) => !x)) {
      ring = ring.filter(Boolean);
      if (!half) throw Error("No renderable ring format");
      canFloat = false;
      allocate(false);
    }
  }
  function upload(tex, w, h, data, format = gl.RGBA) {
    gl.bindTexture(T, tex);
    gl.texSubImage2D(T, 0, 0, 0, w, h, format, gl.UNSIGNED_BYTE, data);
  }
  return {
    device,
    error: () => gl.getError(),
    frame(s) {
      draws = 0;
      const { pan, t, dt, foot, ice, people } = s;
      if (!ring.length || half !== (!s.byte && canFloat) || s.reset) allocate(!s.byte);
      if (s.palette) upload(ramp, 5, 11, s.palette);
      if (s.lights) upload(light, world, H, s.lights);
      upload(tracks, W, H, s.tracks, gl.RED);
      if (s.memory && (dt > 0 || pan !== oldPan || s.impulse)) {
        step(
          ring[1].fb,
          { history: ring[0].tex },
          { pan, oldPan, truncate8: !half, impulse: s.impulse, frozen: ice },
          { dt },
          { foot },
        );
        ring.reverse();
        oldPan = pan;
      }
      if (art.meadow) {
        draw(null, { history: ring[0].tex, atlas: ground, meadow: leaves },
          { facing: s.facing, pose: s.pose }, { t }, { foot });
        return { draws, format: half ? "RGBA16F" : "RGBA8" };
      }
      const common = { history: ring[0].tex, ramp };
      const base = { pan, lens: s.lens, memory: s.memory };
      draw(
        image.fb,
        { ...common, ground, leaves, light },
        {
          ...base,
          memory: s.memory && s.channel !== 2,
          num: s.num,
          cover: s.cover,
          mode: s.mode,
          bands: s.bands,
          soft: s.soft,
          lit: s.lit,
        },
        { t },
        { "people[0]": people },
      );
      finish(
        null,
        { ...common, image: image.tex, tracks },
        {
          ...base,
          memory: s.memory && s.channel !== 1,
          shore: s.shore,
          reflectOn: s.reflect,
          ice,
          snow: s.snow,
          grade: s.grade,
        },
        { t, sunset: s.sunset },
        { foot },
      );
      return { draws, format: half ? "RGBA16F" : "RGBA8" };
    },
    sample(x, y) {
      gl.bindFramebuffer(F, ring[0].fb);
      const data = half ? new Float32Array(4) : new Uint8Array(4);
      gl.readPixels(x % W, y, 1, 1, gl.RGBA, half ? gl.FLOAT : gl.UNSIGNED_BYTE, data);
      gl.bindFramebuffer(F, null);
      return data[0] / (half ? 1 : 255);
    },
  };
}
