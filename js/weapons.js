// Qurollar: xususiyatlari, otdacha naqshi va 3D modellari (hammasi kod bilan yasalgan)
import * as THREE from '../vendor/three.min.js';
import { Builder, extrude } from './world.js';
import { buildTextures } from './textures.js';

// speed: m/s ga aylantiriladigan CS birligi; spread: gradus; kick: vertikal otdacha
export const GUNS = {
  ak47: { name: 'AK-47', type: 'avto', slot: 1, auto: 1, rpm: 600, dmg: 36, arm: 0.78, mag: 30, res: 90, reload: 2.45, speed: 215, stand: 0.34, move: 5.2, jump: 10, inc: 0.17, kick: 0.62, side: 0.42, snd: 'rifleH', fall: 0.98 },
  m4a1: { name: 'M4A1', type: 'avto', slot: 1, auto: 1, rpm: 666, dmg: 32, arm: 0.72, mag: 30, res: 90, reload: 2.9, speed: 225, stand: 0.28, move: 4.6, jump: 9, inc: 0.13, kick: 0.48, side: 0.3, snd: 'rifle', fall: 0.97 },
  scar: { name: 'SCAR-H', type: 'avto', slot: 1, auto: 1, rpm: 540, dmg: 39, arm: 0.8, mag: 20, res: 80, reload: 2.7, speed: 212, stand: 0.3, move: 5.4, jump: 10, inc: 0.18, kick: 0.68, side: 0.32, snd: 'rifleH', fall: 0.98 },
  pkm: { name: 'PKM', type: 'pulemyot', slot: 1, auto: 1, rpm: 650, dmg: 33, arm: 0.75, mag: 100, res: 100, reload: 5.2, speed: 185, stand: 0.6, move: 7, jump: 12, inc: 0.1, kick: 0.5, side: 0.5, snd: 'rifleH', fall: 0.97 },
  mp5: { name: 'MP5', type: 'pistolet-pulemyot', slot: 1, auto: 1, rpm: 780, dmg: 26, arm: 0.6, mag: 30, res: 120, reload: 2.4, speed: 238, stand: 0.55, move: 2.4, jump: 5, inc: 0.09, kick: 0.32, side: 0.24, snd: 'smg', fall: 0.87 },
  uzi: { name: 'UZI', type: 'pistolet-pulemyot', slot: 1, auto: 1, rpm: 950, dmg: 23, arm: 0.55, mag: 32, res: 128, reload: 2.1, speed: 245, stand: 0.8, move: 2.2, jump: 5, inc: 0.1, kick: 0.36, side: 0.38, snd: 'smg', fall: 0.84 },
  awp: { name: 'AWP', type: 'snayper', slot: 1, rpm: 41, dmg: 115, arm: 0.97, mag: 5, res: 30, reload: 3.6, speed: 200, scoped: 100, stand: 5.5, move: 9, jump: 14, inc: 0, kick: 2.6, side: 0.2, snd: 'sniper', fall: 0.99, scope: [40, 12], bolt: 1 },
  nova: { name: 'Nova', type: 'pompali', slot: 1, rpm: 68, dmg: 24, arm: 0.5, pellets: 9, cone: 2.3, mag: 8, res: 32, reload: 0.5, shell: 1, speed: 220, stand: 0.6, move: 1.6, jump: 4, inc: 0, kick: 2.2, side: 0.4, snd: 'shotgun', fall: 0.72, bolt: 1 },
  usp: { name: 'USP', type: 'pistolet', slot: 2, rpm: 350, dmg: 35, arm: 0.5, mag: 12, res: 48, reload: 2.1, speed: 240, stand: 0.3, move: 1.8, jump: 5, inc: 0.3, kick: 0.7, side: 0.1, snd: 'pistol', fall: 0.91 },
  deagle: { name: 'Desert Eagle', type: 'pistolet', slot: 2, rpm: 225, dmg: 55, arm: 0.93, mag: 7, res: 35, reload: 2.2, speed: 230, stand: 0.35, move: 3.6, jump: 8, inc: 1.3, kick: 2.1, side: 0.3, snd: 'deagle', fall: 0.85 },
  knife: { name: 'Pichoq', type: 'pichoq', slot: 3, rpm: 130, dmg: 45, arm: 0.85, speed: 250, stand: 0, move: 0, jump: 0, inc: 0, kick: 0, side: 0, melee: 1 },
  he: { name: 'Granata', type: 'granata', slot: 4, rpm: 60, dmg: 98, speed: 245, stand: 0, move: 0, jump: 0, inc: 0, kick: 0, side: 0, nade: 1 },
};
export const PRIMARY = Object.keys(GUNS).filter(k => GUNS[k].slot === 1), PISTOLS = ['usp', 'deagle'];
export const IDS = Object.keys(GUNS);

