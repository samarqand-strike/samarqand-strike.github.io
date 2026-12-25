// 3D odamlar: silliq tana, yuz, jihozlar, suyaklar va harakat (IK) - hammasi kod bilan
import * as THREE from '../vendor/three.min.js';
import { humanAtlas } from './textures.js';
import { patch } from './world.js';
import { gunGroup } from './weapons.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), C = h => new THREE.Color(h);
const BN = ['hips', 'spine', 'chest', 'neck', 'head', 'uaR', 'faR', 'haR', 'uaL', 'faL', 'haL', 'thR', 'shR', 'ftR', 'thL', 'shL', 'ftL'], B = Object.fromEntries(BN.map((n, i) => [n, i]));
// dam holatidagi joylar (metr), yuz -Z ga qaragan
const REST = { hips: [0, 0.95, 0], spine: [0, 1.06, 0], chest: [0, 1.22, 0], neck: [0, 1.48, 0.012], head: [0, 1.55, 0], uaR: [0.2, 1.41, 0], faR: [0.2, 1.13, 0], haR: [0.2, 0.885, 0], uaL: [-0.2, 1.41, 0], faL: [-0.2, 1.13, 0], haL: [-0.2, 0.885, 0], thR: [0.095, 0.92, 0], shR: [0.095, 0.49, 0], ftR: [0.095, 0.09, 0], thL: [-0.095, 0.92, 0], shL: [-0.095, 0.49, 0], ftL: [-0.095, 0.09, 0] };
const PAR = { spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', uaR: 'chest', faR: 'uaR', haR: 'faR', uaL: 'chest', faL: 'uaL', haL: 'faL', thR: 'hips', shR: 'thR', ftR: 'shR', thL: 'hips', shL: 'thL', ftL: 'shL' };
const LU = 0.28, LF = 0.245, LT = 0.43, LS = 0.40;
const CAMO = 0, SKIN = 1, GEAR = 2, RUB = 3;

class Mesher {
  constructor(d) { this.d = d; this.p = []; this.n = []; this.u = []; this.c = []; this.si = []; this.sw = []; this.i = []; }
  add(pos, nor, uv, q, colorFn, skin, idx) {
    const k = this.p.length / 3; for (let i = 0; i < pos.length / 3; i++) {
      this.p.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); this.n.push(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]);
      const f = v => { v = Math.abs(v) % 2; return (v > 1 ? 2 - v : v) * 0.46 + 0.02; }; this.u.push((q & 1) * 0.5 + f(uv[i * 2]), (q & 2 ? 0 : 0.5) + f(uv[i * 2 + 1]));
      const c = colorFn(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); this.c.push(c.r, c.g, c.b); const s = skin(i); this.si.push(s[0], s[1], 0, 0); this.sw.push(1 - s[2], s[2], 0, 0);
    } for (const j of idx) this.i.push(k + j);
  }
  // halqalar: [x, y, z, rx, rz, suyakA, suyakB, og'irlikB]; axis 'y' yoki 'z'
  loft(rings, q, c, { e = 2, axis = 'y', seg = 16, vs = 2.2, us = 1, cap = true } = {}) {
    seg = Math.max(6, Math.round(seg * this.d)); const pos = [], uv = [], idx = [], R = [...rings]; if (cap) { const s = r => [r[0], r[1], r[2], 0.0005, 0.0005, r[5], r[6], r[7]]; R.unshift(s(rings[0])); R.push(s(rings[rings.length - 1])); }
    let len = 0; R.forEach((r, j) => { if (j) len += Math.hypot(r[0] - R[j - 1][0], r[1] - R[j - 1][1], r[2] - R[j - 1][2]) + (cap && (j === 1 || j === R.length - 1) ? 0.03 : 0); for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), k = Math.pow(Math.pow(Math.abs(ca), e) + Math.pow(Math.abs(sa), e), -1 / e), x = ca * k * r[3], y = sa * k * r[4]; axis === 'y' ? pos.push(r[0] + x, r[1], r[2] + y) : pos.push(r[0] + x, r[1] + y, r[2]); uv.push(i / seg * us * 2, len * vs); } });
    const w = seg + 1, up = axis === 'y' ? R[1][1] < R[R.length - 2][1] : R[1][2] > R[R.length - 2][2]; for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < seg; i++) { const a = j * w + i, b = a + 1, d = a + w, f = d + 1; up ? idx.push(a, d, b, b, d, f) : idx.push(a, b, d, b, f, d); }
    this.part(pos, uv, idx, q, c, i => { const r = R[(i / w) | 0]; return [r[5], r[6] ?? r[5], r[7] || 0]; }, w);
  }
  part(pos, uv, idx, q, c, skin, w) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const N = g.attributes.normal.array;
    if (w) for (let k = 0; k < N.length / 3; k += w) { const a = k * 3, b = (k + w - 1) * 3; for (let j = 0; j < 3; j++) N[a + j] = N[b + j] = (N[a + j] + N[b + j]) / 2; const l = Math.hypot(N[a], N[a + 1], N[a + 2]) || 1; for (let j = 0; j < 3; j++) { N[a + j] /= l; N[b + j] /= l; } }
    this.add(pos, N, uv, q, typeof c === 'function' ? c : () => c, skin, idx);
  }
  geo(g, m, q, c, bone, us = 1, vs = 1) { g = g.clone().applyMatrix4(m); const uv = Array.from(g.attributes.uv.array).map((v, i) => v * (i & 1 ? vs : us)), n = g.attributes.position.count; this.add(g.attributes.position.array, g.attributes.normal.array, uv, q, typeof c === 'function' ? c : () => c, () => [bone, bone, 0], g.index ? Array.from(g.index.array) : [...Array(n).keys()]); }
  rbox(x, y, z, w, h, d, q, c, bone, rx = 0, rz = 0, pw = 0.32) { // yumaloq quti
    const g = new THREE.SphereGeometry(0.5, this.d < 1 ? 10 : 14, this.d < 1 ? 7 : 10), P = g.attributes.position, f = v => Math.sign(v) * Math.pow(Math.abs(v) * 2, pw) / 2; for (let i = 0; i < P.count; i++) { const X = P.getX(i), Y = P.getY(i), Z = P.getZ(i), m = Math.max(Math.abs(X), Math.abs(Y), Math.abs(Z)) || 1, k = 0.5 / m, t = 0.8; P.setXYZ(i, X * k * t + f(X) * (1 - t), Y * k * t + f(Y) * (1 - t), Z * k * t + f(Z) * (1 - t)); } g.computeVertexNormals();
    this.geo(g, new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), V(w, h, d)), q, c, bone, 2, 1);
  }
  build() { const g = new THREE.BufferGeometry(), F = THREE.Float32BufferAttribute; g.setAttribute('position', new F(this.p, 3)); g.setAttribute('normal', new F(this.n, 3)); g.setAttribute('uv', new F(this.u, 2)); g.setAttribute('color', new F(this.c, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', new F(this.sw, 4)); g.setIndex(this.i); g.boundingSphere = new THREE.Sphere(V(0, 0.9, 0), 1.5); return g; }
}

const TEAMS = [
  { camo: { seed: 5, colors: [[84, 98, 112], [58, 70, 84], [116, 126, 132], [38, 46, 56]] }, gear: '#39424c', dark: '#23282e', helmet: '#48535e', skin: '#d9a884', band: '#3f8fe0', glove: '#2b2f33' },
  { camo: { seed: 12, colors: [[176, 148, 106], [136, 108, 72], [202, 180, 140], [98, 76, 52]] }, gear: '#6a5236', dark: '#3a2c1e', helmet: '#8d7650', skin: '#c08a62', band: '#d8402c', glove: '#4a3a28', mask: 1 },
];

function buildHuman(t, d) {
  const M = new Mesher(d), W = C('#ffffff'), G = C(t.gear), D = C(t.dark), S = C(t.skin), H = C(t.helmet), band = C(t.band), GL = C(t.glove);
  // tana
  M.loft([[0, 0.85, 0.005, 0.1, 0.085, 0], [0, 0.89, 0.005, 0.152, 0.112, 0], [0, 0.95, 0.006, 0.17, 0.12, 0], [0, 1.02, 0, 0.158, 0.11, 0, 1, 0.5], [0, 1.1, -0.004, 0.15, 0.105, 1], [0, 1.18, -0.006, 0.158, 0.11, 1, 2, 0.5], [0, 1.28, -0.006, 0.176, 0.12, 2], [0, 1.37, 0, 0.188, 0.118, 2], [0, 1.43, 0.006, 0.172, 0.1, 2], [0, 1.468, 0.01, 0.115, 0.08, 2], [0, 1.5, 0.012, 0.072, 0.07, 2, 3, 0.6]], CAMO, W, { e: 2.4, seg: 26, us: 1, vs: 2 });
  M.loft([[0, 1.45, 0.014, 0.062, 0.062, 2, 3, 0.5], [0, 1.5, 0.01, 0.056, 0.058, 3], [0, 1.56, 0.004, 0.054, 0.06, 3, 4, 0.5], [0, 1.6, 0, 0.052, 0.06, 4]], SKIN, S, { seg: 16 });
  // sharf
  M.loft([[0, 1.455, 0.008, 0.1, 0.092, 2], [0, 1.485, 0.004, 0.092, 0.092, 2, 3, 0.5], [0, 1.515, 0, 0.08, 0.086, 3], [0, 1.53, 0, 0.066, 0.072, 3]], CAMO, C('#d8d8d8'), { seg: 18, vs: 5 });
  // qo'llar
  for (const s of [1, -1]) {
    const x = 0.2 * s, u = s > 0 ? B.uaR : B.uaL, f = u + 1, h = u + 2;
    M.loft([[x - 0.085 * s, 1.452, 0.006, 0.03, 0.04, 2, u, 0.05], [x - 0.052 * s, 1.462, 0.004, 0.05, 0.056, 2, u, 0.2], [x - 0.02 * s, 1.447, 0.002, 0.061, 0.063, 2, u, 0.45], [x + 0.002 * s, 1.412, 0, 0.064, 0.067, 2, u, 0.7], [x + 0.004 * s, 1.36, 0, 0.062, 0.066, 2, u, 0.92], [x, 1.27, 0, 0.056, 0.06, u], [x, 1.19, 0, 0.05, 0.053, u], [x, 1.15, 0, 0.048, 0.051, u, f, 0.35], [x, 1.11, 0, 0.048, 0.05, u, f, 0.7], [x, 1.05, 0, 0.047, 0.047, f], [x, 0.97, 0, 0.041, 0.041, f], [x, 0.905, 0, 0.036, 0.035, f]], CAMO, W, { seg: 16, vs: 2.6, us: 0.5 });
    M.loft([[x, 1.33, 0, 0.066, 0.0705, u], [x, 1.29, 0, 0.0635, 0.067, u]], GEAR, band, { seg: 16 });
    M.rbox(x, 1.125, 0.03, 0.09, 0.12, 0.06, GEAR, D, f);
    // qo'lqopli kaft
    M.loft([[x, 0.925, 0, 0.041, 0.038, f, h, 0.5], [x, 0.895, 0, 0.034, 0.028, h], [x, 0.86, -0.002, 0.03, 0.04, h], [x, 0.82, -0.004, 0.027, 0.044, h], [x, 0.795, -0.006, 0.02, 0.04, h]], RUB, GL, { seg: 12, vs: 4 });
    for (let k = 0; k < 4; k++) { const z = 0.024 - k * 0.0195, i = -s; M.loft([[x, 0.808, z, 0.0125, 0.0105, h], [x + 0.004 * i, 0.782, z, 0.0125, 0.0105, h], [x + 0.022 * i, 0.763, z, 0.012, 0.01, h], [x + 0.042 * i, 0.772, z, 0.0105, 0.009, h], [x + 0.048 * i, 0.794, z, 0.0095, 0.0085, h]], RUB, GL, { seg: 8, vs: 6 }); }
    M.loft([[x, 0.872, -0.026, 0.014, 0.014, h], [x - 0.012 * s, 0.845, -0.05, 0.0135, 0.0135, h], [x - 0.032 * s, 0.822, -0.054, 0.0115, 0.0115, h], [x - 0.045 * s, 0.808, -0.046, 0.009, 0.009, h]], RUB, GL, { seg: 8 });
  }
  // oyoqlar
  for (const s of [1, -1]) {
    const x = 0.095 * s, a = s > 0 ? B.thR : B.thL, b = a + 1, f = a + 2;
    M.loft([[x * 0.8, 0.95, 0.004, 0.08, 0.1, 0, a, 0.3], [x * 0.95, 0.9, 0.004, 0.09, 0.106, 0, a, 0.65], [x, 0.83, 0.002, 0.09, 0.101, a], [x, 0.73, 0, 0.081, 0.089, a], [x, 0.62, 0, 0.07, 0.076, a], [x, 0.54, 0, 0.063, 0.067, a, b, 0.25], [x, 0.48, 0, 0.061, 0.063, a, b, 0.65], [x, 0.42, 0.006, 0.06, 0.064, b], [x, 0.34, 0.011, 0.06, 0.066, b], [x, 0.26, 0.008, 0.056, 0.06, b], [x, 0.21, 0.004, 0.058, 0.06, b]], CAMO, W, { seg: 18, vs: 2.2, us: 0.6 });
    M.loft([[x, 0.25, 0.005, 0.054, 0.056, b], [x, 0.2, 0.004, 0.053, 0.056, b], [x, 0.13, 0.004, 0.049, 0.056, b, f, 0.5], [x, 0.09, 0.0, 0.05, 0.062, f]], RUB, D, { seg: 14, vs: 4 });
    M.loft([[x, 0.055, 0.085, 0.036, 0.042, f], [x, 0.058, 0.06, 0.045, 0.054, f], [x, 0.06, 0.0, 0.046, 0.056, f], [x, 0.052, -0.06, 0.046, 0.047, f], [x, 0.043, -0.12, 0.05, 0.037, f], [x, 0.036, -0.165, 0.043, 0.029, f], [x, 0.03, -0.188, 0.026, 0.02, f]], RUB, D, { seg: 14, axis: 'z', e: 2.6, vs: 4 });
    M.loft([[x, 0.012, 0.095, 0.036, 0.012, f], [x, 0.012, 0.0, 0.045, 0.012, f], [x, 0.012, -0.12, 0.053, 0.012, f], [x, 0.014, -0.195, 0.03, 0.012, f]], RUB, C('#141414'), { seg: 10, axis: 'z', e: 5 });
    M.rbox(x, 0.475, -0.052, 0.115, 0.15, 0.055, GEAR, D, b, 0.05); M.loft([[x, 0.505, 0, 0.0665, 0.069, a, b, 0.5], [x, 0.485, 0, 0.0655, 0.068, a, b, 0.6]], GEAR, D, { seg: 14 });
    if (s < 0) M.rbox(x - 0.085, 0.74, 0, 0.05, 0.16, 0.12, GEAR, G, a); else { M.rbox(x + 0.088, 0.76, -0.01, 0.045, 0.17, 0.08, GEAR, D, a); M.rbox(x + 0.09, 0.855, 0.01, 0.03, 0.08, 0.045, RUB, C('#1c1d1f'), a, 0.3); M.loft([[x, 0.725, 0, 0.09, 0.098, a], [x, 0.7, 0, 0.088, 0.095, a]], GEAR, D, { seg: 14 }); }
  }
  // kamar va bronejilet
  M.loft([[0, 0.985, 0.004, 0.178, 0.126, 0], [0, 1.025, 0.002, 0.172, 0.122, 0]], GEAR, D, { e: 2.5, seg: 24 });
  M.loft([[0, 1.075, -0.006, 0.168, 0.128, 1], [0, 1.12, -0.008, 0.178, 0.138, 1], [0, 1.2, -0.008, 0.186, 0.142, 1, 2, 0.6], [0, 1.29, -0.006, 0.194, 0.146, 2], [0, 1.36, -0.002, 0.176, 0.138, 2], [0, 1.41, 0.002, 0.14, 0.118, 2], [0, 1.44, 0.006, 0.122, 0.095, 2]], GEAR, G, { e: 3.2, seg: 26, vs: 3 });
  M.rbox(0, 1.27, -0.142, 0.25, 0.24, 0.05, GEAR, G, 2, 0.06); M.rbox(0, 1.26, 0.142, 0.27, 0.28, 0.05, GEAR, G, 2);
  for (const x of [-0.088, 0, 0.088]) { M.rbox(x, 1.13, -0.17, 0.078, 0.14, 0.052, GEAR, G, 1); M.rbox(x, 1.18, -0.174, 0.08, 0.055, 0.056, GEAR, D, 1); }
  M.rbox(-0.07, 1.33, -0.17, 0.1, 0.05, 0.02, GEAR, band, 2, 0.08); M.rbox(0.085, 1.31, -0.172, 0.055, 0.1, 0.035, RUB, C('#1d1f21'), 2); M.loft([[0.1, 1.36, -0.172, 0.005, 0.005, 2], [0.106, 1.5, -0.165, 0.003, 0.003, 2]], RUB, C('#111'), { seg: 6 });
  M.rbox(0, 1.25, 0.2, 0.25, 0.3, 0.11, GEAR, G, 2); M.rbox(0, 1.18, 0.258, 0.19, 0.13, 0.05, GEAR, D, 2); M.rbox(0, 1.4, 0.19, 0.24, 0.06, 0.09, GEAR, D, 2);
  M.rbox(-0.17, 1.02, 0.03, 0.05, 0.11, 0.1, GEAR, G, 0); M.rbox(0.12, 1.01, 0.12, 0.1, 0.1, 0.05, GEAR, D, 0);
  for (const s of [1, -1]) M.loft([[0.105 * s, 1.36, -0.125, 0.03, 0.012, 2], [0.112 * s, 1.435, -0.08, 0.032, 0.014, 2], [0.112 * s, 1.472, 0.0, 0.033, 0.014, 2], [0.11 * s, 1.44, 0.085, 0.032, 0.014, 2], [0.105 * s, 1.36, 0.135, 0.03, 0.012, 2]].map(r => r), GEAR, D, { seg: 10, vs: 4 });
  // bosh
  const hd = new THREE.SphereGeometry(1, d < 1 ? 26 : 40, d < 1 ? 20 : 32), P = hd.attributes.position, gs = (x, y, cx, cy, sx, sy) => Math.exp(-((x - cx) ** 2) / (sx * sx) - ((y - cy) ** 2) / (sy * sy));
  const feat = []; for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), fr = Math.max(0, -z), ax = Math.abs(x); let rx = 0.076, rz = 0.096; const jaw = Math.max(0, -y); rx *= 1 - 0.3 * Math.pow(jaw, 1.7); if (y > 0.2) rx *= 1 + 0.03 * y;
    let X = x * rx, Y = y * 0.117, Z = z * rz; if (z > 0) Z *= 1 - 0.45 * jaw; if (fr > 0.2) {
      const nose = gs(x, y, 0, -0.16, 0.17, 0.15) * 0.021 + gs(x, y, 0, 0.06, 0.1, 0.2) * 0.011, wing = gs(ax, y, 0.17, -0.23, 0.09, 0.07) * 0.008, brow = gs(ax, y, 0.32, 0.27, 0.3, 0.08) * 0.007, eye = gs(ax, y, 0.38, 0.1, 0.17, 0.09) * -0.011, lipU = gs(x, y, 0, -0.43, 0.27, 0.045) * 0.0065, lipL = gs(x, y, 0, -0.53, 0.23, 0.05) * 0.0065, lipM = gs(x, y, 0, -0.478, 0.28, 0.02) * -0.004, chin = gs(x, y, 0, -0.82, 0.3, 0.16) * 0.014, cheek = gs(ax, y, 0.55, -0.1, 0.2, 0.18) * 0.006, hollow = gs(ax, y, 0.55, -0.45, 0.16, 0.18) * -0.004; Z -= (nose + wing + brow + eye + lipU + lipL + lipM + chin + cheek + hollow) * Math.min(1, fr * 1.6);
    } P.setXYZ(i, X, Y, Z); feat.push([ax, y, fr]);
  } hd.computeVertexNormals(); const LIP = C('#9d5a4c'), HAIR = C('#2a1e17'), tmp = C('#fff'); let vi = 0;
  M.geo(hd, new THREE.Matrix4().makeTranslation(0, 1.665, 0), SKIN, () => { const [ax, y, fr] = feat[vi++]; tmp.copy(S); if (fr > 0.3) { tmp.lerp(LIP, Math.min(1, gs(ax, y, 0, -0.48, 0.25, 0.075) * 1.1)); if (gs(ax, y, 0.36, 0.265, 0.2, 0.05) > 0.45) tmp.lerp(HAIR, 0.85); tmp.multiplyScalar(1 - 0.32 * gs(ax, y, 0.37, 0.1, 0.17, 0.1)); } const beard = (y < -0.3 ? Math.min(1, (-0.3 - y) * 2.4) : 0) * (gs(ax, y, 0, -0.48, 0.3, 0.09) > 0.35 ? 0 : 1) * (y > -0.95 ? 1 : 0.4); tmp.lerp(HAIR, beard * 0.55); if (y > 0.5 || (fr < 0.15 && y > -0.35 && ax < 0.97)) tmp.lerp(HAIR, 0.8); if (t.mask && y < -0.06 - 0.1 * ax && y > -1.1) tmp.copy(D).multiplyScalar(1.5); return tmp.clone(); }, B.head, 2, 2);
  for (const s of [1, -1]) { const e = new THREE.SphereGeometry(0.0125, 14, 10), ex = 0.0285 * s; M.geo(e, new THREE.Matrix4().makeTranslation(ex, 1.677, -0.0745), SKIN, C('#f2eee8'), B.head); M.geo(new THREE.SphereGeometry(0.0062, 10, 8), new THREE.Matrix4().makeTranslation(ex, 1.677, -0.0828), RUB, C('#2a1a10'), B.head); M.rbox(0.077 * s, 1.655, 0.008, 0.016, 0.055, 0.034, SKIN, S, B.head); }
  // himoya ko'zoynagi
  M.geo(new THREE.SphereGeometry(1, 22, 5, Math.PI * 1.5 - 1.12, 2.24, Math.PI / 2 - 0.2, 0.4), new THREE.Matrix4().makeTranslation(0, 1.68, 0).multiply(new THREE.Matrix4().makeScale(0.083, 0.115, 0.101)), RUB, C('#10181d'), B.head);
  M.geo(new THREE.SphereGeometry(1, 22, 2, Math.PI * 1.5 - 1.5, 3, Math.PI / 2 - 0.235, 0.06), new THREE.Matrix4().makeTranslation(0, 1.68, 0).multiply(new THREE.Matrix4().makeScale(0.0855, 0.117, 0.1035)), RUB, C('#050607'), B.head);
  // dubulg'a
  const hm = new THREE.SphereGeometry(1, d < 1 ? 22 : 34, d < 1 ? 10 : 16, 0, Math.PI * 2, 0, Math.PI * 0.56), hp = hm.attributes.position; for (let i = 0; i < hp.count; i++) { const x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i); let Y = y * 0.118; if (y < 0.12) Y += (z < -0.55 ? 0.03 : z > 0.4 ? -0.035 : Math.abs(x) > 0.6 ? 0.012 : 0) * (1 - Math.max(0, y) / 0.12 * 0.6); hp.setXYZ(i, x * 0.101, Y, z * 0.124); } hm.computeVertexNormals(); M.geo(hm, new THREE.Matrix4().makeTranslation(0, 1.69, 0.006), GEAR, H, B.head, 2, 1);
  M.rbox(0, 1.752, -0.108, 0.045, 0.05, 0.03, RUB, D, B.head, -0.35); for (const s of [1, -1]) { M.rbox(0.1 * s, 1.7, 0.01, 0.014, 0.022, 0.12, RUB, D, B.head); M.rbox(0.094 * s, 1.65, 0.01, 0.034, 0.075, 0.062, RUB, C('#23262a'), B.head); M.loft([[0.077 * s, 1.64, -0.03, 0.004, 0.009, B.head], [0.055 * s, 1.58, -0.055, 0.004, 0.009, B.head], [0.015 * s, 1.55, -0.066, 0.004, 0.008, B.head]], GEAR, D, { seg: 6 }); }
  M.rbox(0, 1.768, -0.072, 0.15, 0.052, 0.045, RUB, C('#15181b'), B.head, -0.62); M.loft([[0, 1.728, 0.004, 0.1035, 0.126, B.head], [0, 1.748, 0.004, 0.1005, 0.122, B.head]], GEAR, D, { seg: 24, cap: false });
  // bosh nisbati: kattaroq, bo'yin kaltaroq
  for (let i = 0; i < M.si.length / 4; i++) if (M.si[i * 4] === B.head) { M.p[i * 3] *= 1.1; M.p[i * 3 + 1] = 1.535 + (M.p[i * 3 + 1] - 1.55) * 1.1; M.p[i * 3 + 2] *= 1.1; }
  return M.build();
}

