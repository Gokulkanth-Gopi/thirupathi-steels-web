import * as THREE from 'three';

/** Camera finish: contact shadows in corners, soft glow, film contrast, warm lights over cool shadows, vignette, grain. */
export function createPost(renderer, lite) {
  const target = new THREE.WebGLRenderTarget(4, 4, {
    type: THREE.HalfFloatType,
    samples: lite ? 2 : 4,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType),
  });
  const uniforms = {
    img: { value: target.texture },
    dep: { value: target.depthTexture },
    inv: { value: new THREE.Matrix4() },
    px: { value: new THREE.Vector2() },
    ao: { value: 0 },
    rad: { value: 1 },
    glow: { value: 0.1 },
    grade: { value: 1 },
  };
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      defines: lite ? {} : { AO: 1 },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `uniform sampler2D img;uniform highp sampler2D dep;uniform mat4 inv;uniform vec2 px;uniform float ao,rad,glow,grade;varying vec2 u;
vec3 at(vec2 p){vec4 v=inv*vec4(vec3(p,texture2D(dep,p).r)*2.-1.,1.);return v.xyz/v.w;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
 vec3 c=textureLod(img,u,0.).rgb;
 #ifdef AO
 if(ao>0.&&texture2D(dep,u).r<.99999){
  vec3 p=at(u),l=p-at(u-vec2(px.x,0.)),r=at(u+vec2(px.x,0.))-p,d=p-at(u-vec2(0.,px.y)),t=at(u+vec2(0.,px.y))-p;
  vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(d.z)<abs(t.z)?d:t));
  float turn=ign(gl_FragCoord.xy)*6.2831,o=0.;vec2 size=clamp(rad/-p.z*vec2(px.x/px.y,1.)*1.1,px*3.,vec2(.12));
  for(int i=0;i<16;i++){float k=(float(i)+.5)/16.,a=turn+float(i)*2.39996;vec3 v=at(u+vec2(cos(a),sin(a))*size*sqrt(k))-p;float q=dot(v,v);
   o+=max(0.,dot(v,n)/sqrt(q+1e-6)-.24)*smoothstep(rad*rad*2.2,rad*rad*.2,q);}
  float dark=clamp(1.-smoothstep(.02,.42,o/16.)*ao*.8,.12,1.);c*=mix(vec3(dark),vec3(1.),dark*vec3(.0,.03,.08));
 }
 #endif
 vec3 g=textureLod(img,u,3.5).rgb*.4+textureLod(img,u,5.).rgb*.35+textureLod(img,u,6.2).rgb*.25;
 c+=max(g-.72,0.)*glow*4.+(g-c)*glow*.22;
 // tone map, then grade in display-like space
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 vec3 s=pow(max(gl_FragColor.rgb,0.),vec3(1./2.2));
 float y=dot(s,vec3(.2126,.7152,.0722));
 vec3 f=mix(s,s*s*(3.-2.*s),.34);
 f=mix(vec3(dot(f,vec3(.2126,.7152,.0722))),f,.93);
 f+=mix(vec3(-.012,.004,.018),vec3(.020,.007,-.018),smoothstep(.2,.8,y));
 vec2 e=(u-.5)*vec2(1.,.9);f*=1.-dot(e,e)*.62;
 f+=(ign(gl_FragCoord.xy+17.)-.5)*.022;
 gl_FragColor.rgb=pow(max(mix(s,f,grade),0.),vec3(2.2));
 #include <colorspace_fragment>
}`,
    }),
  );
  quad.frustumCulled = false;
  const stage = new THREE.Scene();
  stage.add(quad);
  const flat = new THREE.Camera();
  const size = new THREE.Vector2();
  return {
    target,
    resize() {
      renderer.getDrawingBufferSize(size);
      target.setSize(size.x, size.y);
      uniforms.px.value.set(1 / size.x, 1 / size.y);
    },
    /** ao: strength of contact shadows, rad: their reach in metres. */
    render(scene, cam, { ao = 0, rad = 1, glow = 0.1, grade = 1 }) {
      uniforms.inv.value.copy(cam.projectionMatrixInverse);
      Object.entries({ ao, rad, glow, grade }).forEach(([k, v]) => (uniforms[k].value = v));
      renderer.setRenderTarget(target);
      renderer.render(scene, cam);
      renderer.setRenderTarget(null);
      renderer.render(stage, flat);
    },
    /** Compile for the off-screen target; the shaders differ from ones that draw straight to the page. */
    async compile(scene, cam) {
      renderer.setRenderTarget(target);
      const done = renderer.compileAsync(scene, cam);
      renderer.setRenderTarget(null);
      await done;
    },
    /**
     * Drawing a scene for the first time uploads all of it at once and freezes the page. This returns a step
     * function that draws one object at a time into a single pixel; it returns false when nothing is left.
     */
    warmer(scene, cam, objects) {
      const queue = [...objects];
      return () => {
        const one = queue.pop();
        if (!one) return false;
        const seen = objects.map((o) => o.visible);
        objects.forEach((o) => (o.visible = o === one));
        const culled = [];
        one.traverse((o) => o.frustumCulled && culled.push(o) && (o.frustumCulled = false));
        target.scissorTest = true;
        target.scissor.set(0, 0, 1, 1);
        renderer.setRenderTarget(target);
        renderer.render(scene, cam);
        renderer.setRenderTarget(null);
        target.scissorTest = false;
        objects.forEach((o, i) => (o.visible = seen[i]));
        culled.forEach((o) => (o.frustumCulled = true));
        return true;
      };
    },
    dispose() {
      target.depthTexture.dispose();
      target.dispose();
      quad.geometry.dispose();
      quad.material.dispose();
    },
  };
}
