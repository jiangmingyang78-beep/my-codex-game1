import { Vector3 as V, Box3 } from "three";
// Each exported rigid voxel has twelve triangles. Recover its transformed
// parallelepiped, including any non-uniform scale inherited from the rig.
export function boxes(root) {
  const out = [];
  root.traverseVisible((o) => {
    if (!o.isMesh) return;
    const g = o.geometry;
    if (o.isSkinnedMesh) o.skeleton.update();
    for (let j = 0; j < g.index.count; j += 36) {
      const idx = [...g.index.array.slice(j, j + 36)];
      const vs = idx.map((i) =>
        new V().fromBufferAttribute(g.attributes.position, i),
      );
      const c = new Box3().setFromPoints(vs).getCenter(new V());
      const corners = [];
      for (let i = 0; i < 36; i++) {
        const p = vs[i],
          key = +(p.x > c.x) + 2 * (p.y > c.y) + 4 * (p.z > c.z);
        if (!corners[key])
          corners[key] = o
            .getVertexPosition(idx[i], new V())
            .applyMatrix4(o.matrixWorld);
      }
      const edge = [1, 2, 4].map((i) =>
        corners[i].clone().sub(corners[0]).multiplyScalar(0.5),
      );
      const center = corners[0].clone().add(edge[0]).add(edge[1]).add(edge[2]);
      if (
        !corners.every(
          (v, i) =>
            v.distanceTo(
              center
                .clone()
                .addScaledVector(edge[0], i & 1 ? 1 : -1)
                .addScaledVector(edge[1], i & 2 ? 1 : -1)
                .addScaledVector(edge[2], i & 4 ? 1 : -1),
            ) < 1e-5,
        )
      )
        throw Error("non rigid");
      const n = o.isSkinnedMesh
        ? o.skeleton.bones[g.attributes.skinIndex.getX(idx[0])].name
        : "egg";
      const tag =
        n === "body" && Math.abs(c.x - 0.071) < 0.0001
          ? "belly"
          : n === "head" && Math.abs(c.z) < 0.001
            ? "head"
            : n === "head"
              ? "eye"
              : n;
      const axes = edge.map((v, i) =>
        v
          .clone()
          .cross(edge[(i + 1) % 3])
          .normalize(),
      );
      out.push({
        center,
        edge,
        tag,
        c,
        axes,
        bounds: new Box3().setFromPoints(corners),
      });
    }
  });
  for (const b of out
    .filter((a) => a.tag === "head")
    .sort((a, b) => b.c.x - a.c.x)
    .slice(0, 2))
    b.tag = "snout";
  return out;
}
function hit(a, b) {
  if (!a.bounds.intersectsBox(b.bounds)) return false;
  const delta = a.center.clone().sub(b.center);
  const edges = [...a.edge, ...b.edge];
  const sep = (v) =>
    Math.abs(v.dot(delta)) >
    edges.reduce((s, e) => s + Math.abs(v.dot(e)), 0) + 1e-7;
  if (a.axes.some(sep) || b.axes.some(sep)) return false;
  for (const e of a.edge)
    for (const f of b.edge) {
      const v = e.clone().cross(f);
      if (v.lengthSq() > 1e-20 && sep(v.normalize())) return false;
    }
  return true;
}
function measure(child, adult, job) {
  const x = boxes(child),
    y = boxes(adult);
  if (!x.length || !y.length) throw Error("hidden animal");
  const parts = new Set();
  for (const a of x)
    for (const b of y) if (hit(a, b)) parts.add(a.tag + "-" + b.tag);
  return {
    any: parts.size > 0,
    target: parts.has(job === "provision" ? "snout-snout" : "snout-belly"),
    parts: [...parts],
  };
}