const shared = {};
export function humanAssets(q) {
  if (shared.geo) return shared; shared.geo = TEAMS.map(t => buildHuman(t, q.human)); shared.mat = TEAMS.map(t => { const a = humanAtlas(q.rich ? 1024 : 512, t.camo, q.rich); for (const k in a) a[k].wrapS = a[k].wrapT = THREE.ClampToEdgeWrapping; return patch(new THREE.MeshStandardMaterial({ ...a, vertexColors: true, roughness: q.rich ? 1 : 0.85, metalness: 0 }), false); }); return shared;
}

const DOWN = V(0, -1, 0), a1 = V(), a2 = V(), a3 = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
// ikki bo'g'imli teskari kinematika, ota suyak koordinatalarida
function ik(U, L, T, la, lb, pole) {
  const P = U.position, d = a1.copy(T).sub(P), len = Math.min(Math.max(d.length(), 0.06), la + lb - 0.002); d.normalize(); const ca = (la * la + len * len - lb * lb) / (2 * la * len), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
  a2.copy(pole).addScaledVector(d, -pole.dot(d)); if (a2.lengthSq() < 1e-6) a2.set(0, 0, 1); a2.normalize(); const e = a3.copy(d).multiplyScalar(la * ca).addScaledVector(a2, la * sa), t = d.multiplyScalar(len).sub(e).normalize(); e.normalize();
  U.quaternion.setFromUnitVectors(DOWN, e); q1.setFromUnitVectors(DOWN, t); L.quaternion.copy(q2.copy(U.quaternion).invert()).multiply(q1);
}

