// Effektlar: iz, uchqun, chang, teshik, gilza, portlash; hamda qurolning birinchi shaxs ko'rinishi
import * as THREE from '../vendor/three.min.js';
import { spriteTexture } from './textures.js';
import { gunGroup } from './weapons.js';
import { fpArms } from './humans.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = V(), S = V(), Z = V(0, 0, 1), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const DUST = { stone: [0.78, 0.7, 0.58], dirt: [0.62, 0.52, 0.4], wood: [0.6, 0.45, 0.3], metal: [0.5, 0.5, 0.5], sand: [0.75, 0.63, 0.42], cloth: [0.6, 0.55, 0.5], glass: [0.8, 0.9, 0.95] };

export class FX {
  constructor(scene, q) {
    this.scene = scene; this.q = q; const N = this.N = q.parts, g = new THREE.BufferGeometry(); this.pt = Array.from({ length: N }, () => ({ l: 0 })); this.pi = 0;
    this.pos = new Float32Array(N * 3); this.col = new Float32Array(N * 4); this.siz = new Float32Array(N); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('c', new THREE.BufferAttribute(this.col, 4)); g.setAttribute('s', new THREE.BufferAttribute(this.siz, 1));
    this.pm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: spriteTexture('smoke') }, h: { value: 800 } }, vertexShader: 'attribute vec4 c; attribute float s; varying vec4 C; uniform float h; void main(){ C=c; vec4 m=modelViewMatrix*vec4(position,1.); gl_PointSize=clamp(s*h/max(.2,-m.z),0.,h*.7); gl_Position=projectionMatrix*m; }', fragmentShader: 'uniform sampler2D t; varying vec4 C; void main(){ float a = C.a>1.5 ? smoothstep(.5,.1,length(gl_PointCoord-.5)) : texture2D(t,gl_PointCoord).a*1.6*C.a; if(a<.01) discard; gl_FragColor=vec4(C.rgb,min(a,1.)); #include <tonemapping_fragment>\n #include <colorspace_fragment>\n }' });
    this.pm.fragmentShader = this.pm.fragmentShader.replace(/ #include/g, '\n#include'); this.points = new THREE.Points(g, this.pm); this.points.frustumCulled = false; this.points.renderOrder = 5; scene.add(this.points);
    const inst = (geo, mat, n) => { const o = new THREE.InstancedMesh(geo, mat, n); o.frustumCulled = false; for (let i = 0; i < n; i++) o.setMatrixAt(i, ZERO); scene.add(o); return o; };
    this.tr = inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.7, 1.2), transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), 40); this.trs = Array.from({ length: 40 }, () => ({ on: 0 })); this.ti = 0;
    this.dec = inst(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: spriteTexture('hole'), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, roughness: 1 }), q.decals); this.dec.receiveShadow = true; this.di = 0;
    this.cs = inst(new THREE.CylinderGeometry(0.006, 0.0065, 0.036, 8), new THREE.MeshStandardMaterial({ color: '#c79a45', metalness: 0.9, roughness: 0.35 }), 28); this.css = Array.from({ length: 28 }, () => ({ l: 0 })); this.ci = 0;
    const fm = new THREE.SpriteMaterial({ map: spriteTexture('flash'), color: new THREE.Color(3, 2.6, 2), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }); this.fl = Array.from({ length: 10 }, () => { const s = new THREE.Sprite(fm.clone()); s.visible = false; scene.add(s); return { s, l: 0 }; }); this.fi = 0;
    this.light = q.rich ? new THREE.PointLight('#ffb35c', 0, 14, 1.6) : null; if (this.light) scene.add(this.light);
  }
  part(x, y, z, vx, vy, vz, r, g, b, a, s0, s1, life, grav, drag) { const p = this.pt[this.pi = (this.pi + 1) % this.N]; Object.assign(p, { x, y, z, vx, vy, vz, r, g, b, a, s0, s1, life, l: life, grav, drag }); }
  tracer(a, b, me) { const t = this.trs[this.ti = (this.ti + 1) % 40]; t.a = a.clone(); t.d = b.clone().sub(a); t.len = t.d.length(); if (t.len < 2) return; t.d.divideScalar(t.len); t.p = me ? 1.5 : 0; t.on = 1; }
  impact(p, n, mat) {
    const c = DUST[mat] || DUST.stone, R = Math.random; for (let i = 0; i < 5; i++) this.part(p.x, p.y, p.z, n.x * (0.6 + R()) + (R() - 0.5) * 0.9, n.y * (0.6 + R()) + R() * 0.7, n.z * (0.6 + R()) + (R() - 0.5) * 0.9, c[0], c[1], c[2], 0.5, 0.08, 0.35 + R() * 0.35, 0.5 + R() * 0.5, 0.4, 3);
    const sp = mat === 'metal' ? 9 : 3; for (let i = 0; i < sp; i++) this.part(p.x, p.y, p.z, n.x * 3 + (R() - 0.5) * 5, n.y * 3 + R() * 3, n.z * 3 + (R() - 0.5) * 5, ...(mat === 'metal' ? [5, 3, 1.2] : c), 2, 0.018, 0.008, 0.25 + R() * 0.3, 10, 0.5);
    if (mat === 'glass') return; Q.setFromUnitVectors(Z, P.set(n.x, n.y, n.z)); const s = 0.09 + R() * 0.05; M.compose(V(p.x + n.x * 0.006, p.y + n.y * 0.006, p.z + n.z * 0.006), Q, S.set(s, s, 1)); this.dec.setMatrixAt(this.di = (this.di + 1) % this.q.decals, M); this.dec.instanceMatrix.needsUpdate = true;
  }
  body(p, d) { const R = Math.random; for (let i = 0; i < 7; i++) this.part(p.x, p.y, p.z, d.x * 1.6 + (R() - 0.5) * 1.6, d.y + R() * 1.2, d.z * 1.6 + (R() - 0.5) * 1.6, 0.32, 0.03, 0.025, 0.55, 0.04, 0.2 + R() * 0.12, 0.35 + R() * 0.2, 4, 2); }
  flash(p, s = 0.5) { const f = this.fl[this.fi = (this.fi + 1) % 10]; f.s.position.copy(p); f.s.scale.setScalar(s * (0.8 + Math.random() * 0.5)); f.s.material.rotation = Math.random() * 6; f.s.visible = true; f.l = 0.045; this.lit(p, 9); }
  lit(p, i) { if (!this.light) return; this.light.position.copy(p); this.light.intensity = i; }
  smoke(p, d) { this.part(p.x, p.y, p.z, d.x * 1.5, d.y * 1.5 + 0.3, d.z * 1.5, 0.75, 0.75, 0.75, 0.16, 0.05, 0.42, 0.6, -0.3, 2.5); }
  shell(p, r, u) { const c = this.css[this.ci = (this.ci + 1) % 28], k = Math.random; Object.assign(c, { x: p.x, y: p.y, z: p.z, vx: r.x * (1.8 + k()) + u.x, vy: 1.6 + k(), vz: r.z * (1.8 + k()) + u.z, a: k() * 6, l: 2.2, w: 14 + k() * 14 }); }
  boom(p) {
    const R = Math.random; for (let i = 0; i < 20; i++) { const a = R() * 6.28, u = R(); this.part(p.x, p.y + 0.2, p.z, Math.cos(a) * 5 * R(), 2 + R() * 5, Math.sin(a) * 5 * R(), 4 + R() * 2, 1.6 + R(), 0.4, 0.95, 0.5, 1.9, 0.25 + u * 0.2, -1, 4); }
    for (let i = 0; i < 26; i++) { const a = R() * 6.28, v = 2 + R() * 6; this.part(p.x, p.y + 0.3, p.z, Math.cos(a) * v, 0.6 + R() * 4, Math.sin(a) * v, 0.28 + R() * 0.2, 0.25 + R() * 0.18, 0.22 + R() * 0.15, 0.55, 0.6, 2.6 + R() * 1.4, 1.2 + R() * 1.5, -0.5, 2.4); }
    for (let i = 0; i < 24; i++) this.part(p.x, p.y + 0.2, p.z, (R() - 0.5) * 18, R() * 12, (R() - 0.5) * 18, 6, 3, 1, 2, 0.035, 0.01, 0.5 + R() * 0.7, 12, 0.6); this.flash(V(p.x, p.y + 0.6, p.z), 4); this.lit(V(p.x, p.y + 1, p.z), 90);
  }
  update(dt, h) {
    this.pm.uniforms.h.value = h; for (let i = 0; i < this.N; i++) { const p = this.pt[i]; if (p.l <= 0) { this.siz[i] = 0; continue; } p.l -= dt; const k = Math.exp(-p.drag * dt), t = 1 - Math.max(0, p.l) / p.life; p.vx *= k; p.vz *= k; p.vy = p.vy * k - p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.01) { p.y = 0.01; p.vy *= -0.3; } this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z; const j = i * 4; this.col[j] = p.r; this.col[j + 1] = p.g; this.col[j + 2] = p.b; this.col[j + 3] = p.a > 1.5 ? 2 : p.a * (1 - t); this.siz[i] = p.l > 0 ? p.s0 + (p.s1 - p.s0) * Math.sqrt(t) : 0; }
    const A = this.points.geometry.attributes; A.position.needsUpdate = A.c.needsUpdate = A.s.needsUpdate = true;
    this.trs.forEach((t, i) => { if (!t.on) return; t.p += dt * 230; if (t.p > t.len) { t.on = 0; this.tr.setMatrixAt(i, ZERO); } else { const l = Math.min(5, t.len - t.p, t.p + 0.5); P.copy(t.a).addScaledVector(t.d, t.p + l / 2); M.compose(P, Q.setFromUnitVectors(Z, t.d), S.set(0.014, 0.014, l)); this.tr.setMatrixAt(i, M); } this.tr.instanceMatrix.needsUpdate = true; });
    this.css.forEach((c, i) => { if (c.l <= 0) return; c.l -= dt; c.vy -= 11 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; if (c.y < c.fy + 0.01 || c.y < 0.01) { c.y = Math.max(0.01, c.fy || 0); c.vy *= -0.35; c.vx *= 0.5; c.vz *= 0.5; c.w *= 0.4; } c.a += c.w * dt; M.compose(P.set(c.x, c.y, c.z), Q.setFromEuler(E.set(c.a, c.a * 0.7, 1.2)), S.setScalar(c.l > 0 ? 1 : 0)); this.cs.setMatrixAt(i, M); this.cs.instanceMatrix.needsUpdate = true; });
    for (const f of this.fl) if (f.s.visible && (f.l -= dt) <= 0) f.s.visible = false; if (this.light) this.light.intensity *= Math.exp(-dt * 26);
  }
}
const E = new THREE.Euler();

const lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export class ViewModel {
  constructor(q) {
    this.q = q; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(58, 1, 0.01, 6); this.hold = new THREE.Group(); this.g = new THREE.Group(); this.hold.add(this.g); this.scene.add(this.hold); this.arms = fpArms(q); this.hold.add(this.arms.group); this.guns = {};
    this.sun = new THREE.DirectionalLight('#fff', 3); this.hemi = new THREE.HemisphereLight('#bcd4ee', '#b09a78', 0.5); this.fill = new THREE.PointLight('#ffb35c', 0, 2, 1.5); this.scene.add(this.sun, this.sun.target, this.hemi, this.fill);
    this.fl = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26), new THREE.MeshBasicMaterial({ map: spriteTexture('flash'), color: new THREE.Color(3, 2.5, 1.9), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide })); this.fl.visible = false; this.g.add(this.fl);
    this.kick = 0; this.kr = 0; this.flT = 0; this.sx = this.sy = 0; this.bob = 0; this.draw = 0; this.sun01 = 1; this.occ = 1; this.swing = 0; this.pump = 0; this.insp = 0; this.dip = 0; this.set('ak47');
  }
  set(id) { if (this.id === id) return; if (this.id) this.guns[this.id].visible = false; let g = this.guns[id]; if (!g) { g = this.guns[id] = gunGroup(id, this.q, true); g.traverse(o => { o.frustumCulled = false; }); this.g.add(g); } g.visible = true; this.id = id; this.gun = g; this.info = g.userData.info; this.draw = 1; this.insp = 0; const I = this.info; this.fl.position.set(0, I.muz[1], -I.muz[0] - 0.03); }
  fire(big = 1) { this.kick = Math.min(1.6, this.kick + 0.8 * big); this.kr = (Math.random() - 0.5) * 0.7; this.insp = 0; if (this.info.knife || this.info.nade) { this.swing = 1; return; } this.flT = 0.035; this.fl.rotation.z = Math.random() * 6; this.fl.scale.setScalar((0.7 + Math.random() * 0.6) * (this.id === 'usp' || this.info.quiet ? 0.3 : 1)); this.pump = 1; }
  // o: { mx, my, speed01, ground, reload 0..1, landed, duck, bolt(s) }
  update(dt, o) {
    const I = this.info, k = Math.min(1, dt * 11), G = this.g, A = this.arms; this.sx = lerp(this.sx, Math.max(-1, Math.min(1, o.mx * 0.02)), k); this.sy = lerp(this.sy, Math.max(-1, Math.min(1, o.my * 0.02)), k); this.kick *= Math.exp(-dt * 13); this.draw = Math.max(0, this.draw - dt * 2.6); this.bob += dt * (5 + o.speed01 * 6.2) * (o.speed01 > 0.05 ? 1 : 0.2); this.swing = Math.max(0, this.swing - dt * (I.nade ? 2.2 : 2.6)); this.pump = Math.max(0, this.pump - dt / (o.bolt || 0.09)); this.dip = lerp(this.dip, 0, k * 0.8) + o.landed * 0.006; if (this.insp) { this.insp += dt / 2.6; if (this.insp > 1) this.insp = 0; }
    const m = o.ground ? o.speed01 : 0, bx = Math.sin(this.bob) * 0.0065 * m, by = -Math.abs(Math.cos(this.bob)) * 0.0075 * m + Math.sin(performance.now() * 0.0015) * 0.0012, R = o.reload, rt = R ? ss(0.02, 0.16, R) * (1 - ss(0.82, 0.98, R)) : 0, d = this.draw * this.draw, ins = this.insp ? ss(0, 0.2, this.insp) * (1 - ss(0.8, 1, this.insp)) : 0, sw = Math.sin(this.swing * Math.PI);
    let x = 0.108, y = -0.142, z = -0.36, ry = 0.022, rx = 0.012, rz = 0; if (I.pistol) { x = 0.075; y = -0.115; z = -0.45; } else if (I.knife) { x = 0.12; y = -0.115; z = -0.3; rx = 0.5; ry = 0.35; rz = -0.2; } else if (I.nade) { x = 0.12; y = -0.12; z = -0.32; } else if (I.small) { z = -0.4; y = -0.13; } else if (this.id === 'awp') { y = -0.16; } else if (this.id === 'pkm' || this.id === 'm249') y = -0.17; else if (I.sight > 0.12) y = -0.155;
    if (I.knife) { x -= sw * 0.13; z -= sw * 0.12; ry += sw * 0.9; rx -= sw * 0.4; } if (I.nade) { z += sw * 0.1; y += sw * 0.05; rx += sw * 0.7; }
    G.position.set(x + bx - this.sx * 0.013, y + by + this.sy * 0.009 - d * 0.22 - rt * 0.02 - o.duck * 0.006 - this.dip, z + this.kick * (I.pistol ? 0.02 : 0.026) + ins * 0.03); G.rotation.set(rx + this.kick * (I.pistol ? 0.1 : 0.022) - d * 0.9 + rt * 0.3 + this.sy * 0.03 + ins * 0.1, ry + this.sx * 0.05 + this.kick * this.kr * 0.02 + rt * 0.12 + ins * 0.75, rz - this.sx * 0.05 + bx * 1.2 - rt * 0.42 + ins * 0.55);
    this.flT -= dt; this.fl.visible = this.flT > 0; this.fill.intensity = this.flT > 0 ? 0.9 : 0; this.fill.position.copy(this.fl.position).applyMatrix4(G.matrix).applyQuaternion(this.hold.quaternion);
    const u = this.gun.userData; if (u.bolt) { const b = I.pistol ? 0.03 : this.id === 'nova' ? -0.0 : 0.045, pr = R > 0.86 && R < 0.96 ? Math.sin((R - 0.86) * 10 * Math.PI) : 0; if (this.id === 'nova') u.bolt.position.z = Math.sin(this.pump * Math.PI) * 0.09; else if (this.id === 'awp') { const a = this.pump > 0 && this.pump < 0.75 ? Math.sin(this.pump / 0.75 * Math.PI) : 0; u.bolt.position.z = Math.max(a, pr) * 0.075; } else u.bolt.position.z = Math.max(this.pump, pr) * b; }
    const mg = u.mag; let mo = 0; if (mg && this.id !== 'nova') { mo = R ? ss(0.16, 0.34, R) * (1 - ss(0.46, 0.64, R)) : 0; mg.position.set(-mo * (I.up ? 0.12 : 0.05), I.up ? mo * 0.16 : -mo * 0.26, mo * 0.08); mg.rotation.x = -mo * 0.5; mg.visible = !(R > 0.36 && R < 0.44); }
    G.updateMatrix(); this._arm('R', pR.set(0, I.knife ? 0 : I.nade ? -0.005 : -0.052, I.knife ? 0.0 : I.nade ? 0 : 0.043), eR.set(I.knife ? -1.35 : -0.24, I.nade ? 0.3 : 0, 0), elR.set(0.3, -0.42, 0.06));
    const L = A.handL, la = A.armL, on = !I.knife && !I.nade; L.visible = la.visible = on; if (!on) return;
    if (I.pistol) { pR.set(-0.004, -0.062, 0.026); eR.set(-0.2, 0.12, 0.05); } else { pR.set(0, I.gl[1] + 0.004, -I.gl[0]); if (this.id === 'nova') pR.z += u.bolt.position.z + (R ? Math.sin(R * Math.PI) * 0.18 : 0), pR.y -= R ? Math.sin(R * Math.PI) * 0.05 : 0; }
    if (R && this.id !== 'nova') { const t = ss(0.04, 0.16, R) * (1 - ss(0.66, 0.8, R)); pR.x = lerp(pR.x, -mo * 0.05, t); pR.y = lerp(pR.y, I.up ? 0.05 + mo * 0.16 : I.mag[1] - 0.075 - mo * 0.26, t); pR.z = lerp(pR.z, -I.mag[0] + mo * 0.08, t); if (R > 0.8 && R < 0.97 && !I.pistol) { const p = Math.sin((R - 0.8) / 0.17 * Math.PI); pR.y = lerp(pR.y, 0.02, p * 0.8); pR.z = lerp(pR.z, -0.04 + u.bolt.position.z, p); pR.x -= p * 0.02; } }
    this._arm('L', pR, I.pistol ? eR : null, elR.set(-0.2, -0.46, -0.1));
  }
  _arm(s, p, e, elbow) {
    const h = this.arms['hand' + s], a = this.arms['arm' + s], G = this.g; if (e) h.quaternion.setFromEuler(e); else { bm.makeBasis(vx.set(0, 1, 0), vy.set(0, 0, -1), vz.set(-1, 0, 0)); h.quaternion.setFromRotationMatrix(bm).premultiply(q2.setFromAxisAngle(vx.set(0, 1, 0), 0.62)).premultiply(q2.setFromAxisAngle(vx.set(0, 0, 1), -0.18)); }
    const w = pw.set(s === 'L' ? -0.034 : 0.034, 0, 0.095).applyQuaternion(h.quaternion).add(p).applyMatrix4(G.matrix); h.position.copy(p).applyMatrix4(G.matrix); h.quaternion.premultiply(G.quaternion); a.position.copy(w); a.quaternion.setFromUnitVectors(Z, elbow.sub(w).normalize());
  }
  place(cam, world, s, o) { this.hold.quaternion.copy(cam.quaternion); this.cam.quaternion.copy(cam.quaternion); if (this.cam.aspect !== cam.aspect) { this.cam.aspect = cam.aspect; this.cam.updateProjectionMatrix(); } this.sun01 = lerp(this.sun01, s, 0.15); this.occ = lerp(this.occ, o, 0.12); this.sun.position.copy(world.dir); this.sun.color.copy(world.sun.color); this.sun.intensity = world.sun.intensity * this.sun01; this.hemi.color.copy(world.hemi.color); this.hemi.intensity = 0.55 * this.occ; if (this.scene.environment !== world.envMap) this.scene.environment = world.envMap; this.scene.environmentIntensity = world.scene.environmentIntensity * this.occ; }
}
const pR = V(), eR = new THREE.Euler(), elR = V(), bm = new THREE.Matrix4(), vx = V(), vy = V(), vz = V(), q2 = new THREE.Quaternion(), pw = V();
