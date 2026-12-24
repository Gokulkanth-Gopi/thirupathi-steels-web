import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/** Mobile crane parked beside the yard. reach(x, y, z, slack) hangs the hook over a point, y being the sling's top. */
export function createCrane(prep = (m) => m) {
  const g = new THREE.Group();
  const std = (color, roughness, metalness = 0) =>
    prep(new THREE.MeshStandardMaterial({ color, roughness, metalness }));
  const yellow = std(0xc98a0a, 0.42),
    dark = std(0x1b1d1f, 0.7),
    rubber = std(0x101112, 0.95),
    glass = std(0x0d1a22, 0.08, 0.4),
    grey = std(0x8d9397, 0.45, 0.5),
    red = std(0xb3261e, 0.5),
    rope = std(0x26282a, 0.8);
  const add = (geo, mat, x = 0, y = 0, z = 0, to = g) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    to.add(m);
    return m;
  };
  const box = (mat, w, h, d, x, y, z, to) =>
    add(new RoundedBoxGeometry(w, h, d, 2, Math.min(0.04, Math.min(w, h, d) * 0.3)), mat, x, y, z, to);

  const BASE = new THREE.Vector3(8, 0, -2.6);
  const carrier = new THREE.Group();
  carrier.position.copy(BASE);
  g.add(carrier);
  box(yellow, 2.3, 0.55, 6.4, 0, 1.05, 0, carrier);
  box(dark, 1.9, 0.3, 6.6, 0, 0.72, 0, carrier);
  box(yellow, 1.0, 1.35, 1.7, -0.6, 1.95, 2.3, carrier);
  box(glass, 1.04, 0.62, 1.3, -0.6, 2.2, 2.3, carrier);
  const tyre = new THREE.CylinderGeometry(0.55, 0.55, 0.4, 24).rotateZ(Math.PI / 2);
  for (const z of [-2.2, -0.9, 2.1])
    for (const x of [-1.05, 1.05]) {
      add(tyre, rubber, x, 0.55, z, carrier);
      add(new THREE.CylinderGeometry(0.26, 0.26, 0.42, 18).rotateZ(Math.PI / 2), grey, x, 0.55, z, carrier);
    }
  for (const z of [-3, 3]) {
    box(grey, 4.4, 0.16, 0.2, 0, 0.62, z, carrier);
    for (const x of [-2.2, 2.2]) {
      box(grey, 0.16, 0.6, 0.16, x, 0.34, z, carrier);
      box(dark, 0.55, 0.06, 0.55, x, 0.03, z, carrier);
    }
  }

  // slewing upper with its cab and counterweight; local -x points at the load
  const upper = new THREE.Group();
  upper.position.set(BASE.x, 1.35, BASE.z);
  g.add(upper);
  box(yellow, 2.6, 0.95, 1.5, 0.5, 0.5, 0, upper);
  box(dark, 0.7, 1.1, 1.9, 1.9, 0.6, 0, upper);
  box(yellow, 1.1, 1.3, 0.75, -0.7, 0.75, 1.1, upper);
  box(glass, 1.13, 0.7, 0.6, -0.72, 0.98, 1.13, upper);
  const boom = new THREE.Group();
  boom.position.set(0.7, 1.15, 0);
  upper.add(boom);
  const unit = new THREE.BoxGeometry(1, 1, 1).translate(-0.5, 0, 0);
  const sections = [0.62, 0.5, 0.39].map((s, i) => {
    const m = add(unit, i === 1 ? grey : yellow, 0, 0, 0, boom);
    m.scale.set(4.6, s, s * 0.82);
    return m;
  });
  const sheave = add(new THREE.CylinderGeometry(0.2, 0.2, 0.16, 18).rotateX(Math.PI / 2), dark, 0, 0, 0, boom);

  // rope, hook block, slings
  const line = new THREE.CylinderGeometry(1, 1, 1, 6).translate(0, 0.5, 0);
  const falls = [-0.07, 0.07].map(() => add(line, rope));
  const block = new THREE.Group();
  g.add(block);
  box(yellow, 0.3, 0.42, 0.2, 0, 0.36, 0, block);
  for (const y of [0.28, 0.42]) box(dark, 0.31, 0.05, 0.21, 0, y, 0, block);
  add(new THREE.TorusGeometry(0.1, 0.03, 8, 18, Math.PI * 1.5).rotateZ(-Math.PI * 0.75), red, 0, 0.03, 0, block);
  const slings = [0, 1, 2, 3].map(() => add(line, rope, 0, 0, 0, block));

  const tip = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0),
    v = new THREE.Vector3(),
    q = new THREE.Quaternion();
  const stretch = (m, from, to, r) => {
    v.copy(to).sub(from);
    const l = v.length();
    m.position.copy(from);
    m.quaternion.copy(q.setFromUnitVectors(up, v.divideScalar(l)));
    m.scale.set(r, l, r);
  };
  const a = new THREE.Vector3(),
    b = new THREE.Vector3();

  /** yaw: heading of the load; holding: whether the slings are round it. */
  g.reach = (x, y, z, yaw, holding) => {
    const dx = BASE.x - x,
      dz = BASE.z - z,
      flat = Math.hypot(dx, dz),
      top = 8.4;
    upper.rotation.y = Math.atan2(-dz, dx);
    const run = flat + 0.7,
      rise = top - 2.5,
      len = Math.hypot(run, rise);
    boom.rotation.z = -Math.atan2(rise, run);
    sections[0].scale.x = len * 0.42;
    sections[1].position.x = -len * 0.38;
    sections[1].scale.x = len * 0.34;
    sections[2].position.x = -len * 0.68;
    sections[2].scale.x = len * 0.32;
    sheave.position.x = -len;
    tip.set(x, top, z);
    const hook = y + 1.15;
    block.position.set(x, hook, z);
    block.rotation.y = yaw;
    falls.forEach((f, i) =>
      stretch(f, a.set(x + (i ? 0.07 : -0.07), hook + 0.55, z), b.set(x + (i ? 0.07 : -0.07), top, z), 0.012),
    );
    slings.forEach((s, i) => {
      const sx = i < 2 ? -1 : 1,
        sz = i % 2 ? -1 : 1;
      const reach = holding ? 1.5 : 0.12;
      stretch(s, a.set(0, 0, 0), b.set(sx * reach, holding ? -1.15 : -0.9, sz * (holding ? 0.95 : 0.05)), 0.014);
    });
  };
  return g;
}
