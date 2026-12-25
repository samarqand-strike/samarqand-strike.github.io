// Samarqand xaritasi: uylar, madrasa, hauz, bozor, mashinalar, daraxtlar, osmon.
import * as THREE from '../vendor/three.min.js';
import { Colliders, Nav } from './physics.js';
import { buildTextures, noiseTexture, leafTexture, grassTexture, rng } from './textures.js';

export const HALF = 48;
const MH = 52; // soya niqobi yarim o'lchami
const TILE = { plaster: 3, clay: 3, brick: 1.3, paving: 2.6, ground: 4.5, asphalt: 5, concrete: 3, roof: 1.7, wood: 1.1, metal: 2.2, fabric: 0.8, mosaic: 1.7 };
const col = h => new THREE.Color(h);
const WHITE = col('#ffffff');

export class Builder {
  constructor() { this.m = {}; }
  g(mat) { return this.m[mat] || (this.m[mat] = { p: [], n: [], u: [], c: [], i: [] }); }
  quad(mat, a, b, c, d, n, uv, color = WHITE) {
    const g = this.g(mat), k = g.p.length / 3;
    g.p.push(...a, ...b, ...c, ...d); for (let q = 0; q < 4; q++) { g.n.push(n[0], n[1], n[2]); g.c.push(color.r, color.g, color.b); }
    g.u.push(...uv); g.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  box(mat, x0, y0, z0, x1, y1, z1, color, bottom = true) {
    const s = 1 / (TILE[mat] || 1), Q = (a, b, c, d, n, f) => this.quad(mat, a, b, c, d, n, [...f(a), ...f(b), ...f(c), ...f(d)], color);
    const fx = p => [p[2] * s, p[1] * s], fz = p => [p[0] * s, p[1] * s], fy = p => [p[0] * s, p[2] * s];
    Q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], fx);
    Q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], fx);
    Q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], fz);
    Q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], fz);
    Q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], fy);
    if (bottom && y0 > 0.01) Q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], fy);
  }
  // uv: 'tri' (dunyo koordinatasi) yoki [su, sv]
  geo(mat, geometry, matrix, color = WHITE, uv = 'tri') {
    const g = this.g(mat), k = g.p.length / 3, P = geometry.attributes.position, N = geometry.attributes.normal, UV = geometry.attributes.uv;
    const nm = new THREE.Matrix3().getNormalMatrix(matrix), v = new THREE.Vector3(), n = new THREE.Vector3(), s = 1 / (TILE[mat] || 1);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(matrix); n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
      g.p.push(v.x, v.y, v.z); g.n.push(n.x, n.y, n.z); g.c.push(color.r, color.g, color.b);
      if (uv === 'tri') { const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z); if (ay >= ax && ay >= az) g.u.push(v.x * s, v.z * s); else if (ax > az) g.u.push(v.z * s, v.y * s); else g.u.push(v.x * s, v.y * s); }
      else g.u.push(UV.getX(i) * uv[0], UV.getY(i) * uv[1]);
    }
    if (geometry.index) for (let i = 0; i < geometry.index.count; i++) g.i.push(k + geometry.index.getX(i)); else for (let i = 0; i < P.count; i++) g.i.push(k + i);
  }
  build(mat) {
    const g = this.m[mat], b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(g.n, 3));
    b.setAttribute('uv', new THREE.Float32BufferAttribute(g.u, 2)); b.setAttribute('color', new THREE.Float32BufferAttribute(g.c, 3)); b.setIndex(g.i); return b;
  }
}

const M4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s));
export function extrude(pts, depth, bevel = 0.02, holes, curve = 6) {
  const sh = pts instanceof THREE.Shape ? pts : new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  if (holes) sh.holes.push(...holes);
  const d = Math.max(0.0005, depth - bevel * 2), g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: curve });
  g.translate(0, 0, -d / 2); return g;
}
function archPath(p, w, spring, top, y0 = 0) { // o'tkir gumbazli peshtoq
  p.moveTo(-w / 2, y0); p.lineTo(-w / 2, spring); p.bezierCurveTo(-w / 2, spring + (top - spring) * 0.62, -w * 0.2, top - (top - spring) * 0.16, 0, top);
  p.bezierCurveTo(w * 0.2, top - (top - spring) * 0.16, w / 2, spring + (top - spring) * 0.62, w / 2, spring); p.lineTo(w / 2, y0); p.closePath(); return p;
}

