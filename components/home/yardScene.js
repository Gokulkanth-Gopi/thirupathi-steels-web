import * as THREE from 'three';
import { createCrane } from './crane';
import { BED, LOAD, createBundle, createTruck, seat } from './truck';
import { buildYard } from './yardModel.mjs';

const DIR = '/images/hero/yard/';
const STACK = { x: -2.75, z: -1.95 }; // middle of the delivered pile
const SKY = new THREE.Color(0.95, 0.78, 0.6);
const SUN = new THREE.Vector3(-0.55, 0.42, 0.72).normalize(); // low evening sun, matches scripts/yard/bake.py
const ss = (a, b, x) => {
  x = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return x * x * (3 - 2 * x);
};

const NOISE = `float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+1.),f.x),f.y),f.z);}
float fb(vec3 p){return .5*n3(p)+.27*n3(p*2.1)+.15*n3(p*4.3)+.08*n3(p*9.1);}`;

const VERT = `attribute vec4 light;varying vec3 vP,vN,vL;varying vec2 vUv;varying float vD;
void main(){vP=position;vN=normal;vUv=uv;vL=light.rgb*light.rgb*4.;vec4 m=modelViewMatrix*vec4(position,1.);vD=-m.z;gl_Position=projectionMatrix*m;}`;

const FRAG = `uniform vec3 tint,sky,sun;uniform sampler2D map;varying vec3 vP,vN,vL;varying vec2 vUv;varying float vD;
${NOISE}float tmt(float w,float a){a=fract(a);float s=fract(a*2.),h=step(.5,a)*2.-1.,r=abs(fract(w+(s-.5)*.8*h)*2.-1.);
return max(smoothstep(.5,.86,r)*smoothstep(.04,.3,s)*smoothstep(.96,.7,s),smoothstep(.09,.03,min(s,1.-s)));}
void main(){
 vec3 c=tint;float gloss=0.;
 #ifdef TEX
 c=texture2D(map,vUv).rgb;
 #endif
 #ifdef PRINT
 c*=.66;
 #endif
 #ifdef GROUND
 float big=fb(vP*vec3(.33,1.,.33)),grit=n3(vP*34.),track=0.;
 for(int i=0;i<2;i++){float d=abs(vP.z-(i==0?1.95:3.98)+.12*sin(vP.x*.35));track+=smoothstep(.17,.1,d)*(.65+.35*step(.5,fract(vP.x*5.+d*3.)));}
 c*=mix(.62,1.4,big)*mix(.85,1.15,fb(vP*7.));c=mix(c,c*vec3(1.12,.98,.82),smoothstep(.4,.7,fb(vP*.6+3.)));
 c*=1.-.3*track*smoothstep(5.,3.,abs(vP.x+3.)*.35);c=mix(c,vec3(.33,.30,.27)*(.6+.8*n3(vP*9.)),smoothstep(.83,.9,grit)*.25);
 #endif
 #ifdef STEEL
 float w=vUv.x*34.,a=vUv.y,fw=fwidth(w),rib=mix(tmt(w,a),.3,smoothstep(.3,.8,fw));
 c=mix(vec3(.085,.09,.10),vec3(.22,.22,.225),fb(vP*3.))*mix(.7,2.1,rib);gloss=.5+.9*rib;
 #endif
 #ifdef LEAF
 c*=mix(.45,1.5,n3(vP*2.3))*mix(.35,1.45,n3(vP*11.))*mix(vec3(1.),vec3(1.5,1.25,.7),smoothstep(.55,.8,fb(vP*.7)));gloss=.1;
 #endif
 #ifdef WOOD
 c*=mix(.55,1.45,fb(vec3(vUv.x*2.2,vUv.y*7.,vP.x)))*mix(.8,1.15,n3(vP*40.));gloss=.06;
 #endif
 #ifdef SHEET
 float ru=fb(vP*vec3(1.4,2.2,1.4));c*=mix(.7,1.3,fb(vP*5.));c=mix(c,vec3(.22,.115,.06),smoothstep(.5,.8,ru)*.35);gloss=.12;
 #endif
 #if defined(PLASTER)||defined(PLAIN)
 c*=mix(.82,1.15,fb(vP*2.4));
 #endif
 vec3 n=normalize(vN),v=normalize(cameraPosition-vP),l=vL*1.12+vec3(.10,.10,.11);
 if(gloss>0.){vec3 h=normalize(sun+v);l*=1.+gloss*(3.*pow(max(dot(n,h),0.),28.)+.9*pow(1.-abs(dot(n,v)),3.));}
 c*=l;c=mix(c,vec3(.16,.13,.10),.22*smoothstep(5.,17.,vD)*step(vP.z,-2.6)*step(vP.x,.9));c=mix(c,sky,smoothstep(32.,85.,vD));
 gl_FragColor=vec4(c*.84,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

/** The Salem yard, modelled in 3D and lit by light baked in Blender (scripts/yard/bake.sh). */
export function createYardScene(renderer, post, environment, onLoad) {
  const scene = new THREE.Scene();
  scene.environment = environment; // reflections on the truck, crane and steel
  scene.environmentIntensity = 0.4;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(55, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { sky: { value: SKY } },
      vertexShader:
        'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform vec3 sky;varying vec3 d;${NOISE}
void main(){vec3 n=normalize(d);float h=max(n.y,0.);vec3 c=mix(mix(sky,vec3(.50,.60,.72),smoothstep(0.,.24,h)),vec3(.13,.29,.54),smoothstep(.10,.55,h));c+=vec3(1.,.55,.25)*.55*pow(max(dot(n,normalize(vec3(-.75,.12,-.6))),0.),5.);
 vec2 p=n.xz/(h+.16);float f=fb(vec3(p*1.5,1.))*.7+fb(vec3(p*4.2,5.))*.3,m=smoothstep(.47,.68,f)*smoothstep(.02,.16,h);
 c=mix(c,mix(vec3(1.,.80,.62),vec3(.66,.64,.70),smoothstep(.5,.78,f)),m*.75);gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`,
    }),
  );
  dome.renderOrder = -1;
  scene.add(dome);
  const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 140);

  // ---- what moves: the truck and its load, lit live and dimmed under the roof to match the baked light ----
  const indoors = (m) => {
    m.onBeforeCompile = (s) => {
      s.vertexShader =
        'varying float vWz;\n' +
        s.vertexShader.replace(
          '#include <project_vertex>',
          '#include <project_vertex>\nvWz=(modelMatrix*vec4(transformed,1.)).z;',
        );
      s.fragmentShader =
        'varying float vWz;\n' +
        s.fragmentShader.replace(
          '#include <opaque_fragment>',
          '#include <opaque_fragment>\ngl_FragColor.rgb*=mix(1.,mix(.85,.13,smoothstep(-3.2,-7.5,vWz)),smoothstep(-2.3,-3.3,vWz));',
        );
    };
    return m;
  };
  const truck = createTruck(indoors);
  const makeBundle = createBundle(indoors);
  const crane = createCrane(indoors);
  const bundles = Array.from({ length: LOAD.cols * LOAD.rows }, makeBundle);
  const sun = new THREE.DirectionalLight(0xffc78c, 4.6);
  sun.position.copy(SUN).multiplyScalar(18);
  sun.target.position.set(-1.5, 0, 0);
  sun.castShadow = renderer.shadowMap.enabled;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 11, bottom: -9, near: 1, far: 36 });
  sun.shadow.normalBias = 0.05;
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 16).rotateX(-Math.PI / 2),
    new THREE.ShadowMaterial({ opacity: 0.55 }),
  );
  floor.position.set(2, 0.035, 5.4);
  floor.receiveShadow = true;
  // soft contact shadow, also where real shadows are switched off
  const blob = (w, d) => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    x.filter = 'blur(6px)';
    x.fillRect(12, 12, 40, 40);
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(c),
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
      }),
    );
    m.position.y = 0.04;
    return m;
  };
  const under = blob(12, 4.2);
  under.position.x = 1.2;
  truck.add(under);
  const pad = blob(3.4, 8);
  pad.position.set(STACK.x, 0.045, STACK.z);
  const moving = [
    truck,
    crane,
    ...bundles,
    floor,
    pad,
    sun,
    sun.target,
    new THREE.HemisphereLight(0xb9c3d6, 0x9a7a5c, 1.35),
  ];
  scene.add(...moving);

  const LANE = 3; // the truck's line along the road
  const rows = LOAD.rows,
    cols = LOAD.cols;
  /** One lift: where the middle of a row of bundles is at time t (0-1), and its heading. */
  const lift = (x, u0, u1, t) => {
    const go = ss(0.34, 0.86, t),
      high = Math.max(u0 + 0.45, 2.45), // over the side rails and the rest of the load
      z = LANE + (STACK.z - LANE) * go;
    // up, turn above the truck, across between the rails and the beam, then down
    let y = u0 + (high - u0) * ss(0.02, 0.16, t);
    y += (2.1 - y) * ss(LANE - 0.5, 0.7, z);
    y += (u1 - BED + 0.05 - y) * ss(0.8, 0.98, t);
    return [x + (STACK.x - x) * ss(0.12, 0.5, t), y, z, (ss(0.14, 0.42, t) * Math.PI) / 2];
  };

  /** q as in draw(). Read backwards: an empty truck pulls up, the crane loads it row by row, it drives off. */
  const deliver = (q) => {
    const x =
      STACK.x + 19 * Math.pow(1 - ss(0, 0.2, q) * 0.999, 1.4) - 30 * Math.pow(Math.max(0, (q - 0.72) / 0.18), 2);
    truck.position.set(x, 0, LANE);
    truck.drive(x);
    truck.visible = q < 0.9;
    const START = 0.21,
      EACH = 0.165,
      LIFT = 0.76; // share of each turn spent carrying; the rest brings the empty hook back
    let hook = null;
    for (let r = 0; r < rows; r++) {
      const from = rows - 1 - r, // last on, first off
        u0 = seat(from * cols)[1],
        u1 = seat(r * cols)[1],
        s = (q - START - r * EACH) / EACH,
        t = Math.min(1, Math.max(0, s / LIFT)),
        [bx, y, z, yaw] = lift(x, u0, u1, t);
      for (let c = 0; c < cols; c++) {
        const b = bundles[r * cols + c],
          a = seat(c)[0];
        b.position.set(bx + Math.sin(yaw) * a, y, z + Math.cos(yaw) * a);
        b.rotation.y = yaw; // the tagged ends finish towards the viewer
      }
      if (s >= 0 && s <= LIFT) hook = [bx, y, z, yaw, true];
      else if (s > LIFT && s < 1 && r < rows - 1) {
        const k = ss(LIFT, 1, s),
          next = seat((from - 1) * cols)[1];
        hook = [
          STACK.x,
          y + (next - y) * k + 1.5 * Math.sin(k * Math.PI),
          STACK.z + (LANE - STACK.z) * k,
          (1 - k) * (Math.PI / 2),
          false,
        ];
      }
    }
    if (!hook) {
      const done = q > START + EACH;
      const k = done ? ss(START + EACH * (rows - 0.24), 0.8, q) : 1 - ss(0.12, START, q);
      hook = [STACK.x + 3.5 * k, (done ? 1.3 : 2.1) + 3 * k, (done ? STACK.z : LANE) + (done ? 3 * k : 0), 0, false];
    }
    crane.reach(...hook);
    pad.material.opacity = 0.75 * ss(START + EACH * 0.5, START + EACH, q);
  };
  const gate = []; // the street signboard; a phone starts inside it, where it would only crowd the headline
  const textures = {};
  const loader = new THREE.TextureLoader();
  let ready = false;
  let gone = false;
  let step = null; // uploads the scene piece by piece once its shaders are compiled

  const build = (light) => {
    if (gone) return;
    let at = 0;
    for (const p of buildYard()) {
      const count = p.pos.length / 3;
      const rgba = new Uint8Array(count * 4);
      for (let i = 0; i < count; i++) rgba.set(light.subarray((at + i) * 3, (at + i) * 3 + 3), i * 4);
      at += count;

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(p.pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(p.uv, 2));
      geo.setAttribute('light', new THREE.BufferAttribute(rgba, 4, true));
      geo.setIndex(p.idx);
      geo.computeVertexNormals();

      if (p.tex && !textures[p.tex]) {
        const t = loader.load(`${DIR}${p.tex}.webp`, onLoad);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;
        textures[p.tex] = t;
      }
      const defines = {};
      if (p.tex) defines.TEX = 1;
      if (p.name === 'ground' || p.name === 'plaster') defines[p.name.toUpperCase()] = 1;
      if (p.kind !== 'flat') defines[p.kind.toUpperCase()] = 1;
      const mat = new THREE.ShaderMaterial({
        defines,
        side: THREE.DoubleSide,
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: {
          tint: { value: new THREE.Color(...p.color) },
          map: { value: textures[p.tex] || null },
          sky: { value: SKY },
          sun: { value: SUN },
        },
      });
      const mesh = new THREE.Mesh(geo, mat);
      if (p.gate) gate.push(mesh);
      scene.add(mesh);
    }
    post.compile(scene, cam).then(() => {
      step = post.warmer(
        scene,
        cam,
        scene.children.filter((o) => o.isMesh || o.isGroup),
      );
    });
  };

  fetch(DIR + 'light.gz.bin')
    .then((r) =>
      r.ok
        ? new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
        : Promise.reject(new Error(`yard light: ${r.status}`)),
    )
    .then((b) => (window.requestIdleCallback || setTimeout)(() => build(new Uint8Array(b))))
    .catch((e) => console.warn('3D yard unavailable:', e));

  const at = new THREE.Vector3();
  return {
    warm() {
      if (ready || !step) return false;
      if (!step()) {
        ready = true;
        onLoad();
      }
      return true;
    },
    /** q: 1 opening view of the yard, 0 as the loaded truck leaves. cover: pixels hidden by the site header. */
    draw(w, h, q, mx, my, cover) {
      if (!ready) return false;
      const aspect = w / h,
        narrow = 1 - ss(0.6, 1.5, aspect),
        wide = ss(1.1, 1.6, aspect),
        intro = ss(0.78, 0.97, q), // the opening leaves the left side free for the headline
        arrive = ss(0.84, 1, q) * wide; // the first scroll walks in from the road, under the gate sign
      gate.forEach((m) => (m.visible = wide > 0));
      cam.aspect = aspect;
      cam.fov = 46 + narrow * 16;
      cam.position.set(
        -1.2 + mx * 0.22 - narrow * 0.9,
        3.3 - intro * 0.9 - my * 0.1,
        11.6 + narrow * 3.2 - intro * (0.4 + narrow * 2.4) + arrive * 9.8,
      );
      at.set(-1.9 - narrow * 0.3, 2.1 + intro * (0.35 + narrow * 1.5), -6);
      cam.lookAt(at);
      cam.setViewOffset(w, h, -0.2 * wide * intro * w, -cover / 2, w, h);
      deliver(q);
      post.render(scene, cam, { ao: 1.15, rad: 0.55, glow: 0.2 });
      return true;
    },
    dispose() {
      gone = true;
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.map?.dispose();
        o.material?.dispose();
      });
      Object.values(textures).forEach((t) => t.dispose());
    },
  };
}
