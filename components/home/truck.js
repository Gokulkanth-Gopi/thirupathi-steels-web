import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Real size in metres: x forward, y up, origin on the road under the middle of the bed.
export const BED = 0.97; // height of the load floor
export const LOAD = { cols: 4, rows: 3, across: 0.535, up: 0.448, length: 5.85, bar: 0.0354 };

/** Bars of one bundle, hexagon packed, bottom row first: [across, up] in bar radii. */
export const CELLS = [];
for (let q = -3; q <= 3; q++)
  for (let k = Math.max(-3, -q - 3); k <= Math.min(3, -q + 3); k++) CELLS.push([(q + k / 2) * 2, k * Math.sqrt(3)]);
CELLS.sort((a, b) => a[1] - b[1]);

/** Where bundle i rides on the bed: [across, up]. Fills the floor first. */
export const seat = (i) => [
  ((i % LOAD.cols) - (LOAD.cols - 1) / 2) * LOAD.across,
  BED + 0.225 + Math.floor(i / LOAD.cols) * LOAD.up,
];

function signTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 64;
  const x = c.getContext('2d');
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const paint = () => {
    x.fillStyle = '#00524D';
    x.fillRect(0, 0, 1024, 64);
    x.fillStyle = '#fff';
    x.font = `700 46px ${getComputedStyle(document.documentElement).getPropertyValue('--font-display')}`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('THIRUPATHI STEELS  •  SALEM', 512, 35);
    map.needsUpdate = true;
  };
  paint();
  document.fonts.ready.then(paint);
  return map;
}

function dustTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#f2efe9';
  x.fillRect(0, 0, 256, 256);
  let n = 5;
  const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 900; i++) {
    const r = 2 + rnd() * 26;
    x.fillStyle = `rgba(${rnd() < 0.6 ? '150,128,100' : '255,255,255'},${rnd() * 0.05})`;
    x.beginPath();
    x.ellipse(rnd() * 256, rnd() * 256, r, r * (0.3 + rnd()), rnd() * 3, 0, 7);
    x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** One turn of a TMT bar by four rib pitches: crescent ribs leaning both ways, plus the two long ribs. */
function tmtTextures() {
  const W = 256,
    H = 256,
    PITCH = 4;
  const step = (a, b, x) => {
    x = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return x * x * (3 - 2 * x);
  };
  const height = (x, y) => {
    const a = (((x % W) + W) % W) / W,
      s = (a * 2) % 1,
      lean = a < 0.5 ? -1 : 1,
      f = (y / H) * PITCH + (s - 0.5) * 0.8 * lean + 8,
      r = Math.abs((f % 1) * 2 - 1);
    return Math.max(step(0.5, 0.86, r) * step(0.04, 0.3, s) * step(0.96, 0.7, s), step(0.09, 0.03, Math.min(s, 1 - s)));
  };
  const draw = (pixel, srgb) => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const x = c.getContext('2d'),
      im = x.createImageData(W, H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) im.data.set([...pixel(i, j), 255], (j * W + i) * 4);
    x.putImageData(im, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 16;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const map = draw((i, j) => {
    const v = 82 + 95 * height(i, j) + ((Math.sin(i * 12.9 + j * 78.2) * 43758.5) % 1) * 9;
    return [v, v * 1.015, v * 1.04];
  }, true);
  const normalMap = draw((i, j) => {
    const dx = (height(i - 1, j) - height(i + 1, j)) * 3.2,
      dy = (height(i, j + 1) - height(i, j - 1)) * 3.2,
      l = Math.hypot(dx, dy, 1);
    return [(dx / l + 1) * 127.5, (dy / l + 1) * 127.5, (1 / l + 1) * 127.5];
  });
  return { map, normalMap };
}

/** prep(material) lets each scene add its own shading. */
export function createTruck(prep = (m) => m) {
  const truck = new THREE.Group();
  const std = (color, roughness, metalness = 0) =>
    prep(new THREE.MeshStandardMaterial({ color, roughness, metalness }));
  // sprayed metal under lacquer, with road dust in the roughness
  const dust = dustTexture();
  const paint = (color) =>
    prep(
      new THREE.MeshPhysicalMaterial({
        color,
        map: dust,
        roughness: 0.55,
        roughnessMap: dust,
        metalness: 0.05,
        clearcoat: 0.7,
        clearcoatRoughness: 0.22,
      }),
    );
  const yellow = paint(0xd98f0c),
    white = paint(0xdedad0),
    dark = std(0x17191b, 0.7),
    rubber = std(0x101112, 0.95),
    chrome = std(0x9aa0a4, 0.35, 0.7),
    glass = std(0x39464f, 0.05, 0.85),
    lamp = std(0xfff2d0, 0.2),
    red = std(0xa01010, 0.4),
    plank = std(0x5b3f28, 0.9);
  const add = (geo, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    truck.add(m);
    return m;
  };
  const box = (mat, x0, y0, z0, x1, y1, z1) =>
    add(
      new RoundedBoxGeometry(x1 - x0, y1 - y0, z1 - z0, 2, Math.min(0.03, Math.min(x1 - x0, y1 - y0, z1 - z0) * 0.3)),
      mat,
      (x0 + x1) / 2,
      (y0 + y1) / 2,
      (z0 + z1) / 2,
    );
  /** Side outline pulled across the truck, with softened edges. */
  const body = (pts, half, mat, bevel = 0.05) => {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(...p))), {
      depth: (half - bevel) * 2,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 3,
    });
    return add(g.translate(0, 0, bevel - half), mat);
  };

  // chassis and bed
  for (const s of [-1, 1]) box(dark, -3, 0.6, s * 0.42 - 0.06, 5.1, 0.78, s * 0.42 + 0.06);
  box(plank, -3.1, BED - 0.07, -1.14, 3.1, BED - 0.005, 1.14);
  for (let x = -2.9; x < 3; x += 0.72) box(dark, x, 0.78, -1.1, x + 0.08, BED - 0.07, 1.1);
  const board = prep(new THREE.MeshStandardMaterial({ map: signTexture(), roughness: 0.5 }));
  for (const s of [-1, 1]) {
    box(yellow, -3.12, BED - 0.32, s * 1.17 - 0.03, 3.12, BED + 0.03, s * 1.17 + 0.03);
    const p = add(new THREE.PlaneGeometry(4.4, 0.275), board, 0, BED - 0.145, s * 1.205);
    if (s < 0) p.rotation.y = Math.PI;
    for (let x = -3.05; x <= 3.06; x += 1.22)
      box(white, x - 0.03, BED, s * 1.17 - 0.03, x + 0.03, BED + 0.86, s * 1.17 + 0.03);
    for (const y of [0.3, 0.58, 0.84])
      box(white, -3.08, BED + y - 0.022, s * 1.17 - 0.016, 3.08, BED + y + 0.022, s * 1.17 + 0.016);
  }
  // headboard behind the cab
  for (let z = -1.1; z <= 1.11; z += 0.44) box(white, 3.06, BED, z - 0.025, 3.11, BED + 1.5, z + 0.025);
  for (const y of [0.5, 1, 1.5]) box(white, 3.05, BED + y - 0.03, -1.15, 3.12, BED + y + 0.03, 1.15);

  // cab: yellow below, white above
  body(
    [
      [3.3, 0.62],
      [3.3, 1.6],
      [5.0, 1.6],
      [5.52, 1.44],
      [5.6, 0.62],
    ],
    1.03,
    yellow,
    0.06,
  );
  body(
    [
      [3.34, 1.58],
      [3.36, 2.42],
      [3.5, 2.5],
      [4.36, 2.5],
      [4.5, 2.44],
      [4.98, 1.58],
    ],
    0.98,
    white,
    0.06,
  );
  for (const s of [-1, 1]) {
    const win = new THREE.ShapeGeometry(
      new THREE.Shape(
        [
          [3.72, 1.7],
          [3.72, 2.32],
          [4.32, 2.32],
          [4.68, 1.7],
        ].map((p) => new THREE.Vector2(...p)),
      ),
    );
    const g = add(win, glass, 0, 0, s * 0.988);
    g.material.side = THREE.DoubleSide;
    box(dark, 3.6, 0.7, s * 1.035 - 0.004, 3.615, 1.58, s * 1.035 + 0.004);
    box(dark, 4.72, 1.0, s * 1.035 - 0.004, 4.735, 1.58, s * 1.035 + 0.004);
    box(chrome, 3.75, 1.36, s * 1.05 - 0.015, 3.92, 1.4, s * 1.05 + 0.015);
    box(dark, 4.72, 1.85, s * 1.2 - 0.09, 4.77, 2.2, s * 1.2 + 0.09); // mirror
    box(dark, 4.66, 2.1, s * 1.1 - 0.12, 4.7, 2.13, s * 1.1 + 0.12);
    const l = add(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 20).rotateZ(Math.PI / 2), lamp, 5.6, 1.05, s * 0.74);
    l.castShadow = false;
    box(red, -3.16, BED - 0.28, s * 0.95 - 0.09, -3.12, BED - 0.16, s * 0.95 + 0.09);
  }
  const screen = add(new THREE.PlaneGeometry(1.7, 0.8), glass, 4.785, 2.03, 0);
  screen.rotation.set(0, Math.PI / 2, 0, 'YXZ');
  screen.rotation.x = -Math.atan2(0.48, 0.86);
  box(dark, 5.56, 0.86, -0.56, 5.63, 1.24, 0.56);
  for (let y = 0.91; y < 1.22; y += 0.075) box(chrome, 5.62, y, -0.54, 5.64, y + 0.02, 0.54);
  box(chrome, 5.55, 0.52, -1.08, 5.74, 0.72, 1.08);

  // wheels: front pair, double rears
  const wheels = [];
  const turn = (pts, seg = 40) =>
    new THREE.LatheGeometry(
      pts.map((p) => new THREE.Vector2(...p)),
      seg,
    ).rotateX(Math.PI / 2);
  const tyre = turn([
    [0.25, -0.1],
    [0.36, -0.13],
    [0.41, -0.115],
    [0.43, -0.08],
    [0.432, 0],
    [0.43, 0.08],
    [0.41, 0.115],
    [0.36, 0.13],
    [0.25, 0.1],
  ]);
  const tread = new THREE.BoxGeometry(0.03, 0.014, 0.2);
  const rim = turn([
    [0.26, -0.1],
    [0.262, 0.1],
    [0.24, 0.105],
    [0.225, 0.05],
    [0.16, 0.03],
    [0.1, 0.05],
    [0.09, 0.115],
    [0.0, 0.12],
  ]);
  const steelRim = std(0x8f9296, 0.5, 0.6);
  steelRim.side = THREE.DoubleSide;
  for (const [x, z] of [
    [4.45, 0.95],
    [4.45, -0.95],
    [-1.55, 0.98],
    [-1.55, -0.98],
    [-1.55, 0.68],
    [-1.55, -0.68],
  ]) {
    const t = add(tyre, rubber, x, 0.43, z);
    const face = new THREE.Group();
    if (z < 0) face.rotation.y = Math.PI;
    t.add(face);
    face.add(new THREE.Mesh(rim, steelRim));
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.03, 6).rotateX(Math.PI / 2), chrome);
      bolt.position.set(Math.cos(a) * 0.13, Math.sin(a) * 0.13, 0.05);
      const slot = new THREE.Mesh(new THREE.CircleGeometry(0.026, 14), dark);
      slot.position.set(Math.cos(a + 0.5) * 0.19, Math.sin(a + 0.5) * 0.19, 0.046);
      face.add(bolt, slot);
    }
    const lugs = new THREE.InstancedMesh(tread, rubber, 44);
    const m = new THREE.Matrix4();
    for (let k = 0; k < 44; k++) {
      const a = (k / 44) * Math.PI * 2;
      m.makeRotationZ(a + Math.PI / 2).setPosition(Math.cos(a) * 0.434, Math.sin(a) * 0.434, 0);
      lugs.setMatrixAt(k, m);
    }
    t.add(lugs);
    wheels.push(t);
  }
  // working details: indicators, wipers, steps, mudflaps, roof lamps, tarpaulin roll
  const amber = std(0xe06a00, 0.3);
  const canvas = std(0x2c3b33, 0.95);
  for (const s of [-1, 1]) {
    box(amber, 5.56, 1.2, s * 0.86 - 0.07, 5.63, 1.29, s * 0.86 + 0.07);
    box(dark, 3.95, 0.5, s * 1.02 - 0.09, 4.0, 0.62, s * 1.02 + 0.09);
    box(dark, 3.36, 0.5, s * 1.0 - 0.13, 3.95, 0.54, s * 1.0 + 0.1);
    box(dark, -2.12, 0.16, s * 0.83 - 0.28, -2.09, 0.62, s * 0.83 + 0.28);
    box(dark, 0.4, 0.42, s * 0.78 - 0.18, 1.5, 0.74, s * 0.78 + 0.18);
    box(dark, 3.7, 1.63, s * 1.0 - 0.02, 4.72, 1.68, s * 1.0 + 0.02);
    const wiper = box(dark, 4.95, 1.62, s * 0.4 - 0.32, 4.97, 1.64, s * 0.4 + 0.3);
    wiper.rotation.x = 0.12;
  }
  for (const z of [-0.6, -0.3, 0, 0.3, 0.6]) box(amber, 4.3, 2.52, z - 0.05, 4.38, 2.57, z + 0.05);
  add(new THREE.CylinderGeometry(0.13, 0.13, 1.9, 14).rotateX(Math.PI / 2), canvas, 3.55, 2.64, 0);
  for (const s of [-1, 1]) box(dark, 3.9, 0.88, s * 1.045 - 0.02, 5.0, 0.95, s * 1.045 + 0.02);

  /** Place along its heading; the wheels turn with the distance. */
  truck.drive = (metres) => wheels.forEach((t) => (t.rotation.z = -metres / 0.43));
  return truck;
}