// n-chi o'qning otdacha siljishi [yon, tepa] (gradus): avval tepaga, keyin chapga-o'ngga
export function recoilStep(id, n) {
  const g = GUNS[id]; if (!g.auto) return [(Math.random() - 0.5) * g.side, g.kick];
  const up = n < 9 ? 0.55 + n * 0.12 : n < 13 ? 0.6 : 0.12, s = id.length * 1.7 + id.charCodeAt(0);
  const side = n < 5 ? Math.sin(s + n) * 0.25 : Math.sin(s + n * 0.34) * 1.5; return [side * g.side, up * g.kick];
}

const C = h => new THREE.Color(h), STEEL = C('#3a3d42'), DARK = C('#222428'), BLACK = C('#17181a'), WOODC = C('#8a4a22'), TAN = C('#a08a63'), OLIVE = C('#4c5540'), SILVER = C('#a9acb0');
let mats;
export function gunMaterials(q) {
  if (mats) return mats; const T = buildTextures(q.rich ? 256 : 128, q.rich, 4);
  mats = { m: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.82, roughness: 0.5, roughnessMap: T.metal.roughnessMap || null, normalMap: T.concrete.normalMap || null, normalScale: new THREE.Vector2(0.15, 0.15) }), p: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.02, roughness: 0.62, normalMap: T.asphalt.normalMap || null, normalScale: new THREE.Vector2(0.18, 0.18) }), w: new THREE.MeshStandardMaterial({ vertexColors: true, map: T.wood.map, metalness: 0, roughness: 0.45 }) };
  return mats;
}

const RY = new THREE.Matrix4().makeRotationY(Math.PI / 2);
class Gun {
  constructor() { this.parts = { body: new Builder(), mag: new Builder(), bolt: new Builder() }; this.cur = 'body'; }
  on(p) { this.cur = p; return this; }
  // yon profil: [oldinga, tepaga]
  P(pts, w, m, c, b = 0.003, x = 0) { this.parts[this.cur].geo(m, extrude(pts, w, b), new THREE.Matrix4().makeTranslation(x, 0, 0).multiply(RY), c, m === 'w' ? [3, 9] : [12, 12]); return this; }
  R(f0, y0, f1, y1, w, m, c, b = 0.0025, x = 0) { return this.P([[f0, y0], [f1, y0], [f1, y1], [f0, y1]], w, m, c, b, x); }
  T(f0, f1, y, r, m, c, x = 0, r2 = r, seg = 16) { const g = new THREE.CylinderGeometry(r2, r, f1 - f0, seg); g.rotateX(-Math.PI / 2); this.parts[this.cur].geo(m, g, new THREE.Matrix4().makeTranslation(x, y, -(f0 + f1) / 2), c, [2, 4]); return this; }
  rail(f0, f1, y, w = 0.02, c = DARK) { for (let f = f0; f < f1; f += 0.0105) this.R(f, y, f + 0.006, y + 0.006, w, 'm', c, 0.001); return this; }
  guard(f0, f1, y) { // tepki himoyasi
    return this.R(f0, y - 0.034, f1, y - 0.030, 0.012, 'm', DARK, 0.001).R(f1 - 0.004, y - 0.034, f1, y, 0.012, 'm', DARK, 0.001).P([[f0 + 0.024, y], [f0 + 0.032, y], [f0 + 0.034, y - 0.014], [f0 + 0.04, y - 0.026], [f0 + 0.033, y - 0.023], [f0 + 0.026, y - 0.012]], 0.007, 'm', STEEL, 0.001);
  }
}
const rot = (f, y, a, pts) => pts.map(([p, q]) => [f + p * Math.cos(a) - q * Math.sin(a), y + p * Math.sin(a) + q * Math.cos(a)]);

