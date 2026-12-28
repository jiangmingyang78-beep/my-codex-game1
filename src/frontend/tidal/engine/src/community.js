import { prepare, posture } from "./alignment.js";
import { grow, altitude } from "./ontogeny.js";
import * as T from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import {model as modelBytes} from "../resources.js";
import { species } from "./habitats.js";
let ready;
export function prepareModels(){ return ready ??= loadModels() }
async function loadModels(){
  const loader = new GLTFLoader();
  const library = await Promise.all(
    species
      .flatMap((n, k) => (k < 3 ? [n + "_wild"] : [n + "_female", n + "_male"]))
      .map((n) =>
        loader.parseAsync(
          modelBytes(n),
          "",
        ),
      ),
  );
  prepare(library);
  return library;
}
export async function community(w, scene) {
  const library = await prepareModels();
  const rigs = new Map();
  draw.lookup = (a) => rigs.get(a);
  return draw;
  function draw(visible, near, ht, dt, clock, hidden, watch) {
    for (const [a, r] of rigs)
      if (!w.community.animals.includes(a)) {
        scene.remove(r.m);
        r.mixer.stopAllAction();
        r.m.traverse((o) => {
          if (o.isSkinnedMesh) {
            o.skeleton.dispose();
            o.material.dispose();
          }
        });
        rigs.delete(a);
      }
    for (const a of w.community.animals) {
      const i = w.id(a.x, a.y),
        show =
          !hidden &&
          (!watch ||
            watch === a ||
            watch.warnedBy === a.id ||
            watch.dangerID === a.id ||
            watch.protecting === a.id ||
            watch.pursuing === a.id ||
            watch.partner === a.id ||
            (watch.action === "feed" &&
              a.carer === watch.id &&
              w.community.history.some(
                (e) => e[0] === w.t && e[1] === "feed" && e[2] === a.id,
              )) ||
            (watch.carer === a.id &&
              (watch.action === "receive" ||
                (a.action === "feed" &&
                  watch.k === 2 &&
                  w.community.history.some(
                    (e) => e[0] === w.t && e[1] === "feed" && e[2] === watch.id,
                  ))))) &&
          visible(i) &&
          near(a.x, a.y);
      let r = rigs.get(a);
      if (!show) {
        if (r) r.m.visible = false;
        continue;
      }
      const g = library[a.k < 3 ? a.k : 3 + 2 * (a.k - 3) + a.sex];
      if (!r) {
        const base = clone(g.scene),
          m = new T.Group();
        m.add(base);
        m.scale.setScalar(1);
        m.traverse((o) => {
          if (o.isMesh) {
            o.frustumCulled = false;
            o.castShadow = true;
          }
        });
        scene.add(m);
        const bones = [];
        base.traverse((o) => {
          if (o.isBone) bones.push(o);
        });
        r = {
          m,
          base,
          bones,
          grow: grow(a, base, m),
          mixer: new T.AnimationMixer(base),
        };
        rigs.set(a, r);
      }
      const { m, mixer } = r;
      if (a.mode !== r.mode) {
        const act = mixer
          .clipAction(
            g.animations.find((c) => c.name === a.mode) || g.animations[0],
          )
          .reset()
          .play();
        if (r.act) act.crossFadeFrom(r.act, 0.12, false);
        r.mode = a.mode;
        r.act = act;
      }
      m.visible = true;
      const p = a.progress ?? 1;
      mixer.update(
        dt * (a.k === 2 ? 4.8 : a.k === 1 ? 1.9 : 1.45) * (0.72 + 0.28 * p),
      );
      r.grow(clock);
      posture(r.base, a, r.bones);
      const bounce =
        a.k === 2
          ? altitude(a) -
            0.042 +
            (a.speed ? 0.046 * Math.sin(clock * 6 + a.id) : 0)
          : a.speed && (a.k === 0 || (a.k === 1 && p > 0.72))
            ? Math.max(0, Math.sin(mixer.time * 6.28)) *
              0.17 *
              p *
              (1 - 0.25 * (a.stress || 0))
            : 0;
      m.position.set(a.x, ht(i) + bounce + 0.02, -a.y);
      m.rotation.y = a.dir;
    }
  };
}