/** One tied bundle, length along x, centred: bars, straps and a yellow mill tag at the rear end. */
export function createBundle(prep = (m) => m) {
  const { bar, length } = LOAD;
  const P = [],
    N = [],
    UV = [],
    C = [],
    I = [];
  const unit = new THREE.CylinderGeometry(bar, bar, length, 10, 1).rotateZ(-Math.PI / 2);
  const { position, normal, uv } = unit.attributes;
  for (const [a, b] of CELLS) {
    const base = P.length / 3,
      dx = (((a * 7.3 + b * 3.1) % 1) - 0.5) * 0.06;
    for (let i = 0; i < position.count; i++) {
      const cap = Math.abs(normal.getX(i)) > 0.5;
      P.push(position.getX(i) + dx, position.getY(i) + b * bar, position.getZ(i) + a * bar);
      N.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      UV.push(cap ? 0 : uv.getX(i), cap ? 0.02 : uv.getY(i) * 32);
      C.push(...(cap ? [0.95, 0.96, 1] : [0.6, 0.6, 0.6]));
    }
    for (const k of unit.index.array) I.push(base + k);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  geo.setIndex(I);

  const { map, normalMap } = tmtTextures();
  const steel = prep(
    new THREE.MeshStandardMaterial({ map, normalMap, vertexColors: true, roughness: 0.42, metalness: 0.45 }),
  );
  const wire = prep(new THREE.MeshStandardMaterial({ color: 0x101214, roughness: 0.6 }));
  const tag = prep(new THREE.MeshStandardMaterial({ color: 0xe08600, roughness: 0.75, side: THREE.DoubleSide }));
  const hoop = new THREE.TorusGeometry(bar * 7.2, 0.011, 5, 6).rotateY(Math.PI / 2);
  const card = new THREE.PlaneGeometry(0.13, 0.2).rotateY(-Math.PI / 2);
  return () => {
    const g = new THREE.Group();
    const put = (geometry, mat, px = 0, py = 0) => {
      const m = new THREE.Mesh(geometry, mat);
      m.position.set(px, py, 0);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    };
    put(geo, steel);
    for (const p of [-2.5, -0.85, 0.85, 2.5]) put(hoop, wire, p);
    put(card, tag, -length / 2 - 0.1, -0.03);
    return g;
  };
}
