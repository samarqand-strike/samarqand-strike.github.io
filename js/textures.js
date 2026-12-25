// Hamma teksturalar shu yerda kod bilan chiziladi: rasm fayllari yo'q.
import * as THREE from '../vendor/three.min.js';

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
const sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// Chetlari ulanadigan fraktal shovqin
export function tileNoise(size, px, py, oct, seed, gain = 0.5) {
  const out = new Float32Array(size * size), R = rng(seed);
  let amp = 1, sum = 0;
  for (let o = 0; o < oct; o++) {
    const w = px << o, h = py << o, lat = new Float32Array(w * h);
    for (let i = 0; i < lat.length; i++) lat[i] = R();
    const xi = new Int32Array(size), xf = new Float32Array(size);
    for (let x = 0; x < size; x++) { const f = x / size * w; xi[x] = f | 0; const t = f - xi[x]; xf[x] = t * t * (3 - 2 * t); }
    for (let y = 0; y < size; y++) {
      const f = y / size * h, y0 = f | 0, t = f - y0, ty = t * t * (3 - 2 * t);
      const r0 = (y0 % h) * w, r1 = ((y0 + 1) % h) * w;
      for (let x = 0; x < size; x++) {
        const a = xi[x] % w, b = (a + 1) % w, tx = xf[x];
        const v0 = lat[r0 + a] + (lat[r0 + b] - lat[r0 + a]) * tx, v1 = lat[r1 + a] + (lat[r1 + b] - lat[r1 + a]) * tx;
        out[y * size + x] += (v0 + (v1 - v0) * ty) * amp;
      }
    }
    sum += amp; amp *= gain;
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return out;
}

function toTex(data, size, srgb, aniso) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  c.getContext('2d').putImageData(new ImageData(data, size, size), 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// fn(x, y, i, o): o.r,g,b (0..255), o.h (balandlik 0..1), o.k (g'adir-budurlik 0..1)
function pbr(size, strength, aniso, rich, fn) {
  const n = size * size, col = new Uint8ClampedArray(n * 4), H = new Float32Array(n), rough = new Uint8ClampedArray(n * 4);
  const o = { r: 0, g: 0, b: 0, h: 0, k: 0.8 };
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) {
    fn(x, y, i, o);
    const j = i * 4; col[j] = o.r; col[j + 1] = o.g; col[j + 2] = o.b; col[j + 3] = 255;
    H[i] = o.h; rough[j] = 255; rough[j + 1] = o.k * 255; rough[j + 2] = 0; rough[j + 3] = 255;
  }
  const res = { map: toTex(col, size, true, aniso) };
  if (rich) {
    const nm = new Uint8ClampedArray(n * 4), s = strength * size / 256;
    for (let y = 0; y < size; y++) {
      const u = ((y + size - 1) % size) * size, d = ((y + 1) % size) * size, r = y * size;
      for (let x = 0; x < size; x++) {
        const l = H[r + (x + size - 1) % size], q = H[r + (x + 1) % size];
        const dx = (l - q) * s, dy = (H[d + x] - H[u + x]) * s, il = 1 / Math.hypot(dx, dy, 1), j = (r + x) * 4;
        nm[j] = (dx * il * 0.5 + 0.5) * 255; nm[j + 1] = (dy * il * 0.5 + 0.5) * 255; nm[j + 2] = il * 127 + 128; nm[j + 3] = 255;
      }
    }
    res.normalMap = toTex(nm, size, false, aniso);
    res.roughnessMap = toTex(rough, size, false, aniso);
  }
  return res;
}

export function noiseTexture() {
  const s = 256, f = tileNoise(s, 4, 4, 5, 77), d = new Uint8ClampedArray(s * s * 4);
  for (let i = 0; i < f.length; i++) { const v = sstep(0.25, 0.75, f[i]) * 255; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
  return toTex(d, s, false, 1);
}

export function buildTextures(size, rich, aniso) {
  const S = size, T = {};
  const big = tileNoise(S, 3, 3, 6, 11), mid = tileNoise(S, 8, 8, 5, 23), fine = tileNoise(S, 48, 48, 3, 31, 0.7), crack = tileNoise(S, 5, 5, 4, 47), grit = tileNoise(S, S >> 3, S >> 3, 2, 53, 0.8);
  const mk = (st, fn) => pbr(S, st, aniso, rich, fn);

  T.plaster = mk(3.2, (x, y, i, o) => {
    const b = big[i], m = mid[i], f = fine[i], c = (1 - sstep(0, 0.006, Math.abs(crack[i] - 0.5))) * sstep(0.52, 0.66, b), chip = sstep(0.655, 0.675, m);
    const v = 0.80 + b * 0.22 + (f - 0.5) * 0.08 + (grit[i] - 0.5) * 0.12 - c * 0.28;
    o.r = 232 * v; o.g = 221 * v; o.b = 200 * v;
    if (chip > 0) { o.r += (176 * v - o.r) * chip * 0.7; o.g += (150 * v - o.g) * chip * 0.7; o.b += (122 * v - o.b) * chip * 0.7; }
    o.h = 0.5 + m * 0.1 + f * 0.16 - chip * 0.2 - c * 0.12; o.k = 0.86 + f * 0.1;
  });
  T.clay = mk(4, (x, y, i, o) => {
    const v = 0.7 + big[i] * 0.35 + (fine[i] - 0.5) * 0.28, st = sstep(0.72, 0.78, fine[(i * 3 + y * 7) % fine.length]);
    o.r = 196 * v + st * 26; o.g = 164 * v + st * 22; o.b = 124 * v + st * 12; o.h = mid[i] * 0.4 + fine[i] * 0.35; o.k = 0.94;
  });
  const Rb = rng(5), bt = Array.from({ length: 256 }, () => Rb());
  T.brick = mk(3.4, (x, y, i, o) => {
    const rows = 12, cols = 4, v = y / S * rows, r = v | 0, u = x / S * cols + (r & 1) * 0.5, c = (u | 0) % cols, fu = u - (u | 0), fv = v - r;
    const e = Math.min(sstep(0.015, 0.05, Math.min(fu, 1 - fu)), sstep(0.05, 0.16, Math.min(fv, 1 - fv))), t = bt[r * cols + c], k = 0.7 + t * 0.34 + (fine[i] - 0.5) * 0.35;
    const m = 0.75 + fine[i] * 0.3;
    o.r = 172 * m + (190 * k - 172 * m) * e; o.g = 158 * m + (138 * k - 158 * m) * e; o.b = 138 * m + (98 * k - 138 * m) * e;
    o.h = e * (0.55 + t * 0.12) + fine[i] * 0.15; o.k = 0.88;
  });
  T.paving = mk(3, (x, y, i, o) => {
    const rows = 5, v = y / S * rows, r = v | 0, cols = 3 + (r % 2), u = x / S * cols + bt[r + 90], c = (u | 0) % cols, fu = u - (u | 0), fv = v - r;
    const e = Math.min(sstep(0.008, 0.03, Math.min(fu, 1 - fu)), sstep(0.012, 0.045, Math.min(fv, 1 - fv))), t = bt[r * 7 + c + 20], k = 0.74 + t * 0.2 + (mid[i] - 0.5) * 0.28 + (fine[i] - 0.5) * 0.12 + (grit[i] - 0.5) * 0.2;
    o.r = 96 + (200 * k - 96) * e; o.g = 86 + (186 * k - 86) * e; o.b = 72 + (162 * k - 72) * e;
    o.h = e * 0.6 + mid[i] * 0.14 + fine[i] * 0.08; o.k = 0.72 + mid[i] * 0.2;
  });
  T.ground = mk(4.5, (x, y, i, o) => {
    const p = sstep(0.62, 0.72, fine[i]), v = 0.68 + big[i] * 0.4 + (mid[i] - 0.5) * 0.25 + (grit[i] - 0.5) * 0.3;
    o.r = 182 * v + p * 26; o.g = 156 * v + p * 24; o.b = 120 * v + p * 24; o.h = mid[i] * 0.35 + p * 0.28 + fine[i] * 0.2; o.k = 0.95;
  });
  T.asphalt = mk(2.6, (x, y, i, o) => {
    const c = (1 - sstep(0, 0.004, Math.abs(crack[i] - 0.48))) * sstep(0.45, 0.6, big[i]), st = sstep(0.62, 0.74, grit[i]), v = 0.84 + (grit[i] - 0.5) * 0.32 + (fine[i] - 0.5) * 0.14 + (big[i] - 0.5) * 0.55 + st * 0.12 - c * 0.45;
    o.r = 104 * v; o.g = 101 * v; o.b = 97 * v; o.h = grit[i] * 0.24 + st * 0.05 - c * 0.4; o.k = 0.9 - st * 0.15;
  });
  T.concrete = mk(2, (x, y, i, o) => {
    const v = 0.72 + big[i] * 0.34 + (fine[i] - 0.5) * 0.1 + (grit[i] - 0.5) * 0.16, h = sstep(0.74, 0.77, fine[i]);
    o.r = 188 * v - h * 40; o.g = 184 * v - h * 40; o.b = 175 * v - h * 38; o.h = 0.5 + mid[i] * 0.1 - h * 0.3; o.k = 0.85;
  });
  T.roof = mk(5, (x, y, i, o) => {
    const cols = 8, rows = 6, u = x / S * cols, v = y / S * rows, c = u | 0, r = v | 0, fu = u - c, fv = v - r;
    const w = Math.sin(fu * Math.PI), lip = sstep(0, 0.12, fv), t = bt[r * cols + c + 60], k = (0.55 + t * 0.35 + (mid[i] - 0.5) * 0.4) * (0.5 + w * 0.5) * (0.6 + lip * 0.4);
    o.r = 222 * k; o.g = 122 * k; o.b = 82 * k; o.h = w * 0.55 + fv * 0.35 + fine[i] * 0.06; o.k = 0.8;
  });
  const grain = tileNoise(S, 40, 3, 4, 91, 0.6);
  T.wood = mk(2.6, (x, y, i, o) => {
    const p = x / S * 5, c = p | 0, f = p - c, e = sstep(0, 0.035, Math.min(f, 1 - f)), t = bt[c + 130], g = grain[(i + c * 97 * S) % grain.length], v = (0.55 + t * 0.25 + (g - 0.5) * 0.8) * (0.45 + e * 0.55);
    o.r = 196 * v; o.g = 146 * v; o.b = 98 * v; o.h = e * 0.6 + g * 0.3; o.k = 0.66 + g * 0.2;
  });
  T.metal = mk(1.4, (x, y, i, o) => {
    const r = sstep(0.62, 0.7, mid[i]), v = 0.84 + (fine[i] - 0.5) * 0.12 + (big[i] - 0.5) * 0.2;
    o.r = 225 * v; o.g = 225 * v; o.b = 225 * v;
    o.r += (150 - o.r) * r * 0.7; o.g += (92 - o.g) * r * 0.7; o.b += (58 - o.b) * r * 0.7;
    o.h = 0.5 - r * 0.15 + fine[i] * 0.05; o.k = 0.42 + r * 0.45 + fine[i] * 0.1;
  });
  T.fabric = mk(1.8, (x, y, i, o) => {
    const w = ((x >> 1) + (y >> 1)) & 1, v = 0.82 + (mid[i] - 0.5) * 0.3 + w * 0.07;
    o.r = o.g = o.b = 235 * v; o.h = w * 0.25 + mid[i] * 0.6; o.k = 0.95;
  });
  T.mosaic = mosaic(S, aniso, rich, fine, mid);
  return T;
}

// Samarqand koshini: sakkiz qirrali yulduzlar
function mosaic(S, aniso, rich, fine, mid) {
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), u = S / 4;
  g.fillStyle = '#123a7a'; g.fillRect(0, 0, S, S);
  const star = (x, y, r, col, r2) => { g.fillStyle = col; g.beginPath(); for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, q = k & 1 ? r2 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); };
  for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4; b++) {
    const x = a * u, y = b * u;
    star(x, y, u * 0.56, '#e9e2cc', u * 0.41); star(x, y, u * 0.5, (a + b) & 1 ? '#1f9fb0' : '#19b3a6', u * 0.36);
    star(x, y, u * 0.28, '#e2b04a', u * 0.2); star(x, y, u * 0.2, '#123a7a', u * 0.12);
    const X = x + u / 2, Y = y + u / 2;
    g.save(); g.translate(X, Y); g.rotate(Math.PI / 4); g.fillStyle = '#e9e2cc'; g.fillRect(-u * 0.15, -u * 0.15, u * 0.3, u * 0.3); g.fillStyle = '#c9632f'; g.fillRect(-u * 0.1, -u * 0.1, u * 0.2, u * 0.2); g.restore();
  }
  const d = g.getImageData(0, 0, S, S).data, q = S / 32;
  return pbr(S, 1.6, aniso, rich, (x, y, i, o) => {
    const e = Math.min(x % q, y % q) < Math.max(1, S / 512) ? 0 : 1, v = (0.82 + (fine[i] - 0.5) * 0.35 + (mid[i] - 0.5) * 0.2) * (0.72 + e * 0.28), j = i * 4;
    o.r = d[j] * v; o.g = d[j + 1] * v; o.b = d[j + 2] * v; o.h = e * 0.4 + fine[i] * 0.1; o.k = 0.24 + (1 - e) * 0.5 + mid[i] * 0.12;
  });
}

