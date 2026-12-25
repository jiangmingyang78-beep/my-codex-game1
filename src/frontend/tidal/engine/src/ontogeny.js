import * as T from "three";
import { scale, clamp, labels, stage } from "./lineage.js";
const cube = new T.BoxGeometry(),
  palette = new Map();
function block(parent, c, x, y, z, l, h, d) {
  if (!palette.has(c))
    palette.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.87 }));
  const m = new T.Mesh(cube, palette.get(c));
  m.position.set(x, y, z);
  m.scale.set(l, h, d);
  parent.add(m);
  m.castShadow = true;
  return m;
}
const jobs = {
  pursue: "追猎",
  shield: "阻挡",
  lead: "预警引导",
  align: "调整姿势",
  wait: "等待照料",
  shelter: "依偎保温",
  return: "返巢",
  seek: "寻花",
  feed: "喂幼虫",
  incubate: "保温",
  guard: "守巢",
  fan: "扇风",
  lay: "产卵",
  nurse: "哺乳",
  receive: "吃奶或受喂",
  hide: "隐伏",
  den: "留巢",
  roam: "探索",
  rest: "休息",
  algae: "食藻",
  forage: "觅食",
  brood: "孵卵",
  warm: "护雏",
  watch: "警戒",
  flee: "避险",
  curl: "蜷缩",
  provision: "送食",
};
function caption(a) {
  return (
    labels[a.k] +
    " #" +
    a.id +
    (a.sex ? " ♂ " : " ♀ ") +
    stage(a) +
    " · " +
    (jobs[a.action] || "发育中") +
    (a.copiedFrom
      ? " · 模仿 #" + a.copiedFrom
      : a.warnedBy
        ? " · 收到预警 #" + a.warnedBy
        : a.pursuing
          ? " · 目标 #" + a.pursuing
          : "") +
    (a.mom ? " · 母 #" + a.mom + (a.independent ? " · 已自立" : "") : "")
  );
}
function spanFor(a) {
  return (
    [2.5, 1.47, 1.08, 2.2, 1.7, 3.1, 1.4, 3.7, 4, 2.6, 3.6, 1.8, 2.9][a.k] *
    (a.egg ? 0.46 : a.k === 2 ? 1 : 0.61 + 0.39 * a.progress)
  );
}
export function altitude(a) {
  if (a.k === 2)
    return a.progress < 0.8
      ? 0.067
      : a.speed
        ? 0.64
        : a.action === "forage"
          ? 0.33
          : 0.13;
  return a.egg
    ? 0.09
    : [
        0.49, 0.17, 0, 0.33, 0.2, 0.52, 0.13, 0.56, 0.74, 0.39, 0.57, 0.22,
        0.38,
      ][a.k] *
        (0.47 + 0.53 * a.progress);
}
export function grow(a, base, m) {
  const bones = [],
    coats = [];
  base.traverse((o) => {
    if (o.isBone) bones.push(o);
    if (o.isMesh) {
      o.material = o.material.clone();
      coats.push([o.material, o.material.color.clone()]);
    }
  });
  const k = a.k,
    bee = k === 2,
    frog = k === 1;
  const group = () => {
    const b = new T.Group();
    m.add(b);
    return b;
  };
  const egg = group(),
    young = group(),
    tail = group(),
    wings = [],
    limbs = [],
    sacs = [],
    segments = [];
  if (a.egg) {
    const c = bee ? 0xffecc2 : frog ? 0xa5d5cf : 0xeedec3;
    block(egg, c, 0, 0.112, 0, 0.22, 0.18, 0.182);
    block(egg, c, 0, 0.108, 0, 0.155, 0.215, 0.209);
    if (frog) {
      for (const s of [-1, 1])
        block(egg, 0x28232b, 0.006, 0.125, 0.102 * s, 0.108, 0.098, 0.02);
      block(egg, 0x32292b, 0, 0.206, 0, 0.108, 0.031, 0.1);
    } else if (!bee)
      for (let j = 0; j < 5; j++)
        block(
          egg,
          0x997957,
          0.078 * Math.cos(j * 4),
          0.206,
          0.066 * Math.sin(j * 4),
          0.029,
          0.02,
          0.026,
        );
  }
  if (frog && a.progress < 0.86) {
    block(young, 0x514437, 0, 0.137, 0, 0.38, 0.236, 0.31);
    block(young, 0x897649, 0.079, 0.1, 0, 0.302, 0.146, 0.27);
    block(young, 0x30282c, 0.237, 0.113, 0, 0.021, 0.031, 0.14);
    for (let s of [-1, 1]) {
      block(young, 0xb39045, 0.117, 0.211, s * 0.149, 0.119, 0.101, 0.047);
      block(young, 0x16151c, 0.139, 0.225, s * 0.175, 0.071, 0.062, 0.019);
      block(young, 0xfce7bc, 0.155, 0.244, s * 0.186, 0.021, 0.021, 0.012);
      for (let j = 0; j < 2; j++) {
        const b = group();
        b.position.set(j ? 0.102 : -0.118, 0.105, s * 0.115);
        block(b, 0x627335, 0, 0, s * 0.09, 0.095, 0.084, 0.19);
        block(
          b,
          0x9ba144,
          j ? 0.041 : -0.084,
          -0.046,
          s * 0.18,
          j ? 0.12 : 0.23,
          0.063,
          0.065,
        );
        limbs.push([b, j]);
      }
    }
    for (let i = 0; i < 9; i++) {
      let d = 1 - i * 0.094;
      const b = block(
        tail,
        i % 2 ? 0x695437 : 0x52412b,
        -0.166 - 0.077 * i,
        0.126,
        0,
        0.098,
        0.164 * d,
        0.133 * d,
      );
      segments.push(b);
    }
  }
  if (bee) {
    for (let s of [-1, 1])
      sacs.push(
        block(m, 0xff9911, -0.072, -0.007, s * 0.106, 0.084, 0.089, 0.066),
      );
    if (a.progress < 0.82) {
      const cup = group();
      block(cup, 0x8b5026, 0, -0.014, 0, 0.414, 0.036, 0.411);
      for (let j = 0; j < 10; j++) {
        const t = (j * Math.PI) / 5;
        const b = block(
          cup,
          j % 2 ? 0xc1893d : 0xd6a34f,
          0.204 * Math.cos(t),
          0.025,
          0.204 * Math.sin(t),
          0.058,
          0.083,
          0.155,
        );
        b.rotation.y = -t;
      }
      wings.cup = cup;
      for (let j = 0; j < 9; j++) {
        const t = j * 0.36 - 0.6;
        const part = block(
          young,
          j === 8 ? 0xb17737 : j % 2 ? 0xffedc0 : 0xf3d59a,
          -0.123 * Math.cos(t),
          0.086,
          0.158 * Math.sin(t) - 0.034,
          0.12,
          0.144,
          0.086,
        );
        part.rotation.y = -t;
      }
      for (let s of [-1, 1]) {
        wings.push(
          block(young, 0xb4b7b8, -0.05, 0.154, s * 0.071, 0.161, 0.037, 0.076),
        );
        wings.push(
          block(young, 0x542e22, 0.087, 0.119, s * 0.067, 0.046, 0.056, 0.035),
        );
      }
    }
  }
  const tint = new T.Color(
    k >= 9 ? 0xe8b960 : frog ? 0x574630 : k === 0 ? 0x897154 : 0x996637,
  );
  return (clock) => {
    const p = a.progress ?? 1,
      embryo = clamp((a.egg || 0) * 5);
    const adult = bee
      ? clamp((p - 0.72) / 0.08)
      : frog
        ? clamp((p - 0.5) / 0.19)
        : 1;
    const growth =
      (1 - embryo) *
      (bee
        ? 0.57 + 0.43 * p
        : frog
          ? 0.53 + 0.47 * p
          : 0.38 + 0.62 * Math.sqrt(p));
    const sex = a.sex
      ? frog || k === 0
        ? 0.91
        : k === 8 || k === 7
          ? 1.14
          : 1.035
      : 1;
    m.scale.setScalar(
      scale[k] *
        (a.size || 1) *
        sex *
        (bee ? (a.caste === "queen" ? 1.24 : a.sex ? 1.05 : 0.91) : 1),
    );
    base.visible = growth * adult > 0.002;
    base.scale.set(
      growth * adult * (1 - 0.09 * (1 - p)),
      growth * adult,
      growth * adult * (1 + 0.13 * (1 - p)),
    );
    for (const b of bones) {
      const n = b.name;
      const factor =
        n === "head"
          ? 1 + (1 - p) * 0.27
          : n.startsWith("ear")
            ? 0.49 + p * 0.51
            : n.startsWith("horn")
              ? p * p
              : n.startsWith("leg") || n.startsWith("paw")
                ? 0.68 + 0.32 * p
                : n.startsWith("wing")
                  ? bee
                    ? 0.79 + 0.21 * p
                    : 0.52 + 0.48 * p
                  : n === "tail"
                    ? 0.46 + 0.54 * p
                    : 1;
      b.scale.setScalar(factor);
    }
    for (const [mat, c] of coats)
      mat.color
        .copy(c)
        .lerp(
          tint,
          bee
            ? 0
            : (1 - p) * (k >= 9 ? 0.66 : 0.31) + (frog && a.sex ? 0.095 : 0),
        );
    egg.visible = embryo > 0;
    egg.scale.setScalar(embryo * (bee ? 0.67 : 1));
    const larva = bee
      ? 1 - clamp((p - 0.74) / 0.06)
      : 1 - clamp((p - 0.58) / 0.1);
    young.visible = larva > 0 && embryo < 1;
    young.scale.setScalar(growth * larva * (bee ? 1.14 : 1));
    young.rotation.y = Math.sin(clock * 4 + a.id) * 0.1;
    for (const [b, j] of limbs)
      b.scale.setScalar(growth * larva * clamp((p - (j ? 0.5 : 0.306)) * 8));
    tail.scale.set(
      growth * clamp((0.846 - p) / 0.225),
      growth,
      growth * clamp((0.85 - p) * 6),
    );
    for (let j = 0; j < segments.length; j++)
      segments[j].position.z = 0.019 * j * Math.sin(clock * 11 - j * 0.56);
    if (wings.cup) wings.cup.visible = p < 0.8;
    for (const b of wings) b.visible = p >= 0.46;
    for (const b of sacs) b.visible = !!a.load;
  };
}