export const uniforms = { uOcc: { value: null }, uNoise: { value: null }, uMH: { value: MH }, uT: { value: 0 } };
// Barcha materiallarga: xona ichidagi qorong'ilik, devor tagidagi kir, takrorlanishni buzuvchi katta shovqin
export function patch(mat, world = true, kind = '') {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN; uniform float uT;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + ({ leaf: '\ntransformed += vec3(sin(uT*1.6+position.x*.9+position.y*1.7), .4*sin(uT*2.3+position.z*1.3), cos(uT*1.3+position.z*.9+position.y))*.035;', cloth: '\ntransformed.y += sin(uT*1.9+position.x*2.1+position.z*1.7)*.022;', grass: '\ntransformed.xz += uv.y*uv.y*.07*vec2(sin(uT*1.8+position.x*.7+position.z*.5), cos(uT*1.5+position.z*.8));' }[kind] || ''))
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
      { vec4 q = vec4(transformed,1.0); vec3 qn = objectNormal;
      #ifdef USE_INSTANCING
        q = instanceMatrix*q; qn = mat3(instanceMatrix)*qn;
      #endif
      vWP = (modelMatrix*q).xyz; vWN = normalize(mat3(modelMatrix)*qn); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN; uniform sampler2D uOcc; uniform sampler2D uNoise; uniform float uMH; uniform float uT;')
      .replace('#include <map_fragment>', '#include <map_fragment>' + (world ? `
      { float n1 = texture2D(uNoise, vWP.xz*0.017+vWP.y*0.02).r, n2 = texture2D(uNoise, vec2(vWP.x+vWP.z,vWP.y)*0.07).r;
        diffuseColor.rgb *= 0.8 + 0.36*n1;
        float nr = 1.0-smoothstep(2.0,13.0,length(vViewPosition)); if(nr>0.0){ vec2 dq = abs(vWN.y)>0.6 ? vWP.xz : vec2(vWP.x+vWP.z,vWP.y); diffuseColor.rgb *= 1.0+(texture2D(uNoise,dq*3.1).r+texture2D(uNoise,dq*1.1+0.37).r-1.0)*0.2*nr; }
        float wall = 1.0-smoothstep(0.3,0.7,abs(vWN.y));
        float d = wall*(1.0-smoothstep(0.0,0.35+n2*1.3,vWP.y));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(0.66,0.56,0.46), d*0.75); }` : ''))
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
      { vec4 oc = texture2D(uOcc, (vWP.xz+vWN.xz*0.55)/(2.0*uMH)+0.5);
        float hh = oc.g*16.0; float ins = oc.r*(1.0-smoothstep(hh-0.35,hh+0.05,vWP.y+vWN.y*0.25));
        float o = 1.0-0.3*ins; ${world ? 'o *= mix(0.62,1.0,smoothstep(0.0,0.9,vWP.y+smoothstep(0.4,0.8,abs(vWN.y))));' : ''}
        reflectedLight.indirectDiffuse *= o; reflectedLight.indirectSpecular *= mix(1.0,0.35,ins)*o; }`);
    if (kind === 'leaf' || kind === 'grass') s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal); nonPerturbedNormal = normal;');
    if (kind === 'water') s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `{ vec2 p = vWP.xz, g = vec2(0.0); float t = uT;
        for (int i=0;i<6;i++) { float a = float(i)*2.4+0.6, f = 2.6+float(i)*2.3; vec2 d = vec2(cos(a),sin(a)); g += d*cos(dot(d,p)*f+t*(1.1+float(i)*0.33))*0.03; }
        vec2 c = p-vec2(0.0,4.0); float q = length(c); g += c/max(q,0.1)*cos(q*13.0-t*5.0)*0.09*exp(-q*0.55);
        normal = normalize((viewMatrix*vec4(-g.x,1.0,-g.y,0.0)).xyz); }`).replace('#include <opaque_fragment>', 'diffuseColor.a = mix(0.5,0.97,pow(1.0-clamp(dot(normal,normalize(vViewPosition)),0.0,1.0),3.0));\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => 'tb' + world + kind; return mat;
}

const SKY = {
  day: { sun: [0.52, 0.72, 0.42], top: '#2f6fc0', mid: '#8ebbe0', hor: '#dfe5e2', sunC: '#ffedcb', I: 4, env: 0.58, fog: '#c9d3d6', cloud: '#ffffff', shade: '#a9b7c6' },
  dusk: { sun: [0.78, 0.3, 0.36], top: '#3d6cae', mid: '#d9a98f', hor: '#ffc27d', sunC: '#ffb673', I: 3.4, env: 0.85, fog: '#dfb892', cloud: '#ffd2a6', shade: '#a08a88' },
};

export class World {
  constructor(renderer, scene, q) {
    this.scene = scene; this.renderer = renderer; this.q = q; this.col = new Colliders(HALF + 4); this.B = new Builder(); this.occ = []; this.R = rng(2024);
    uniforms.uNoise.value = noiseTexture();
    this.tex = buildTextures(q.tex, q.rich, q.aniso);
    this.layout(); if (q.grass) this.grass(q.grass); this.outside(); this.bakeOcc(); this.meshes(); this.lights();
    this.nav = new Nav(this.col, HALF, 0, 9);
  }
  solid(mat, x0, y0, z0, x1, y1, z1, c, surf) { this.B.box(mat, x0, y0, z0, x1, y1, z1, c); this.col.add(x0, y0, z0, x1, y1, z1, surf || SURF[mat] || 'stone'); }

  // ax: 'x' - devor x bo'ylab; out: tashqi tomon ishorasi
  wall(ax, a0, a1, c, y0, y1, ops, o) {
    const t = o.t || 0.3, mat = o.mat, cl = o.color, out = o.out || 0, B = this.B;
    const bx = (m, u0, v0, u1, v1, d0, d1, cc) => ax === 'x' ? B.box(m, u0, v0, d0, u1, v1, d1, cc) : B.box(m, d0, v0, u0, d1, v1, u1, cc);
    const sol = (u0, v0, u1, v1) => { if (u1 - u0 < 0.005 || v1 - v0 < 0.005) return; bx(mat, u0, v0, u1, v1, c - t / 2, c + t / 2, cl); const d0 = c - t / 2, d1 = c + t / 2; ax === 'x' ? this.col.add(u0, v0, d0, u1, v1, d1, 'stone') : this.col.add(d0, v0, u0, d1, v1, u1, 'stone'); };
    ops = [...ops].sort((p, q) => p.a - q.a); let u = a0;
    const f = c + out * t / 2, pl = (h0, h1, w, m, cc, u0, u1) => { const d = f + out * w; bx(m, u0, h0, u1, h1, Math.min(f, d), Math.max(f, d), cc); };
    let pu = a0;
    for (const p of ops) {
      const l = p.a - p.w / 2, r = p.a + p.w / 2; sol(u, y0, l, y1); sol(l, y0, r, p.y0); sol(l, p.y1, r, y1); u = r;
      if (p.y0 <= y0 + 0.2) { if (out && o.plinth) pl(0, o.plinth, 0.06, 'brick', o.plinthC, pu, l - 0.12); pu = r + 0.12; }
      this.opening(ax, p, c, t, out, bx, f);
    }
    sol(u, y0, a1, y1); if (out && o.plinth) pl(0, o.plinth, 0.06, 'brick', o.plinthC, pu, a1);
  }
  opening(ax, p, c, t, out, bx, f) {
    const l = p.a - p.w / 2, r = p.a + p.w / 2, W = p.wood || col('#8a6a4c'), d0 = c - t / 2 - 0.04, d1 = c + t / 2 + 0.04, B = this.B, win = p.type === 'win', e = 0.07;
    bx('wood', l, p.y0, l + e, p.y1, d0, d1, W); bx('wood', r - e, p.y0, r, p.y1, d0, d1, W); bx('wood', l + e, p.y1 - e, r - e, p.y1, d0, d1, W);
    if (win) bx('wood', l + e, p.y0, r - e, p.y0 + e, d0, d1, W);
    if (!out) return;
    if (win) bx('concrete', l - 0.1, p.y0 - 0.09, r + 0.1, p.y0, Math.min(f, f + out * 0.16), Math.max(f, f + out * 0.16), col('#e9e2d2'));
    // tepadagi o'tkir arka bezagi
    const h = p.w * 0.42, s = new THREE.Shape(); s.moveTo(-p.w / 2 - 0.14, 0); s.bezierCurveTo(-p.w / 2 - 0.1, h * 0.75, -p.w * 0.2, h + 0.06, 0, h + 0.18); s.bezierCurveTo(p.w * 0.2, h + 0.06, p.w / 2 + 0.1, h * 0.75, p.w / 2 + 0.14, 0); s.closePath();
    const g = extrude(s, 0.09, 0.02), m = ax === 'x' ? M4(p.a, p.y1, f + out * 0.03, 0, out > 0 ? 0 : Math.PI, 0) : M4(f + out * 0.03, p.y1, p.a, 0, out * Math.PI / 2, 0);
    if (!p.plain) B.geo(p.tile ? 'mosaic' : 'plaster', g, m, p.tile ? WHITE : col('#fff6e4'));
    if (win && p.glass) { bx('glass', l + e, p.y0 + e, r - e, p.y1 - e, c - 0.015, c + 0.015, WHITE); bx('wood', p.a - 0.025, p.y0 + e, p.a + 0.025, p.y1 - e, c - 0.04, c + 0.04, W); ax === 'x' ? this.col.add(l, p.y0, c - 0.03, r, p.y1, c + 0.03, 'glass') : this.col.add(c - 0.03, p.y0, l, c + 0.03, p.y1, r, 'glass'); }
    else if (win && p.shut) { const w = p.w * 0.5, a = f + out * 0.02, b = f + out * 0.07; for (const [u0, u1] of [[l - 0.08 - w, l - 0.08], [r + 0.08, r + 0.08 + w]]) { bx('wood', u0, p.y0, u1, p.y1, Math.min(a, b), Math.max(a, b), p.shut); for (const y of [0.12, 0.78]) { const yy = p.y0 + (p.y1 - p.y0) * y; bx('wood', u0 + 0.04, yy, u1 - 0.04, yy + 0.1, Math.min(b, b + out * 0.03), Math.max(b, b + out * 0.03), p.shut); } } }
  }

  house(o) {
    const { x, z, w, d, floors = 1 } = o, H = 3.2, t = 0.3, X = x + w, Z = z + d, B = this.B, R = this.R, c = col(o.color || '#ffffff'), mat = o.mat || 'plaster', top = floors * H + 0.12, shut = col(o.shut || '#4f8f94'), wood = col(o.wood || '#8a6a4c');
    const wo = { mat, color: c, t, plinth: 0.55, plinthC: col('#e6d6c0') };
    this.solid('paving', x, 0, z, X, 0.12, Z, col('#e2d3bd')); // pol
    for (let k = 0; k < floors; k++) {
      const y0 = k * H + 0.12, y1 = y0 + H, flightE = k % 2 === 1;
      for (const s of ['N', 'S', 'W', 'E']) {
        const ax = s === 'N' || s === 'S' ? 'x' : 'z', a0 = ax === 'x' ? x : z + t, a1 = ax === 'x' ? X : Z - t, cc = { N: z + t / 2, S: Z - t / 2, W: x + t / 2, E: X - t / 2 }[s], out = s === 'N' || s === 'W' ? -1 : 1, ops = [];
        if (k === 0) for (const q of o.doors) if (q[0] === s) ops.push({ a: (ax === 'x' ? x : z) + q[1], w: q[2] || 1.3, y0, y1: y0 + 2.3, type: 'door', tile: o.tile, wood });
        if (k > 0 && o.balcony === s) ops.push({ a: (a0 + a1) / 2, w: 1.3, y0, y1: y0 + 2.3, type: 'door', wood });
        const L = a1 - a0, n = Math.max(1, Math.floor(L / 3)), stairs = (o.stairs || floors > 1) && s === (flightE ? 'E' : 'W') && (k < floors - 1 || o.roofAccess);
        if (!stairs) for (let i = 0; i < n; i++) { const a = a0 + L * (i + 0.5) / n; if (ops.some(p => p.type === 'door' && Math.abs(p.a - a) < p.w / 2 + 1.25)) continue; if (o.blind && o.blind.includes(s)) continue; ops.push({ a, w: 1.15, y0: y0 + 0.95, y1: y0 + 2.2, type: 'win', glass: R() < (k ? 0.45 : 0.25), shut: R() < 0.8 ? shut : null, tile: o.tile, wood }); }
        this.wall(ax, a0, a1, cc, k ? y0 : 0, y1, ops, { ...wo, out, plinth: k ? 0 : 0.55 });
      }
      // shift va zina
      const up = k < floors - 1 || o.roofAccess, sy0 = y1 - 0.2, ix0 = x + t, ix1 = X - t, iz0 = z + t, iz1 = Z - t, fl = k < floors - 1 ? 'wood' : 'concrete', fc = col(k < floors - 1 ? '#c49a6c' : '#d8ccb8');
      if (up) {
        const SW = 1.25, run = 0.3, n = 16, rise = H / n, sx0 = flightE ? ix1 - SW : ix0, sz0 = iz0 + 1.0, sz1 = sz0 + n * run, hz0 = sz0 + 1.1;
        for (let i = 0; i < n; i++) { const a = flightE ? sz1 - (i + 1) * run : sz0 + i * run; this.solid('concrete', sx0, y0, a, sx0 + SW, y0 + (i + 1) * rise, a + run, col('#d9cbb4')); }
        const h0 = flightE ? sz0 : hz0, h1 = flightE ? sz1 - 1.1 : sz1;
        this.solid(fl, ix0, sy0, iz0, ix1, y1, h0, fc); this.solid(fl, ix0, sy0, h1, ix1, y1, iz1, fc);
        if (flightE) this.solid(fl, ix0, sy0, h0, sx0, y1, h1, fc); else this.solid(fl, sx0 + SW, sy0, h0, ix1, y1, h1, fc);
        const rx = flightE ? sx0 - 0.09 : sx0 + SW; this.solid('wood', rx, y1 + 0.85, h0, rx + 0.09, y1 + 0.95, h1, wood); this.col.add(rx, y1, h0, rx + 0.09, y1 + 0.9, h1, 'wood');
        for (let a = h0; a <= h1 + 0.01; a += (h1 - h0) / 8) B.box('wood', rx + 0.02, y1, a - 0.025, rx + 0.07, y1 + 0.86, a + 0.025, wood);
      } else this.solid(fl, ix0, sy0, iz0, ix1, y1, iz1, fc);
      for (let a = iz0 + 0.8; a < iz1 - 0.3; a += 1.3) if (!up) B.box('wood', ix0, sy0 - 0.16, a, ix1, sy0, a + 0.14, wood); // to'sinlar
      this.furnish(ix0, y0, iz0, ix1, iz1, up, flightE, o.doors);
      if (k) for (const [a, b, c1, d1] of [[x - 0.05, z - 0.05, X + 0.05, z], [x - 0.05, Z, X + 0.05, Z + 0.05], [x - 0.05, z, x, Z], [X, z, X + 0.05, Z]]) B.box('plaster', a, y0 - 0.12, b, c1, y0 + 0.08, d1, col('#fff4e0'));
      if (k && o.balcony) this.balcony(o, y0, wood);
    }
    for (const [a, b] of [[x, z], [X, z], [x, Z], [X, Z]]) B.box(mat === 'brick' ? 'brick' : 'plaster', a - 0.22, 0, b - 0.22, a + 0.22, top, b + 0.22, col(mat === 'brick' ? '#d6b79a' : '#fff4e0'));
    this.col.add(x - 0.05, 0, z - 0.05, x, top, z + 0.2); // burchaklar silliq
    if (o.roof === 'gable') this.gable(x, z, X, Z, top, c, mat); else this.parapet(x, z, X, Z, top, c, mat, o.roofAccess);
    this.occ.push([x + t, z + t, X - t, Z - t, top - 0.1]);
    B.geo('metal', new THREE.CylinderGeometry(0.055, 0.055, top, 8), M4(X + 0.1, top / 2, z + 0.6), col('#9aa09c'));
    if (R() < 0.8) { const ay = top - 1.5, az = z + d * 0.75; B.box('metal', X, ay, az, X + 0.35, ay + 0.6, az + 0.85, col('#e6e6e0')); B.geo('metal', new THREE.CylinderGeometry(0.22, 0.22, 0.03, 16), M4(X + 0.36, ay + 0.3, az + 0.32, 0, 0, Math.PI / 2), col('#55585a')); }
  }
  furnish(x0, y, z0, x1, z1, up, flightE, doors) {
    const R = this.R, w = x1 - x0, d = z1 - z0, wd = col('#9a6f48'), cx = (x0 + x1) / 2 + (up ? (flightE ? -0.6 : 0.6) : 0), cz = (z0 + z1) / 2, B = this.B;
    B.box('fabric', cx - 1.6, y, cz - 1.1, cx + 1.6, y + 0.015, cz + 1.1, col('#8f2430')); B.box('fabric', cx - 1.4, y, cz - 0.9, cx + 1.4, y + 0.02, cz + 0.9, col('#d9b36a')); B.box('fabric', cx - 1.25, y, cz - 0.75, cx + 1.25, y + 0.025, cz + 0.75, col('#6d1a2b'));
    if (R() < 0.75) { // xontaxta
      this.solid('wood', cx - 0.7, y + 0.42, cz - 0.45, cx + 0.7, y + 0.5, cz + 0.45, wd); for (const a of [-0.62, 0.54]) for (const b of [-0.4, 0.32]) B.box('wood', cx + a, y, cz + b, cx + a + 0.08, y + 0.42, cz + b + 0.08, wd);
      this.jar(cx + 0.2, y + 0.5, cz, 0.22, '#2f8ea0');
    }
    const ex = flightE ? x0 + 0.02 : x1 - 0.47; // javon
    this.solid('wood', ex, y, z0 + 0.3, ex + 0.45, y + 2, z0 + 1.7, col('#7a5334')); for (let i = 0; i < 3; i++) B.box('wood', ex - 0.02, y + 0.15 + i * 0.62, z0 + 0.36, ex + 0.47, y + 0.65 + i * 0.62, z0 + 1.64, col('#94683f'));
    if (d > 9 && !doors.some(q => (q[0] === 'E' || q[0] === 'W') && Math.abs(q[1] - d / 2 - 1.6) < 1.6)) { this.crate((flightE ? x0 : x1) + (flightE ? 0.65 : -0.65), z1 - 0.75, 0.9, y); }
  }
  balcony(o, y, wood) {
    const s = o.balcony, D = 1.5, x = o.x, X = o.x + o.w, z = s === 'S' ? o.z + o.d : o.z - D, x0 = x + o.w / 2 - 2.4, x1 = x0 + 4.8, B = this.B;
    if (s !== 'S' && s !== 'N') return; const z1 = z + D, fz = s === 'S' ? z1 : z;
    this.solid('wood', x0, y - 0.18, z, x1, y, z1, col('#b0855a')); const rz = s === 'S' ? z1 - 0.08 : z;
    this.solid('wood', x0, y + 0.9, rz, x1, y + 0.98, rz + 0.08, wood); this.col.add(x0, y, rz, x1, y + 0.9, rz + 0.08, 'wood');
    for (const q of [x0, x1 - 0.08]) { this.solid('wood', q, y + 0.9, z, q + 0.08, y + 0.98, z1, wood); this.col.add(q, y, z, q + 0.08, y + 0.9, z1, 'wood'); for (let a = z + 0.1; a < z1; a += 0.2) B.box('wood', q + 0.02, y, a, q + 0.06, y + 0.9, a + 0.04, wood); }
    for (let a = x0 + 0.1; a < x1; a += 0.2) B.box('wood', a, y, rz + 0.02, a + 0.04, y + 0.9, rz + 0.06, wood);
    for (const q of [x0 + 0.12, x1 - 0.12]) { this.pillar(q, 0, fz + (s === 'S' ? -0.15 : 0.15), y - 0.18, 0.11, wood); this.pillar(q, y, fz + (s === 'S' ? -0.15 : 0.15), 2.5, 0.08, wood, true); }
    B.box('wood', x0 - 0.2, y + 2.5, z - (s === 'S' ? 0 : 0.2), x1 + 0.2, y + 2.64, z1 + (s === 'S' ? 0.2 : 0), wood); this.col.add(x0, y + 2.5, z, x1, y + 2.64, z1, 'wood');
  }
  pillar(x, y, z, h, r, c, thin) { // o'yma ustun
    const p = [[1.7, 0], [1.7, 0.1], [1.1, 0.16], [0.8, 0.24], [1.45, 0.42], [1.5, 0.55], [1, 0.72], [0.85, h - 0.5], [1.05, h - 0.35], [0.9, h - 0.28], [1.6, h - 0.08], [1.7, h]].map(q => new THREE.Vector2(q[0] * r, q[1]));
    this.B.geo('wood', new THREE.LatheGeometry(p, 12), M4(x, y, z), c, [1, h]); this.col.add(x - r, y, z - r, x + r, y + h, z + r, 'wood');
  }
  parapet(x, z, X, Z, y, c, mat, access) {
    const h = access ? 1.0 : 0.55, t = 0.28, k = col('#fff2dc');
    for (const [a, b, e, f] of [[x, z, X, z + t], [x, Z - t, X, Z], [x, z + t, x + t, Z - t], [X - t, z + t, X, Z - t]]) { this.solid(mat, a, y, b, e, y + h, f, c); this.B.box('plaster', a - 0.08, y + h, b - 0.08, e + 0.08, y + h + 0.1, f + 0.08, k); this.B.box('plaster', a - 0.1, y - 0.18, b - 0.1, e + 0.1, y - 0.02, f + 0.1, k); }
  }
  slab(mat, a, b, c, d, th, color, tile) { // a->b pastki qirra, c,d tepa
    const V = q => new THREE.Vector3(...q), n = V(b).sub(V(a)).cross(V(d).sub(V(a))).normalize(), L = V(a).distanceTo(V(b)) / tile, H = V(a).distanceTo(V(d)) / tile, N = [n.x, n.y, n.z], o = q => [q[0] - n.x * th, q[1] - n.y * th, q[2] - n.z * th];
    this.B.quad(mat, a, b, c, d, N, [0, 0, L, 0, L, H, 0, H], color); const W = col('#7d5a3c'), [A, E, C, D] = [a, b, c, d].map(o);
    this.B.quad('wood', E, A, D, C, N.map(q => -q), [L, 0, 0, 0, 0, H, L, H], W);
    for (const [p, q, r, s] of [[a, A, E, b], [b, E, C, c], [d, D, A, a]]) { const m = V(q).sub(V(p)).cross(V(s).sub(V(p))).normalize(); this.B.quad('wood', p, q, r, s, [m.x, m.y, m.z], [0, 0, 0, 0.1, 1, 0.1, 1, 0], W); }
  }
  gable(x, z, X, Z, y, c, mat) {
    const o = 0.55, alongX = X - x >= Z - z, half = (alongX ? Z - z : X - x) / 2, rise = half * 0.55, e = o * 0.55, wc = col('#ffffff'), th = 0.12, B = this.B;
    if (alongX) { const m = (z + Z) / 2; this.slab('roof', [x - o, y - e, Z + o], [X + o, y - e, Z + o], [X + o, y + rise, m], [x - o, y + rise, m], th, wc, TILE.roof); this.slab('roof', [X + o, y - e, z - o], [x - o, y - e, z - o], [x - o, y + rise, m], [X + o, y + rise, m], th, wc, TILE.roof); B.geo('roof', new THREE.CylinderGeometry(0.13, 0.13, X - x + o * 2, 10), M4((x + X) / 2, y + rise, m, 0, 0, Math.PI / 2), wc); }
    else { const m = (x + X) / 2; this.slab('roof', [X + o, y - e, Z + o], [X + o, y - e, z - o], [m, y + rise, z - o], [m, y + rise, Z + o], th, wc, TILE.roof); this.slab('roof', [x - o, y - e, z - o], [x - o, y - e, Z + o], [m, y + rise, Z + o], [m, y + rise, z - o], th, wc, TILE.roof); B.geo('roof', new THREE.CylinderGeometry(0.13, 0.13, Z - z + o * 2, 10), M4(m, y + rise, (z + Z) / 2, Math.PI / 2), wc); }
    const tri = extrude([[-half, 0], [half, 0], [0, rise - 0.12]], 0.3, 0); // fronton
    if (alongX) { B.geo(mat, tri, M4(x + 0.15, y, (z + Z) / 2, 0, Math.PI / 2), c); B.geo(mat, tri, M4(X - 0.15, y, (z + Z) / 2, 0, Math.PI / 2), c); } else { B.geo(mat, tri, M4((x + X) / 2, y, z + 0.15), c); B.geo(mat, tri, M4((x + X) / 2, y, Z - 0.15), c); }
    for (let i = 0; i < 6; i++) { const q = half * i / 6, y0 = y + rise * i / 6; alongX ? this.col.add(x, y0, z + q, X, y0 + rise / 6, Z - q, 'roof') : this.col.add(x + q, y0, z, X - q, y0 + rise / 6, Z, 'roof'); }
  }

  // ---------- Buyumlar ----------
  crate(x, z, s = 1, y = 0, c = '#b48a5c') {
    const h = s / 2, C = col(c), D = col('#7f5c3a'), B = this.B, e = s * 0.09, f = 0.025; this.solid('wood', x - h + f, y, z - h + f, x + h - f, y + s - f, z + h - f, C);
    for (const a of [y, y + s - e]) { B.box('wood', x - h, a, z - h, x + h, a + e, z - h + e, D); B.box('wood', x - h, a, z + h - e, x + h, a + e, z + h, D); B.box('wood', x - h, a, z - h + e, x - h + e, a + e, z + h - e, D); B.box('wood', x + h - e, a, z - h + e, x + h, a + e, z + h - e, D); }
    for (const a of [-h, h - e]) for (const b of [-h, h - e]) B.box('wood', x + a, y + e, z + b, x + a + e, y + s - e, z + b + e, D);
  }
  barrel(x, z, c = '#3f6f8f', y = 0) {
    const p = [[0, 0], [0.29, 0], [0.3, 0.03], [0.285, 0.05], [0.285, 0.28], [0.305, 0.3], [0.285, 0.32], [0.285, 0.58], [0.305, 0.6], [0.285, 0.62], [0.285, 0.84], [0.3, 0.87], [0.29, 0.89], [0.27, 0.87], [0, 0.87]].map(q => new THREE.Vector2(...q));
    this.B.geo('metal', new THREE.LatheGeometry(p, 18), M4(x, y, z, 0, this.R() * 6), col(c), [1, 0.5]); this.col.add(x - 0.27, y, z - 0.27, x + 0.27, y + 0.88, z + 0.27, 'metal');
  }
  jar(x, y, z, h, c, solid) {
    const p = [[0, 0], [0.2, 0], [0.34, 0.25], [0.38, 0.5], [0.28, 0.78], [0.15, 0.88], [0.15, 0.95], [0.21, 1], [0.17, 1], [0.11, 0.92]].map(q => new THREE.Vector2(q[0] * h, q[1] * h));
    this.B.geo('plaster', new THREE.LatheGeometry(p, 16), M4(x, y, z), col(c), [1, 1]); if (solid) this.col.add(x - h * 0.3, y, z - h * 0.3, x + h * 0.3, y + h, z + h * 0.3, 'stone');
  }
  sandbags(x0, z0, n, ax, rows = 4) {
    const g = new THREE.SphereGeometry(0.5, 10, 7), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const f = v => Math.sign(v) * Math.pow(Math.abs(v) * 2, 0.55) / 2; P.setXYZ(i, f(P.getX(i)), f(P.getY(i)), f(P.getZ(i))); } g.computeVertexNormals();
    for (let r = 0; r < rows; r++) for (let i = 0; i < n - (r & 1); i++) { const a = i * 0.62 + 0.31 + (r & 1) * 0.31, j = this.R() * 0.1 - 0.05, v = 0.82 + this.R() * 0.25; this.B.geo('fabric', g, M4(ax === 'x' ? x0 + a : x0 + j, 0.13 + r * 0.23, ax === 'x' ? z0 + j : z0 + a, 0, (ax === 'x' ? 0 : Math.PI / 2) + j, 0, [0.66, 0.27, 0.42]), new THREE.Color(0.52 * v, 0.42 * v, 0.27 * v)); }
    const L = n * 0.62; ax === 'x' ? this.col.add(x0, 0, z0 - 0.2, x0 + L, rows * 0.23 + 0.03, z0 + 0.2, 'sand') : this.col.add(x0 - 0.2, 0, z0, x0 + 0.2, rows * 0.23 + 0.03, z0 + L, 'sand');
  }
  car(x, z, rot, c, wreck) {
    const B = this.B, C = col(c), K = col('#1b1c1e'), m = M4(x, 0, z, 0, rot * Math.PI / 2), T = q => m.clone().multiply(q), P = (pts, d, b, mat, cc, y = 0) => B.geo(mat, extrude(pts, d, b), T(M4(0, y, 0)), cc);
    P([[-2.12, 0.34], [-2.16, 0.62], [-2.02, 0.86], [-1.15, 0.94], [1.0, 0.95], [1.85, 0.9], [2.14, 0.8], [2.18, 0.42], [2.1, 0.3], [1.72, 0.28], [1.66, 0.5], [1.45, 0.66], [1.2, 0.66], [0.99, 0.5], [0.94, 0.26], [-0.94, 0.26], [-0.99, 0.5], [-1.2, 0.66], [-1.45, 0.66], [-1.66, 0.5], [-1.72, 0.28]], 1.66, 0.07, 'metal', C);
    P([[-1.2, 0.9], [-0.52, 1.4], [0.72, 1.42], [1.42, 0.92]], 1.42, 0.09, 'metal', C);
    P([[-1.0, 0.95], [-0.47, 1.33], [-0.02, 1.34], [-0.02, 0.95]], 1.445, 0.01, wreck ? 'metal' : 'glass', wreck ? K : WHITE); P([[0.06, 0.95], [0.06, 1.34], [0.66, 1.34], [1.18, 0.95]], 1.445, 0.01, wreck ? 'metal' : 'glass', wreck ? K : WHITE);
    for (const [a, b, d, e] of [[-1.12, 0.97, -0.56, 1.37], [1.34, 0.97, 0.76, 1.39]]) { const s = new THREE.PlaneGeometry(1.22, Math.hypot(d - a, e - b) * 0.86), dir = a < 0 ? -1 : 1, an = Math.atan2(Math.abs(d - a), e - b); B.geo(wreck ? 'metal' : 'glass', s, T(M4((a + d) / 2 + dir * 0.02, (b + e) / 2 + 0.015, 0).multiply(M4(0, 0, 0, 0, dir * Math.PI / 2)).multiply(M4(0, 0, 0, -an))), wreck ? K : WHITE); }
    for (const a of [-1.33, 1.33]) for (const b of [-0.76, 0.76]) { B.geo('fabric', new THREE.TorusGeometry(0.22, 0.095, 8, 20), T(M4(a, wreck ? 0.26 : 0.31, b)), col('#1d1d1e')); B.geo('metal', new THREE.CylinderGeometry(0.17, 0.17, 0.1, 14), T(M4(a, wreck ? 0.26 : 0.31, b, Math.PI / 2)), col(wreck ? '#4a3d35' : '#c8cacb')); }
    if (!wreck) for (const b of [-0.58, 0.58]) { B.geo('glow', new THREE.SphereGeometry(0.12, 10, 8), T(M4(-2.08, 0.68, b, 0, 0, 0, [0.5, 0.7, 1.4])), col('#fff8e8')); B.geo('metal', new THREE.BoxGeometry(0.05, 0.13, 0.3), T(M4(2.14, 0.7, b)), col('#a31410')); }
    for (const a of [-2.17, 2.17]) B.geo('metal', new THREE.BoxGeometry(0.12, 0.16, 1.6), T(M4(a, 0.45, 0)), col(wreck ? '#2c2622' : '#3a3c3e'));
    const l = rot % 2 ? [0.8, 2.15] : [2.15, 0.8], h = rot % 2 ? [0.68, 1.1] : [1.1, 0.68]; this.col.add(x - l[0], 0, z - l[1], x + l[0], 0.93, z + l[1], 'metal'); this.col.add(x - h[0], 0.9, z - h[1], x + h[0], 1.4, z + h[1], 'metal');
  }
  tree(x, z, h = 7) {
    const B = this.B, R = this.R, bark = col('#8f7a62'), pts = [], n = 6; for (let i = 0; i <= n; i++) pts.push(new THREE.Vector3(x + (i ? (R() - 0.5) * 0.35 : 0), h * 0.62 * i / n, z + (i ? (R() - 0.5) * 0.35 : 0)));
    const limb = (p, r0, r1) => { const c = new THREE.CatmullRomCurve3(p), g = new THREE.TubeGeometry(c, 8, 1, 8), P = g.attributes.position, q = new THREE.Vector3(); for (let i = 0; i < P.count; i++) { const t = Math.floor(i / 9) / 8; c.getPointAt(t, q); const r = r0 + (r1 - r0) * t; P.setXYZ(i, q.x + (P.getX(i) - q.x) * r, q.y + (P.getY(i) - q.y) * r, q.z + (P.getZ(i) - q.z) * r); } B.geo('wood', g, new THREE.Matrix4(), bark, [1, 4]); };
    limb(pts, 0.24, 0.11); const top = pts[n], tips = [top.clone()];
    for (let i = 0; i < 5; i++) { const a = i * 1.257 + R(), l = h * (0.22 + R() * 0.14), s = pts[3 + (i % 3)], e = new THREE.Vector3(s.x + Math.cos(a) * l, s.y + l * (0.6 + R() * 0.5), s.z + Math.sin(a) * l); limb([s, s.clone().lerp(e, 0.5).add(new THREE.Vector3(0, -0.12, 0)), e], 0.09, 0.03); tips.push(e); }
    const g = B.g('leaf'), C = new THREE.Vector3(x, h * 0.74, z), nq = this.q.leaves, v = new THREE.Vector3(), e = new THREE.Euler(), Q = new THREE.Quaternion();
    for (let i = 0; i < nq; i++) {
      const t = tips[i % tips.length], a = R() * 6.283, b = Math.acos(2 * R() - 1), r = Math.cbrt(R()) * h * 0.2; v.set(t.x + Math.sin(b) * Math.cos(a) * r, t.y + Math.cos(b) * r * 0.75 + 0.2, t.z + Math.sin(b) * Math.sin(a) * r);
      const s = 0.55 + R() * 0.45; Q.setFromEuler(e.set(R() * 6, R() * 6, R() * 6)); const U = new THREE.Vector3(s, 0, 0).applyQuaternion(Q), W = new THREE.Vector3(0, s, 0).applyQuaternion(Q), N = v.clone().sub(C).normalize(), k = g.p.length / 3, l = 0.7 + R() * 0.45;
      for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.p.push(v.x + U.x * p + W.x * q, v.y + U.y * p + W.y * q, v.z + U.z * p + W.z * q); g.n.push(N.x, N.y, N.z); g.u.push((p + 1) / 2, (q + 1) / 2); g.c.push(l, l, l * 0.9); } g.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    this.col.add(x - 0.2, 0, z - 0.2, x + 0.2, h * 0.6, z + 0.2, 'wood');
    B.geo('brick', new THREE.TorusGeometry(0.85, 0.12, 6, 20), M4(x, 0.05, z, Math.PI / 2), col('#e5d3bb'));
  }
  stall(x, z, w, c, c2, ax = 'x') {
    const B = this.B, W = col('#8a6644'), d = 1.8, h = 2.5, X = ax === 'x' ? w : d, Z = ax === 'x' ? d : w;
    for (const a of [0.06, X - 0.06]) for (const b of [0.06, Z - 0.06]) { B.geo('wood', new THREE.CylinderGeometry(0.05, 0.06, h, 8), M4(x + a, h / 2, z + b), W); this.col.add(x + a - 0.05, 0, z + b - 0.05, x + a + 0.05, h, z + b + 0.05, 'wood'); }
    this.solid('wood', x + 0.1, 0.72, z + 0.25, x + X - 0.1, 0.8, z + Z - 0.35, W); this.solid('fabric', x + 0.14, 0, z + 0.3, x + X - 0.14, 0.72, z + Z - 0.4, col(c2));
    const n = 10, L = ax === 'x' ? X : Z, C = col(c), C2 = col('#efe6d2'); // osilgan soyabon
    for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const f = (u, v) => { const sag = Math.sin(u * Math.PI) * 0.16 + Math.sin(v * Math.PI) * 0.1, q = [u * L, h + 0.12 - sag - v * 0.25, v * (d + 0.5) - 0.25]; return ax === 'x' ? [x + q[0], q[1], z + q[2]] : [x + q[2], q[1], z + q[0]]; }; const p = [f(i / n, (j + 1) / 4), f((i + 1) / n, (j + 1) / 4), f((i + 1) / n, j / 4), f(i / n, j / 4)]; B.quad('cloth', ...(ax === 'x' ? p : p.reverse()), [0, 0.95, 0.2], [0, 0, 1, 0, 1, 1, 0, 1], i & 1 ? C : C2); }
    const fr = ['#d8632b', '#b8201f', '#d9b33c', '#6f9a35', '#7b2f4b'], sg = new THREE.SphereGeometry(0.075, 7, 5); for (let k = 0; k < 4; k++) { const f = col(fr[(this.R() * 5) | 0]), px = ax === 'x' ? x + (k + 0.5) * w / 4 : x + d / 2, pz = ax === 'x' ? z + d / 2 - 0.05 : z + (k + 0.5) * w / 4; B.box('wood', px - 0.26, 0.8, pz - 0.3, px + 0.26, 0.9, pz + 0.3, col('#a97f52')); for (let i = 0; i < 16; i++) B.geo('plaster', sg, M4(px + ((i % 4) - 1.5) * 0.125, 0.93 + (i % 3) * 0.02, pz + ((i >> 2) - 1.5) * 0.14), f); }
  }
  lamp(x, z) { const B = this.B, K = col('#33403f'); B.geo('metal', new THREE.LatheGeometry([[0.2, 0], [0.2, 0.15], [0.1, 0.3], [0.07, 0.5], [0.05, 3.6], [0.09, 3.65], [0.03, 3.72]].map(q => new THREE.Vector2(...q)), 12), M4(x, 0, z), K); B.geo('glow', new THREE.SphereGeometry(0.17, 14, 10), M4(x, 3.88, z), col('#fff3d6')); B.geo('metal', new THREE.ConeGeometry(0.24, 0.16, 12), M4(x, 4.09, z), K); this.col.add(x - 0.08, 0, z - 0.08, x + 0.08, 3.7, z + 0.08, 'metal'); }
  barrier(x, z, ax, n = 1) { const g = extrude([[-0.3, 0], [0.3, 0], [0.3, 0.1], [0.14, 0.35], [0.09, 0.95], [-0.09, 0.95], [-0.14, 0.35], [-0.3, 0.1]], 1.95, 0.02); for (let i = 0; i < n; i++) { const a = i * 2; this.B.geo('concrete', g, ax === 'x' ? M4(x + a + 1, 0, z, 0, Math.PI / 2) : M4(x, 0, z + a + 1), col('#ece7dc')); } ax === 'x' ? this.col.add(x, 0, z - 0.2, x + n * 2, 0.95, z + 0.2, 'stone') : this.col.add(x - 0.2, 0, z, x + 0.2, 0.95, z + n * 2, 'stone'); }
  fence(ax, a0, a1, c, gates = [], h = 2.6, color = '#ffffff') {
    const ops = gates.map(g => ({ a: g, w: 1.8, y0: 0, y1: 2.35, type: 'door', plain: true })); this.wall(ax, a0, a1, c, 0, h + (gates.length ? 0.35 : 0), ops, { mat: 'clay', color: col(color), t: 0.4, out: 1 });
    const y = h + (gates.length ? 0.35 : 0), g = extrude([[-0.3, 0], [0.3, 0], [0.26, 0.1], [0, 0.24], [-0.26, 0.1]], a1 - a0, 0); this.B.geo('roof', g, ax === 'x' ? M4((a0 + a1) / 2, y, c, 0, Math.PI / 2) : M4(c, y, (a0 + a1) / 2), WHITE);
  }

  madrasa() {
    const B = this.B, W = col('#f3dfbd'), z0 = -44, z1 = -28, hz = 5.6, br = { mat: 'brick', color: col('#f0d3ac'), t: 0.6, plinth: 0.7, plinthC: col('#cdb79b') };
    this.solid('paving', -14, 0, z0, 14, 0.14, z1, col('#f0e2cc'));
    this.wall('x', -14, 14, z0 + 0.3, 0, hz, [{ a: -9, w: 1.8, y0: 0.14, y1: 2.7, type: 'door', tile: 1 }, { a: 9, w: 1.8, y0: 0.14, y1: 2.7, type: 'door', tile: 1 }, { a: -3, w: 1.3, y0: 1.5, y1: 3.4, type: 'win', tile: 1 }, { a: 3, w: 1.3, y0: 1.5, y1: 3.4, type: 'win', tile: 1 }], { ...br, out: -1 });
    this.wall('x', -14, -5.6, z1 - 0.3, 0, hz, [{ a: -10, w: 2, y0: 0.14, y1: 2.9, type: 'door', tile: 1 }, { a: -7.2, w: 1.1, y0: 1.4, y1: 3.1, type: 'win', tile: 1 }], { ...br, out: 1 });
    this.wall('x', 5.6, 14, z1 - 0.3, 0, hz, [{ a: 10, w: 2, y0: 0.14, y1: 2.9, type: 'door', tile: 1 }, { a: 7.2, w: 1.1, y0: 1.4, y1: 3.1, type: 'win', tile: 1 }], { ...br, out: 1 });
    for (const s of [-1, 1]) this.wall('z', z0 + 0.6, z1 - 0.6, s * 13.7, 0, hz, [{ a: -36, w: 1.8, y0: 0.14, y1: 2.8, type: 'door', tile: 1 }, { a: -40.5, w: 1.2, y0: 1.4, y1: 3.1, type: 'win', tile: 1 }, { a: -31.6, w: 1.2, y0: 1.4, y1: 3.1, type: 'win', tile: 1 }], { ...br, out: s });
    // tom: gumbaz tagi ochiq
    const r = 4.6, dc = -37; for (const [a, b, c, d] of [[-14, z0, -r, z1], [r, z0, 14, z1], [-r, z0, r, dc - r], [-r, dc + r, r, z1]]) this.solid('brick', a, hz - 0.35, b, c, hz, d, col('#e8d2b0'));
    for (const [a, b, c, d] of [[-14, z0, 14, z0 + 0.5], [-14, z1 - 0.5, -5.6, z1], [5.6, z1 - 0.5, 14, z1], [-14, z0, -13.5, z1], [13.5, z0, 14, z1]]) { this.solid('brick', a, hz, b, c, hz + 0.7, d, col('#f0d3ac')); B.box('mosaic', a - 0.05, hz - 0.55, b - 0.05, c + 0.05, hz - 0.05, d + 0.05, WHITE); }
    const ring = new THREE.Shape([[-5.4, -5.4], [5.4, -5.4], [5.4, 5.4], [-5.4, 5.4]].map(q => new THREE.Vector2(...q))), hole = new THREE.Path(); hole.absarc(0, 0, 4.62, 0, Math.PI * 2, true);
    B.geo('brick', extrude(ring, 0.3, 0, [hole], 24), M4(0, hz - 0.1, dc, Math.PI / 2), col('#e8d2b0'));
    // gumbaz
    B.geo('mosaic', new THREE.CylinderGeometry(4.9, 5.1, 3.4, 40, 1, true), M4(0, hz + 1.7, dc), WHITE, [18, 2]); B.geo('brickin', new THREE.CylinderGeometry(4.7, 4.7, 3.8, 32, 1, true), M4(0, hz + 1.5, dc), W, [20, 3]);
    const pr = [[5.0, 0], [5.25, 0.5], [5.3, 1.3], [5.0, 2.6], [4.2, 4.1], [2.9, 5.4], [1.4, 6.4], [0.25, 7.0], [0.12, 7.5], [0.3, 7.8], [0.1, 8.1], [0.05, 9.2], [0, 9.3]], g = new THREE.LatheGeometry(new THREE.SplineCurve(pr.map(q => new THREE.Vector2(...q))).getPoints(44), 128), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), q = Math.hypot(x, z); if (q < 0.6) continue; const k = 1 + Math.abs(Math.sin(Math.atan2(z, x) * 16)) * 0.045; P.setX(i, x * k); P.setZ(i, z * k); } g.computeVertexNormals();
    B.geo('dome', g, M4(0, hz + 3.4, dc), col('#25a6ae'), [24, 10]); this.col.add(-4, hz, dc - 4, 4, hz + 9, dc + 4, 'stone');
    this.occ.push([-13.4, z0 + 0.6, 13.4, z1 - 0.6, hz - 0.2]);
    // ichki ustunlar
    for (const x of [-9, 9]) for (const z of [-40, -33]) { B.geo('brick', new THREE.CylinderGeometry(0.42, 0.5, hz - 0.4, 16), M4(x, hz / 2 - 0.1, z), W, [3, 4]); B.geo('mosaic', new THREE.CylinderGeometry(0.62, 0.45, 0.6, 16), M4(x, hz - 0.6, z), WHITE, [3, 1]); this.col.add(x - 0.4, 0, z - 0.4, x + 0.4, hz, z + 0.4); }
    // peshtoq
    const PW = 12, PH = 13, D = 2.4, fz = -26, sh = new THREE.Shape(); sh.moveTo(-PW / 2, 0); sh.lineTo(PW / 2, 0); sh.lineTo(PW / 2, PH); sh.lineTo(-PW / 2, PH); sh.closePath();
    const body = new THREE.Shape(); body.moveTo(-PW / 2, 0); body.lineTo(-PW / 2, PH); body.lineTo(PW / 2, PH); body.lineTo(PW / 2, 0); body.lineTo(3.2, 0); body.lineTo(3.2, 5.4); body.bezierCurveTo(3.2, 8.2, 1.3, 9.2, 0, 9.9); body.bezierCurveTo(-1.3, 9.2, -3.2, 8.2, -3.2, 5.4); body.lineTo(-3.2, 0); body.closePath();
    B.geo('brick', extrude(body, D, 0.04, null, 20), M4(0, 0, fz - D / 2), col('#f3d8b2'));
    const face = new THREE.Shape(); face.moveTo(-PW / 2 + 0.5, 0.9); face.lineTo(-PW / 2 + 0.5, PH - 0.5); face.lineTo(PW / 2 - 0.5, PH - 0.5); face.lineTo(PW / 2 - 0.5, 0.9); face.lineTo(3.75, 0.9); face.lineTo(3.75, 5.4); face.bezierCurveTo(3.7, 8.6, 1.5, 9.8, 0, 10.5); face.bezierCurveTo(-1.5, 9.8, -3.7, 8.6, -3.75, 5.4); face.lineTo(-3.75, 0.9); face.closePath();
    B.geo('mosaic', extrude(face, 0.12, 0.03, null, 20), M4(0, 0, fz + 0.04), WHITE);
    for (const s of [-1, 1]) { this.col.add(s < 0 ? -PW / 2 : 3.2, 0, fz - D, s < 0 ? -3.2 : PW / 2, PH, fz); B.geo('mosaic', new THREE.CylinderGeometry(0.28, 0.28, PH, 14), M4(s * PW / 2, PH / 2, fz - 0.1), WHITE, [2, 8]); }
    this.col.add(-3.2, 7.6, fz - D, 3.2, PH, fz); B.box('mosaic', -PW / 2 - 0.15, PH, fz - D - 0.1, PW / 2 + 0.15, PH + 0.5, fz + 0.15, WHITE);
    this.occ.push([-3.2, fz - D, 3.2, fz - 0.4, 8]);
    // minoralar
    for (const s of [-1, 1]) { const x = s * 16.2, z = -27.2; B.geo('brick', new THREE.CylinderGeometry(0.95, 1.35, 16, 24), M4(x, 8, z), col('#f0d3ac'), [6, 12]); for (const y of [3, 7, 11, 14.6]) B.geo('mosaic', new THREE.CylinderGeometry(1.42 - y * 0.025, 1.44 - y * 0.025, 0.9, 24, 1, true), M4(x, y, z), WHITE, [6, 1]); B.geo('mosaic', new THREE.CylinderGeometry(1.55, 0.98, 1, 24), M4(x, 16.4, z), WHITE, [6, 1]); for (let i = 0; i < 8; i++) B.geo('plaster', new THREE.CylinderGeometry(0.08, 0.08, 1.7, 6), M4(x + Math.cos(i * 0.785) * 1.1, 17.7, z + Math.sin(i * 0.785) * 1.1), W); B.geo('dome', new THREE.SphereGeometry(1.35, 20, 10, 0, 6.3, 0, 1.571), M4(x, 18.5, z, 0, 0, 0, [1, 1.25, 1]), col('#25a6ae'), [8, 3]); this.col.add(x - 1.1, 0, z - 1.1, x + 1.1, 16, z + 1.1); }
  }

  layout() {
    const B = this.B, flat = (m, x0, z0, x1, z1, y, c) => B.quad(m, [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], [x0, z1, x1, z1, x1, z0, x0, z0].map(q => q / TILE[m]), c || WHITE);
    flat('ground', -260, -260, 260, 260, 0); flat('paving', -13, -26, 13, 15, 0.012, col('#f6ecdc'));
    flat('asphalt', -48, 17.5, 48, 23, 0.012); flat('asphalt', -27, -48, -22.6, 17.5, 0.016); flat('asphalt', 22.6, -48, 27, 17.5, 0.016);
    for (const [x0, z0, x1, z1] of [[-22.4, 17.2, 22.4, 17.45], [-48, 23.05, 48, 23.3], [-22.55, -48, -22.35, 17.2], [22.35, -48, 22.55, 17.2]]) this.solid('concrete', x0, 0, z0, x1, 0.12, z1, col('#dcd6ca'));
    this.madrasa();
    this.house({ x: -43, z: -42, w: 14, d: 12, floors: 2, roof: 'gable', color: '#f3dcb8', doors: [['E', 8], ['S', 9]], balcony: 'S', shut: '#2f7f87' });
    this.house({ x: -42, z: -20, w: 11, d: 14, roofAccess: 1, stairs: 1, mat: 'clay', doors: [['E', 7], ['N', 7], ['S', 8]], shut: '#7d4a2b' });
    this.house({ x: -43, z: 1, w: 14, d: 13, floors: 2, roofAccess: 1, color: '#e9c9a8', doors: [['E', 8.5], ['S', 8]], balcony: 'S', shut: '#335f8c' });
    this.house({ x: -42, z: 27, w: 13, d: 14, roof: 'gable', mat: 'brick', color: '#f1d9c0', doors: [['E', 7], ['N', 6]], shut: '#3f7a55' });
    this.house({ x: 29, z: -42, w: 14, d: 12, floors: 2, roofAccess: 1, color: '#f6e6cc', doors: [['W', 9], ['S', 9]], balcony: 'S', shut: '#8a3b2f' });
    this.house({ x: 31, z: -20, w: 11, d: 14, roof: 'gable', color: '#cfe0dc', doors: [['W', 7], ['N', 5], ['S', 5]], shut: '#7a4a30' });
    this.house({ x: 29, z: 1, w: 14, d: 13, floors: 2, roof: 'gable', mat: 'brick', color: '#ead0b4', doors: [['W', 9], ['S', 9]], balcony: 'S', shut: '#2f7f87' });
    this.house({ x: 30, z: 27, w: 13, d: 14, roofAccess: 1, stairs: 1, mat: 'clay', color: '#fff1dc', doors: [['W', 10], ['N', 8]], shut: '#335f8c' });
    this.house({ x: -15, z: 28, w: 12, d: 13, floors: 2, roofAccess: 1, tile: 1, color: '#fbeed8', doors: [['N', 8], ['E', 9], ['S', 8]], balcony: 'N', shut: '#1f6f86' });
    this.house({ x: 4, z: 29, w: 12, d: 12, roof: 'gable', color: '#f0cfae', doors: [['N', 5], ['W', 8], ['S', 6]], shut: '#8a5a2b' });
    this.house({ x: -20.5, z: -14, w: 6.5, d: 9, roof: 'gable', mat: 'clay', doors: [['E', 4.5], ['S', 3.4]], shut: '#4a7f5c' });
    this.house({ x: 14, z: 2, w: 7, d: 9, roofAccess: 1, stairs: 1, color: '#f6dcc0', doors: [['W', 6.8], ['S', 4.6]], shut: '#2f7f87' });
    // tashqi devor
    for (const s of [-1, 1]) { this.fence('x', -48, 48, s * 47.8, [], 4.6); this.fence('z', -47.6, 47.6, s * 47.8, [], 4.6); }
    for (const [x, z] of [[-47, -47], [47, -47], [-47, 47], [47, 47]]) { B.geo('clay', new THREE.CylinderGeometry(1.9, 2.4, 7.5, 20), M4(x, 3.75, z), WHITE); B.geo('clay', new THREE.CylinderGeometry(2.2, 1.9, 0.8, 20), M4(x, 7.8, z), WHITE); this.col.add(x - 1.9, 0, z - 1.9, x + 1.9, 8, z + 1.9); }
    this.fence('z', -30, -20, -30.6, [-25]); this.fence('z', 23.6, 27, -28.6); this.fence('x', -29, -22.8, -30.2, [-26]); this.fence('x', 22.8, 29, -30.2, [26]); this.fence('z', -30, -20, 30.7, [-25]);
    this.fence('x', -29, -16, 41, [-22]); this.fence('x', 16.2, 30, 35, [23]); this.fence('z', -5.8, 1, -31.4, [-2.6]); this.fence('z', -5.8, 1, 31.4, [-2.6]);
    // hauz
    const wC = col('#e6dccb'); for (const [a, b, c, d] of [[-4, 0, 4, 0.5], [-4, 7.5, 4, 8], [-4, 0.5, -3.5, 7.5], [3.5, 0.5, 4, 7.5]]) { this.solid('paving', a, 0, b, c, 0.42, d, wC); B.box('mosaic', a - 0.03, 0.3, b - 0.03, c + 0.03, 0.4, d + 0.03, WHITE); }
    flat('mosaic', -3.5, 0.5, 3.5, 7.5, 0.02); B.quad('water', [-3.5, 0.27, 7.5], [3.5, 0.27, 7.5], [3.5, 0.27, 0.5], [-3.5, 0.27, 0.5], [0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1]);
    B.geo('plaster', new THREE.LatheGeometry([[0.9, 0], [0.9, 0.5], [0.4, 0.62], [0.25, 1], [0.3, 1.2], [1.1, 1.45], [1.15, 1.52], [0.9, 1.5], [0.2, 1.4], [0.16, 1.9], [0.5, 2.05], [0.05, 2.1], [0, 2.3]].map(q => new THREE.Vector2(...q)), 24), M4(0, 0, 4), col('#efe4d0')); this.col.add(-0.7, 0, 3.3, 0.7, 2, 4.7);
    // bozor
    this.stall(-11.5, -9, 3.4, '#b3342c', '#6d3b2f'); this.stall(-11.5, -4.5, 3.4, '#2a7d86', '#39545a'); this.stall(8.2, -10, 3.4, '#c98a2b', '#5e4630'); this.stall(8.2, -5.5, 3.4, '#33648f', '#39424f'); this.stall(-12, 9.5, 3.2, '#b3342c', '#54443a', 'z');
    for (const [x, z, h] of [[-7, -18, 7.5], [7, -18, 7], [-7, 11.5, 7.5], [7, 12, 6.8], [-18, 3, 7.2], [19, -10, 7.6], [-19, 32, 7], [22, 30, 6.6], [-36, -25.5, 6.6], [36, -25.5, 7], [-34, 44, 6], [36, 45, 6.4], [18, -34, 7.6], [-19.6, -40, 7.4]]) this.tree(x, z, h);
    this.car(-24.8, -8, 1, '#e8e8e4'); this.car(24.8, -16, 1, '#7a1f1c'); this.car(-8, 20.2, 0, '#28445f'); this.car(15, 20.6, 0, '#3a332d', 1); this.car(-33, 20, 0, '#b9bcb7'); this.car(24.9, 8, 1, '#d6b13c'); this.car(-24.9, -36, 1, '#40352e', 1);
    for (const [x, z] of [[-12.5, -20], [12.5, -20], [-13.2, 14], [13.2, 14], [-21.6, 24], [21.6, 24], [-21.5, -20], [21.5, -20]]) this.lamp(x, z);
    this.sandbags(-3.1, -13, 10, 'x'); this.sandbags(-24.6, 13, 6, 'x', 5); this.sandbags(22.8, -4, 6, 'x', 5); this.sandbags(1, 25, 7, 'z', 4); this.sandbags(-46.5, 24.5, 5, 'x'); this.sandbags(42, -24.5, 5, 'x');
    this.barrier(-3, 17.9, 'x', 2); this.barrier(24, 24.5, 'z', 2); this.barrier(-26.4, -19, 'x', 1); this.barrier(23, 14, 'x', 1); this.barrier(-20, 25, 'x', 2); this.barrier(38, 18.2, 'z', 2); this.barrier(-39, 18, 'z', 2);
    for (const [x, z, s, y] of [[-16.5, -22, 1.2], [-15.2, -22.2, 1], [-16.4, -22, 0.9, 1.2], [16.5, -22, 1.2], [16.6, -20.7, 0.9], [-19.5, 0, 1.1], [20.5, -1, 1.1], [20.4, -2.2, 1], [11.5, 24.7, 1.1], [12.7, 24.6, 1], [11.9, 24.6, 0.9, 1.1], [-17.3, 14.6, 1.1], [17, 14.5, 1.2], [18.2, 14.6, 0.9], [-45.5, -4, 1.2], [-45.4, -2.7, 1], [45.6, -3, 1.2], [45.4, 17.8, 1.1], [-31, 16, 1], [-8, -30.5, 1.1], [8.2, -31, 1.1], [-11.8, -42, 1.1], [11.8, -42, 1.1], [-1, 44, 1.2], [0.3, 44.1, 1], [18.5, 44, 1.2], [26, 43, 1.1], [-26, 44.5, 1.1], [-46, 44, 1]]) this.crate(x, z, s, y || 0);
    for (const [x, z, c] of [[-13.6, -14.8, '#3f6f8f'], [-13, -15.3, '#8f3a2c'], [20.7, 12, '#3f6f8f'], [21.3, 12.4, '#5b6b3a'], [-28, -13, '#8f3a2c'], [28.2, -12, '#3f6f8f'], [28.4, -11.3, '#8f3a2c'], [-28.2, 16, '#5b6b3a'], [2, 27.4, '#3f6f8f'], [-1, 33, '#8f3a2c'], [18.6, 40, '#5b6b3a'], [44, 24.7, '#8f3a2c'], [-20.5, -30, '#5b6b3a'], [20.4, -29.5, '#3f6f8f']]) this.barrel(x, z, c);
    for (const [x, z, h, c] of [[-13.4, -5.2, 0.9, '#b8693e'], [-13.6, -4.3, 0.7, '#c47f4e'], [13.4, 3.4, 0.9, '#b8693e'], [13.3, 4.3, 0.6, '#2f8ea0'], [-5.3, 26.9, 0.8, '#b8693e'], [16.5, 41.6, 0.9, '#c47f4e']]) this.jar(x, 0, z, h, c, true);
    // tandir
    B.geo('clay', new THREE.LatheGeometry([[0.75, 0], [0.78, 0.5], [0.62, 0.95], [0.4, 1.05], [0.36, 0.98], [0.45, 0.5]].map(q => new THREE.Vector2(...q)), 22), M4(-23.5, 0, 38)); this.col.add(-24.1, 0, 37.4, -22.9, 1, 38.6);
    // skameykalar
    for (const [x, z] of [[-9.2, 2], [9.2, -1.4], [-2, -16.6], [2, -16.6]]) { for (let i = 0; i < 4; i++) B.box('wood', x - 0.9, 0.45, z - 0.24 + i * 0.125, x + 0.9, 0.49, z - 0.14 + i * 0.125, col('#a9774a')); for (const a of [-0.75, 0.68]) B.box('metal', x + a, 0, z - 0.2, x + a + 0.07, 0.45, z + 0.22, col('#2f3837')); this.col.add(x - 0.9, 0, z - 0.24, x + 0.9, 0.49, z + 0.26, 'wood'); }
    // simlar
    const pole = [[-28.3, 24.6], [-28.2, 0], [-28.2, -29], [28.3, -29], [28.2, 0], [28.6, 26]]; for (const [x, z] of pole) { B.geo('wood', new THREE.CylinderGeometry(0.09, 0.13, 8, 8), M4(x, 4, z), col('#6f5a45'), [1, 6]); B.box('wood', x - 0.7, 7.5, z - 0.05, x + 0.7, 7.62, z + 0.05, col('#6f5a45')); this.col.add(x - 0.1, 0, z - 0.1, x + 0.1, 8, z + 0.1, 'wood'); }
    for (const [i, j] of [[0, 1], [1, 2], [3, 4], [4, 5], [2, 3]]) for (const o of [-0.6, 0.6]) { const a = new THREE.Vector3(pole[i][0] + o, 7.6, pole[i][1]), b = new THREE.Vector3(pole[j][0] + o, 7.6, pole[j][1]), m = a.clone().lerp(b, 0.5); m.y -= a.distanceTo(b) * 0.05; B.geo('fabric', new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, b), 14, 0.014, 4), new THREE.Matrix4(), col('#151515')); }
  }
  grass(n) { // devor taglari va bo'sh yerlardagi o't (to'qnashuvga ta'sir qilmaydi)
    const g = this.B.g('grass'), R = rng(77), bad = (x, z) => (Math.abs(x) < 13.3 && z > -26.4 && z < 15.4) || (z > 17.1 && z < 23.4) || (Math.abs(x) > 22.3 && Math.abs(x) < 27.2 && z < 17.6) || (Math.abs(x) < 17.8 && z < -25.5) || this.occ.some(o => x > o[0] - 0.45 && x < o[2] + 0.45 && z > o[1] - 0.45 && z < o[3] + 0.45), low = this.col.b.filter(b => b.y0 < 0.3 && b.x1 - b.x0 < 97);
    let k = 0, tries = 0; while (k < n && tries++ < n * 14) {
      const cx = (R() * 2 - 1) * 47, cz = (R() * 2 - 1) * 47; if (bad(cx, cz)) continue; const near = low.some(b => cx > b.x0 - 0.9 && cx < b.x1 + 0.9 && cz > b.z0 - 0.9 && cz < b.z1 + 0.9); if (!near && R() < 0.72) continue; const m = 3 + R() * 7 | 0;
      for (let j = 0; j < m && k < n; j++) { const x = cx + (R() - 0.5) * 1.5, z = cz + (R() - 0.5) * 1.5; if (bad(x, z) || low.some(b => x > b.x0 - 0.04 && x < b.x1 + 0.04 && z > b.z0 - 0.04 && z < b.z1 + 0.04)) continue; k++; const h = 0.16 + R() * R() * 0.4, w = 0.16 + R() * 0.16, a = R() * 3.14, l = 0.75 + R() * 0.4;
        for (const t of [a, a + 1.57]) { const X = Math.cos(t) * w, Z = Math.sin(t) * w, i = g.p.length / 3; g.p.push(x - X, 0, z - Z, x + X, 0, z + Z, x + X, h, z + Z, x - X, h, z - Z); g.u.push(0, 0, 1, 0, 1, 1, 0, 1); for (let v = 0; v < 4; v++) { g.n.push(0, 1, 0); g.c.push(l, l, l * 0.95); } g.i.push(i, i + 1, i + 2, i, i + 2, i + 3); } }
    }
  }
  outside() { // xaritadan tashqaridagi shahar va tog'lar
    const B = this.B, R = this.R, cs = ['#e8d3b0', '#d9bd95', '#efe2c8', '#cfae86'];
    for (let i = 0; i < 120; i++) {
      const a = i * 2.399, r = 64 + Math.sqrt(i / 120) * 105, x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.max(Math.abs(x), Math.abs(z)) < 60) continue;
      const w = 7 + R() * 8, d = 7 + R() * 7, h = 3.3 + (R() * 3 | 0) * 3, c = col(cs[i % 4]); B.box('plaster', x - w / 2, 0, z - d / 2, x + w / 2, h, z + d / 2, c, false);
      for (let y = 1.1; y < h - 1; y += 3) for (let k = 0; k < 3; k++) { const wx = x - w / 2 + (k + 0.5) * w / 3; B.box('glass', wx - 0.5, y, z - d / 2 - 0.03, wx + 0.5, y + 1.2, z + d / 2 + 0.03, WHITE, false); }
      if (i % 11 === 0) { B.geo('brick', new THREE.CylinderGeometry(w * 0.4, w * 0.42, 2.5, 18), M4(x, h + 1.2, z), c); B.geo('dome', new THREE.SphereGeometry(w * 0.42, 20, 12, 0, 6.3, 0, 1.6), M4(x, h + 2.4, z, 0, 0, 0, [1, 1.3, 1]), col('#2a9aa4'), [12, 4]); }
      else if (i % 3) { const o = 0.4, m = w > d, u = (m ? d : w) / 2, ri = u * 0.5; if (m) { B.quad('roof', [x - w / 2 - o, h, z + d / 2 + o], [x + w / 2 + o, h, z + d / 2 + o], [x + w / 2 + o, h + ri, z], [x - w / 2 - o, h + ri, z], [0, 0.89, 0.45], [0, 0, w / 1.7, 0, w / 1.7, 3, 0, 3]); B.quad('roof', [x + w / 2 + o, h, z - d / 2 - o], [x - w / 2 - o, h, z - d / 2 - o], [x - w / 2 - o, h + ri, z], [x + w / 2 + o, h + ri, z], [0, 0.89, -0.45], [0, 0, w / 1.7, 0, w / 1.7, 3, 0, 3]); } else { B.quad('roof', [x + w / 2 + o, h, z + d / 2 + o], [x + w / 2 + o, h, z - d / 2 - o], [x, h + ri, z - d / 2 - o], [x, h + ri, z + d / 2 + o], [0.45, 0.89, 0], [0, 0, d / 1.7, 0, d / 1.7, 3, 0, 3]); B.quad('roof', [x - w / 2 - o, h, z - d / 2 - o], [x - w / 2 - o, h, z + d / 2 + o], [x, h + ri, z + d / 2 + o], [x, h + ri, z - d / 2 - o], [-0.45, 0.89, 0], [0, 0, d / 1.7, 0, d / 1.7, 3, 0, 3]); } }
    }
  }
  bakeOcc() {
    const S = 256, a = new Float32Array(S * S), h = new Float32Array(S * S), m = v => Math.round((v + MH) / (2 * MH) * S);
    for (const [x0, z0, x1, z1, y] of this.occ) { for (let j = m(z0); j < m(z1); j++) for (let i = m(x0); i < m(x1); i++) a[j * S + i] = 1; for (let j = Math.max(0, m(z0) - 4); j < Math.min(S, m(z1) + 4); j++) for (let i = Math.max(0, m(x0) - 4); i < Math.min(S, m(x1) + 4); i++) h[j * S + i] = Math.max(h[j * S + i], y); }
    const blur = s => { const o = new Float32Array(S * S); for (let j = 2; j < S - 2; j++) for (let i = 2; i < S - 2; i++) { let q = 0; for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) q += s[(j + v) * S + i + u]; o[j * S + i] = q / 25; } return o; };
    const b = blur(a), d = new Uint8Array(S * S * 4); for (let i = 0; i < S * S; i++) { d[i * 4] = Math.min(1, b[i] * 1.15) * 255; d[i * 4 + 1] = Math.min(255, h[i] / 16 * 255); d[i * 4 + 3] = 255; }
    const t = new THREE.DataTexture(d, S, S); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; uniforms.uOcc.value = t;
  }
  meshes() {
    const T = this.tex, S = THREE.MeshStandardMaterial, std = (t, o) => patch(new S({ ...t, vertexColors: true, roughness: 1, metalness: 0, ...o })), root = this.root = new THREE.Group();
    if (!this.q.rich) for (const k in T) T[k] = { map: T[k].map };
    const R = this.q.rich, mats = { plaster: std(T.plaster, { roughness: R ? 1 : 0.9 }), dome: std({ normalMap: T.brick.normalMap }, { roughness: 0.28, side: THREE.DoubleSide }), brickin: std(T.brick, { side: THREE.BackSide }), leaf: patch(new S({ map: leafTexture(), alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true, roughness: 0.75 }), true, 'leaf'), grass: patch(new S({ map: grassTexture(), alphaTest: 0.4, side: THREE.DoubleSide, vertexColors: true, roughness: 0.9 }), false, 'grass'), cloth: patch(new S({ ...T.fabric, vertexColors: true, roughness: 1, metalness: 0, side: THREE.DoubleSide }), true, 'cloth'), glass: std({}, { color: '#1b262b', roughness: 0.08, metalness: 0.75 }), glow: std({}, { emissive: '#ffe2ab', emissiveIntensity: 0.6, roughness: 0.4 }), water: patch(new S({ vertexColors: true, color: '#1d7f8a', roughness: 0.04, metalness: 0.1, transparent: true, envMapIntensity: 1.5 }), false, 'water'), metal: std(T.metal, { metalness: 0.35 }) };
    if (!R) mats.mosaic = std(T.mosaic, { roughness: 0.4 });
    this.mats = mats; this.tris = 0;
    for (const k in this.B.m) {
      const g = this.B.build(k), m = mats[k] || (mats[k] = std(T[k] || {})), o = new THREE.Mesh(g, m); this.tris += g.index.count / 3;
      o.castShadow = !['water', 'grass', 'paving', 'ground', 'asphalt'].includes(k) || k === 'paving'; o.receiveShadow = true; o.matrixAutoUpdate = false; root.add(o);
    }
    this.B = null; this.scene.add(root);
    // tog'lar
    const n = 160, p = [], c = [], ix = [], F = new THREE.Color('#9fb0bd'), sn = new THREE.Color('#eef2f4'); this.hills = null;
    for (let l = 0; l < 2; l++) for (let i = 0; i <= n; i++) { const a = i / n * 6.28319, r = 420 + l * 70, h = (l ? 62 : 26) * (0.55 + 0.35 * Math.sin(a * 5 + l) + 0.22 * Math.sin(a * 13 + l * 2) + 0.12 * Math.sin(a * 37) + 0.05 * Math.sin(a * 91)); p.push(Math.cos(a) * r, -5, Math.sin(a) * r, Math.cos(a) * r, h, Math.sin(a) * r); const d = F.clone().multiplyScalar(l ? 1.06 : 0.86), e = l ? d.clone().lerp(sn, 0.5) : d; c.push(d.r, d.g, d.b, e.r, e.g, e.b); if (i < n) { const k = (l * (n + 1) + i) * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); this.hills = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false })); this.scene.add(this.hills);
  }
  lights() {
    const s = this.sun = new THREE.DirectionalLight('#ffffff', 3); s.castShadow = this.q.shadow > 0; const z = this.q.dynShadow ? 34 : 62; s.shadow.mapSize.set(this.q.shadow || 512, this.q.shadow || 512); const c = s.shadow.camera; c.left = c.bottom = -z; c.right = c.top = z; c.near = 1; c.far = 190; s.shadow.bias = -0.0004; s.shadow.normalBias = 0.045; s.shadow.radius = 2.2; this.shadowHalf = z;
    this.hemi = new THREE.HemisphereLight('#bcd4ee', '#b09a78', 0.55); this.scene.add(s, s.target, this.hemi); this.dir = new THREE.Vector3();
  }
  setTime(k) {
    if (this.time === k) return; this.time = k; const S = SKY[k] || SKY.day, d = this.dir.set(...S.sun).normalize();
    this.sun.color.set(S.sunC); this.sun.intensity = S.I; this.hemi.color.set(k === 'dusk' ? '#d8c8bc' : '#bcd4ee'); this.scene.fog = new THREE.Fog(S.fog, 70, 420); this.hills.material.color.set(k === 'dusk' ? '#ffcfae' : '#ffffff');
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false, uniforms: { t: { value: col(S.top) }, m: { value: col(S.mid) }, h: { value: col(S.hor) }, c: { value: col(S.cloud) }, k: { value: col(S.shade) }, s: { value: d }, sc: { value: col(S.sunC) } }, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 d; uniform vec3 t,m,h,c,k,s,sc;
      float H(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float N(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+1.),f.x),f.y); }
      float F(vec2 p){ float a=.5,r=0.; for(int i=0;i<6;i++){ r+=a*N(p); p=p*2.03+vec2(17.1,9.2); a*=.5; } return r; }
      void main(){ vec3 v=normalize(d); float y=max(v.y,0.); vec3 o=mix(h,m,smoothstep(0.,.22,y)); o=mix(o,t,smoothstep(.12,.85,y)); float a=max(dot(v,s),0.);
        o+=sc*(pow(a,6.)*.16+pow(a,60.)*.35);
        if(v.y>0.015){ vec2 p=v.xz/(v.y+.14)*1.5; float q=F(p+F(p*.7)*.7), e=smoothstep(.52,.78,q)*smoothstep(.015,.2,v.y); float l=smoothstep(-.12,.16,q-F(p+s.xz*.18+F(p*.7)*.7)); o=mix(o,mix(k,c,l)+sc*pow(a,12.)*.4,e*.85); }
        o+=sc*smoothstep(.9994,.9998,a)*30.; gl_FragColor=vec4(o,1.); }` });
    const sc = new THREE.Scene(), ball = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), m); sc.add(ball);
    const rt = new THREE.WebGLCubeRenderTarget(this.q.sky, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cc = new THREE.CubeCamera(0.1, 100, rt), tm = this.renderer.toneMapping; this.renderer.toneMapping = THREE.NoToneMapping; cc.update(this.renderer, sc); this.renderer.toneMapping = tm;
    this.scene.background = rt.texture; const pm = new THREE.PMREMGenerator(this.renderer), e = pm.fromCubemap(rt.texture); this.scene.environment = e.texture; this.scene.environmentIntensity = S.env; this.envMap = e.texture; pm.dispose(); m.dispose(); ball.geometry.dispose(); this.dirty = true; this.follow({ x: 0, y: 0, z: 0 });
  }
  follow(p) { // soya kamerasi o'yinchi bilan yuradi (teksel bo'yicha yaxlitlangan)
    const s = this.sun, st = this.shadowHalf * 2 / s.shadow.mapSize.x * 8; const x = this.q.dynShadow ? Math.round(p.x / st) * st : 0, z = this.q.dynShadow ? Math.round(p.z / st) * st : 0;
    s.target.position.set(x, 0, z); s.position.set(x, 0, z).addScaledVector(this.dir, 90); s.target.updateMatrixWorld(); if (!this.q.dynShadow) { s.shadow.autoUpdate = false; if (this.dirty) { s.shadow.needsUpdate = true; this.dirty = false; } }
  }
}
const SURF = { wood: 'wood', metal: 'metal', fabric: 'cloth', glass: 'glass', roof: 'stone' };
