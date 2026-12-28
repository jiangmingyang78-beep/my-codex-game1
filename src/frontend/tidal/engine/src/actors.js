import * as T from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { names } from "./life.js";
import { stageOf, motion } from "./stage.js";
import { growthRig } from "./growth.js";
import {model as modelBytes} from "../resources.js";

const baseScale = [0.89, 0.98, 1, 0.86, 0.88, 0.77, 0.84];
function modelName(a) {
  return names[a.k] + "_" + (a.sex ? "male" : "female");
}
export async function cast(w, scene, players) {
  const loader = new GLTFLoader();
  const assets = [...new Set(players.slice(0, 3).map((a) => names[a.k])), "monarch_young", "monarch_pupa"];
  for (const name of names)
    if (name !== "eagle")
      for (const stage of ["male", "female"]) assets.push(name + "_" + stage);
  const library = new Map(
    await Promise.all(
      assets.map(async (name) => [
        name,
        await loader.parseAsync(
          modelBytes(name),
          "",
        ),
      ]),
    ),
  );
  function make(a, index) {
    const key = index < 3 ? names[a.k] : modelName(a);
    const { scene: base, animations } = library.get(key),
      model = clone(base),
      mixer = new T.AnimationMixer(model);
    model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        o.frustumCulled = false;
      }
    });
    const scale = index < 3 ? [1.12, 1.23, 0.85][index] : baseScale[a.k];
    model.scale.setScalar(scale);
    const growth = index < 3 ? null : growthRig(a, model, library);
    scene.add(model);
    const clips = new Map(animations.map((clip) => [clip.name, clip]));
    if (index < 3) {
      mixer.clipAction(animations[0]).play();
      mixer.setTime(index * 0.371);
    }
    return {
      a,
      key,
      model,
      mixer,
      growth,
      clips,
      scale,
      x: a.x,
      y: a.y,
      z: 0,
      angle: a.dir || 0,
    };
  }
  const models = players.map(make),
    wild = new Map();
  function sync() {
    const alive = new Set(w.life);
    for (const [a, m] of wild)
      if (!alive.has(a) || modelName(a) !== m.key) {
        m.growth.dispose();
        scene.remove(m.model);
        m.mixer.stopAllAction();
        m.mixer.uncacheRoot(m.model);
        const skeletons = new Set();
        m.model.traverse((o) => {
          if (o.skeleton) skeletons.add(o.skeleton);
        });
        for (const s of skeletons) s.dispose();
        wild.delete(a);
      }
    models.length = players.length;
    for (const a of w.life) {
      if (!wild.has(a)) wild.set(a, make(a, a.uid + 3));
      models.push(wild.get(a));
    }
  }
  return { models, sync };
}
export function animate(m, dt, wet) {
  const { a, mixer, clips } = m,
    mode = motion(a, wet);
  if (m.mode !== mode) {
    const next = mixer.clipAction(clips.get(mode)).reset().play();
    next.time = (a.uid * 0.371) % 1;
    if (m.action) next.crossFadeFrom(m.action, 0.16, false);
    m.mode = mode;
    m.action = next;
  }
  const fast = a.action === "flee" || a.action === "track";
  const rate =
    mode === "rest"
      ? 0.52
      : mode === "forage"
        ? a.k === 6
          ? 1.55
          : 0.81
        : [
            1.18,
            1.44,
            1,
            1.25,
            2.37,
            1.86,
            stageOf(a) === "young" ? 0.8 : 3.24,
          ][a.k];
  m.growth.update(dt, mixer, rate * (fast ? 1.47 : 1), mode);
}
