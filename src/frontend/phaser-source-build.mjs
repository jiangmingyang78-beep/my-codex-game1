import { createRequire } from "node:module";

export const phaserSource = createRequire(import.meta.url).resolve("phaser");
const spriteFragmentFile = /\/phaser\/src\/renderer\/webgl\/shaders\/(Multi|Mobile)-frag\.js$/;

function addEmissionTint(code) {
  // The ordinary batch uses ONE, ONE_MINUS_SRC_ALPHA. Preserve the source RGB
  // computed by the stock multiply tint and add it without attenuating the background.
  return replacePhaserCode(code, "'    gl_FragColor = color;',", `'    else if (outTintEffect == 3.0)',
    '    {',
    '        color.a = 0.0;',
    '    }',
    '    gl_FragColor = color;',`);
}

const pipelineFile = "/phaser/src/renderer/webgl/WebGLPipeline.js";

function replacePhaserCode(code, from, to) {
  if (code.split(from).length !== 2) {
    throw new Error("Phaser 3.90.0 source changed. Review its WebGL build patches.");
  }
  return code.replace(from, to);
}

function streamVertexBatches(source) {
  const newline = source.includes("\r\n") ? "\r\n" : "\n";
  let code = source.replaceAll("\r\n", "\n");

  // Keep Phaser's CPU staging buffer and all static VBOs at their original size.
  code = replacePhaserCode(
    code,
    "this.vertexBuffer = renderer.createVertexBuffer(data.byteLength, gl.DYNAMIC_DRAW);",
    `this.streamByteCapacity = 2 * data.byteLength;
            this.writeByteOffset = 0;
            this.vertexBuffer = renderer.createVertexBuffer(this.streamByteCapacity, gl.STREAM_DRAW);`,
  );

  // Phaser recreates the wrapper and its storage before calling restoreContext.
  code = replacePhaserCode(code, "var hasVertexBuffer = !!this.vertexBuffer;", `var hasVertexBuffer = !!this.vertexBuffer;

        if (this.streamByteCapacity)
        {
            this.writeByteOffset = 0;
            this.vertexCount = 0;
        }`);

  code = replacePhaserCode(
    code,
    "if (vertexCount === this.vertexCapacity)",
    `var firstVertex = 0;

                if (this.streamByteCapacity)
                {
                    var byteLength = vertexCount * vertexSize;
                    // A pipeline can switch shaders with different vertex strides.
                    firstVertex = Math.ceil(this.writeByteOffset / vertexSize);
                    var offset = firstVertex * vertexSize;

                    if (offset + byteLength > this.streamByteCapacity)
                    {
                        gl.bufferData(gl.ARRAY_BUFFER, this.streamByteCapacity, gl.STREAM_DRAW);
                        firstVertex = 0;
                        offset = 0;
                    }

                    gl.bufferSubData(gl.ARRAY_BUFFER, offset, this.bytes.subarray(0, byteLength));
                    this.writeByteOffset = offset + byteLength;
                }
                else if (vertexCount === this.vertexCapacity)`,
  );

  const draw = "gl.drawArrays(topology, entry.start, entry.count);";
  if (code.split(draw).length !== 3) {
    throw new Error("Phaser 3.90.0 WebGLPipeline batch draw sites changed.");
  }
  return code.replaceAll(draw, "gl.drawArrays(topology, firstVertex + entry.start, entry.count);")
    .replaceAll("\n", newline);
}

const featureFlags = {
  CANVAS_RENDERER: true,
  WEBGL_RENDERER: true,
  WEBGL_DEBUG: false,
  FEATURE_SOUND: true,
  PLUGIN_3D: false,
  PLUGIN_CAMERA3D: false,
  PLUGIN_FBINSTANT: false,
};

export function phaserSourceBuild() {
  return {
    name: "phaser-webgl-streaming-and-emission",
    transform(code, id) {
      const path = id.replaceAll("\\", "/");
      if (!path.includes("/phaser/src/")) return;
      // createGame uses Arcade exclusively. Phaser's CommonJS barrel would
      // otherwise pull Matter into every Adventure start, including transfers.
      if (path.endsWith("/phaser/src/physics/index.js")) {
        code = replacePhaserCode(code, "Matter: require('./matter-js')", "");
      }
      if (path.endsWith(pipelineFile)) code = streamVertexBatches(code);
      if (spriteFragmentFile.test(path)) code = addEmissionTint(code);
      return code.replace(
        /typeof (CANVAS_RENDERER|WEBGL_RENDERER|WEBGL_DEBUG|FEATURE_SOUND|PLUGIN_3D|PLUGIN_CAMERA3D|PLUGIN_FBINSTANT)\b/g,
        (_, flag) => String(featureFlags[flag]),
      );
    },
  };
}

export const productionChunks = {
  includeDependenciesRecursively: false,
  groups: [
    { name: "phaser-render", test: /[/\\]phaser[/\\]src[/\\](renderer|textures|cameras|display)[/\\]/, priority: 90 },
    { name: "phaser-objects", test: /[/\\]phaser[/\\]src[/\\](gameobjects|tilemaps|fx)[/\\]/, priority: 90 },
    { name: "phaser-core", test: /[/\\]phaser[/\\]src[/\\]/, priority: 80 },
    { name: "vendor", test: /[/\\]node_modules[/\\]/, priority: 70 },
    { name: "survival-audio", test: /[/\\]src[/\\]survival[/\\]audio\.js$/ },
  ],
};
