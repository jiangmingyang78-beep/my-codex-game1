let driver: string | null | undefined;

export function webglDriver(): string | null {
  if (driver !== undefined) return driver;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    const debug = gl?.getExtension("WEBGL_debug_renderer_info");
    driver = gl
      ? String(gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER))
      : null;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    driver = null;
  }
  return driver;
}

/** Keep the same default lighting on desktop, including QA running with SwiftShader. */
export function touchSoftwareRenderer(): boolean {
  if (!matchMedia("(pointer: coarse)").matches) return false;
  const device = webglDriver();
  return (
    device === null ||
    /swiftshader|llvmpipe|angle software|softpipe/i.test(device)
  );
}