// Qurol yuzasi: mayda dona, ingichka tirnalishlar va silliqlangan joylar; hamda sayqallangan yog'och
export function gunTexture(S, rich) {
  const f = tileNoise(S, S >> 2, S >> 2, 2, 61, 0.7), m = tileNoise(S, 5, 5, 4, 62), sc = new Float32Array(S * S), R = rng(63), gr = tileNoise(S, 3, 36, 4, 64, 0.62);
  for (let i = 0; i < 90; i++) { let x = R() * S, y = R() * S; const a = R() * 6.283, l = S * (0.03 + R() * 0.16), k = 0.25 + R() * 0.75; for (let j = 0; j < l; j++) { x += Math.cos(a); y += Math.sin(a); sc[((y | 0) & (S - 1)) * S + ((x | 0) & (S - 1))] = k; } }
  const T = pbr(S, 0.9, 8, rich, (x, y, i, o) => { const v = 0.86 + (f[i] - 0.5) * 0.12 + (m[i] - 0.5) * 0.22 + sc[i] * 0.22; o.r = o.g = o.b = 236 * v; o.h = f[i] * 0.55 - sc[i] * 0.25; o.k = 0.62 + (m[i] - 0.5) * 0.5 + f[i] * 0.12 - sc[i] * 0.2; });
  T.wood = pbr(S, 1, 8, false, (x, y, i, o) => { const g = gr[i], q = Math.abs(((g * 9) % 1) - 0.5) * 2, v = 0.62 + g * 0.42 + q * 0.16 + (f[i] - 0.5) * 0.08; o.r = 186 * v; o.g = 172 * v; o.b = 138 * v; }).map; return T;
}

