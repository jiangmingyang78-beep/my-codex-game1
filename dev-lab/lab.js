import { W, H, world, lights, Tracks, latched, protectedAt } from "./field.js";
import { landscape } from "./landscape.js";
import { palette } from "./palette.js";
import { renderer } from "./renderer.js";

if (!import.meta.env.DEV) throw Error("Development only");
const $ = (id) => document.getElementById(id);
const number = (id) => $(id).valueAsNumber;
const yes = (id) => $(id).checked;
const choice = (id) => $(id).selectedIndex;
const canvas = $("view");
const hud = $("hud").getContext("2d");
const art = landscape();
const field = lights();
const tracks = new Tracks();
const gpu = renderer(canvas, art, new URLSearchParams(location.search).has("noFloat"));
$("device").textContent = gpu.device;
const stamps = new Uint8Array(W * H);
const people = new Float32Array(12);
const hero = [170, 91];
const active = [false, false, false, false];
let t = 0;
let paused = false;
let impulse = 2;
let reset = true;
let last = 0;
let elapsed = 0;
let avg = 0;
let key = "";
let gradeKey = -1;
let solveMs = 0;
let probe = 0;
let stats;
const intervals = [];
function range(id, value) {
  if (value !== undefined) $(id).value = String(value);
  $(id).nextElementSibling.value = $(id).value;
}
for (const input of document.querySelectorAll("input[type=range]")) {
  range(input.id);
  input.oninput = () => {
    range(input.id);
    if (input.id === "time") $("cycle").checked = false;
    if (input.id === "pan") $("scroll").checked = false;
  };
}
$("pause").onclick = () => {
  paused = !paused;
  $("pause").textContent = paused ? "Resume" : "Pause";
};
$("reset").onclick = () => location.reload();
$("pulse").onclick = () => {
  impulse = 2;
};
$("feedback").onchange = () => {
  reset = true;
};
function move(e) {
  const r = canvas.getBoundingClientRect();
  hero[0] = Math.min(
    world - 1,
    Math.max(0, Math.floor(((e.clientX - r.left) * W) / r.width) + number("pan")),
  );
  hero[1] = Math.min(H - 2, Math.max(63, Math.floor(((e.clientY - r.top) * H) / r.height)));
  impulse = 1;
  tracks.step(...hero, t, yes("ice"));
}
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  move(e);
};
canvas.onpointermove = (e) => {
  if (canvas.hasPointerCapture(e.pointerId)) move(e);
};
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  $("device").textContent = "Context lost. Waiting for restoration.";
});
canvas.addEventListener("webglcontextrestored", () => location.reload());

function coverage(x, y) {
  let n = 0;
  for (let v = y - 14; v <= y; v++)
    for (let u = x - 4; u <= x + 4; u++) {
      if (u >= 0 && u < world && !protectedAt(v) && art.crown[4 * (v * world + u)]) n++;
    }
  return n / 135;
}
function actors(n) {
  const points = [
    hero,
    [137 + Math.round(26 * Math.sin(t)), 96],
    [205 + Math.round(23 * Math.cos(t)), 92],
    [269, 98],
  ];
  points.forEach(([x, y], i) => {
    active[i] = i < n && yes("cover") && latched(active[i], coverage(x, y));
    people.set([x, y, Number(active[i])], 3 * i);
  });
}
function seed() {
  for (let i = 0; i < 12; i++) tracks.step(250 + 5 * i, 90 + 3 * i + (i % 2) * 3, t, yes("ice"));
  for (let i = 0; i < 8; i++) tracks.step(271 + 5 * i, 132 + i * 3 + (i % 2) * 2, t, yes("ice"));
}
seed();
function render(dt) {
  t += dt;
  if (yes("scroll")) range("pan", Math.round(80 - 80 * Math.cos(t * 0.56)));
  if (yes("cycle")) range("time", Math.round(50 - 50 * Math.cos(t * 0.32)));
  const pan = number("pan");
  const num = number("actors");
  const ice = yes("ice");
  const grade = choice("grade");
  const sunset = number("time") / 100;
  actors(num);
  tracks.paint(t, pan, ice, stamps);
  const next = `${choice("solver")}:${number("count")}`;
  let lights = null;
  if (key !== next || yes("rebuild")) {
    const start = performance.now();
    probe = field.solve(choice("solver") === 0, number("count"));
    solveMs = performance.now() - start;
    lights = field.pixels;
    key = next;
  }
  const target = grade === 0 ? sunset : 0;
  const colors = target === gradeKey ? null : palette(target);
  gradeKey = target;
  const frame = gpu.frame({
    pan,
    t,
    dt,
    num,
    people,
    ice,
    lights,
    palette: colors,
    tracks: stamps,
    reset,
    impulse,
    memory: yes("feedback"),
    channel: choice("channel"),
    lens: yes("lens"),
    byte: choice("format") === 1,
    lit: yes("lit"),
    soft: choice("blend") === 0,
    bands: [3, 2, 0][choice("bands")],
    cover: yes("cover"),
    mode: choice("mode"),
    shore: yes("shore"),
    reflect: yes("reflect"),
    snow: yes("snow"),
    grade,
    sunset,
    foot: hero,
  });
  reset = false;
  impulse = 0;
  stats = {
    ...frame,
    probe,
    solveMs,
    t,
    pan,
    active: active.filter(Boolean).length,
    marks: tracks.marks.size,
  };
  return stats;
}
function display() {
  hud.clearRect(0, 0, 960, 48);
  hud.font = "bold 18px monospace";
  const labels = [
    manual ? "Fixed step" : `${avg.toFixed(1)} ms / frame`,
    `${stats.draws} GL draws`,
    stats.format,
    `${solveMs.toFixed(2)} ms solve`,
  ];
  labels.forEach((s, i) => {
    hud.fillStyle = i === 0 ? "#ffc17e" : "#d0e6df";
    hud.fillText(s, i * 235 + 25, 31);
  });
  $("probe").textContent = yes("lit") ? `${probe.toFixed(3)} units` : "Off";
  $("latch").textContent = `${stats.active} / ${number("actors")} inside`;
  $("prints").textContent = `${stats.marks} marks`;
}
let manual = false;
function loop(now) {
  if (!manual) {
    const ms = last ? now - last : 0;
    if (ms > 0) {
      intervals.push(ms);
      if (intervals.length > 300) intervals.shift();
      avg = avg ? avg * 0.9 + ms * 0.1 : ms;
    }
    render(paused ? 0 : ms / 1000);
    elapsed += ms;
    if (elapsed > 100 || !last) {
      display();
      elapsed = 0;
    }
  }
  last = now;
  requestAnimationFrame(loop);
}
render(0);
display();
requestAnimationFrame(loop);

// Instrumentation stays in this standalone development page.
window.pixelLab = {
  gpu,
  intervals,
  get stats() {
    return stats;
  },
  manual(value) {
    manual = value;
    last = 0;
    intervals.length = 0;
  },
  advance(dt = 0) {
    render(dt);
    display();
    return stats;
  },
  restart() {
    reset = true;
    t = 0;
    key = "";
    tracks.marks.clear();
    seed();
    active.fill(false);
    impulse = 2;
    hero.splice(0, 2, 170, 91);
  },
  benchmark(flood, n) {
    const samples = [];
    for (let i = 0; i < 14; i++) {
      const start = performance.now();
      field.solve(flood, n);
      if (i >= 4) samples.push(performance.now() - start);
    }
    key = "";
    return samples;
  },
};
