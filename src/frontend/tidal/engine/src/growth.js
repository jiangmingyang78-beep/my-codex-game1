import * as T from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { adult, ramp } from "./stage.js";

const coats = [
  { a65428: 0xd98b49, 743818: 0xa75a2c, dc9653: 0xf6c589 },
  { "603d2d": 0x947664, "452b25": 0x695041, dbb68a: 0xefddbe },
  {},
  {
    "7c8387": 0x514843,
    "383d4a": 0x332c31,
    b7b8ad: 0x887864,
    efd1a5: 0xb39b83,
    edac42: 0x819ab0,
    565963: 0x403939,
    "5b6067": 0x504642,
  },
  {
    162841: 0x6e6054,
    215881: 0x897c70,
    355675: 0x897c70,
    b14520: 0xe7aa69,
    c77c52: 0xe7aa69,
    edb374: 0xffebc2,
    283958: 0x62534a,
  },
  {
    c28e49: 0xadc9a1,
    677142: 0x55857c,
    ca5426: 0x946f57,
    ffeab1: 0xa8bfa2,
    "302b26": 0x5e837d,
    e69840: 0xbdb67d,
  },
  { ffb52c: 0xfce19b, f57413: 0xd3a571 },
];
const unit = new T.BoxGeometry();
const identity = new T.Quaternion();
const mix = T.MathUtils.lerp;
export function growthRig(a, model, library) {
  const { k } = a,
    bones = [],
    colors = [],
    owned = [],
    edits = [],
    marks = [];
  const body = model.getObjectByName("body");
  // Only private materials and changed vertex buffers belong to this individual.
  function tint(o, start, window) {
    const mat = (o.material = o.material.clone());
    owned.push(mat);
    colors.push([mat.color, new T.Color(start), mat.color.clone(), window]);
  }
  model.traverse((o) => {
    if (o.isBone) bones.push([o, o.quaternion.clone()]);
    if (!o.isMesh) return;
    const id = o.material.name.slice(8);
    if (coats[k][id] != null) tint(o, coats[k][id]);
    const horn = k === 0 && ["82532e", "dfb571", "f7dca2"].includes(id);
    const jaw = k === 5 && ["bf823a", "a07238"].includes(id);
    // Compress only the muzzle beyond the cheek plane in bind space.
    const cheek =
      k === 0
        ? a.sex
          ? 1.31
          : 1.18
        : k === 3
          ? a.sex
            ? 1.24
            : 1.12
          : Infinity;
    const pos = o.geometry.attributes.position;
    if (!horn && pos.array.some((v, i) => i % 3 === 0 && v > cheek)) {
      const g = (o.geometry = o.geometry.clone()),
        p = g.attributes.position;
      owned.push(g);
      edits.push((t) => {
        const f = 0.41 + 0.59 * ramp(t, 0.05, 0.84);
        for (let i = 0; i < p.count; i++) {
          const x = pos.getX(i);
          if (x > cheek) p.setX(i, mix(cheek, x, f));
        }
        p.needsUpdate = true;
      });
    }
    if (horn || jaw) {
      const g = (o.geometry = o.geometry.clone()),
        p = g.attributes.position,
        original = p.array.slice();
      owned.push(g);
      edits.push((t) => {
        const f = horn ? ramp(t, 0.43, 0.99) : ramp(t, 0.7, 1);
        o.visible = f > 0.001;
        for (let i = 0; i < p.count; i++) {
          const [x, y, z] = original.subarray(i * 3, i * 3 + 3);
          p.setXYZ(
            i,
            mix(horn ? 1 : 0.89, x, f),
            mix(horn ? 2.35 : -0.05, y, f),
            mix(horn ? Math.sign(z) * 0.13 : 0, z, f),
          );
        }
        p.needsUpdate = true;
      });
    }
  });
  function mark(parent, c, x, y, z, l, w, h) {
    const mat = new T.MeshStandardMaterial({ color: c, roughness: 0.82 });
    owned.push(mat);
    const mesh = new T.Mesh(unit, mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    marks.push([mesh, l, w, h]);
  }
  for (const s of [-1, 1]) {
    if (k === 0) {
      const w = a.sex ? 0.375 : 0.33;
      for (let i = -3; i <= 3; i++)
        mark(
          body,
          0xfff2cf,
          i * 0.185,
          s * w * (Math.abs(i) === 3 ? 1.08 : 1),
          1.49 + 0.115 * (i & 1),
          0.105,
          0.072,
          0.098,
        );
    }
    if (k === 5)
      for (let i = 0; i < 5; i++) {
        const r = [0.76, 0.95, 1, 0.94, 0.81][i];
        mark(
          body,
          0x34586b,
          (i - 1.7) * 0.245 * (a.sex ? 0.97 : 0.91),
          s * r * (a.sex ? 0.174 : 0.181),
          0,
          0.115,
          0.055,
          0.31 * r,
        );
      }
    if (k === 4)
      mark(
        model.getObjectByName("head"),
        0xffbd43,
        0.234,
        s * 0.104,
        0.021,
        0.16,
        0.108,
        0.08,
      );
  }
  let larva, shell, crawl, imago, egg;
  if (k === 6) {
    // Keep the three structures in the same scene graph throughout life.
    imago = body.parent;
    larva = clone(library.get("monarch_young").scene);
    shell = clone(library.get("monarch_pupa").scene);
    model.add(larva, shell);
    egg = new T.Group();
    model.add(egg);
    const geometry = new T.BoxGeometry();
    owned.push(geometry);
    for (const [y, width, height, color] of [
      [0.031, 0.137, 0.059, 0xe3d593],
      [0.09, 0.156, 0.075, 0xfff3b2],
      [0.147, 0.123, 0.048, 0xfff7d1],
      [0.18, 0.077, 0.03, 0xe8dbab],
    ]) {
      const mat = new T.MeshLambertMaterial({ color });
      owned.push(mat);
      const part = new T.Mesh(geometry, mat);
      part.position.y = y;
      part.scale.set(width, height, width);
      egg.add(part);
    }
    crawl = new T.AnimationMixer(larva);
    crawl
      .clipAction(
        library.get("monarch_young").animations.find((c) => c.name === "move"),
      )
      .play();
    shell.traverse((o) => {
      if (o.isMesh && o.material.name.endsWith("78b978"))
        tint(o, 0x372c24, true);
    });
  }
  let age = a.age,
    last = -1;
  function shape() {
    const t = age / adult[k],
      u = ramp(t, 0, 1);
    const coat =
      k === 6
        ? ramp(age, 39, 47)
        : ramp(t, k === 4 ? 0.32 : 0.14, k === 0 ? 0.74 : 0.96);
    for (const [c, young, old, special] of colors)
      c.copy(young).lerp(old, special ? 1 - ramp(age, 34, 40) : coat);
    for (const edit of edits) edit(t);
    const patch = 1 - ramp(t, 0.18, k === 4 ? 0.63 : 0.72);
    for (const [o, x, y, z] of marks) {
      o.visible = patch > 0.001;
      o.scale.set(x * patch, y * Math.sqrt(patch), z * patch);
    }
    // GLB bone axes follow Blender: length X, breadth Y, height Z.
    const length = [0.39, 0.35, 1, 0.32, 0.51, 0.32, 1][k];
    const breadth = [0.46, 0.45, 1, 0.41, 0.64, 0.23, 1][k];
    const height = [0.57, 0.47, 1, 0.32, 0.64, 0.24, 1][k];
    body.scale.set(
      mix(length, 1, ramp(t, -0.06, 0.95)),
      mix(breadth, 1, ramp(t, 0.02, 1)),
      mix(height, 1, ramp(t, 0, k === 3 ? 0.8 : 0.97)),
    );
    const young = 1 - u;
    for (const [b] of bones) {
      const n = b.name;
      if (n === "head")
        b.scale.set(
          1 + 0.28 * young,
          1 + 0.45 * young,
          1 + (k === 0 ? 0.16 : 0.45) * young,
        );
      if (n === "neck") b.scale.set(1, 1, 1 - (k === 0 ? 0.32 : 0.16) * young);
      if (n.startsWith("ear"))
        b.scale.setScalar(
          k === 3 ? 0.48 + 0.52 * ramp(t, 0.04, 0.46) : 1 + 0.13 * young,
        );
      if (n.startsWith("paw"))
        b.scale.set(1 + 0.26 * young, 1 + 0.21 * young, 1);
      if (n === "tail" || (n === "tail0" && k === 1))
        b.scale.set(
          1 - (k === 5 ? 0.14 : 0.44) * young,
          1 - 0.25 * young,
          1 - 0.21 * young,
        );
      if (n.startsWith("arm"))
        b.scale.set(
          0.52 + 0.48 * ramp(t, 0, 0.72),
          0.14 + 0.86 * ramp(t, 0.03, 0.8),
          1,
        );
      if (k === 4 && n.startsWith("tail"))
        b.scale.set(0.09 + 0.91 * ramp(t, 0.19, 1), 0.43 + 0.57 * u, 1);
      if (n.startsWith("wing"))
        b.scale.set(
          0.16 + 0.84 * ramp(age, 38, 44),
          0.06 + 0.94 * ramp(age, 38, 45),
          1,
        );
    }
    if (k === 6) {
      const grow = ramp(age, 0, 21),
        curl = ramp(age, 21, 28),
        cover = ramp(age, 24, 30),
        open = ramp(age, 37, 43);
      const emerge = a.egg > 0 ? 1 - ramp(a.egg, 0, 0.25) : 1;
      egg.visible = emerge < 1;
      egg.scale.setScalar(1 - emerge);
      larva.visible = emerge > 0 && cover < 1;
      shell.visible = cover > 0 && open < 1;
      imago.visible = open > 0;
      larva.position.y = 0.26 * curl;
      larva.rotation.z = -1.57 * curl;
      larva.scale
        .set(
          (0.28 + 0.72 * grow) * (1 - 0.55 * curl),
          0.19 + 0.81 * grow,
          0.22 + 0.78 * grow,
        )
        .multiplyScalar((1 - cover) * emerge);
      const casing = cover * (1 - open);
      shell.scale.set(Math.sqrt(casing), casing, Math.sqrt(casing));
      shell.position.y = 0.46 * (1 - casing);
      imago.scale.set(Math.sqrt(open), open, open * (0.65 + 0.35 * open));
      imago.position.y = 0.49 * open * (1 - ramp(age, 40, 45));
    }
  }
  return {
    get footprint() {
      return k === 6 ? (larva.visible ? larva.scale.x : 0.38) : body.scale.x;
    },
    update(dt, mixer, rate, mode) {
      age =
        Math.abs(a.age - age) > 6
          ? a.age
          : mix(age, a.age, 1 - Math.exp(-14 * dt));
      if (Math.abs(age - a.age) < 0.001) age = a.age;
      const t = age / adult[k],
        young = 1 - ramp(t, 0, 1);
      const sample = Math.min(age, adult[k] + 6);
      if (sample !== last || a.egg > 0 || egg?.visible) {
        shape();
        last = sample;
      }
      // Restore the sampled pose before evaluation, including constant tracks.
      for (const [b, q] of bones) b.quaternion.copy(q);
      mixer.update(
        dt * rate * (1 + young * [0.34, 0.24, 0, 0.42, 0.37, 0.53, 0][k]),
      );
      for (const [b, q] of bones) {
        q.copy(b.quaternion);
        if (mode === "move" && /^(leg|paw|tail|fan|arm|wrist)/.test(b.name))
          b.quaternion.slerp(
            identity,
            young * [0.29, 0.39, 0, 0.41, 0.32, 0.23, 0][k],
          );
        if (k === 4 && b.name.startsWith("arm") && age < 30)
          b.rotateX(
            (b.name.endsWith("-1") ? -1 : 1) *
              0.44 *
              Math.sin(17 * mixer.time) *
              ramp(age, 9, 25) *
              (1 - ramp(age, 25, 30)),
          );
      }
      if (crawl && larva.visible)
        crawl.update(
          dt * (0.52 + 0.83 * ramp(age, 0, 20)) * (1 - ramp(age, 21, 27)),
        );
    },
    dispose() {
      crawl?.stopAllAction();
      for (const item of owned) item.dispose();
    },
  };
}
