// Yakuniy tasvir: burchak soyalari (AO), quyosh nurlari, havo chuqurligi, tiniqlik va rang berish
import * as THREE from '../vendor/three.min.js';

const VS = 'varying vec2 u; void main(){ u = position.xy*.5+.5; gl_Position = vec4(position.xy,0.,1.); }';
const mat = (uniforms, fragmentShader, o) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, ...o });
const val = v => ({ value: v });

export class Post {
  constructor(renderer, scene, camera, view, q) {
    this.r = renderer; this.scene = scene; this.cam = camera; this.view = view; this.lite = false; const H = THREE.HalfFloatType;
    this.a = new THREE.WebGLRenderTarget(4, 4, { type: H, samples: 4 }); this.a.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.h = new THREE.WebGLRenderTarget(4, 4, { type: H, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.b = new THREE.WebGLRenderTarget(4, 4, { type: H, samples: 4 });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.tri = new THREE.Mesh(g); this.tri.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.tri); this.qc = new THREE.Camera();
    this.U = { tC: val(this.a.texture), tD: val(this.a.depthTexture), tH: val(this.h.texture), nf: val(new THREE.Vector2()), tn: val(new THREE.Vector2()), px: val(new THREE.Vector2()), hp: val(new THREE.Vector2()), sun: val(new THREE.Vector3()), sp: val(new THREE.Vector3()), sc: val(new THREE.Color()), fc: val(new THREE.Color()), on: val(1) };
    const lin = 'uniform sampler2D tD; uniform vec2 nf; float Z(vec2 p){ float d=texture2D(tD,p).r; return nf.x*nf.y/(nf.y-d*(nf.y-nf.x)); }\n', N = q.name === 'ultra' ? 20 : 12;
    // yarim o'lchamda: r = soya, g = quyosh nuri, b = masofa
    this.mA = mat(this.U, lin + `varying vec2 u; uniform vec2 tn,px; uniform vec3 sp;
      vec3 P(vec2 p){ float z=Z(p); return vec3((p*2.-1.)*tn*z,-z); }
      void main(){
        vec3 p=P(u); float z=-p.z, n0=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))), ao=1.;
        if(z<90.){
          vec3 l=p-P(u-vec2(px.x,0.)), r=P(u+vec2(px.x,0.))-p, d=p-P(u-vec2(0.,px.y)), t=P(u+vec2(0.,px.y))-p;
          vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r, abs(d.z)<abs(t.z)?d:t)); float R=.85, s=0.; vec2 k=min(vec2(R/z)/tn*.5,vec2(.16));
          for(int i=0;i<${N};i++){ float f=(float(i)+.5+n0*.5)/${N}.; float a=float(i)*2.39996+n0*6.2832; vec3 v=P(u+vec2(cos(a),sin(a))*f*k)-p; float vv=dot(v,v); s+=max(0.,dot(v,n)-.012-.0025*z)*max(0.,1.-vv/(R*R))/(vv+.02); }
          ao=mix(clamp(1.-s*.62/${N}.,0.,1.),1.,smoothstep(50.,90.,z));
        }
        float sh=0.; if(sp.z>0.){ vec2 v=(sp.xy-u)/20.; vec2 c=u+v*n0; for(int i=0;i<20;i++){ if(c.x>=0.&&c.y>=0.&&c.x<=1.&&c.y<=1.) sh+=step(.99999,texture2D(tD,c).r)*(1.-float(i)/26.); c+=v; } sh=sh/12.*sp.z; }
        gl_FragColor=vec4(ao,sh,z,1.); }`);
    this.mC = mat(this.U, lin + `varying vec2 u; uniform sampler2D tC,tH; uniform vec2 tn,hp; uniform vec3 sun,sc,fc,sp; uniform float on;
      void main(){
        vec4 c=texture2D(tC,u); float z=Z(u); vec3 v=normalize(vec3((u*2.-1.)*tn,-1.)); float s=max(dot(v,sun),0.);
        if(on>.5){ vec2 b=floor(u/hp-1.5)+.5; float w=0.,ao=0.,sh=0.; for(int y=0;y<4;y++) for(int x=0;x<4;x++){ vec4 t=texture2D(tH,(b+vec2(x,y))*hp); float k=1./(.004+abs(t.b-z)/z); w+=k; ao+=t.r*k; sh+=t.g; } ao/=w; sh/=16.;
          float L=dot(c.rgb,vec3(.3,.6,.1)); c.rgb*=mix(ao,1.,.45*smoothstep(.5,2.2,L)); c.rgb+=sc*sh*(.035+.26*pow(s,6.)); }
        if(z<800.){ float f=1.-exp(-max(0.,z-6.)*.0042); c.rgb=mix(c.rgb,fc*.92+sc*pow(s,8.)*.5,f*.62); }
        gl_FragColor=vec4(c.rgb,1.); }`);
    this.mF = mat({ t: val(this.b.texture), px: this.U.px }, `varying vec2 u; uniform sampler2D t; uniform vec2 px;
      vec3 S(vec2 o){ vec3 c=texture2D(t,u+o*px).rgb; return c/(1.+max(c.r,max(c.g,c.b))); }
      void main(){
        vec3 c=S(vec2(0)),a=S(vec2(0,1)),b=S(vec2(0,-1)),d=S(vec2(1,0)),e=S(vec2(-1,0)), lo=min(c,min(min(a,b),min(d,e))), hi=max(c,max(max(a,b),max(d,e)));
        c=clamp(c+(c*4.-a-b-d-e)*.16,lo*.94,min(hi*1.05,vec3(.995))); c=max(c,0.)/max(.004,1.-max(c.r,max(c.g,c.b)));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        vec3 o=gl_FragColor.rgb; float L=dot(o,vec3(.299,.587,.114)), sat=max(o.r,max(o.g,o.b))-min(o.r,min(o.g,o.b));
        o=mix(vec3(L),o,1.+.13*(1.-sat)); o=mix(o,o*o*(3.-2.*o),.26); o+=mix(vec3(-.006,.002,.012),vec3(.012,.004,-.012),L);
        vec2 q=u-.5; o*=1.-dot(q,q)*.42; o+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
        gl_FragColor=vec4(o,1.); }`, { toneMapped: true });
    this.bloom = new THREE.UnrealBloomPass(new THREE.Vector2(256, 256), 0.24, 0.6, 1.1); this.bloom.renderToScreen = false; this.v = new THREE.Vector3();
  }
  setSize(w, h) { w = Math.max(2, Math.floor(w)); h = Math.max(2, Math.floor(h)); const x = Math.ceil(w / 2), y = Math.ceil(h / 2); this.a.setSize(w, h); this.b.setSize(w, h); this.h.setSize(x, y); this.bloom.setSize(x, y); this.U.px.value.set(1 / w, 1 / h); this.U.hp.value.set(1 / x, 1 / y); }
  full(m, rt) { this.tri.material = m; this.r.setRenderTarget(rt); this.r.render(this.qs, this.qc); }
  render(world, vm) {
    const r = this.r, c = this.cam, U = this.U, t = Math.tan(c.fov * Math.PI / 360), v = this.v;
    r.setRenderTarget(this.a); r.clear(); r.render(this.scene, c);
    U.nf.value.set(c.near, c.far); U.tn.value.set(t * c.aspect, t); U.sun.value.copy(world.dir).transformDirection(c.matrixWorldInverse); U.sc.value.copy(world.sun.color); U.fc.value.copy(this.scene.fog.color); U.on.value = this.lite ? 0 : 1;
    v.copy(U.sun.value); if (v.z < -0.05) { const x = v.x / -v.z / U.tn.value.x, y = v.y / -v.z / t, e = Math.max(Math.abs(x), Math.abs(y)); U.sp.value.set(x * 0.5 + 0.5, y * 0.5 + 0.5, Math.max(0, Math.min(1, (2.6 - e) / 1.4))); } else U.sp.value.z = 0;
    if (!this.lite) this.full(this.mA, this.h);
    r.setRenderTarget(this.b); r.clear(); this.full(this.mC, this.b);
    if (vm) { r.clearDepth(); r.render(this.view.scene, this.view.cam); }
    this.bloom.render(r, null, this.b, 0, false); this.full(this.mF, null);
  }
}
