import * as T from "three";
// Mesh pass on the soil profile. Arch rings are extruded from surveyed spans.
export function relics(w, scene) {
  const groups = [];
  for (const site of w.sites) {
    const { run, datum, y, side, age, repaired } = site;
    const group = new T.Group();
    scene.add(group);
    group.position.set(w.X(run[0]), datum, -y);
    group.rotation.y = side < 0 ? Math.PI : 0;
    const length = run.length - 0.18;
    function piece(g, color, x, z, offset = 0) {
      let m = new T.Mesh(
        g,
        new T.MeshStandardMaterial({ color, flatShading: true }),
      );
      m.position.set(x, z, offset);
      m.castShadow = m.receiveShadow = true;
      group.add(m);
      return m;
    }
    const arches = Math.max(1, Math.floor(length / 1.72)),
      span = length / arches;
    const stone = age > 0.5 ? 0xc6af86 : 0x91a59e,
      cap = 0x655950;
    const line = (x, z, d, r) =>
      piece(new T.CylinderGeometry(r, r * 1.08, d, 8), stone, x, z);
    const top = 1.28 + age * 0.34;
    for (let k = 0; k < arches; k++) {
      if (k === 1 && !repaired && age > 0.36) continue;
      let x = (k + 0.5) * span;
      let profile = new T.Shape(),
        r = span * 0.397;
      profile.moveTo(-span / 2, top);
      profile.lineTo(-span / 2, -1.7);
      profile.lineTo(-r, -1.7);
      profile.lineTo(-r, top - r - 0.22);
      profile.absarc(0, top - r - 0.22, r, Math.PI, 0, true);
      profile.lineTo(r, -1.7);
      profile.lineTo(span / 2, -1.7);
      profile.lineTo(span / 2, top);
      piece(
        new T.ExtrudeGeometry(profile, {
          depth: 0.39,
          bevelSize: 0.025,
          bevelThickness: 0.026,
          bevelSegments: 1,
          curveSegments: 9,
        }),
        stone,
        x,
        0,
        -0.19,
      );
      for (let sign of [-1, 1]) {
        piece(
          new T.TorusGeometry(r, 0.074, 5, 24, Math.PI),
          0xe8d1a6,
          x,
          top - r - 0.22,
          0.202 * sign,
        );
        let rail = piece(
          new T.CylinderGeometry(0.09, 0.09, span, 7),
          cap,
          x,
          top + 0.09,
          0.227 * sign,
        );
        rail.rotation.z = Math.PI / 2;
      }
      if (repaired && w.flowing) {
        const channel = piece(
          new T.PlaneGeometry(span, 0.33),
          0x45e7d3,
          x,
          top + 0.07,
        );
        channel.rotation.x = -Math.PI / 2;
      }
    }
    for (let k = 0; k <= arches; k++) {
      let x = k * span;
      line(x, top * 0.5 - 0.65, top + 1.42, 0.21);
      piece(new T.CylinderGeometry(0.29, 0.245, 0.21, 8), cap, x, top + 0.18);
      if (!k || k === arches) {
        piece(
          new T.CylinderGeometry(0.09, 0.23, 0.5, 8),
          0x377c73,
          x,
          top + 0.53,
        );
        piece(
          new T.TorusGeometry(0.206, 0.045, 6, 16),
          0xe6b053,
          x,
          top + 0.92,
        );
      }
    }
    for (let i of run) {
      const x = Math.abs(w.X(i) - w.X(run[0]));
      if (w.salt[i] > 0.25)
        piece(
          new T.DodecahedronGeometry(0.28),
          0x948570,
          x,
          w.h[i] - datum + 0.02,
          0.39,
        ).scale.set(1.5, 0.62, 1);
    }
    groups.push(group);
  }
  return groups;
}