export function grassTexture() {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), R = rng(19);
  for (let i = 0; i < 46; i++) { const x = 14 + R() * 100, h = 40 + R() * 78, b = (x - 64) * 0.35 + (R() - 0.5) * 34, w = 2 + R() * 2.6, v = 0.62 + R() * 0.5, d = R() < 0.35, q = g.createLinearGradient(0, S, 0, S - h); q.addColorStop(0, `rgb(${70 * v | 0},${72 * v | 0},${34 * v | 0})`); q.addColorStop(1, d ? `rgb(${196 * v | 0},${172 * v | 0},${98 * v | 0})` : `rgb(${132 * v | 0},${156 * v | 0},${66 * v | 0})`); g.fillStyle = q; g.beginPath(); g.moveTo(x - w, S); g.quadraticCurveTo(x - w * 0.4 + b * 0.25, S - h * 0.6, x + b, S - h); g.quadraticCurveTo(x + w * 0.9 + b * 0.25, S - h * 0.55, x + w, S); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function leafTexture() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), R = rng(9);
  for (let i = 0; i < 230; i++) {
    const a = R() * 6.283, r = Math.sqrt(R()) * S * 0.41, x = S / 2 + Math.cos(a) * r, y = S / 2 + Math.sin(a) * r, l = 13 + R() * 13;
    g.save(); g.translate(x, y); g.rotate(R() * 6.283);
    const v = 0.6 + R() * 0.55; g.fillStyle = `rgb(${96 * v | 0},${132 * v | 0},${52 * v | 0})`;
    g.beginPath(); g.moveTo(-l / 2, 0); g.quadraticCurveTo(0, -l * 0.42, l / 2, 0); g.quadraticCurveTo(0, l * 0.42, -l / 2, 0); g.fill();
    g.strokeStyle = 'rgba(210,225,140,.35)'; g.beginPath(); g.moveTo(-l / 2, 0); g.lineTo(l / 2, 0); g.stroke(); g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// Odam atlasi 2x2: [kamuflyaj | teri] / [jihoz matosi | rezina]
export function humanAtlas(size, camo, rich) {
  const S = size, h = S / 2, a = tileNoise(h, 5, 5, 3, camo.seed), b = tileNoise(h, 7, 7, 3, camo.seed + 9), f = tileNoise(h, 64, 64, 2, 3, 0.8), m = tileNoise(h, 6, 6, 4, 8);
  const C = camo.colors;
  return pbr(S, 1.5, 4, rich, (x, y, i, o) => {
    const X = x % h, Y = y % h, j = Y * h + X, q = (x >= h ? 1 : 0) + (y >= h ? 2 : 0), w = ((X + Y) >> 1) & 1;
    if (q === 0) {
      let c = C[0]; if (a[j] > 0.53) c = C[1]; if (b[j] > 0.58) c = C[2]; if (a[j] < 0.36 && b[j] < 0.5) c = C[3];
      const v = 0.86 + (f[j] - 0.5) * 0.28 + (m[j] - 0.5) * 0.35; o.r = c[0] * v; o.g = c[1] * v; o.b = c[2] * v; o.h = w * 0.12 + m[j] * 0.95; o.k = 0.92;
    } else if (q === 1) {
      const v = 0.94 + (f[j] - 0.5) * 0.14 + (m[j] - 0.5) * 0.18; o.r = 255 * v; o.g = 250 * v; o.b = 246 * v; o.h = f[j] * 0.22; o.k = 0.55 + f[j] * 0.15;
    } else if (q === 2) {
      const web = Y % (h / 8) < h / 26 ? 1 : 0, v = 0.82 + (f[j] - 0.5) * 0.3 + (m[j] - 0.5) * 0.25 + web * 0.12; o.r = o.g = o.b = 240 * v; o.h = w * 0.12 + web * 0.4 + m[j] * 0.3; o.k = 0.88;
    } else {
      const v = 0.85 + (f[j] - 0.5) * 0.3; o.r = o.g = o.b = 230 * v; o.h = f[j] * 0.3; o.k = 0.5 + f[j] * 0.2;
    }
  });
}

export function spriteTexture(kind) {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), R = rng(4);
  if (kind === 'flash') {
    g.translate(64, 64);
    for (let i = 0; i < 9; i++) { const a = R() * 6.283, l = 34 + R() * 28, w = 5 + R() * 8; g.save(); g.rotate(a); const q = g.createLinearGradient(0, 0, l, 0); q.addColorStop(0, 'rgba(255,240,190,.95)'); q.addColorStop(0.5, 'rgba(255,170,60,.55)'); q.addColorStop(1, 'rgba(255,100,20,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(0, -w); g.quadraticCurveTo(l * 0.6, -w * 0.5, l, 0); g.quadraticCurveTo(l * 0.6, w * 0.5, 0, w); g.fill(); g.restore(); }
    const q = g.createRadialGradient(0, 0, 0, 0, 0, 30); q.addColorStop(0, 'rgba(255,255,240,1)'); q.addColorStop(1, 'rgba(255,190,80,0)'); g.fillStyle = q; g.fillRect(-64, -64, 128, 128);
  } else if (kind === 'hole') {
    const q = g.createRadialGradient(64, 64, 4, 64, 64, 60); q.addColorStop(0, 'rgba(8,7,6,1)'); q.addColorStop(0.2, 'rgba(22,19,16,.95)'); q.addColorStop(0.36, 'rgba(70,62,52,.55)'); q.addColorStop(1, 'rgba(70,62,52,0)'); g.fillStyle = q; g.fillRect(0, 0, S, S);
    g.strokeStyle = 'rgba(25,21,17,.55)'; for (let i = 0; i < 9; i++) { const a = R() * 6.283; g.lineWidth = 1 + R(); g.beginPath(); g.moveTo(64 + Math.cos(a) * 14, 64 + Math.sin(a) * 14); g.lineTo(64 + Math.cos(a + 0.2) * (30 + R() * 24), 64 + Math.sin(a + 0.2) * (30 + R() * 24)); g.stroke(); }
  } else {
    for (let i = 0; i < 26; i++) { const a = R() * 6.283, r = R() * 26, x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r, s = 16 + R() * 22; const q = g.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, 'rgba(255,255,255,.2)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, S, S); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
