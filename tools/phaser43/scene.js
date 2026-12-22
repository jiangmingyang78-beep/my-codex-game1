// One isolated port of LightingAndAtmosphereSystem.LightingScene.
// The same generated diffuse, normal and lamp inputs drive both versions.
const width = 256, height = 144;
function surface(fill) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  fill(c.getContext("2d"));
  return c;
}

function follow(scene, hz, rounded) {
  const cam = scene.cameras.main;
  const target = {x: width / 2, y: height / 2};
  cam.stopFollow().setScroll(0, 0).startFollow(target, rounded, 0.2, 0.2);
  target.x += 100;
  const out = [];
  for (let i = 1; i <= hz / 2; i++) {
    cam.update(i * 1000 / hz, 1000 / hz);
    cam.preRender();
    if (i === hz / 10 || i === hz / 2) out.push(+cam.scrollX.toFixed(4));
  }
  cam.stopFollow().setScroll(0, 0);
  return out;
}

// Control only: the shipping client selects Arcade and strips Matter.
function resting(scene, P) {
  const {world, add} = scene.matter;
  const resolver = P.Physics.Matter.Matter.Resolver;
  add.rectangle(120, 135, 240, 10, {isStatic: true});
  const ball = add.circle(50, 18, 8, {restitution: 0.9, frictionAir: 0.01});
  const crates = [108, 87, 66].map(y => add.rectangle(160, y, 20, 20));
  let bounces = 0, peak = 0;
  for (let i = 0; i < 600; i++) {
    const before = ball.velocity.y;
    world.step(1000 / 60);
    if (before > 0 && ball.velocity.y < -0.1) bounces++;
    if (i >= 540) peak = Math.max(peak, ...crates.map(b => b.speed));
  }
  return [resolver._restingThresh, resolver._restingThreshTangent, bounces,
    +peak.toFixed(6), +crates[2].position.y.toFixed(4)];
}

export function run(P, report) {
  const v4 = P.VERSION === "4.3.0";
  if (!v4 && P.VERSION !== "3.90.0") throw Error(P.VERSION);
  const result = {version: P.VERSION, samples: [], submits: 0};
  class LightingScene extends P.Scene {
    create() {
      result.matter = resting(this, P);
      result.camera = [false, true].map(r => [60, 120].map(h => follow(this, h, r)));
      const gl = this.game.renderer.gl;
      result.renderer = gl.getParameter(gl.RENDERER);
      const diffuse = surface(c => {
        c.fillStyle = "#9a8864";
        c.fillRect(0, 0, width, height);
        c.fillStyle = "#403225";
        for (let x = 0; x < width; x += 32) c.fillRect(x, 0, 2, height);
      });
      const normal = surface(c => {
        c.fillStyle = "#8080ff";
        c.fillRect(0, 0, width, height);
        c.fillStyle = "#e680cb";
        c.fillRect(0, 0, width, height / 2);
      });
      const tex = this.textures.addCanvas("survival-world", diffuse);
      tex.setDataSource(normal);
      tex.setFilter(P.Textures.FilterMode.NEAREST);
      this.lights.enable().setAmbientColor(0x303030);
      const lamp = this.lights.addLight(56, 72, 150, 0xffe0ab, 1);
      const tile = this.add.image(0, 0, tex.key).setOrigin(0);
      if (v4) {
        class SurvivalQuad extends P.Renderer.WebGL.RenderNodes.SubmitterQuad {
          run(context, obj, parent, index, texturer, transformer) {
            result.submits++;
            super.run(context, obj, parent, index, texturer, transformer,
              undefined, obj.texture.dataSource[0], 0);
          }
        }
        const node = new SurvivalQuad(this.game.renderer.renderNodes, {name: "SurvivalQuad"});
        tile.setLighting(true).setRenderNodeRole("Submitter", node);
      } else tile.setPipeline("Light2D");

      const times = [];
      const updateLamp = (t, reduce) => {
        const pulse = reduce ? 0 :
          Math.sin(t * 5.3 + 56 * 0.013) * 0.035 + Math.sin(t * 8.7 + 72 * 0.017) * 0.018;
        lamp.setRadius(150 * (1 + pulse)).setIntensity(1 + pulse);
      };
      let frame = 0, start;
      this.game.events.on("prerender", () => {
        start = performance.now();
        updateLamp(frame / 60, frame >= 135);
        tex.refresh();
        tex.dataSource[0].update();
      });
      const capture = () => {
        const pixels = new Uint8Array(width * height * 4);
        gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        const values = [];
        for (const y of [48, 96]) for (const x of [56, 200]) {
          let sum = 0;
          for (let j = -4; j < 4; j++) for (let i = -4; i < 4; i++)
            sum += pixels[((height - 1 - y - j) * width + x + i) * 4];
          values.push(+(sum / 64).toFixed(2));
        }
        const offset = ((height - 1 - 96) * width + 56) * 4;
        values.push(...pixels.slice(offset, offset + 3));
        result.samples.push(values);
      };
      this.game.events.on("postrender", () => {
        gl.finish();
        frame++;
        if (frame > 20 && frame <= 140) times.push(performance.now() - start);
        if (frame === 137) capture();
        if (frame === 140) {
          capture();
          lamp.setPosition(200, 72);
        }
        if (frame === 143) {
          capture();
          if (v4) {
            this.textures.addCanvas("fog", surface(c => {
              c.fillStyle = "white";
              c.fillRect(0, 0, width / 2, height);
              c.globalAlpha = 0.25;
              c.fillRect(width / 2, 0, width / 2, height);
            }));
            tile.enableFilters();
            tile.filters.internal.addMask("fog");
          }
        }
        if (frame === 146 && v4) {
          capture();
          tile.filters.external.addColorMatrix().colorMatrix.grayscale(1);
        }
        if (frame === 149) {
          if (v4) capture();
          result.glError = gl.getError();
          times.sort((a,b) => a-b);
          result.ms = [times[59], times[113]];
          result.n = times.length;
          const [still, left, right, mask, gray] = result.samples;
          result.pass = result.glError === 0 && result.n === 120 &&
            still.every((v,i) => v === left[i]) && left[2] > left[3] &&
            right[3] > right[2] && left[0] !== left[2] &&
            (!v4 || (result.submits >= 140 && mask[3] < right[3] / 2 &&
              mask[2] === right[2] && mask[4] !== mask[6] &&
              gray[4] === gray[5] && gray[5] === gray[6]));
          report(result);
          this.game.loop.sleep();
        }
      });
    }
  }
  new P.Game({ type: P.WEBGL, width, height, scene: LightingScene,
    physics: {default: "matter", matter: {autoUpdate: false, gravity: {x: 0, y: 1}}},
    banner: false, backgroundColor: "#000000", audio: {noAudio: true},
    render: {pixelArt: true, roundPixels: true, antialias: false, maxLights: 8} });
}
