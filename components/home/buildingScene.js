import * as THREE from 'three';
import { BED, CELLS, LOAD, createTruck, seat } from './truck';
import { createPost } from './post';
import { createYardScene } from './yardScene';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
  ss = (a, b, x) => {
    x = clamp((x - a) / (b - a));
    return x * x * (3 - 2 * x);
  },
  mix = (a, b, t) => a + (b - a) * t;
let seed = 7;
const rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  },
  R = (a, b) => a + rnd() * (b - a);

// All sizes in metres, Z up.
const FH = 3.2,
  NX = 4,
  NY = 3,
  BAY = 6,
  W = NX * BAY,
  D = NY * BAY,
  FL = 20,
  H = FL * FH,
  CAGE0 = 5,
  CONC0 = 14,
  KEEP = 31,
  TOP = 44,
  ZT = TOP * FH;
const XS = [...Array(NX + 1)].map((_, i) => -W / 2 + i * BAY),
  YS = [...Array(NY + 1)].map((_, i) => -D / 2 + i * BAY);

// Colour journey, linear RGB: horizon, mid sky, top sky, ground multiplier, cloud-underside multiplier.
const STAGES = [
  [0.26, [0.7, 0.8, 0.89], [0.3, 0.56, 0.86], [0.07, 0.25, 0.6], [1, 1, 1], [1, 1, 1]], // blue morning
  [0.34, [0.6, 0.615, 0.63], [0.44, 0.46, 0.49], [0.3, 0.33, 0.37], [0.8, 0.82, 0.85], [0.95, 0.95, 0.95]], // cement grey
  [0.4, [0.6, 0.615, 0.63], [0.44, 0.46, 0.49], [0.3, 0.33, 0.37], [0.8, 0.82, 0.85], [0.95, 0.95, 0.95]],
  [0.46, [0.055, 0.075, 0.09], [0.03, 0.042, 0.052], [0.015, 0.022, 0.028], [0.24, 0.25, 0.26], [0.14, 0.17, 0.2]], // dark steel
  [0.74, [0.055, 0.075, 0.09], [0.03, 0.042, 0.052], [0.015, 0.022, 0.028], [0.24, 0.25, 0.26], [0.14, 0.17, 0.2]],
  [0.83, [0, 0.15, 0.135], [0, 0.105, 0.095], [0, 0.06, 0.055], [0.46, 0.45, 0.42], [0.08, 0.28, 0.26]], // brand teal
];

// Giant words that stand behind the building: text, height, colour, fade in, fade out.
const WORDS = [
  ['CONCRETE', 97, '#263238', 0.29, 0.41],
  ['STEEL', 72, '#E9ECEE', 0.45, 0.6],
  ['BUNDLED', 23.5, '#FFFFFF', 0.79, 0.905],
];
const WORD_BACK = 45;
// From here on the frame shows the real yard; the hero hides the cut in white.
export const YARD = 0.915;

/**
 * The story runs from the yard to the finished building. The yard is built first and shown as soon as it is
 * ready; the building is prepared behind it. draw(p) takes scene progress, 1 = yard, 0 = finished building, and
 * returns null while there is nothing to show, else how much white should cover the frame and where the close-up
 * callouts point, in CSS pixels.
 */