export class Human {
  constructor(team, q) {
    const A = humanAssets(q); this.q = q; this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); this.b = {}; const bones = BN.map(n => { const o = new THREE.Bone(); o.name = n; this.b[n] = o; return o; });
    for (const n of BN) { const p = PAR[n], r = REST[n], o = this.b[n]; if (p) { const s = REST[p]; o.position.set(r[0] - s[0], r[1] - s[1], r[2] - s[2]); this.b[p].add(o); } else o.position.set(...r); }
    this.mesh = new THREE.SkinnedMesh(A.geo[team], A.mat[team]); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.add(this.b.hips); this.body.add(this.mesh); this.root.updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(bones)); this.mesh.boundingSphere = new THREE.Sphere(V(0, 0.9, 0), 1.6);
    this.hand = new THREE.Group(); this.body.add(this.hand); this.guns = {}; this.phase = Math.random() * 6; this.dir = V(0, 0, -1); this.crouch = 0; this.air = 0; this.kick = 0; this.dead = 0; this.rel = 0; this.sp = 0; this.fall = 1; this.look = 0; this.setGun('ak47');
  }
  setTeam(t) { const A = humanAssets(this.q); this.mesh.geometry = A.geo[t]; this.mesh.material = A.mat[t]; }
  setGun(id) { if (this.gun === id) return; if (this.gun) this.guns[this.gun].visible = false; let g = this.guns[id]; if (!g) { g = this.guns[id] = gunGroup(id, this.q); this.hand.add(g); } g.visible = true; this.gun = id; this.info = g.userData.info; }
  fire() { this.kick = 1; }
  muzzle(out) { return this.hand.localToWorld(out.set(0, this.info.muz[1], -this.info.muz[0])); }
  // s: { vx, vz (dunyo), yaw, pitch, duck 0..1, ground, reload 0..1, dead }
  update(dt, s) {
    const b = this.b, k = Math.min(1, dt * 12); this.root.rotation.y = s.yaw; const cy = Math.cos(s.yaw), sy = Math.sin(s.yaw), lx = s.vx * cy - s.vz * sy, lz = s.vx * sy + s.vz * cy, sp = Math.hypot(lx, lz);
    this.sp += (sp - this.sp) * k; this.crouch += (s.duck - this.crouch) * k; this.air += ((s.ground ? 0 : 1) - this.air) * k; this.kick *= Math.exp(-dt * 16); if (sp > 0.3) { this.dir.lerp(a1.set(lx / sp, 0, lz / sp), k).normalize(); }
    this.dead = s.dead ? Math.min(1, this.dead + dt * 1.9) : 0; const cr = this.crouch, run = Math.min(1, this.sp / 5.5), mv = Math.min(1, this.sp / 1.2), stride = 0.42 + 0.1 * this.sp - cr * 0.12; this.phase += dt * Math.PI * this.sp / Math.max(0.3, stride); const ph = this.phase, D = this.dead, fd = D * D * (3 - 2 * D);
    const hipY = 0.93 - cr * 0.36 - run * 0.055 + Math.abs(Math.sin(ph)) * 0.035 * mv + (1 - mv) * Math.sin(ph * 0 + performance.now() * 0.0016) * 0.003, tw = -0.42 * (this.info.pistol || this.info.knife || this.info.nade ? 0.25 : 1);
    b.hips.position.set(0, hipY, cr * 0.03); b.hips.rotation.set(-run * 0.07 * -this.dir.z - cr * 0.12, tw * 0.35 + Math.sin(ph) * 0.09 * mv, Math.cos(ph) * 0.03 * mv); const pi = s.pitch, lean = run * 0.1 + cr * 0.16;
    b.spine.rotation.set(-lean + pi * 0.22, tw * 0.25, 0); b.chest.rotation.set(-0.05 + pi * 0.3, tw * 0.4 - Math.sin(ph) * 0.07 * mv, 0); b.neck.rotation.set(pi * 0.2 + lean * 0.4, -tw * 0.45, 0); b.head.rotation.set(pi * 0.22 + lean * 0.45, -tw * 0.5, this.info.pistol ? 0 : -0.07);
    // qurol
    const sh = hipY + 0.47 - cr * 0.02, I = this.info, H = this.hand, R = s.reload || 0, rr = R ? Math.sin(Math.min(1, R) * Math.PI) : 0, lower = Math.max(0, run - 0.75) * 0; let hx = 0.085, hy = -0.045, hz = -0.29; if (I.pistol) { hx = 0.03; hy = 0.03; hz = -0.5; } else if (I.knife) { hx = 0.2; hy = -0.14; hz = -0.36; } else if (I.nade) { hx = 0.22; hy = 0.02; hz = -0.24; }
    hz += this.kick * 0.045; const cp = Math.cos(pi), sp2 = Math.sin(pi), fwd = -lean * 0.32 - cr * 0.06; H.position.set(hx, sh + hy * cp - hz * sp2 + Math.sin(ph * 2) * 0.008 * mv - lower, hz * cp + hy * sp2 + fwd); H.rotation.set(pi + this.kick * 0.05 - rr * 0.25, 0, rr * 0.35);
    const legs = ['R', 'L']; for (let i = 0; i < 2; i++) { // oyoqlar
      const p = ph + i * Math.PI, sg = i ? -1 : 1, fw = -Math.cos(p) * stride * 0.5 * mv, up = Math.max(0, Math.sin(p)) * (0.1 + 0.16 * run) * mv, st = (1 - mv) * (i ? -0.13 : 0.14) * (1 + cr * 0.6); let x = 0.115 * sg + this.dir.x * fw, y = 0.09 + up, z = this.dir.z * fw + st; if (this.air > 0.01) { x += (0.11 * sg - x) * this.air; y += ((i ? 0.34 : 0.22) - y) * this.air; z += ((i ? -0.12 : 0.16) - z) * this.air; }
      if (cr > 0.5 && mv < 0.5 && !i) { y += 0.02; z += 0.12; } this.b.hips.updateMatrix(); const T = tv.set(x, y, z); if (fd) T.lerp(tw2.set(0.13 * sg, hipY - 0.78 + (i ? 0.1 : 0), i ? -0.12 : 0.05), fd); T.applyMatrix4(mi.copy(b.hips.matrix).invert()); ik(b['th' + legs[i]], b['sh' + legs[i]], T, LT, LS, pv.set(sg * 0.22, 0, -1)); b['ft' + legs[i]].quaternion.copy(b['th' + legs[i]].quaternion).multiply(b['sh' + legs[i]].quaternion).premultiply(b.hips.quaternion).invert().multiply(q1.setFromAxisAngle(XA, -Math.max(0, Math.sin(p)) * 0.55 * mv * -this.dir.z + this.air * -0.4));
    }
    // qo'llar
    H.updateMatrix(); b.spine.updateMatrix(); b.chest.updateMatrix(); mi.copy(b.hips.matrix).multiply(b.spine.matrix).multiply(b.chest.matrix).invert(); const drop = fd; tv.set(0.018, -0.045, 0.055).applyMatrix4(H.matrix); if (drop) tv.lerp(tw2.set(0.55, sh - 0.35, -0.1), drop); tv.applyMatrix4(mi); ik(b.uaR, b.faR, tv, LU, LF, pv.set(0.75, -0.8, 0.35)); b.haR.rotation.set(0.25, 0, 0);
    if (I.gl) { tv.set(-0.02, I.gl[1] - 0.035, -I.gl[0] + 0.06); if (R) tv.lerp(tw2.set(-0.03, I.mag[1] - 0.12 - rr * 0.12, -I.mag[0] + 0.05), Math.min(1, rr * 1.6)); tv.applyMatrix4(H.matrix); } else tv.set(-0.24, sh - 0.26 + Math.sin(ph) * 0.05 * mv, -0.24); if (drop) tv.lerp(tw2.set(-0.6, sh - 0.1, 0.05), drop); tv.applyMatrix4(mi); ik(b.uaL, b.faL, tv, LU, LF, pv.set(-0.6, -0.9, 0.2)); b.haL.rotation.set(0.35, 0, 0.3);
    // yiqilish
    if (D) { const f = this.fall; this.body.rotation.set(f * fd * 1.5, 0, fd * 0.15); this.body.position.set(0, fd * 0.13 + Math.sin(D * Math.PI) * -0.05, 0); H.position.y -= fd * 0.2; H.rotation.z += fd * 1.2; H.position.x += fd * 0.35; } else if (this.body.rotation.x) { this.body.rotation.set(0, 0, 0); this.body.position.set(0, 0, 0); }
  }
  dispose() { this.root.removeFromParent(); this.mesh.skeleton.dispose(); }
}
const tv = V(), tw2 = V(), pv = V(), mi = new THREE.Matrix4(), XA = V(1, 0, 0);

