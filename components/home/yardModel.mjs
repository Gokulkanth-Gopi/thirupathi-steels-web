// The Salem yard as plain vertex arrays, measured from the site photo. Metres: x right, y up, z towards the viewer.
// Shared by the browser and by scripts/yard/bake.py, which lights these exact vertices: after changing anything
// here, run scripts/yard/bake.sh again or the light will land on the wrong vertices.

export function buildYard() {
  let seed = 11;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const R = (a, b) => a + rnd() * (b - a);
  const parts = [];
  /** tex: texture name, color: linear albedo, kind: 'flat' | 'steel' | 'wood' | 'sheet' */
  const part = (name, o) => {
    const p = { name, kind: 'flat', color: [1, 1, 1], tex: null, pos: [], uv: [], idx: [], ...o };
    parts.push(p);
    return p;
  };
  const len3 = (a) => Math.hypot(a[0], a[1], a[2]);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  /** Surface from f(s, t) -> [x, y, z], s and t in 0-1; its front is ds x dt. */
  const sheet = (p, nu, nv, f, uv = (s, t) => [s, t]) => {
    const base = p.pos.length / 3;
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        p.pos.push(...f(i / nu, j / nv));
        p.uv.push(...uv(i / nu, j / nv));
        if (i < nu && j < nv) {
          const k = base + j * (nu + 1) + i;
          p.idx.push(k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1);
        }
      }
  };
  const box = (p, x0, y0, z0, x1, y1, z1, step = 0.25) => {
    const n = (a) => Math.max(1, Math.ceil(Math.abs(a) / step)),
      X = x1 - x0,
      Y = y1 - y0,
      Z = z1 - z0;
    sheet(p, n(X), n(Y), (s, t) => [x0 + s * X, y0 + t * Y, z1]);
    sheet(p, n(X), n(Y), (s, t) => [x1 - s * X, y0 + t * Y, z0]);
    sheet(p, n(Z), n(Y), (s, t) => [x1, y0 + t * Y, z1 - s * Z]);
    sheet(p, n(Z), n(Y), (s, t) => [x0, y0 + t * Y, z0 + s * Z]);
    sheet(p, n(X), n(Z), (s, t) => [x0 + s * X, y1, z1 - t * Z]);
    sheet(p, n(X), n(Z), (s, t) => [x0 + s * X, y0, z0 + t * Z]);
  };
  /** Round bar along points; uv carries length along the bar and the angle around it. */
  const tube = (p, pts, r, sides) => {
    const base = p.pos.length / 3;
    let along = 0;
    pts.forEach((c, i) => {
      const a = pts[Math.max(0, i - 1)],
        b = pts[Math.min(pts.length - 1, i + 1)],
        t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        l = len3(t);
      const up = Math.abs(t[1]) > 0.8 * l ? [1, 0, 0] : [0, 1, 0];
      let n = cross(t, up);
      const ln = len3(n);
      n = n.map((v) => v / ln);
      const m = cross(t, n).map((v) => v / l),
        rr = typeof r === 'function' ? r(i / (pts.length - 1)) : r;
      if (i) along += len3([c[0] - pts[i - 1][0], c[1] - pts[i - 1][1], c[2] - pts[i - 1][2]]);
      for (let k = 0; k < sides; k++) {
        const q = (k / sides) * Math.PI * 2,
          x = Math.cos(q) * rr,
          y = Math.sin(q) * rr;
        p.pos.push(c[0] + n[0] * x + m[0] * y, c[1] + n[1] * x + m[1] * y, c[2] + n[2] * x + m[2] * y);
        p.uv.push(along, k / sides);
        if (i) {
          const A = base + (i - 1) * sides + k,
            B = base + (i - 1) * sides + ((k + 1) % sides);
          p.idx.push(A, B, B + sides, A, B + sides, A + sides);
        }
      }
    });
  };
  const pole = (p, a, b, r, bend = 0.03) => {
    const n = Math.max(2, Math.ceil(len3([b[0] - a[0], b[1] - a[1], b[2] - a[2]]) / 0.22)),
      w = [R(-1, 1), R(-1, 1), R(-1, 1)],
      ph = R(0, 6);
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        k = Math.sin(t * Math.PI) * bend + Math.sin(t * 9 + ph) * bend * 0.2;
      pts.push([0, 1, 2].map((c) => a[c] + (b[c] - a[c]) * t + w[c] * k));
    }
    tube(p, pts, (t) => r * (1 - t * 0.12) * (1 + 0.07 * Math.sin(t * n * 1.9 + ph)), 9);
  };

  const XL = -6.79, // block wall
    XR = 0.82, // office and gate wall
    FRONT = -2.72, // face of the shed
    BACK = -14,
    PEAK = -1.6,
    EAVE = -6.0,
    roofY = (x) => 4.7 - 0.37 * Math.abs(x - PEAK);

  // ground: finer near the viewer
  const ground = part('ground', { tex: 'ground', rough: 1 });
  sheet(
    ground,
    150,
    190,
    (s, t) => {
      const x = -7 + s * 11,
        z = 5 - 19.2 * Math.pow(t, 0.92);
      return [x, 0.018 * Math.sin(x * 2.1 + z) * Math.sin(z * 1.7) + 0.01 * Math.sin(x * 6.1) * Math.sin(z * 5.3), z];
    },
    (s, t) => [(s * 11) / 1.2, (19.2 * Math.pow(t, 0.92)) / 1.9],
  );

  // the road it stands on, and the neighbours' walls along it
  const road = (x0, x1, z0, z1, nu, nv) =>
    sheet(
      ground,
      nu,
      nv,
      (s, t) => [x0 + s * (x1 - x0), 0, z1 + t * (z0 - z1)],
      (s, t) => [(x0 + 7 + s * (x1 - x0)) / 1.2, (5 - z1 + t * (z1 - z0)) / 1.9],
    );
  road(-7, 4, 5, 16, 24, 24);
  road(-34, -7, -3, 16, 50, 36);
  road(4, 30, -7, 16, 50, 36);

  // block walls
  const wall = part('wall', { tex: 'wall' });
  sheet(
    wall,
    210,
    40,
    (s, t) => [XL, t * 3.6, -1.6 - s * 12.4],
    (s, t) => [(s * 12.4) / 4.5, t],
  );
  sheet(
    wall,
    70,
    40,
    (s, t) => [XL + s * 7.7, t * 3.6, BACK],
    (s, t) => [(s * 7.7) / 4.5, t],
  );
  const back = part('back', { tex: 'back', kind: 'print' });
  sheet(back, 40, 14, (s, t) => [XL + 0.1 + s * 7.45, 0.75 + t * 2.05, BACK + 0.06]);
  const painted = part('painted', { kind: 'sheet', color: [0.5, 0.33, 0.03] });
  sheet(painted, 170, 14, (s, t) => [XR - 0.02 * Math.abs(Math.sin(s * 170)), t * 3.6, BACK + s * 8.3]);
  const compound = part('compound', { kind: 'plain', color: [0.3, 0.255, 0.2] });
  sheet(
    compound,
    60,
    14,
    (s, t) => [-34 + s * 27.2, t * 2.5, -1.6],
    (s, t) => [(s * 27.2) / 4.5, t * 0.7],
  );
  sheet(
    compound,
    60,
    14,
    (s, t) => [4 + s * 26, t * 2.5, -6.6],
    (s, t) => [(s * 26) / 4.5, t * 0.7],
  );

  // office: painted plaster with the counter window, then its blank street face
  const office = part('office', { tex: 'office' });
  sheet(office, 60, 80, (s, t) => [XR, t * 3.6, -3.1 + s * 2.7]);
  const plaster = part('plaster', { color: [0.62, 0.38, 0.045] });
  const front = part('front', { tex: 'front', kind: 'print' });
  sheet(front, 50, 50, (s, t) => [XR + s * 3.2, t * 3.6, -0.4]);
  sheet(plaster, 30, 30, (s, t) => [XR + 3.2, t * 3.6, -0.4 - s * 2.7]);
  sheet(plaster, 40, 10, (s, t) => [XR + s * 3.2, 3.6, -0.4 - t * 2.7]);
  const metal = part('metal', { kind: 'sheet', color: [0.42, 0.42, 0.41] });
  for (const y of [0.8, 2.27]) box(metal, XR - 0.07, y, -2.55, XR + 0.01, y + 0.045, -1.12, 0.12);
  for (const z of [-2.55, -1.74, -1.14]) box(metal, XR - 0.05, 0.84, z, XR + 0.01, 2.28, z + 0.04, 0.12);
  // tin lean-to over the office, and the boards standing along the street
  const awning = part('awning', { kind: 'sheet', color: [0.24, 0.22, 0.2] });
  sheet(awning, 200, 14, (s, t) => {
    const x = XR - 0.35 + s * 4;
    return [x, 3.98 - t * 0.32 + 0.02 * Math.sin(x * 60), -3.2 + t * 3.7];
  });
  const agni = part('agniboard', { tex: 'agniboard', kind: 'print' });
  sheet(agni, 20, 14, (s, t) => [XR + 1.5 + s * 1.95, 0.05 + t * 1.3, 0.2 - t * 0.35]);
  const surya = part('suryadev', { tex: 'suryadev', kind: 'print' });
  sheet(surya, 24, 12, (s, t) => [-10.7 + s * 3.4, 1.75 + t * 1.46, -1.5]);
  const tiscon = part('tisconwall', { tex: 'tisconwall', kind: 'print' });
  sheet(tiscon, 24, 14, (s, t) => [-10.5 + s * 2.5, t * 1.7, -1.42]);

  // the gate: the long signboard on its posts, with the counter that stands beside it
  const GATE = 12;
  const arch = part('arch', { tex: 'arch', kind: 'print', gate: true });
  sheet(arch, 90, 14, (s, t) => [-5.8 + s * 10, 4.35 + t * 1.475, GATE]);
  const iron = part('iron', { kind: 'sheet', color: [0.035, 0.035, 0.04], gate: true });
  box(iron, -5.8, 4.27, GATE - 0.35, 4.2, 4.35, GATE + 0.02, 0.4);
  box(iron, -5.8, 5.825, GATE - 0.35, 4.2, 5.86, GATE + 0.02, 0.4);
  box(iron, -5.82, 4.27, GATE - 0.35, -5.8, 5.86, GATE + 0.02, 0.3);
  box(iron, 4.2, 4.27, GATE - 0.35, 4.22, 5.86, GATE + 0.02, 0.3);
  sheet(iron, 40, 8, (s, t) => [4.2 - s * 10, 4.3 + t * 1.55, GATE - 0.33]);
  for (const x of [-5.2, 3.65]) box(iron, x - 0.06, 0, GATE - 0.22, x + 0.06, 6.0, GATE - 0.1, 0.2);
  const rimTop = part('lid', { kind: 'sheet', color: [0.2, 0.2, 0.19] });
  const counter = part('counter', { tex: 'counter', kind: 'print' });
  const CX = 3.3,
    CZ = 4.7;
  sheet(
    counter,
    12,
    12,
    (s, t) => [CX + s * 1.1, 0.03 + t * 1.12, CZ + 0.8],
    (s, t) => [s * 0.665, t],
  );
  for (const [x, z0, dz] of [
    [CX + 1.1, CZ + 0.8, -0.8],
    [CX, CZ, 0.8],
  ])
    sheet(
      counter,
      8,
      12,
      (s, t) => [x, 0.03 + t * 1.12, z0 + s * dz],
      (s, t) => [0.67 + s * 0.33, t],
    );
  box(rimTop, CX - 0.04, 1.15, CZ - 0.04, CX + 1.14, 1.2, CZ + 0.84, 0.2);

  const cap = part('cap', { color: [0.3, 0.29, 0.27] });
  box(cap, XR - 0.12, 3.6, -3.15, XR + 3.2, 3.7, -0.32, 0.15);

  // blue pillar and folding gate
  const blue = part('blue', { kind: 'sheet', color: [0.022, 0.04, 0.1] });
  box(blue, XR - 0.1, 0, -3.36, XR + 0.05, 3.1, -3.12, 0.12);
  sheet(blue, 160, 24, (s, t) => [XR - 0.03 - 0.035 * Math.abs(Math.sin(s * 60)), 0.05 + t * 2.6, -5.7 + s * 2.34]);

  // roof sheets (front faces down), battens, rafters
  const tin = part('tin', { kind: 'sheet', color: [0.2, 0.175, 0.15] });
  const slope = (x0, x1) =>
    sheet(tin, 14, 560, (s, t) => {
      const x = x1 + (x0 - x1) * s, // right to left, so the front faces down
        z = FRONT + 0.55 + t * (BACK - FRONT - 0.55);
      return [x, roofY(x) + 0.018 * Math.sin(t * 760), z];
    });
  slope(EAVE, PEAK);
  slope(PEAK, 1.15);
  const bamboo = part('bamboo', { kind: 'wood', color: [0.27, 0.17, 0.085] });
  for (let z = FRONT + 0.4; z > BACK; z -= 0.95) {
    pole(bamboo, [EAVE - 0.05, roofY(EAVE) - 0.1, z], [PEAK, roofY(PEAK) - 0.1, z + R(-0.05, 0.05)], 0.038);
    pole(bamboo, [1.1, roofY(1.1) - 0.1, z], [PEAK, roofY(PEAK) - 0.1, z + R(-0.05, 0.05)], 0.038);
  }
  for (const x of [-5.8, -4.95, -4.1, -3.2, -2.3, -1.6, -0.8, 0.1, 0.9])
    pole(bamboo, [x, roofY(x) - 0.055, FRONT + 0.5], [x, roofY(x) - 0.055, BACK], 0.03, 0.02);

  // posts, tie beams, braces
  const wood = part('wood', { kind: 'wood', color: [0.2, 0.135, 0.085] });
  for (const [i, z] of [FRONT, -5.6, -8.4, -11.2].entries()) {
    pole(wood, [-4.35, 0, z], [-4.35, 2.62, z], i ? 0.06 : 0.085, 0.035);
    if (i) pole(wood, [-1.5, 0, z], [-1.5, 2.6, z], 0.055, 0.03);
    pole(wood, [EAVE, 2.56, z], [XR, 2.56, z], 0.055, 0.03);
    pole(wood, [-4.33, 1.55, z], [-3.3, 2.52, z], 0.045, 0.02);
    pole(wood, [PEAK, 2.6, z], [PEAK, roofY(PEAK) - 0.12, z], 0.045, 0.01);
  }

  // gable sheeting and signboard
  const gable = part('gable', { kind: 'sheet', color: [0.2, 0.235, 0.24] });
  const gz = FRONT - 0.03;
  sheet(gable, 60, 130, (s, t) => {
    const x = EAVE + 0.1 + s * (XR - EAVE - 0.1),
      y = 2.62 + t * (roofY(x) - 0.06 - 2.62);
    return [x, y, gz + 0.014 * Math.sin(y * 82)];
  });
  // sheeting that closes the shed above the back wall and the gate
  sheet(gable, 40, 14, (s, t) => {
    const x = EAVE + s * (1.15 - EAVE);
    return [x, 3.55 + t * (roofY(x) - 3.55), BACK + 0.05];
  });
  sheet(gable, 60, 12, (s, t) => [XR + 0.03, 2.55 + t * 1.25, BACK + s * (-3.1 - BACK)]);
  const board = part('sign', { tex: 'sign' });
  sheet(board, 80, 30, (s, t) => [-3.45 + s * 4.11, 2.58 + t * 1.44, FRONT + 0.1]);
  const rim = part('rim', { kind: 'sheet', color: [0.25, 0.25, 0.26] });
  box(rim, -3.47, 2.555, FRONT + 0.04, 0.68, 2.58, FRONT + 0.12, 0.15);
  box(rim, -3.475, 2.555, FRONT + 0.04, -3.45, 4.02, FRONT + 0.12, 0.15);
  box(rim, 0.66, 2.555, FRONT + 0.04, 0.685, 4.02, FRONT + 0.12, 0.15);
  box(rim, -3.47, 4.02, FRONT + 0.04, 0.68, 4.045, FRONT + 0.12, 0.15);

  // coconut palms and scrub behind the yard
  const trunk = part('trunk', { kind: 'wood', color: [0.2, 0.16, 0.12] });
  const leaf = part('leaf', { kind: 'leaf', color: [0.085, 0.14, 0.04] });
  for (const [px, pz, ph] of [
    [-9.5, -17, 8.6],
    [-6, -20, 10.2],
    [-2.2, -18, 9.1],
    [2.4, -19, 10.6],
    [6.2, -16.5, 8.4],
    [10.5, -20, 9.8],
    [-14, -19, 9.4],
    [15, -18, 8.8],
  ]) {
    const lean = R(-0.9, 0.9);
    const pts = [];
    for (let i = 0; i <= 10; i++) pts.push([px + lean * (i / 10) ** 2, (ph * i) / 10, pz]);
    tube(trunk, pts, (t) => 0.2 - t * 0.09, 7);
    for (let f = 0; f < 17; f++) {
      const yaw = (f / 17) * Math.PI * 2 + R(-0.15, 0.15),
        rise = R(-0.25, 0.95),
        ln = R(2.5, 3.3),
        cs = Math.cos(yaw),
        sn = Math.sin(yaw);
      const rib = (t) => [px + lean + cs * ln * t, ph + rise * ln * t * 0.8 - 1.9 * t * t, pz + sn * ln * t];
      // leaflets hang off both sides of the rib
      for (let k = 1; k <= 15; k++)
        for (const side of [-1, 1]) {
          const t = k / 15,
            a = rib(t - 0.05),
            b = rib(t),
            w = 0.62 * Math.sin(Math.PI * (0.12 + t * 0.85)),
            n = leaf.pos.length / 3;
          leaf.pos.push(...a, ...b, b[0] - sn * side * w + cs * 0.2, b[1] - w * 0.55, b[2] + cs * side * w + sn * 0.2);
          leaf.uv.push(0, t, 0, t, 1, t);
          leaf.idx.push(n, side > 0 ? n + 1 : n + 2, side > 0 ? n + 2 : n + 1);
        }
    }
  }
  for (let i = 0; i < 74; i++) {
    const bx = R(-34, 30),
      bz = R(-21, -17.5),
      br = R(1.2, 2.6),
      top = R(1.6, 3.6);
    // a dark heart, so sky does not show between the leaves
    sheet(leaf, 8, 5, (s, t) => {
      const a = s * Math.PI * 2,
        e = -0.6 + t * 2.1,
        k = br * 0.84;
      return [
        bx - Math.cos(a) * Math.cos(e) * k * 1.25,
        top + Math.sin(e) * k,
        bz - 0.3 + Math.sin(a) * Math.cos(e) * k * 0.9,
      ];
    });
    for (let k = 0; k < 170; k++) {
      const a = R(0, Math.PI * 2),
        e = R(-0.2, 1.5),
        d = br * R(0.72, 1.08),
        c = [
          bx + Math.cos(a) * Math.cos(e) * d * 1.25,
          top + Math.sin(e) * d,
          bz + Math.abs(Math.sin(a)) * Math.cos(e) * d,
        ],
        w = R(0.08, 0.19),
        q = R(0, 6.3),
        n = leaf.pos.length / 3;
      for (let v = 0; v < 3; v++) {
        const g = q + v * 2.09;
        leaf.pos.push(
          c[0] + Math.cos(g) * w * (v ? 0.8 : 1.6),
          c[1] + Math.sin(g) * w * (v ? 0.8 : 1.6),
          c[2] + Math.sin(g * 2 + i) * w,
        );
        leaf.uv.push(0, 0);
      }
      leaf.idx.push(n, n + 1, n + 2);
    }
  }

  // festival bunting
  const flags = [
    part('flagSilver', { color: [0.6, 0.6, 0.58] }),
    part('flagGold', { color: [0.6, 0.36, 0.06] }),
    part('flagGreen', { color: [0.05, 0.26, 0.13] }),
    part('flagRed', { color: [0.45, 0.05, 0.05] }),
  ];
  for (const [z, y, sag] of [
    [FRONT + 0.16, 2.52, 0.1],
    [-3.7, 2.5, 0.22],
    [-5.2, 2.55, 0.28],
    [-7, 2.5, 0.25],
    [-9.2, 2.5, 0.25],
  ])
    for (let x = -5.8; x < 0.6; x += 0.17) {
      const t = (x + 5.8) / 6.4,
        top = y - sag * 4 * t * (1 - t),
        w = 0.055,
        q = R(-0.5, 0.5),
        p = flags[Math.floor(rnd() * 4)],
        b = p.pos.length / 3;
      p.pos.push(x - w, top, z, x + w, top, z + q * 0.03, x + R(-0.02, 0.02), top - 0.17, z + q * 0.09);
      p.uv.push(0, 0, 1, 0, 0.5, 1);
      p.idx.push(b, b + 2, b + 1);
    }

  // steel: hairpin bundles, loops to the front
  const rods = part('rods', { kind: 'steel', color: [0.085, 0.088, 0.095] });
  const tags = part('tags', { tex: 'tag' });
  const lumps = part('lumps', { color: [0.24, 0.22, 0.2] });
  const stack = [];
  const LEG = 9; // segments along each straight leg
  // [column, height in bundles, where the loops face the yard, length]
  for (const [x, n, z, ln] of [
    [-6.25, 3, -2.95, 7],
    [-5.68, 3, -2.95, 7],
    [-5.1, 4, -2.9, 7],
    [-1.18, 4, -3.0, 6.5],
    [-0.62, 2, -2.9, 6.5],
    [-4.0, 4, -5.7, 7],
    [-3.42, 5, -5.8, 7],
    [-2.84, 4, -5.7, 7],
    [-2.26, 3, -5.7, 7],
  ])
    for (let l = 0; l < n; l++) stack.push([x + (l % 2) * 0.05, l, z - l * 0.1, ln]);
  for (const [x, l, z, ln] of stack) {
    const y0 = 0.09 + l * 0.25;
    for (let a = 0; a < 5; a++)
      for (let b = 0; b < 5; b++) {
        const r = 0.07 + b * 0.046 + R(-0.014, 0.014),
          y = y0 + a * 0.05 + R(-0.012, 0.012),
          zc = z - 0.25 + R(-0.1, 0.1),
          droop = R(0.0, 0.07),
          p1 = R(0, 6),
          p2 = R(0, 6),
          cx = x + R(-0.015, 0.015),
          pts = [];
        const leg = (side, t) => {
          const spread = 1 + 0.12 * Math.sin(t * 5 + p1);
          return [cx + side * r * spread + 0.02 * Math.sin(t * 9 + p2), y + 0.014 * Math.sin(t * 14 + p1), zc - t * ln];
        };
        for (let i = LEG; i >= 1; i--) pts.push(leg(-1, i / LEG));
        for (let i = 0; i <= 10; i++) {
          const q = (i / 10) * Math.PI;
          pts.push([cx - r * Math.cos(q), Math.max(0.02, y - droop * Math.sin(q)), zc + r * 1.35 * Math.sin(q)]);
        }
        for (let i = 1; i <= LEG; i++) pts.push(leg(1, i / LEG));
        tube(rods, pts, 0.0135, 5);
      }
    for (let i = 0; i < 4; i++) {
      const q = R(0.45, Math.PI - 0.45),
        tx = x - 0.26 * Math.cos(q),
        tz = z - 0.25 + 0.37 * Math.sin(q) + 0.01,
        ty = y0 + R(0.08, 0.27),
        yaw = R(-1, 1),
        tilt = R(-0.05, 0.05),
        cw = 0.042 * Math.cos(yaw),
        sw = 0.042 * Math.sin(yaw);
      sheet(tags, 1, 1, (s, t) => [
        tx + (s * 2 - 1) * cw + (1 - t) * tilt,
        ty - 0.15 + t * 0.15,
        tz + (s * 2 - 1) * sw + (1 - t) * 0.05,
      ]);
    }
    if (!l) box(lumps, x - 0.22, 0, z - 0.42, x + 0.2, 0.075, z - 0.2, 0.1);
  }
  const stakes = part('stakes', { kind: 'steel', color: [0.14, 0.085, 0.055] });
  for (const [x, z] of [
    [-4.72, -3.3],
    [-1.5, -3.2],
    [-0.9, -3.1],
    [-0.28, -3.2],
    [-3.72, -6.0],
    [-3.13, -6.1],
    [-2.55, -6.0],
  ])
    tube(
      stakes,
      [0, 0.4, 0.8, 1.25].map((y) => [x + y * 0.04, y, z]),
      0.03,
      6,
    );

  return parts;
}