export function createBuildingScene(canvas, lite, onLoad) {
  // hand the main thread back between steps, so the page stays responsive while the scene is built
  const breathe = () => new Promise((done) => setTimeout(done));
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  // reading the compiler's log makes the page wait for every shader
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== 'production';
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = !lite;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(),
    HORIZON = new THREE.Color(...STAGES[0][1]),
    SKY_MID = new THREE.Color(...STAGES[0][2]),
    SKY_TOP = new THREE.Color(...STAGES[0][3]),
    GROUND = new THREE.Color(1, 1, 1),
    UNDER = new THREE.Color(1, 1, 1),
    TINTS = [HORIZON, SKY_MID, SKY_TOP, GROUND, UNDER];
  const cam = new THREE.PerspectiveCamera(22.9, 1, 2, 4000);
  cam.up.set(0, 0, 1);
  const U = {
    brk: { value: 0 },
    grow: { value: 0 },
    thin: { value: 0 },
    drive: { value: 0 },
    tag: { value: 0 },
    part: { value: 0 },
    dust: { value: 0 },
    hz: { value: HORIZON },
    gnd: { value: GROUND },
  };

  // ---- sky, light, reflections ----
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(3000, 32, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { h: { value: HORIZON }, m1: { value: SKY_MID }, m2: { value: SKY_TOP } },
      vertexShader:
        'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform vec3 h,m1,m2;void main(){float z=normalize(d).z;vec3 c=mix(h,m1,smoothstep(0.,.22,z));c=mix(c,m2,smoothstep(.2,.7,z));
 if(z<0.)c=mix(h,h*.6,smoothstep(0.,-.25,z));gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
    }),
  );
  const SUN = new THREE.Vector3(-0.58, -0.74, 0.52).normalize();
  {
    const s = new THREE.Scene(),
      k = sky.clone();
    k.material = sky.material.clone();
    k.scale.setScalar(0.1);
    s.add(k);
    const b = new THREE.Mesh(
      new THREE.SphereGeometry(26),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(40, 34, 26) }),
    );
    b.position.copy(SUN).multiplyScalar(200);
    s.add(b);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(s, 0.02, 1, 400).texture;
    scene.environmentIntensity = 0.75;
  }
  scene.add(sky);

  const post = createPost(renderer, lite);
  const yard = createYardScene(renderer, post, scene.environment, onLoad);
  let w = 1,
    h = 1,
    building = null,
    gone = false;

  const buildRest = async () => {
    const sun = new THREE.DirectionalLight(0xffe9cf, 3.4);
    scene.add(sun, sun.target);
    if (!lite) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      const c = sun.shadow.camera;
      c.left = c.bottom = -62;
      c.right = c.top = 62;
      c.near = 10;
      c.far = 420;
      sun.shadow.bias = -0.0006;
      sun.shadow.normalBias = 0.12;
    }

    const root = new THREE.Group();
    root.rotation.z = (28 * Math.PI) / 180;
    scene.add(root);

    await breathe();
    // ---- shared shader pieces ----
    const NOISE = `float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+1.),f.x),f.y),f.z);}
float fb(vec3 p){return .5*n3(p)+.27*n3(p*2.1)+.15*n3(p*4.3)+.08*n3(p*9.1);}`;
    // bump from a height in metres, without needing tangents
    const BUMP = `vec3 bump(vec3 n,vec3 p,float h){vec3 a=dFdx(p),b=dFdy(p),r1=cross(b,n),r2=cross(n,a);float d=dot(a,r1);
return normalize(abs(d)*n-sign(d)*(dFdx(h)*r1+dFdy(h)*r2));}`;
    // TMT bar: crescent ribs leaning opposite ways on each half, and two ribs running its length.
    // w counts ribs along the bar, a is the turn around it (0-1).
    const TMT = `float tmt(float w,float a){a=fract(a);float s=fract(a*2.),h=step(.5,a)*2.-1.,r=abs(fract(w+(s-.5)*.8*h)*2.-1.);
return max(smoothstep(.5,.86,r)*smoothstep(.04,.3,s)*smoothstep(.96,.7,s),smoothstep(.09,.03,min(s,1.-s)));}`;
    // blue-grey mill scale, rubbed bright on the rib crests
    const STEEL = `float fw=fwidth(w),rib=mix(tmt(w,a),.3,smoothstep(.3,.75,fw));
float mill=fb(vL*1.9),streak=n3(vec3(w*.35,a*9.,vL.z*.2));
diffuseColor.rgb=mix(vec3(.075,.082,.092),vec3(.19,.198,.205),mill*.7+streak*.3)*mix(.62,1.9,rib);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.10,.06),smoothstep(.55,.8,fb(vL*.8+7.))*.16);`;
    // deeper inside the frame gets less light: a cheap stand-in for ambient occlusion
    const INNER = `float ins=min(${(W / 2).toFixed(1)}-abs(vL.x),${(D / 2).toFixed(1)}-abs(vL.y));`;
    function patch(
      mat,
      { vHead = '', vNormal = '', vPos = '', fHead = '', fColor = '', fClip = '', fBump = '', fEnd = '' },
    ) {
      const f = (s) => {
        Object.assign(s.uniforms, U);
        s.vertexShader =
          'varying vec3 vL;' +
          vHead +
          '\n' +
          s.vertexShader
            .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + vNormal)
            .replace(
              '#include <begin_vertex>',
              '#include <begin_vertex>\n' +
                vPos +
                '\nvL=transformed;\n#ifdef USE_INSTANCING\nvL=(instanceMatrix*vec4(transformed,1.)).xyz;\n#endif\n',
            );
        s.fragmentShader =
          'varying vec3 vL;' +
          fHead +
          '\n' +
          s.fragmentShader
            .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + fClip)
            .replace('#include <color_fragment>', '#include <color_fragment>\n' + fColor)
            .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + fBump)
            .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + fEnd);
      };
      mat.onBeforeCompile = f;
      mat.customProgramCacheKey = () => vHead + vPos + fColor + fClip + fBump;
      return mat;
    }
    const std = (c, rough, metal = 0, o = {}) =>
      new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, ...o });
    function add(m, cast = true) {
      m.castShadow = cast;
      m.receiveShadow = true;
      m.frustumCulled = false;
      root.add(m);
      return m;
    }

    // ---- boxes ----
    const unit = new THREE.BoxGeometry(1, 1, 1),
      M = new THREE.Matrix4(),
      V = new THREE.Vector3(),
      V2 = new THREE.Vector3(),
      Q = new THREE.Quaternion(),
      UP = new THREE.Vector3(0, 1, 0);
    function boxes(list, mat, dz = 0, cast = true) {
      const m = new THREE.InstancedMesh(unit, mat, list.length);
      list.forEach((b, i) => {
        M.makeScale(b[3] - b[0], b[4] - b[1], b[5] - b[2]);
        M.setPosition((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2 + dz);
        m.setMatrixAt(i, M);
      });
      return add(m, cast);
    }
    // merged boxes that carry their own centre, so the shader can throw or scale each one
    function chunks(list, mat) {
      const n = list.length,
        p = new Float32Array(n * 72),
        no = new Float32Array(n * 72),
        c = new Float32Array(n * 72),
        r = new Float32Array(n * 96),
        ix = new Uint32Array(n * 36);
      const up = unit.attributes.position.array,
        un = unit.attributes.normal.array,
        ui = unit.index.array;
      list.forEach((b, i) => {
        const C = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2],
          S = [b[3] - b[0], b[4] - b[1], b[5] - b[2]],
          q = [R(-1, 1), R(-1, 1), R(-1, 1), b[6] ?? 99];
        for (let v = 0; v < 24; v++) {
          for (let k = 0; k < 3; k++) {
            const o = i * 72 + v * 3 + k;
            p[o] = C[k] + up[v * 3 + k] * S[k];
            no[o] = un[v * 3 + k];
            c[o] = C[k];
          }
          for (let k = 0; k < 4; k++) r[i * 96 + v * 4 + k] = q[k];
        }
        for (let k = 0; k < 36; k++) ix[i * 36 + k] = i * 24 + ui[k];
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(no, 3));
      g.setAttribute('aC', new THREE.BufferAttribute(c, 3));
      g.setAttribute('aR', new THREE.BufferAttribute(r, 4));
      g.setIndex(new THREE.BufferAttribute(ix, 1));
      return add(new THREE.Mesh(g, mat));
    }

    await breathe();
    // ---- 1. finished tower ----
    {
      const white = [],
        dark = [],
        teal = [],
        mull = [],
        rail = [],
        pane = [[], [], []];
      for (let f = 0; f <= FL; f++)
        white.push([-W / 2 - 0.45, -D / 2 - 0.45, f * FH - 0.28, W / 2 + 0.45, D / 2 + 0.45, f * FH + 0.28]);
      const facade = (ax, side, ln, half) => {
        const put = (s, a0, a1, d0, d1, z0, z1) => {
          const l = Math.min(side * (half + d0), side * (half + d1)),
            h = Math.max(side * (half + d0), side * (half + d1));
          s.push(ax == 'x' ? [a0, l, z0, a1, h, z1] : [l, a0, z0, h, a1, z1]);
        };
        for (const a of ln) put(white, a - 0.35, a + 0.35, -0.4, 0.5, 0, H);
        for (let b = 0; b < ln.length - 1; b++) {
          const a0 = ln[b] + 0.35,
            a1 = ln[b + 1] - 0.35,
            core = b == (ax == 'x' ? 2 : 1);
          for (let f = 0; f < FL; f++) {
            const z0 = f * FH + 0.28,
              z1 = (f + 1) * FH - 0.28,
              st = (a1 - a0) / 4;
            for (let k = 0; k < 4; k++) {
              const q = rnd();
              put(pane[q < 0.62 ? 0 : q < 0.89 ? 1 : 2], a0 + k * st, a0 + (k + 1) * st, -0.35, -0.25, z0, z1);
              put(mull, a0 + k * st - 0.05, a0 + k * st + 0.05, -0.3, -0.12, z0, z1);
            }
            put(mull, a0, a1, -0.3, -0.14, z0 + 0.75, z0 + 0.85);
            if (core) {
              put(white, a0 - 0.1, a1 + 0.1, 0, 2.1, z0 - 0.56, z0 - 0.28);
              put(rail, a0, a1, 1.95, 2.02, z0 - 0.28, z0 + 0.85);
              put(mull, a0, a1, 1.92, 2.05, z0 + 0.85, z0 + 0.93);
              put(dark, a0 - 0.1, a0 + 0.08, 0, 2.05, z0 - 0.28, z1);
            } else put((f + b) % 5 == 0 ? teal : white, a0, a0 + 0.5, -0.2, 0.12, z0, z1);
          }
        }
      };
      for (const s of [-1, 1]) {
        facade('x', s, XS, D / 2);
        facade('y', s, YS, W / 2);
        white.push(
          [-W / 2 - 0.45, s * (D / 2 + 0.3) - 0.15, H, W / 2 + 0.45, s * (D / 2 + 0.3) + 0.15, H + 1.3],
          [s * (W / 2 + 0.3) - 0.15, -D / 2 - 0.45, H, s * (W / 2 + 0.3) + 0.15, D / 2 + 0.45, H + 1.3],
        );
      }
      dark.push([-5, -4, H, 5, 5, H + 4.2]);
      white.push([-5.6, -4.6, H + 4.2, 5.6, 5.6, H + 4.6]);
      boxes(white, std(0xe9e6df, 0.6), ZT);
      boxes(dark, std(0x3a444a, 0.5), ZT);
      boxes(teal, std(0x008c84, 0.45), ZT);
      boxes(mull, std(0x20282c, 0.4, 0.5), ZT, false);
      [
        [0x2b5872, 0.08],
        [0x55808f, 0.1],
        [0xa8977c, 0.2],
      ].forEach(([c, r], i) => boxes(pane[i], std(c, r, 0.55, { envMapIntensity: 1.5 }), ZT, false));
      boxes(rail, std(0xbcd6dc, 0.08, 0.1, { transparent: true, opacity: 0.42 }), ZT, false);
    }

    await breathe();
    // ---- 2. concrete: floors CONC0..KEEP shatter, the rest stays ----
    const CHUNK = {
      vHead: `attribute vec3 aC;attribute vec4 aR;uniform float brk;varying vec3 vO;
 mat3 rot(vec3 a,float t){float s=sin(t),c=cos(t),k=1.-c;return mat3(c+a.x*a.x*k,a.x*a.y*k+a.z*s,a.x*a.z*k-a.y*s,a.x*a.y*k-a.z*s,c+a.y*a.y*k,a.y*a.z*k+a.x*s,a.x*a.z*k+a.y*s,a.y*a.z*k-a.x*s,c+a.z*a.z*k);}
 float T(){return clamp((brk*1.5-aR.w)/.5,0.,1.);}`,
      vNormal: 'objectNormal=rot(normalize(aR.xyz+.01),T()*7.)*objectNormal;',
      vPos: `vO=position;float t=T();vec2 od=normalize(aC.xy+aR.xy*4.);
 transformed=aC+rot(normalize(aR.xyz+.01),t*7.)*(position-aC)*(1.-smoothstep(.55,1.,t))+vec3((od*9.+aR.xy*5.)*t,(3.+aR.z*3.)*t-58.*t*t);`,
    };
    {
      const L = [],
        CH = 0.62,
        dl = (z) => clamp((z - CONC0 * FH) / ((KEEP - CONC0) * FH)) * 0.82 + R(0, 0.18);
      const cut = (b, nx, ny, nz, loose) => {
        for (let i = 0; i < nx; i++)
          for (let j = 0; j < ny; j++)
            for (let k = 0; k < nz; k++) {
              const f = (a, c, n, m) => a + ((c - a) * m) / n;
              const q = [
                f(b[0], b[3], nx, i),
                f(b[1], b[4], ny, j),
                f(b[2], b[5], nz, k),
                f(b[0], b[3], nx, i + 1),
                f(b[1], b[4], ny, j + 1),
                f(b[2], b[5], nz, k + 1),
              ];
              if (loose) q.push(dl((q[2] + q[5]) / 2));
              L.push(q);
            }
      };
      for (let f = CONC0; f <= TOP; f++) {
        const z = f * FH,
          lo = f < KEEP;
        for (let i = 0; i < NX; i++)
          for (let j = 0; j < NY; j++)
            cut(
              [
                XS[i] - (i ? 0 : 0.3),
                YS[j] - (j ? 0 : 0.3),
                z - 0.22,
                XS[i + 1] + (i < NX - 1 ? 0 : 0.3),
                YS[j + 1] + (j < NY - 1 ? 0 : 0.3),
                z,
              ],
              lo ? 3 : 1,
              lo ? 3 : 1,
              1,
              lo,
            );
        for (const y of YS)
          for (let i = 0; i < NX; i++)
            cut([XS[i], y - 0.29, z - 0.78, XS[i + 1], y + 0.29, z - 0.2], lo ? 4 : 1, 1, 1, lo);
        for (const x of XS)
          for (let j = 0; j < NY; j++)
            cut([x - 0.29, YS[j], z - 0.78, x + 0.29, YS[j + 1], z - 0.2], 1, lo ? 4 : 1, 1, lo);
        if (f < TOP)
          for (const x of XS)
            for (const y of YS)
              cut([x - CH, y - CH, z, x + CH, y + CH, z + FH], lo ? 2 : 1, lo ? 2 : 1, lo ? 3 : 1, lo);
      }
      L.push([-3, -3, (KEEP + 1) * FH, 3, 3, ZT]);
      const o = {
        ...CHUNK,
        fHead: 'varying vec3 vO;' + NOISE + BUMP,
        fBump: 'normal=bump(normal,-vViewPosition,(nn+fb(vO*9.)*.35)*.09*(1.-smoothstep(.05,.3,fwidth(vO.z))));',
        fColor: `float nn=fb(vO*vec3(.9,.9,.35))*.6+fb(vO*3.5)*.4;diffuseColor.rgb*=mix(.55,1.35,nn);
  float ln=fract(vO.z/1.066);diffuseColor.rgb*=1.-.35*(1.-smoothstep(0.,.05+fwidth(ln),min(ln,1.-ln)));${INNER}diffuseColor.rgb*=mix(1.,.3,smoothstep(.8,7.,ins));`,
      };
      const m = chunks(L, patch(std(0xa6abb0, 0.95), o));
      m.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), {
        ...CHUNK,
        vNormal: '',
      });
    }

    await breathe();
    // ---- 3. TMT cage ----
    const cw = 0.5,
      Z0 = CAGE0 * FH - 1,
      BAR = 24, // length of one loose bar
      BARS = []; // centres of the column bars that later come loose
    {
      const rods = [[], []],
        rod = (a, b, r) => rods[r > 0.05 ? 0 : 1].push([a, b, r]),
        Z1 = (KEEP + 1) * FH,
        ts = lite ? 1.1 : 0.66;
      for (const x of XS)
        for (const y of YS) {
          for (const dx of [-cw, 0, cw])
            for (const dy of [-cw, 0, cw])
              if (dx || dy) {
                for (let k = 0; k < 3; k++) BARS.push([x + dx, y + dy, Z0 + BAR * (k + 0.5)]);
                rod([x + dx, y + dy, Z0 + BAR * 3], [x + dx, y + dy, Z1], 0.085);
              }
          const k = cw * 1.13;
          for (let z = Z0 + 0.3; z < Z1; z += ts) {
            const c = [
              [-k, -k],
              [k, -k],
              [k, k],
              [-k, k],
            ];
            for (let i = 0; i < 4; i++) {
              const a = c[i],
                b = c[(i + 1) % 4];
              rod([x + a[0], y + a[1], z], [x + b[0], y + b[1], z], 0.042);
            }
          }
        }
      for (let f = CAGE0; f <= KEEP; f++) {
        const zt = f * FH - 0.27,
          zb = f * FH - 0.72,
          runs = [...YS.map((y) => ['x', y, W / 2]), ...XS.map((x) => ['y', x, D / 2])];
        for (const [ax, o, h] of runs) {
          const P = (a, s, z) => (ax == 'x' ? [a, o + s, z] : [o + s, a, z]);
          for (const s of [-0.22, 0.22]) for (const z of [zt, zb]) rod(P(-h - 0.5, s, z), P(h + 0.5, s, z), 0.06);
          for (let a = -h + 0.8; a < h; a += lite ? 1.6 : 0.8) {
            const q = [P(a, -0.25, zb), P(a, 0.25, zb), P(a, 0.25, zt), P(a, -0.25, zt)];
            for (let i = 0; i < 4; i++) rod(q[i], q[(i + 1) % 4], 0.035);
          }
        }
        const s = lite ? 1.5 : 0.75;
        for (let x = -W / 2 + s; x < W / 2; x += s)
          rod([x, -D / 2 - 0.2, f * FH - 0.12], [x, D / 2 + 0.2, f * FH - 0.12], 0.035);
        for (let y = -D / 2 + s; y < D / 2; y += s)
          rod([-W / 2 - 0.2, y, f * FH - 0.08], [W / 2 + 0.2, y, f * FH - 0.08], 0.035);
      }
      // ties, beams and mesh thin away to nothing, so the long bars can leave
      const THIN = `transformed.xz*=1.-smoothstep(0.,.4,thin*1.4-fract(sin(dot(instanceMatrix[3].xyz,vec3(12.9,78.2,37.7)))*437.5));`;
      const thinDepth = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), {
        vHead: 'uniform float thin;',
        vPos: THIN,
      });
      const mat = patch(std(0xffffff, 0.42, 0.5, { envMapIntensity: 0.9 }), {
        vHead: 'varying float vA,vR;uniform float thin;',
        vPos: THIN + 'vR=uv.x;vA=position.y*length(instanceMatrix[1].xyz)+position.x*.05;',
        fHead: 'varying float vA,vR;' + NOISE + BUMP + TMT,
        fBump: 'normal=bump(normal,-vViewPosition,rib*.022*(1.-smoothstep(.25,.6,fw)));',
        fColor: `${INNER}float w=vA*4.2,a=vR;${STEEL}diffuseColor.rgb*=mix(1.,.4,smoothstep(.8,7.,ins));`,
      });
      rods.forEach((l, k) => {
        const g = new THREE.CylinderGeometry(1, 1, 1, k ? 5 : lite ? 6 : 10, 1, true),
          m = new THREE.InstancedMesh(g, mat, l.length);
        l.forEach(([a, b, r], i) => {
          V.fromArray(a);
          V2.fromArray(b).sub(V);
          const n = V2.length();
          Q.setFromUnitVectors(UP, V2.divideScalar(n));
          V.addScaledVector(V2, n / 2);
          M.compose(V, Q, V2.set(r, n, r));
          m.setMatrixAt(i, M);
        });
        add(m, !k).customDepthMaterial = thinDepth;
      });
    }

    await breathe();
    // ---- 4. the column bars come loose and drop onto a waiting truck as straight tied bundles ----
    const TS = BAR / LOAD.length, // the truck is drawn this much larger than life, to suit the 24 m bars
      AX = new THREE.Vector3(Math.cos(0.38), Math.sin(0.38), 0), // its heading
      truck = createTruck();
    {
      const N = BARS.length,
        RB = LOAD.bar * TS,
        SIDE = new THREE.Vector3(-AX.y, AX.x, 0),
        cell = CELLS.map((c) => [c[0] * RB, c[1] * RB]),
        piles = [];
      for (let i = 0; i < LOAD.cols * LOAD.rows; i++) {
        const [across, up] = seat(i);
        piles.push([across * TS, up * TS, R(-0.4, 0.4)]);
      }
      const from = new Float32Array(N * 4),
        to = new Float32Array(N * 4),
        total = piles.length * cell.length;
      // nearest bars leave first; bars beyond what the stack needs are flown up and out of the frame
      BARS.sort((a, b) => a[2] - b[2] || rnd() - 0.5);
      BARS.forEach((b, i) => {
        const used = i < total,
          pile = piles[Math.min(piles.length - 1, Math.floor(i / cell.length))],
          [cs, cz] = cell[i % cell.length],
          along = pile[2] + R(-0.12, 0.12);
        from.set([...b, used ? (i / total) * 0.9 + R(0, 0.1) : R(0, 0.5)], i * 4);
        V.copy(SIDE)
          .multiplyScalar(pile[0] + cs)
          .addScaledVector(AX, along);
        to.set(used ? [V.x, V.y, pile[1] + cz, 1] : [b[0], b[1], b[2] + 130, 0], i * 4);
      });
      const g = new THREE.InstancedBufferGeometry(),
        c = new THREE.CylinderGeometry(1, 1, BAR, lite ? 8 : 12, 1).rotateX(Math.PI / 2);
      g.index = c.index;
      g.attributes.position = c.attributes.position;
      g.attributes.normal = c.attributes.normal;
      g.attributes.uv = c.attributes.uv;
      g.instanceCount = N;
      g.setAttribute('aF', new THREE.InstancedBufferAttribute(from, 4));
      g.setAttribute('aT', new THREE.InstancedBufferAttribute(to, 4));
      const MOVE = {
        vHead: `attribute vec4 aF,aT;uniform float grow,drive;varying vec3 vB;varying float vE,vR;
 vec3 turn(vec3 v,vec3 k,float a){return v*cos(a)+cross(k,v)*sin(a)+k*dot(k,v)*(1.-cos(a));}
 float T(){return clamp((grow*1.42-aF.w)/.42,0.,1.);}
 // lie down first, then fall: a bar never swings through the ground
 vec3 lay(vec3 v,float t){float a=smoothstep(0.,.62,t);v=turn(v,vec3(${(-AX.y).toFixed(4)},${AX.x.toFixed(4)},0.),a*1.5708*aT.w);
  return turn(v,vec3(0.,0.,1.),sin(a*3.1416)*(fract(aF.w*91.7)-.5)*1.3*aT.w);}`,
        vNormal: 'objectNormal=lay(objectNormal,T());',
        vPos: `float t=T(),e=smoothstep(0.,.8,t),f=pow(t,2.4);vB=position;vR=uv.x;vE=e*aT.w;
 transformed=lay(vec3(position.xy*mix(.085,${RB},e*aT.w),position.z),t)+vec3(mix(aF.xy,aT.xy,e),mix(aF.z,aT.z,f)+.5*sin(clamp((t-.93)/.07,0.,1.)*3.1416)*aT.w)+vec3(${AX.x.toFixed(4)},${AX.y.toFixed(4)},0.)*drive*step(1.,t)*aT.w;`,
      };
      const m = add(
        new THREE.Mesh(
          g,
          patch(std(0xffffff, 0.42, 0.5, { envMapIntensity: 0.7 }), {
            ...MOVE,
            fHead: 'varying vec3 vB;varying float vE,vR;' + NOISE + BUMP + TMT,
            fBump: 'normal=bump(normal,-vViewPosition,rib*.022*(1.-smoothstep(.25,.6,fw)));',
            // the last lines paint the sawn ends bright
            fColor: `${INNER}float w=vB.z*mix(4.2,3.2,vE),a=vR;${STEEL.replaceAll('vL', '(vL*(1.-vE)+vB*vE)')}
 diffuseColor.rgb*=mix(mix(1.,.4,smoothstep(.8,7.,ins)),1.,vE)*mix(vec3(1.),vec3(1.25,1.07,.9),vE); // cancels the blue of the open sky
 float cut=step(${(BAR / 2 - 0.001).toFixed(3)},abs(vB.z));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.37,.38)*mix(1.,.55,smoothstep(.55,1.,length(vB.xy))),cut*vE);`,
          }),
        ),
      );
      m.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), {
        ...MOVE,
        vNormal: '',
      });

      // straps tighten and tags drop on once a bundle is complete
      const merge = (list) => {
        const P = [],
          Nn = [],
          C = [],
          A = [],
          I = [];
        for (const [geo, mat4, centre, delay] of list) {
          const base = P.length / 3,
            nm = new THREE.Matrix3().getNormalMatrix(mat4),
            q = geo.attributes;
          for (let k = 0; k < q.position.count; k++) {
            P.push(...V.fromBufferAttribute(q.position, k).applyMatrix4(mat4).toArray());
            Nn.push(...V.fromBufferAttribute(q.normal, k).applyMatrix3(nm).normalize().toArray());
            C.push(...centre);
            A.push(delay);
          }
          for (const k of geo.index.array) I.push(base + k);
        }
        const o = new THREE.BufferGeometry();
        o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
        o.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3));
        o.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3));
        o.setAttribute('aD', new THREE.Float32BufferAttribute(A, 1));
        o.setIndex(I);
        return o;
      };
      const basis = new THREE.Matrix4().makeBasis(
          SIDE.clone().negate(),
          new THREE.Vector3(0, 0, 1),
          AX.clone().negate(),
        ),
        hoop = new THREE.TorusGeometry(7.2 * RB, 0.05, 5, 6),
        card = new THREE.BoxGeometry(0.5, 0.8, 0.03),
        straps = [],
        tags = [];
      piles.forEach(([sd, z, al], k) => {
        const at = (along, dz = 0, ds = 0) =>
          SIDE.clone()
            .multiplyScalar(sd + ds)
            .addScaledVector(AX, al + along)
            .setZ(z + dz);
        const delay = (k / piles.length) * 0.6;
        for (const along of [-10.6, -3.6, 3.6, 10.6]) {
          const o = at(along);
          straps.push([hoop, basis.clone().setPosition(o), o.toArray(), delay]);
        }
        const o = at(-BAR / 2 - 0.1, -0.15, R(-0.4, 0.4));
        const tilt = new THREE.Matrix4().makeRotationZ(R(-0.18, 0.18));
        tags.push([card, basis.clone().multiply(tilt).setPosition(o), [o.x, o.y, o.z + 0.5], delay + 0.15]);
      });
      const pop = (scale) => ({
        vHead: 'attribute vec3 aC;attribute float aD;uniform float tag,drive;',
        vPos: `float t=clamp((tag-aD)/.25,0.,1.);transformed=aC+(position-aC)*(t<=0.?0.:${scale})+vec3(${AX.x.toFixed(4)},${AX.y.toFixed(4)},0.)*drive;`,
      });
      add(new THREE.Mesh(merge(straps), patch(std(0x15181a, 0.5, 0.6), pop('mix(1.45,1.,1.-pow(1.-t,3.))'))));
      add(new THREE.Mesh(merge(tags), patch(std(0xffb000, 0.55), pop('1.+2.2*pow(t-1.,3.)+1.2*pow(t-1.,2.)'))));

      const stand = new THREE.Group();
      stand.rotation.set(Math.PI / 2, 0, Math.atan2(AX.y, AX.x), 'ZXY');
      stand.scale.setScalar(TS);
      stand.add(truck);
      root.add(stand);
    }

    await breathe();
    // ---- ground ----
    {
      const g = add(
        new THREE.Mesh(
          new THREE.PlaneGeometry(6000, 6000),
          patch(std(0xa18a70, 1), {
            fHead: 'uniform vec3 hz,gnd;' + NOISE + BUMP,
            fBump: 'normal=bump(normal,-vViewPosition,(g2+g3*.5)*.35*(1.-smoothstep(60.,220.,vViewPosition.z)));',
            fColor: `float g1=fb(vec3(vL.xy*.045,1.)),g2=fb(vec3(vL.xy*.6,4.)),g3=fb(vec3(vL.xy*3.1,9.));diffuseColor.rgb*=mix(.5,1.35,g1*.45+g2*.3+g3*.25)*gnd;`,
            fEnd: `gl_FragColor.rgb=mix(gl_FragColor.rgb,hz,smoothstep(180.,1000.,vViewPosition.z));`,
          }),
        ),
        false,
      );
      g.position.z = -0.02;
    }

    // ---- clouds: lit puff sprites baked once on the CPU ----
    const tex = (() => {
      const n = 256,
        T = 3,
        c = document.createElement('canvas');
      c.width = n * T;
      c.height = n;
      const x = c.getContext('2d'),
        im = x.createImageData(n * T, n);
      const pr = new Uint8Array(65536).map(() => rnd() * 255),
        vn = (X, Y) => {
          const i = Math.floor(X),
            j = Math.floor(Y),
            f = X - i,
            g = Y - j,
            u = f * f * (3 - 2 * f),
            w = g * g * (3 - 2 * g),
            h = (a, b) => pr[(a & 255) + ((b & 255) << 8)] / 255;
          return mix(mix(h(i, j), h(i + 1, j), u), mix(h(i, j + 1), h(i + 1, j + 1), u), w);
        };
      for (let k = 0; k < T; k++) {
        const bl = [...Array(11)].map(() => [R(-0.5, 0.5), R(-0.22, 0.26), R(0.2, 0.36)]),
          d = new Float32Array(n * n);
        for (let j = 0; j < n; j++)
          for (let i = 0; i < n; i++) {
            const X = (i / n) * 2 - 1,
              Y = (j / n) * 2 - 1;
            let b = 0;
            for (const [p, q, r] of bl) {
              const e = 1 - ((X - p) ** 2 + (Y - q) ** 2) / (r * r);
              if (e > 0) b = Math.max(b, e);
            }
            let f = 0,
              a = 0.5,
              s = 5;
            for (let o = 0; o < 5; o++) {
              f += a * vn((X + 3 + k * 7) * s, (Y + 3) * s);
              a *= 0.5;
              s *= 2.1;
            }
            d[j * n + i] = clamp((b * 1.15 + (f - 0.5) * 1.25 - 0.12) * 1.5) * ss(1, 0.72, Math.hypot(X, Y * 1.05));
          }
        const at = (i, j) => d[clamp(j, 0, n - 1) * n + clamp(i, 0, n - 1)];
        for (let j = 0; j < n; j++)
          for (let i = 0; i < n; i++) {
            let o = 0;
            for (let s = 1; s < 7; s++) o += at(Math.round(i - s * 4.2), Math.round(j - s * 5));
            const l = clamp(1.08 - (o / 6) * 0.62 - (j / n) * 0.12),
              q = (j * n * T + k * n + i) * 4;
            im.data[q] = im.data[q + 1] = im.data[q + 2] = l * 255;
            im.data[q + 3] = at(i, j) * 255;
          }
      }
      x.putImageData(im, 0, 0);
      const t = new THREE.CanvasTexture(c);
      t.generateMipmaps = true;
      return t;
    })();
    function puffs(list, uni, frag, order) {
      const n = list.length,
        g = new THREE.InstancedBufferGeometry(),
        q = new THREE.PlaneGeometry(1, 1);
      g.index = q.index;
      g.attributes.position = q.attributes.position;
      g.attributes.uv = q.attributes.uv;
      g.instanceCount = n;
      list.sort((a, b) => b[1] - a[1]);
      g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((l) => l.slice(0, 4))), 4));
      g.setAttribute(
        'iQ',
        new THREE.InstancedBufferAttribute(
          new Float32Array(list.flatMap(() => [Math.floor(rnd() * 3), rnd(), rnd() < 0.5 ? -1 : 1])),
          3,
        ),
      );
      const m = new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          uniforms: { map: { value: tex }, hz: { value: HORIZON }, un: { value: UNDER }, ...uni },
          vertexShader: `attribute vec4 iP;attribute vec3 iQ;varying vec2 u;varying float vd,vb,vr;uniform float part,dust;void main(){vec3 p=iP.xyz;vr=iQ.y;
  p.x+=sign(p.x-6.)*part*90.*smoothstep(40.,-140.,p.y);${uni.dust ? 'p.z-=dust*(18.+20.*iQ.y);' : ''}vec4 mv=modelViewMatrix*vec4(p,1.);mv.xy+=position.xy*vec2(iP.w*iQ.z,iP.w*${uni.dust ? '1.' : '.62'});vd=-mv.z;vb=smoothstep(6.,-10.,cameraPosition.z-p.z);u=vec2((uv.x+iQ.x)/3.,uv.y);gl_Position=projectionMatrix*mv;}`,
          fragmentShader: `uniform sampler2D map;uniform vec3 hz,un;uniform float dust;varying vec2 u;varying float vd,vb,vr;void main(){vec4 t=texture2D(map,u);${frag}
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`,
        }),
      );
      m.frustumCulled = false;
      m.renderOrder = order;
      scene.add(m);
      return m;
    }
    const cl = [],
      nC = lite ? 260 : 560;
    for (let i = 0; i < nC; i++) {
      const y = -150 + Math.pow(rnd(), 1.7) * 1000,
        sp = 70 + (y + 205) * 0.42;
      cl.push([R(-sp, sp) + 12, y, ZT - 9 + R(-7, 9) * (1 + y / 900), R(44, 80) * (1 + Math.max(0, y) / 650)]);
    }
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * Math.PI * 2;
      cl.push([Math.cos(a) * R(20, 27), Math.sin(a) * R(19, 26), ZT - 3 + R(-4, 4), R(26, 44)]);
    }
    puffs(
      cl,
      { part: U.part },
      `float a=t.a*smoothstep(12.,70.,vd)*.96;if(a<.004)discard;vec3 c=mix(vec3(.50,.60,.74),vec3(1.12,1.09,1.05),t.r*t.r);c=mix(c,un*vec3(.60,.65,.71)*(.75+.4*t.r),vb);c=mix(c,hz,smoothstep(300.,1000.,vd));gl_FragColor=vec4(c,a);`,
      2,
    );
    const du = [];
    for (let i = 0; i < (lite ? 24 : 60); i++) {
      const a = rnd() * 6.283;
      du.push([Math.cos(a) * R(8, 19), Math.sin(a) * R(8, 16), R(CONC0, KEEP) * FH + 4, R(14, 30)]);
    }
    puffs(
      du,
      { part: { value: 0 }, dust: U.dust },
      `float life=sin(clamp(dust*1.5-vr*.5,0.,1.)*3.1416);float a=t.a*life*.42;if(a<.004)discard;gl_FragColor=vec4(vec3(.62,.61,.59)*(.6+.6*t.r)*(.35+.65*un),a);`,
      3,
    );
    // solid floor of cloud under the puffs
    {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(5000, 5000),
        new THREE.ShaderMaterial({
          side: THREE.DoubleSide,
          transparent: true,
          depthWrite: false,
          uniforms: { hz: { value: HORIZON }, un: { value: UNDER } },
          vertexShader:
            'varying vec3 w;varying float vd;void main(){w=(modelMatrix*vec4(position,1.)).xyz;vec4 v=viewMatrix*vec4(w,1.);vd=-v.z;gl_Position=projectionMatrix*v;}',
          fragmentShader:
            NOISE +
            `varying vec3 w;varying float vd;uniform vec3 hz,un;void main(){float n=fb(vec3(w.xy*.022,2.)),m=fb(vec3(w.xy*.022+.35,2.));vec3 top=mix(vec3(.62,.71,.83),vec3(1.05,1.03,1.),clamp(.55+(n-m)*3.+n*.35,0.,1.));vec3 bot=vec3(.56,.61,.67)*(.72+.6*n);
 vec3 c=cameraPosition.z>w.z?top:bot*un;c=mix(c,hz,smoothstep(250.,1100.,vd));gl_FragColor=vec4(c,smoothstep(15.,80.,vd));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
        }),
      );
      m.position.z = ZT - 11;
      m.renderOrder = 1;
      scene.add(m);
    }

    await breathe();
    // ---- giant words behind the building ----
    const words = WORDS.map(([text, z, color, from, to]) => {
      const c = document.createElement('canvas'),
        x = c.getContext('2d'),
        map = new THREE.CanvasTexture(c),
        mesh = new THREE.Mesh(
          new THREE.PlaneGeometry(1, 1),
          new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false, depthWrite: false }),
        );
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 4;
      c.height = 360;
      const paint = () => {
        const font = `800 460px ${getComputedStyle(document.documentElement).getPropertyValue('--font-display')}`;
        x.font = font;
        c.width = Math.ceil(x.measureText(text).width) + 20;
        x.font = font;
        x.fillStyle = color;
        x.textBaseline = 'alphabetic';
        x.fillText(text, 10, 345);
        map.dispose();
        map.needsUpdate = true;
      };
      paint();
      mesh.rotation.order = 'ZXY';
      mesh.rotation.x = Math.PI / 2;
      mesh.renderOrder = 4; // after the clouds, which hang far behind
      mesh.frustumCulled = false;
      scene.add(mesh);
      return { mesh, c, z, from, to, paint };
    });

    // ---- camera: p, height, distance, orbit ----
    const K = [
      [0, ZT + 30, 205, 0],
      [0.1, ZT + 27, 205, 0.03],
      [0.23, ZT - 6, 200, 0.06],
      [0.3, ZT - 36, 200, 0.08],
      [0.41, 84, 192, 0.24],
      [0.56, 62, 180, 0.16],
      [0.66, 50, 42, 0.1], // close-up on the ribs
      [0.73, 45, 40, 0.06],
      [0.79, 26, 122, 0.02],
      [0.85, 11, 74, -0.03],
      [1, 11, 74, -0.03],
    ];
    // close-up callouts: a corner bar, a beam cage, a slab mesh
    const ANCHORS = [
      [-W / 2 - cw, -D / 2 - cw, 52.5],
      [-W / 2 + 1.6, -D / 2 - 0.3, 47.7],
      [-W / 2 - cw, -D / 2 - cw, 43.6],
    ].map((a) => new THREE.Vector3(...a).applyAxisAngle(cam.up, root.rotation.z));
    const pin = new THREE.Vector3();
    const key = (p, j) => {
      let i = 0;
      while (i < K.length - 2 && p > K[i + 1][0]) i++;
      const a = K[i],
        b = K[i + 1],
        pr = K[i - 1] || a,
        nx = K[i + 2] || b,
        h = b[0] - a[0],
        t = clamp((p - a[0]) / h);
      const s = (q, r) => (r[j] - q[j]) / (r[0] - q[0] || 1),
        mono = (l, r) => (l * r <= 0 ? 0 : (2 * l * r) / (l + r)),
        d = s(a, b),
        m0 = i ? mono(s(pr, a), d) : 0,
        m1 = i < K.length - 2 ? mono(d, s(b, nx)) : 0,
        t2 = t * t,
        t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * a[j] + (t3 - 2 * t2 + t) * h * m0 + (3 * t2 - 2 * t3) * b[j] + (t3 - t2) * h * m1;
    };
    // compiles in the background where the browser supports it
    await post.compile(scene, cam);
    const lights = [sun, sun.target, root];
    building = {
      warm: post.warmer(scene, cam, [...root.children, ...scene.children.filter((o) => !lights.includes(o))]),
      draw(p, mx, my) {
        cam.aspect = w / h;
        U.brk.value = clamp((p - 0.4) / 0.18);
        U.dust.value = clamp((p - 0.4) / 0.2);
        U.grow.value = clamp((p - 0.74) / 0.1);
        // seen as p falls: the loaded truck drives in, gives up its bars, and drives off
        const roll = 130 * (1 - ss(0.715, 0.765, p)) - 190 * Math.pow(clamp((p - 0.862) / 0.053), 2);
        U.drive.value = p > 0.8 ? roll : 0;
        truck.visible = p > 0.7;
        truck.position.x = roll / TS;
        truck.drive(roll / TS);
        U.thin.value = clamp((p - 0.73) / 0.075);
        U.tag.value = clamp((p - 0.825) / 0.035);
        U.part.value = ss(0.11, 0.28, p);
        let k = 0;
        while (k < STAGES.length - 2 && p > STAGES[k + 1][0]) k++;
        const A = STAGES[k],
          B = STAGES[k + 1],
          f = ss(A[0], B[0], p);
        TINTS.forEach((c, i) => c.setRGB(...A[i + 1].map((v, n) => mix(v, B[i + 1][n], f))));

        // narrow screens centre the building
        const z = key(p, 1),
          end = ss(0.74, 0.86, p),
          a = key(p, 3) + mx * 0.05,
          wide = clamp((w / h - 0.75) / 0.8),
          d = key(p, 2) * (1 + 1.3 * end * (1 - wide)), // the stack is wide: tall screens stand further back
          close = ss(0.58, 0.66, p) * (1 - ss(0.73, 0.8, p)),
          tx = -close * mix(6, 5, wide),
          ty = 0;
        cam.position.set(tx + Math.sin(a) * d, ty - Math.cos(a) * d, z - my * 2.5 * (1 - close * 0.8));
        cam.lookAt(tx, ty, z - my * 1.2 * (1 - close * 0.8));
        // the finished building sits lower, clear of the site header that returns with it
        const bar = 56 * wide * (1 - ss(0.05, 0.14, p));
        cam.setViewOffset(w, h, -0.21 * wide * w, -0.045 * h - bar, w, h);
        cam.updateProjectionMatrix();
        sky.position.copy(cam.position);
        sun.target.position.set(0, 0, Math.max(z - 6, 18));
        sun.position.copy(sun.target.position).addScaledVector(SUN, 210);

        // steel has to stand off the dark and teal backdrops
        scene.environmentIntensity = mix(0.75, 1.05, ss(0.4, 0.5, p));
        sun.intensity = mix(3.4, 4, ss(0.4, 0.5, p));

        const frameW = 2 * Math.tan((cam.fov * Math.PI) / 360) * (d + WORD_BACK) * cam.aspect;
        for (const { mesh, c, z: wz, from, to } of words) {
          const o = ss(from, from + 0.025, p) * (1 - ss(to - 0.025, to, p));
          mesh.visible = o > 0 && w >= 1024; // on small screens the building would cover the word
          if (!mesh.visible) continue;
          const ww = Math.min(frameW * 0.86, 46 * (c.width / c.height)),
            side = -0.21 * wide * frameW;
          mesh.material.opacity = o;
          mesh.rotation.z = a;
          mesh.scale.set(ww, (ww * c.height) / c.width, 1);
          mesh.position.set(
            tx - Math.sin(a) * WORD_BACK + Math.cos(a) * side,
            ty + Math.cos(a) * WORD_BACK + Math.sin(a) * side,
            wz,
          );
        }

        // no contact shadows while clouds stand in front of the building
        post.render(scene, cam, { ao: 1.05 * ss(0.3, 0.34, p), rad: mix(3.2, 1.1, close), glow: 0.12 });
        return {
          mist: ss(ZT + 14, ZT, z) * ss(ZT - 34, ZT - 16, z) * 0.97,
          pins: ANCHORS.map((v) => {
            pin.copy(v).project(cam);
            return [((pin.x + 1) / 2) * w, ((1 - pin.y) / 2) * h];
          }),
        };
      },
      /** Redraw the big words once the web font has arrived. */
      fontReady() {
        words.forEach((o) => o.paint());
      },
      dispose() {
        tex.dispose();
      },
    };
    if (gone) return;
    building.fontReady();
    onLoad();
  };

  return {
    /** Starts the heavy part; call once the yard is on screen. */
    buildRest,
    /** Sends one more object to the graphics card; true if the frame has to be redrawn after it. */
    warm() {
      // several small objects fit in one frame; stop before the page would feel it
      const until = performance.now() + 9;
      let sent = false;
      while (yard.warm() || building?.warm()) {
        sent = true;
        if (performance.now() > until) break;
      }
      return sent;
    },
    resize(nw, nh) {
      w = nw;
      h = nh;
      renderer.setPixelRatio(Math.min(devicePixelRatio, lite ? 1.5 : 1.75));
      renderer.setSize(w, h, false);
      post.resize();
    },
    /** cover: pixels at the top hidden by the site header. */
    draw(p, mx = 0, my = 0, cover = 0) {
      if (p > YARD) return yard.draw(w, h, (p - YARD) / (1 - YARD), mx, my, cover) ? { mist: 0, pins: [] } : null;
      return building ? building.draw(p, mx, my) : { mist: 1, pins: [] };
    },
    /** Redraw the big words once the web font has arrived. */
    fontReady() {
      building?.fontReady();
    },
    dispose() {
      gone = true;
      yard.dispose();
      building?.dispose();
      post.dispose();
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.map?.dispose();
        o.material?.dispose();
        o.customDepthMaterial?.dispose();
      });
      scene.environment.dispose();
      renderer.dispose();
    },
  };
}