const BUILD = {
  ak47(g) {
    g.P([[-0.19, 0], [-0.19, 0.052], [-0.17, 0.056], [0.12, 0.056], [0.12, -0.004], [0.03, -0.006]], 0.034, 'm', STEEL).P([[-0.185, 0.056], [-0.17, 0.076], [0.02, 0.08], [0.06, 0.074], [0.06, 0.056]], 0.031, 'm', C('#303338'), 0.006);
    for (let i = 0; i < 6; i++) g.R(-0.14 + i * 0.028, 0.06, -0.135 + i * 0.028, 0.0775, 0.0318, 'm', STEEL, 0.0008);
    g.P([[-0.185, 0.05], [-0.185, 0.004], [-0.27, -0.022], [-0.44, -0.082], [-0.452, 0.026], [-0.3, 0.043]], 0.036, 'w', C('#c0703a'), 0.008).P([[-0.44, -0.085], [-0.455, -0.082], [-0.466, 0.026], [-0.45, 0.03]], 0.036, 'm', DARK);
    g.P([[-0.05, 0], [-0.008, 0], [-0.026, -0.05], [-0.036, -0.1], [-0.078, -0.094], [-0.06, -0.04]], 0.03, 'w', C('#a85c2c'), 0.007).guard(-0.012, 0.04, -0.002);
    g.P([[0.12, -0.002], [0.12, 0.036], [0.31, 0.034], [0.31, 0.004], [0.2, -0.008]], 0.042, 'w', C('#c0703a'), 0.009).P([[0.125, 0.045], [0.125, 0.072], [0.3, 0.07], [0.3, 0.045]], 0.03, 'w', C('#b0652f'), 0.009);
    g.T(0.1, 0.52, 0.036, 0.0088, 'm', DARK).T(0.29, 0.42, 0.062, 0.0085, 'm', DARK).R(0.4, 0.024, 0.43, 0.075, 0.02, 'm', DARK).R(0.308, 0.0, 0.322, 0.074, 0.03, 'm', DARK).T(0.32, 0.5, 0.018, 0.003, 'm', STEEL);
    g.R(0.485, 0.026, 0.51, 0.06, 0.018, 'm', DARK).R(0.494, 0.06, 0.5, 0.094, 0.004, 'm', BLACK, 0.001).R(0.488, 0.06, 0.506, 0.092, 0.003, 'm', BLACK, 0.001, 0.011).R(0.488, 0.06, 0.506, 0.092, 0.003, 'm', BLACK, 0.001, -0.011).T(0.52, 0.565, 0.036, 0.012, 'm', DARK, 0, 0.0115);
    g.P([[0.06, 0.07], [0.12, 0.074], [0.12, 0.08], [0.065, 0.092], [0.06, 0.092]], 0.014, 'm', BLACK, 0.001).R(-0.12, 0.03, 0.02, 0.036, 0.004, 'm', DARK, 0.001, 0.019).T(-0.1, -0.09, 0.028, 0.006, 'm', DARK, 0.018);
    g.on('mag').P([[0.036, 0.0], [0.098, 0.0], [0.104, -0.05], [0.122, -0.11], [0.156, -0.168], [0.104, -0.196], [0.068, -0.13], [0.044, -0.06]], 0.025, 'm', C('#4a3a30'), 0.004); for (const o of [0.02, 0.04]) g.P([[0.036 + o, -0.01], [0.042 + o, -0.01], [0.05 + o, -0.06], [0.072 + o, -0.122], [0.106 + o, -0.176], [0.1 + o, -0.18], [0.066 + o, -0.126], [0.044 + o, -0.06]], 0.029, 'm', C('#3f322a'), 0.001);
    g.on('bolt').R(0.01, 0.054, 0.05, 0.064, 0.006, 'm', SILVER, 0.001, 0.017).T(0.034, 0.044, 0.058, 0.006, 'm', SILVER, 0.032).R(0.036, 0.055, 0.042, 0.061, 0.026, 'm', SILVER, 0.001, 0.026);
    return { muz: [0.57, 0.036], gl: [0.21, 0.0], sight: 0.1, eject: [0.0, 0.06], mag: [0.07, -0.02] };
  },
  m4a1(g) {
    g.P([[-0.13, 0.02], [-0.13, 0.062], [0.1, 0.062], [0.1, 0.012], [0.02, 0.012], [-0.1, 0.012]], 0.036, 'm', C('#2d2f33')).P([[-0.13, 0.014], [0.1, 0.014], [0.1, -0.036], [0.03, -0.036], [0.028, -0.004], [-0.06, -0.006], [-0.1, 0.0]], 0.03, 'm', C('#33353a')).rail(-0.12, 0.1, 0.062);
    g.T(-0.29, -0.12, 0.034, 0.0145, 'm', DARK).P([[-0.18, 0.058], [-0.18, 0.012], [-0.2, 0.004], [-0.31, -0.06], [-0.338, -0.06], [-0.338, 0.062], [-0.2, 0.062]], 0.034, 'p', BLACK, 0.006).R(-0.348, -0.062, -0.336, 0.064, 0.036, 'p', DARK, 0.004).R(-0.3, -0.01, -0.21, 0.02, 0.0345, 'p', C('#26282b'), 0.004);
    g.P([[-0.056, 0], [-0.012, 0], [-0.022, -0.03], [-0.034, -0.1], [-0.078, -0.092], [-0.066, -0.05]], 0.029, 'p', BLACK, 0.007).guard(-0.016, 0.034, -0.002);
    g.R(0.1, 0.012, 0.3, 0.062, 0.046, 'p', C('#24262a'), 0.009).rail(0.105, 0.3, 0.062); for (let i = 0; i < 6; i++) g.R(0.118 + i * 0.03, 0.026, 0.138 + i * 0.03, 0.048, 0.0475, 'p', C('#101113'), 0.002);
    for (let i = 0; i < 9; i++) g.R(0.11 + i * 0.02, 0.006, 0.12 + i * 0.02, 0.013, 0.02, 'p', DARK, 0.001);
    g.T(0.3, 0.46, 0.038, 0.009, 'm', DARK).P([[0.33, 0.03], [0.385, 0.03], [0.366, 0.1], [0.356, 0.1]], 0.013, 'm', DARK, 0.002).T(0.46, 0.505, 0.038, 0.0115, 'm', BLACK); for (let i = 0; i < 3; i++) g.T(0.468 + i * 0.012, 0.472 + i * 0.012, 0.038, 0.0128, 'm', STEEL);
    g.R(-0.1, 0.066, -0.075, 0.078, 0.022, 'm', BLACK).R(-0.092, 0.076, -0.086, 0.1, 0.003, 'm', BLACK, 0.001, 0.009).R(-0.092, 0.076, -0.086, 0.1, 0.003, 'm', BLACK, 0.001, -0.009).R(-0.092, 0.096, -0.086, 0.1, 0.02, 'm', BLACK, 0.001);
    g.R(-0.04, 0.026, 0.035, 0.05, 0.003, 'm', BLACK, 0.001, 0.0185).T(-0.075, -0.05, 0.036, 0.007, 'm', STEEL, 0.018);
    g.on('mag').P([[0.034, -0.02], [0.094, -0.02], [0.098, -0.08], [0.112, -0.15], [0.054, -0.164], [0.04, -0.09]], 0.022, 'm', C('#5a5d60'), 0.003).P([[0.05, -0.16], [0.116, -0.148], [0.114, -0.16], [0.052, -0.173]], 0.026, 'p', BLACK); for (const o of [0.018, 0.036]) g.P([[0.036 + o, -0.04], [0.041 + o, -0.04], [0.045 + o, -0.09], [0.06 + o, -0.148], [0.055 + o, -0.149], [0.04 + o, -0.09]], 0.0245, 'm', C('#494c4f'), 0.001);
    g.on('bolt').R(-0.15, 0.05, -0.12, 0.06, 0.034, 'm', STEEL, 0.002);
    return { muz: [0.51, 0.038], gl: [0.2, 0.008], sight: 0.104, eject: [0.0, 0.04], mag: [0.06, -0.03] };
  },
  scar(g) {
    g.P([[-0.17, 0.012], [-0.17, 0.066], [0.3, 0.066], [0.3, 0.02], [0.12, 0.004]], 0.044, 'm', TAN, 0.005).P([[-0.1, 0.014], [0.11, 0.014], [0.11, -0.03], [0.03, -0.03], [0.026, -0.004], [-0.08, -0.004]], 0.036, 'p', C('#8f7b57'), 0.004).rail(-0.16, 0.3, 0.066, 0.022); for (let i = 0; i < 5; i++) g.R(0.13 + i * 0.034, 0.032, 0.153 + i * 0.034, 0.048, 0.0465, 'm', C('#4a4131'), 0.003);
    g.P([[-0.17, 0.062], [-0.17, 0.014], [-0.24, -0.03], [-0.37, -0.066], [-0.385, 0.064]], 0.036, 'p', TAN, 0.007).R(-0.4, -0.068, -0.383, 0.066, 0.038, 'p', BLACK, 0.005).R(-0.34, 0.064, -0.21, 0.08, 0.032, 'p', C('#8f7b57'), 0.006);
    g.P([[-0.054, 0], [-0.01, 0], [-0.022, -0.03], [-0.034, -0.1], [-0.078, -0.092], [-0.064, -0.05]], 0.03, 'p', C('#2b2822'), 0.007).guard(-0.014, 0.036, 0).T(0.3, 0.44, 0.04, 0.0095, 'm', DARK).T(0.44, 0.5, 0.04, 0.0135, 'm', BLACK).R(0.33, 0.03, 0.36, 0.072, 0.02, 'm', DARK).R(0.34, 0.072, 0.348, 0.104, 0.005, 'm', BLACK, 0.001).R(-0.14, 0.07, -0.11, 0.104, 0.016, 'm', BLACK, 0.003);
    g.on('mag').P([[0.034, -0.016], [0.104, -0.016], [0.108, -0.14], [0.042, -0.15]], 0.026, 'm', C('#3f3d38'), 0.003).R(0.038, -0.158, 0.112, -0.142, 0.03, 'p', BLACK); g.on('bolt').T(0.07, 0.082, 0.05, 0.006, 'm', STEEL, 0.034).R(0.06, 0.044, 0.09, 0.056, 0.012, 'm', STEEL, 0.001, 0.024);
    return { muz: [0.505, 0.04], gl: [0.21, 0.004], sight: 0.106, eject: [0, 0.05], mag: [0.07, -0.03] };
  },
  pkm(g) {
    g.P([[-0.2, -0.002], [-0.2, 0.06], [0.16, 0.07], [0.18, 0.05], [0.18, 0]], 0.05, 'm', STEEL, 0.004).P([[-0.17, 0.062], [-0.16, 0.088], [0.12, 0.092], [0.15, 0.07]], 0.046, 'm', DARK, 0.005);
    g.P([[-0.2, 0.05], [-0.2, 0.0], [-0.27, -0.03], [-0.42, -0.1], [-0.45, -0.1], [-0.455, 0.05], [-0.3, 0.052]], 0.038, 'w', C('#a8602f'), 0.008).P([[-0.055, 0], [-0.01, 0], [-0.03, -0.1], [-0.075, -0.094]], 0.032, 'w', C('#8f4f26'), 0.008).guard(-0.012, 0.04, 0);
    g.T(0.17, 0.62, 0.05, 0.013, 'm', DARK).T(0.62, 0.68, 0.05, 0.016, 'm', BLACK, 0, 0.02).T(0.17, 0.44, 0.02, 0.009, 'm', STEEL).R(0.42, 0.012, 0.46, 0.066, 0.024, 'm', DARK).R(0.6, 0.06, 0.61, 0.1, 0.005, 'm', BLACK, 0.001).R(0.02, 0.09, 0.05, 0.108, 0.018, 'm', BLACK).R(0.12, 0.1, 0.3, 0.114, 0.018, 'w', C('#8f4f26'), 0.004).R(0.13, 0.07, 0.14, 0.104, 0.012, 'm', DARK, 0.001).R(0.28, 0.06, 0.29, 0.104, 0.012, 'm', DARK, 0.001);
    for (const s of [-1, 1]) g.T(0.24, 0.52, 0.012, 0.0055, 'm', STEEL, s * 0.022);
    g.on('mag').R(0.0, -0.135, 0.13, -0.004, 0.075, 'm', OLIVE, 0.008, -0.004).R(-0.004, -0.02, 0.134, -0.008, 0.08, 'm', C('#3c4432'), 0.003, -0.004); for (let i = 0; i < 5; i++) g.T(0.03, 0.075, 0.03 - i * 0.012, 0.0055, 'm', C('#b98a3a'), 0.034 + i * 0.002, 0.003, 8);
    g.on('bolt').T(0.0, 0.012, 0.03, 0.006, 'm', SILVER, 0.04); return { muz: [0.69, 0.05], gl: [0.22, 0.004], sight: 0.115, eject: [0, 0.03], mag: [0.07, -0.05] };
  },
  mp5(g) {
    g.P([[-0.17, 0.012], [-0.17, 0.056], [-0.15, 0.068], [0.1, 0.068], [0.1, 0.012]], 0.034, 'm', C('#2b2d31'), 0.007).P([[-0.1, 0.014], [0.05, 0.014], [0.05, -0.012], [-0.09, -0.012]], 0.032, 'p', BLACK, 0.004).P([[-0.17, 0.062], [-0.17, 0.006], [-0.22, -0.01], [-0.36, -0.066], [-0.372, 0.058]], 0.034, 'p', BLACK, 0.009);
    g.P([[-0.056, -0.004], [-0.01, -0.004], [-0.022, -0.05], [-0.03, -0.102], [-0.076, -0.094], [-0.064, -0.05]], 0.03, 'p', BLACK, 0.008).guard(-0.012, 0.036, -0.008).P([[0.1, 0.004], [0.1, 0.05], [0.27, 0.05], [0.28, 0.02], [0.25, -0.002]], 0.044, 'p', BLACK, 0.012);
    g.T(0.1, 0.27, 0.06, 0.0105, 'm', DARK).T(0.27, 0.36, 0.034, 0.0085, 'm', DARK).T(0.335, 0.36, 0.034, 0.0115, 'm', BLACK).T(0.268, 0.284, 0.078, 0.014, 'm', DARK).R(0.268, 0.03, 0.284, 0.07, 0.014, 'm', DARK).T(-0.135, -0.11, 0.08, 0.0125, 'm', DARK).R(-0.02, 0.03, 0.04, 0.05, 0.003, 'm', BLACK, 0.001, 0.0175);
    g.on('mag').P([[0.05, 0.0], [0.086, 0.0], [0.09, -0.07], [0.112, -0.166], [0.076, -0.176], [0.056, -0.08]], 0.02, 'm', C('#3a3c40'), 0.003); g.on('bolt').T(0.2, 0.212, 0.062, 0.006, 'p', BLACK, -0.02).T(0.14, 0.15, 0.062, 0.007, 'm', DARK); return { muz: [0.365, 0.034], gl: [0.19, 0.0], sight: 0.092, eject: [0, 0.04], mag: [0.07, -0.02] };
  },
  uzi(g) {
    g.P([[-0.13, 0.012], [-0.13, 0.064], [0.14, 0.064], [0.14, 0.004], [0.04, 0.004]], 0.044, 'm', C('#33363a'), 0.004); for (let i = 0; i < 3; i++) g.R(-0.09, 0.022 + i * 0.012, 0.12, 0.026 + i * 0.012, 0.0465, 'm', DARK, 0.001);
    g.P([[-0.03, 0.008], [0.024, 0.008], [0.024, -0.1], [-0.03, -0.1]], 0.036, 'p', BLACK, 0.006).guard(0.022, 0.07, 0.006).P([[0.07, 0.008], [0.14, 0.008], [0.135, -0.02], [0.075, -0.02]], 0.042, 'p', BLACK, 0.006).T(0.14, 0.2, 0.036, 0.013, 'm', DARK).T(0.2, 0.23, 0.036, 0.008, 'm', DARK).R(0.12, 0.064, 0.13, 0.086, 0.02, 'm', DARK).R(-0.12, 0.064, -0.1, 0.086, 0.02, 'm', DARK).T(-0.31, -0.13, 0.05, 0.005, 'm', STEEL, 0.014).T(-0.31, -0.13, 0.05, 0.005, 'm', STEEL, -0.014).R(-0.32, -0.05, -0.308, 0.06, 0.036, 'm', STEEL);
    g.on('mag').R(-0.02, -0.19, 0.014, 0, 0.022, 'm', C('#3a3c40')); g.on('bolt').R(0.0, 0.062, 0.02, 0.078, 0.014, 'm', SILVER); return { muz: [0.235, 0.036], gl: [0.105, -0.014], sight: 0.088, eject: [0.03, 0.05], mag: [0, -0.1], small: 1 };
  },
  awp(g) {
    const G = C('#5c6b45'); g.P([[-0.06, -0.004], [-0.008, 0.0], [0.04, -0.012], [0.3, -0.004], [0.3, 0.034], [-0.16, 0.036], [-0.2, 0.05], [-0.4, 0.052], [-0.41, -0.09], [-0.36, -0.092], [-0.24, -0.04], [-0.12, -0.034], [-0.076, -0.1], [-0.036, -0.108], [-0.028, -0.06]], 0.046, 'p', G, 0.01).R(-0.43, -0.092, -0.408, 0.054, 0.044, 'p', BLACK, 0.006).R(-0.35, 0.05, -0.22, 0.072, 0.034, 'p', G, 0.008).guard(-0.012, 0.04, -0.008);
    g.T(-0.16, 0.12, 0.046, 0.0175, 'm', STEEL).T(0.12, 0.66, 0.046, 0.0125, 'm', DARK, 0, 0.0095).T(0.66, 0.73, 0.046, 0.0165, 'm', BLACK); for (let i = 0; i < 3; i++) g.R(0.672 + i * 0.018, 0.04, 0.68 + i * 0.018, 0.052, 0.035, 'm', STEEL, 0.001);
    g.T(-0.13, 0.13, 0.105, 0.0145, 'm', BLACK).T(0.11, 0.2, 0.105, 0.0165, 'm', BLACK, 0, 0.027).T(0.2, 0.225, 0.105, 0.028, 'm', BLACK).T(-0.19, -0.11, 0.105, 0.0225, 'm', BLACK).T(0.0, 0.03, 0.105, 0.019, 'm', DARK).R(-0.08, 0.06, -0.06, 0.1, 0.02, 'm', DARK).R(0.07, 0.06, 0.09, 0.1, 0.02, 'm', DARK).T(0.0, 0.03, 0.128, 0.009, 'm', DARK).T(0.2235, 0.2255, 0.105, 0.025, 'm', C('#3d2f6a')); for (const s of [-1, 1]) g.T(0.26, 0.5, 0.0, 0.006, 'm', DARK, s * 0.018);
    g.on('mag').R(0.045, -0.062, 0.12, 0.0, 0.028, 'm', DARK); g.on('bolt').R(-0.1, 0.034, -0.09, 0.044, 0.05, 'm', SILVER, 0.002, 0.03).T(-0.108, -0.082, 0.03, 0.0105, 'm', DARK, 0.058); return { muz: [0.735, 0.046], gl: [0.2, 0.0], sight: 0.13, eject: [-0.02, 0.05], mag: [0.08, -0.03] };
  },
  nova(g) {
    g.P([[-0.14, 0.006], [-0.14, 0.05], [-0.11, 0.064], [0.1, 0.064], [0.1, -0.006], [0.0, -0.006]], 0.038, 'm', C('#2b2d30'), 0.006).P([[-0.14, 0.046], [-0.13, 0.006], [-0.06, 0.0], [-0.03, -0.04], [-0.05, -0.1], [-0.09, -0.095], [-0.12, -0.034], [-0.25, -0.05], [-0.38, -0.085], [-0.392, 0.032]], 0.036, 'p', BLACK, 0.009).R(-0.405, -0.088, -0.39, 0.034, 0.038, 'p', DARK, 0.004).guard(-0.02, 0.035, -0.004);
    g.T(0.1, 0.58, 0.046, 0.0125, 'm', DARK).T(0.1, 0.52, 0.016, 0.0125, 'm', DARK).R(0.5, 0.004, 0.525, 0.058, 0.03, 'm', DARK).T(0.57, 0.574, 0.064, 0.004, 'm', C('#e0a030')); g.on('mag').T(0.0, 0.001, 0.02, 0.001, 'm', DARK); g.on('bolt').R(0.17, -0.006, 0.34, 0.034, 0.044, 'p', BLACK, 0.011); for (let i = 0; i < 9; i++) g.R(0.185 + i * 0.016, -0.007, 0.191 + i * 0.016, 0.03, 0.0462, 'p', DARK, 0.002); return { muz: [0.585, 0.046], gl: [0.25, 0.0], sight: 0.07, eject: [0.0, 0.04], mag: [0.05, -0.02] };
  },
  usp(g) {
    g.P([[-0.066, 0.004], [-0.05, 0.022], [0.12, 0.022], [0.12, 0.0], [0.05, -0.002], [-0.012, -0.004], [-0.016, -0.03], [-0.03, -0.108], [-0.076, -0.1], [-0.062, -0.04]], 0.028, 'p', C('#26282b'), 0.005).guard(-0.008, 0.044, 0.0).T(0.12, 0.13, 0.036, 0.0065, 'm', DARK).T(0.128, 0.27, 0.036, 0.0145, 'm', C('#2a2b2e')); g.R(-0.058, 0.052, -0.05, 0.062, 0.014, 'm', BLACK, 0.001).R(0.108, 0.052, 0.114, 0.061, 0.004, 'm', BLACK, 0.001);
    g.on('bolt').P([[-0.066, 0.022], [-0.062, 0.05], [0.12, 0.052], [0.122, 0.022]], 0.026, 'm', C('#3a3c40'), 0.004); for (let i = 0; i < 5; i++) g.R(-0.055 + i * 0.008, 0.026, -0.052 + i * 0.008, 0.046, 0.0275, 'm', BLACK, 0.001); g.on('mag').P([[-0.066, -0.098], [-0.032, -0.106], [-0.034, -0.116], [-0.074, -0.108]], 0.027, 'p', BLACK); return { muz: [0.275, 0.036], gl: [-0.03, -0.045], sight: 0.064, eject: [0.0, 0.05], mag: [-0.05, -0.1], pistol: 1 };
  },
  deagle(g) {
    const S = C('#b8babd'); g.P([[-0.07, 0.004], [-0.055, 0.02], [0.15, 0.02], [0.15, -0.002], [0.05, -0.004], [-0.008, -0.006], [-0.012, -0.03], [-0.026, -0.112], [-0.08, -0.104], [-0.066, -0.04]], 0.03, 'm', S, 0.005).P([[-0.063, -0.02], [-0.018, -0.02], [-0.032, -0.102], [-0.074, -0.095]], 0.036, 'p', BLACK, 0.005).guard(-0.006, 0.05, -0.002).P([[0.05, 0.02], [0.05, 0.056], [0.18, 0.056], [0.18, 0.026], [0.15, 0.02]], 0.028, 'm', S, 0.005).T(0.178, 0.182, 0.042, 0.0085, 'm', BLACK).R(0.165, 0.056, 0.175, 0.066, 0.005, 'm', BLACK, 0.001);
    g.on('bolt').P([[-0.07, 0.02], [-0.066, 0.054], [0.052, 0.056], [0.052, 0.02]], 0.031, 'm', C('#a4a6aa'), 0.005).R(-0.06, 0.054, -0.05, 0.067, 0.016, 'm', BLACK, 0.001); for (let i = 0; i < 5; i++) g.R(-0.056 + i * 0.008, 0.026, -0.053 + i * 0.008, 0.05, 0.0325, 'm', DARK, 0.001); g.on('mag').P([[-0.07, -0.102], [-0.028, -0.11], [-0.03, -0.12], [-0.078, -0.112]], 0.03, 'm', DARK); return { muz: [0.185, 0.042], gl: [-0.03, -0.045], sight: 0.068, eject: [0.0, 0.05], mag: [-0.05, -0.1], pistol: 1 };
  },
  knife(g) { g.P([[-0.06, -0.014], [-0.06, 0.012], [0.05, 0.014], [0.05, -0.012], [0.0, -0.018]], 0.022, 'p', BLACK, 0.006).R(0.05, -0.022, 0.058, 0.026, 0.024, 'm', DARK).P([[0.058, -0.014], [0.058, 0.016], [0.15, 0.016], [0.24, 0.004], [0.2, -0.012], [0.12, -0.017]], 0.004, 'm', SILVER, 0.0017); for (let i = 0; i < 5; i++) g.R(-0.045 + i * 0.018, -0.02, -0.038 + i * 0.018, 0.016, 0.0235, 'p', DARK, 0.002); return { muz: [0.24, 0], gl: null, sight: 0.05, eject: [0, 0], mag: [0, 0], knife: 1 }; },
  he(g) { const b = g.parts.body, m = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z); b.geo('m', new THREE.SphereGeometry(0.032, 20, 14), new THREE.Matrix4().makeScale(1, 1.18, 1), OLIVE, [3, 3]); for (const y of [-0.014, 0, 0.014]) b.geo('m', new THREE.TorusGeometry(Math.sqrt(Math.max(0, 0.0325 ** 2 - (y / 1.18) ** 2)), 0.0012, 5, 24), m(0, y, 0).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)), C('#3a422e'), [1, 1]); b.geo('m', new THREE.CylinderGeometry(0.011, 0.014, 0.024, 12), m(0, 0.046, 0), STEEL, [1, 1]); b.geo('m', new THREE.BoxGeometry(0.01, 0.055, 0.004), m(0, 0.034, 0.03).multiply(new THREE.Matrix4().makeRotationX(0.35)), STEEL, [1, 1]); b.geo('m', new THREE.TorusGeometry(0.011, 0.0016, 6, 16), m(0.02, 0.05, 0), SILVER, [1, 1]); return { muz: [0, 0], gl: null, sight: 0.05, eject: [0, 0], mag: [0, 0], nade: 1 }; },
};