// ---------- Birinchi shaxs qo'llari ----------
export function fpArms(q) {
  const t = TEAMS[0], A = humanAssets(q), mk = team => { const T = TEAMS[team], GL = C(T.glove), D = C(T.dark), out = {};
    { const M = new Mesher(1); // kaft: ushlash o'qi Y, kaft o'ng tomonda
      M.loft([[0.034, -0.046, 0.012, 0.012, 0.026, 0], [0.037, -0.03, 0.008, 0.016, 0.034, 0], [0.037, 0.0, 0.006, 0.0175, 0.037, 0], [0.036, 0.03, 0.01, 0.017, 0.036, 0], [0.033, 0.048, 0.016, 0.012, 0.026, 0]], RUB, GL, { seg: 18, vs: 6 });
      M.loft([[0.036, -0.002, 0.03, 0.02, 0.034, 0], [0.036, 0.0, 0.055, 0.022, 0.031, 0], [0.034, 0.0, 0.085, 0.026, 0.029, 0], [0.034, 0.0, 0.1, 0.031, 0.032, 0]], RUB, GL, { seg: 16, axis: 'z', vs: 6 });
      for (let k = 0; k < 4; k++) { const y = 0.033 - k * 0.0215, n = 9, r = 0.0305, pts = []; for (let i = 0; i <= n; i++) { const a = -0.15 + i / n * (3.0 - k * 0.12); pts.push(V(Math.cos(a) * r + 0.004, y - i * 0.0006, -Math.sin(a) * r * 1.12 - 0.012)); } tube(M, pts, i => (0.0112 - i * 0.0032) * (k === 3 ? 0.88 : 1) * (1 + 0.1 * Math.sin(i * 9.4)), GL); if (q.human >= 1) M.rbox(0.036, y, -0.026, 0.014, 0.016, 0.018, RUB, D, 0); }
      tube(M, [V(0.03, 0.036, 0.032), V(0.018, 0.05, 0.024), V(-0.004, 0.054, 0.008), V(-0.02, 0.05, -0.014), V(-0.026, 0.046, -0.03)], i => 0.0138 - i * 0.004, GL); out.hand = M.build(); }
    { const M = new Mesher(1); M.loft([[0, 0, 0.0, 0.033, 0.033, 0], [0, 0, 0.035, 0.036, 0.036, 0]], GEAR, D, { seg: 18, axis: 'z' }); M.loft([[0, 0, 0.02, 0.038, 0.037, 0], [0, 0, 0.034, 0.042, 0.041, 0], [0, 0, 0.055, 0.04, 0.04, 0], [0, 0, 0.12, 0.046, 0.045, 0], [0, 0, 0.2, 0.053, 0.052, 0], [0, 0, 0.3, 0.06, 0.058, 0], [0, 0, 0.46, 0.066, 0.064, 0]], CAMO, C('#ffffff'), { seg: 22, axis: 'z', vs: 2.4, us: 0.6 }); out.arm = M.build(); }
    return out; };
  const mats = TEAMS.map((_, i) => { const m = A.mat[i], n = new THREE.MeshStandardMaterial({ map: m.map, normalMap: m.normalMap, roughnessMap: m.roughnessMap, vertexColors: true, roughness: m.roughness }); return n; }), geos = [mk(0), mk(1)], g = new THREE.Group(), o = {};
  for (const s of ['R', 'L']) { const h = o['hand' + s] = new THREE.Mesh(geos[0].hand, mats[0]), a = o['arm' + s] = new THREE.Mesh(geos[0].arm, mats[0]); h.frustumCulled = a.frustumCulled = false; if (s === 'L') h.scale.x = -1; g.add(h, a); }
  o.group = g; o.setTeam = t => { for (const s of ['R', 'L']) { o['hand' + s].geometry = geos[t].hand; o['arm' + s].geometry = geos[t].arm; o['hand' + s].material = o['arm' + s].material = mats[t]; } }; return o;
}
function tube(M, pts, r, c) {
  const cv = new THREE.CatmullRomCurve3(pts), n = 12, seg = 9, g = new THREE.TubeGeometry(cv, n, 1, seg), P = g.attributes.position, q = V(); for (let i = 0; i < P.count; i++) { const t = ((i / (seg + 1)) | 0) / n; cv.getPointAt(t, q); const end = t > 0.93 ? 0.55 : 1, R = r(t) * end; P.setXYZ(i, q.x + (P.getX(i) - q.x) * R, q.y + (P.getY(i) - q.y) * R, q.z + (P.getZ(i) - q.z) * R); } g.computeVertexNormals(); M.geo(g, new THREE.Matrix4(), RUB, c, 0, 2, 1); const e = pts[pts.length - 1]; M.geo(new THREE.SphereGeometry(r(1) * 0.86, 10, 8), new THREE.Matrix4().makeTranslation(e.x, e.y, e.z), RUB, c, 0);
}