const cache = {};
export function gunModel(id, q) { // { info, parts: {body, mag, bolt} } geometriyalar umumiy
  if (cache[id]) return cache[id]; const M = gunMaterials(q), g = new Gun(), info = BUILD[id](g), geo = {};
  for (const p in g.parts) geo[p] = Object.keys(g.parts[p].m).map(k => [g.parts[p].build(k), M[k]]);
  const all = {}; for (const p in g.parts) for (const k in g.parts[p].m) (all[k] ||= []).push(g.parts[p].build(k));
  const merged = Object.keys(all).map(k => [THREE.mergeGeometries(all[k]), M[k]]); return cache[id] = { info, geo, merged };
}
export function gunGroup(id, q, split) {
  const m = gunModel(id, q), o = new THREE.Group(), mk = (list, par) => { for (const [g, mt] of list) { const x = new THREE.Mesh(g, mt); x.castShadow = !split; par.add(x); } };
  o.userData.info = m.info; o.userData.id = id;
  if (split) for (const p in m.geo) { const s = new THREE.Group(); mk(m.geo[p], s); o.add(s); o.userData[p] = s; } else mk(m.merged, o); return o;
}

// Do'kon va HUD uchun qurol rasmi
export function gunIcons(renderer, env, q) {
  const S = [320, 120], rt = new THREE.WebGLRenderTarget(S[0], S[1], { samples: 4, colorSpace: THREE.SRGBColorSpace }), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 0.375, -0.375, 0.01, 10), L = new THREE.DirectionalLight('#fff', 4), px = new Uint8Array(S[0] * S[1] * 4), out = {};
  sc.environment = env; sc.environmentIntensity = 1.6; L.position.set(2, 3, 1); sc.add(L); const old = renderer.getClearAlpha(), oc = new THREE.Color(); renderer.getClearColor(oc); renderer.setClearColor(0, 0);
  for (const id of IDS) {
    const g = gunGroup(id, q); sc.add(g); const b = new THREE.Box3().setFromObject(g), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), k = Math.max(s.z / 2, s.y / 2 * 2.667) * 1.06;
    cam.left = -k; cam.right = k; cam.top = k * 0.375; cam.bottom = -cam.top; cam.updateProjectionMatrix(); cam.position.set(3, c.y, c.z); cam.lookAt(0, c.y, c.z); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(sc, cam); renderer.readRenderTargetPixels(rt, 0, 0, S[0], S[1], px); sc.remove(g);
    const cv = document.createElement('canvas'); cv.width = S[0]; cv.height = S[1]; const x = cv.getContext('2d'), im = x.createImageData(S[0], S[1]);
    const enc = v => { v /= 255; return 255 * Math.pow(Math.min(1, v * 0.8), 0.62); }; for (let j = 0; j < S[1]; j++) for (let i = 0; i < S[0]; i++) { const a = ((S[1] - 1 - j) * S[0] + i) * 4, d = (j * S[0] + i) * 4; im.data[d] = enc(px[a]); im.data[d + 1] = enc(px[a + 1]); im.data[d + 2] = enc(px[a + 2]); im.data[d + 3] = px[a + 3]; } x.putImageData(im, 0, 0); out[id] = cv.toDataURL();
  }
  renderer.setRenderTarget(null); renderer.setClearColor(oc, old); rt.dispose(); return out;
}
