// To'qnashuv, nur otish, CS2 uslubidagi harakat va botlar uchun yo'l topish.
const CELL = 4, STEP = 0.46, EPS = 0.001;

export class Colliders {
  constructor(half) { this.half = half; this.n = Math.ceil(half * 2 / CELL); this.grid = Array.from({ length: this.n * this.n }, () => []); this.b = []; this.stamp = []; this.tick = 0; }
  _c(v) { const c = ((v + this.half) / CELL) | 0; return c < 0 ? 0 : c >= this.n ? this.n - 1 : c; }
  add(x0, y0, z0, x1, y1, z1, mat = 'stone') {
    const id = this.b.length; this.b.push({ x0, y0, z0, x1, y1, z1, mat }); this.stamp.push(0);
    for (let i = this._c(x0); i <= this._c(x1); i++) for (let j = this._c(z0); j <= this._c(z1); j++) this.grid[j * this.n + i].push(id);
  }
  // Quti bilan kesishgan eng baland to'siq usti; bo'lmasa -Infinity
  hit(x0, y0, z0, x1, y1, z1) {
    let top = -Infinity; const t = ++this.tick;
    for (let i = this._c(x0); i <= this._c(x1); i++) for (let j = this._c(z0); j <= this._c(z1); j++) {
      const g = this.grid[j * this.n + i];
      for (let k = 0; k < g.length; k++) {
        const id = g[k]; if (this.stamp[id] === t) continue; this.stamp[id] = t;
        const b = this.b[id];
        if (b.x0 < x1 && b.x1 > x0 && b.y0 < y1 && b.y1 > y0 && b.z0 < z1 && b.z1 > z0) { if (b.y1 > top) top = b.y1; this.last = b; }
      }
    }
    return top;
  }
  near(x0, z0, x1, z1, out) {
    out.length = 0; const t = ++this.tick;
    for (let i = this._c(x0); i <= this._c(x1); i++) for (let j = this._c(z0); j <= this._c(z1); j++) for (const id of this.grid[j * this.n + i]) {
      if (this.stamp[id] === t) continue; this.stamp[id] = t; const b = this.b[id];
      if (b.x0 < x1 && b.x1 > x0 && b.z0 < z1 && b.z1 > z0) out.push(b);
    }
    return out;
  }
  // Nur: { t, nx, ny, nz, mat } yoki null
  ray(ox, oy, oz, dx, dy, dz, max) {
    let best = max, bn = 0, bb = null; const t = ++this.tick;
    const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9);
    if (dy < 0) { const g = -oy * iy; if (g > 0 && g < best) { best = g; bn = 2; bb = GROUND; } }
    let cx = Math.floor((ox + this.half) / CELL), cz = Math.floor((oz + this.half) / CELL);
    const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, n = this.n;
    let tx = ((cx + (dx > 0 ? 1 : 0)) * CELL - this.half - ox) * ix, tz = ((cz + (dz > 0 ? 1 : 0)) * CELL - this.half - oz) * iz;
    const ex = Math.abs(CELL * ix), ez = Math.abs(CELL * iz); let enter = 0;
    for (let guard = 0; guard < 300 && enter <= best; guard++) {
      if (cx >= 0 && cz >= 0 && cx < n && cz < n) {
        const g = this.grid[cz * n + cx];
        for (let k = 0; k < g.length; k++) {
          const id = g[k]; if (this.stamp[id] === t) continue; this.stamp[id] = t; const b = this.b[id];
          let a = (b.x0 - ox) * ix, c = (b.x1 - ox) * ix, ax = 0; if (a > c) { const q = a; a = c; c = q; }
          let a2 = (b.y0 - oy) * iy, c2 = (b.y1 - oy) * iy; if (a2 > c2) { const q = a2; a2 = c2; c2 = q; }
          if (a2 > a) { a = a2; ax = 1; } if (c2 < c) c = c2;
          let a3 = (b.z0 - oz) * iz, c3 = (b.z1 - oz) * iz; if (a3 > c3) { const q = a3; a3 = c3; c3 = q; }
          if (a3 > a) { a = a3; ax = 2; } if (c3 < c) c = c3;
          if (a <= c && a > 1e-4 && a < best) { best = a; bb = b; bn = ax === 0 ? (dx > 0 ? -1 : 1) : ax === 1 ? (dy > 0 ? -2 : 2) : (dz > 0 ? -3 : 3); }
        }
      } else if ((cx < 0 && sx < 0) || (cz < 0 && sz < 0) || (cx >= n && sx > 0) || (cz >= n && sz > 0)) break;
      if (tx < tz) { enter = tx; tx += ex; cx += sx; } else { enter = tz; tz += ez; cz += sz; }
    }
    if (!bb) return null;
    return { t: best, nx: bn === 1 ? 1 : bn === -1 ? -1 : 0, ny: bn === 2 ? 1 : bn === -2 ? -1 : 0, nz: bn === 3 ? 1 : bn === -3 ? -1 : 0, mat: bb.mat };
  }
  clear(ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz) || 1;
    const h = this.ray(ax, ay, az, dx / l, dy / l, dz / l, l - 0.05); return !h;
  }
}
const GROUND = { mat: 'dirt' };

// Source dvigateli konstantalari, 1 unit = 0.0254 m
const U = 0.0254;
export const MOVE = { run: 250 * U, accel: 5.5, friction: 5.2, stop: 80 * U, gravity: 800 * U, jump: 301.993377 * U, airAccel: 12, airCap: 30 * U, walk: 0.52, duck: 0.34, r: 0.32, h: 1.82, hd: 1.35, eye: 1.64, eyeD: 1.16 };

export function newBody(x, y, z) { return { x, y, z, vx: 0, vy: 0, vz: 0, ground: true, duck: 0, step: 0, landed: 0, slow: 1 }; }

// inp: { fx, fz (dunyo yo'nalishi, |f|<=1), speed (m/s), jump, duck, walk }
export function moveBody(col, b, inp, dt) {
  const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n; b.landed = 0; b.jumped = false;
  for (let i = 0; i < n; i++) stepBody(col, b, inp, h);
  b.step *= Math.exp(-dt * 14); if (Math.abs(b.step) < 0.001) b.step = 0;
}
const height = b => MOVE.h + (MOVE.hd - MOVE.h) * b.duck;
export const eyeHeight = b => MOVE.eye + (MOVE.eyeD - MOVE.eye) * b.duck;
const over = (col, b, y = b.y) => col.hit(b.x - MOVE.r, y + EPS, b.z - MOVE.r, b.x + MOVE.r, y + height(b), b.z + MOVE.r);

function stepBody(col, b, inp, dt) {
  // o'tirish
  if (inp.duck) b.duck = Math.min(1, b.duck + dt * 8);
  else if (b.duck > 0) { const o = b.duck; b.duck = Math.max(0, b.duck - dt * 7); if (over(col, b) > -Infinity) b.duck = o; }
  b.slow = Math.min(1, b.slow + dt * 1.6);
  if (b.ground) {
    if (inp.jump) { b.vy = MOVE.jump; b.ground = false; b.jumped = true; }
    else {
      const sp = Math.hypot(b.vx, b.vz);
      if (sp > 0) { const drop = Math.max(sp, MOVE.stop) * MOVE.friction * dt, k = Math.max(0, sp - drop) / sp; b.vx *= k; b.vz *= k; }
    }
  }
  const fl = Math.hypot(inp.fx, inp.fz);
  if (fl > 0.001) {
    const dx = inp.fx / fl, dz = inp.fz / fl;
    let wish = inp.speed * Math.min(1, fl) * b.slow; if (b.ground) { if (inp.duck) wish *= MOVE.duck; else if (inp.walk) wish *= MOVE.walk; }
    const cap = b.ground ? wish : Math.min(wish, MOVE.airCap), cur = b.vx * dx + b.vz * dz, add = cap - cur;
    if (add > 0) { const a = Math.min(add, (b.ground ? MOVE.accel * Math.max(wish, 100 * U) : MOVE.airAccel * wish) * dt); b.vx += dx * a; b.vz += dz * a; }
  }
  b.vy -= MOVE.gravity * dt;
  const was = b.ground;
  axis(col, b, 'x', b.vx * dt, was); axis(col, b, 'z', b.vz * dt, was);
  // vertikal
  b.y += b.vy * dt; b.ground = false;
  const top = over(col, b);
  if (b.vy <= 0) {
    if (b.y <= 0) { land(b); b.y = 0; }
    else if (top > -Infinity) { if (top - b.y < 0.6) { land(b); b.y = top; } else { b.y -= b.vy * dt; b.vy = 0; b.ground = true; } }
    else if (was) { // zinadan tushganda yerga yopishish
      const y = b.y, t = col.hit(b.x - MOVE.r, y - STEP, b.z - MOVE.r, b.x + MOVE.r, y, b.z + MOVE.r), g = Math.max(t, y < STEP ? 0 : -Infinity);
      if (g > -Infinity && g <= y) { b.step += y - g; b.y = g; b.vy = 0; b.ground = true; }
    }
  } else if (top > -Infinity) { b.y -= b.vy * dt; b.vy = 0; }
}
function land(b) { if (b.vy < -3) b.landed = Math.max(b.landed, -b.vy); b.vy = 0; b.ground = true; }
function axis(col, b, k, d, was) {
  if (!d) return; b[k] += d;
  const top = over(col, b); if (top === -Infinity) return;
  const up = top - b.y;
  if ((was || b.vy <= 0) && up > 0 && up <= STEP && over(col, b, top) === -Infinity) { b.step -= up; b.y = top; if (b.vy < 0) b.vy = 0; b.ground = true; return; }
  b[k] -= d; b['v' + k] = 0;
}

// ---------- Navigatsiya to'ri ----------
const NC = 0.6;
export class Nav {
  constructor(col, half, seedX, seedZ) {
    this.half = half; const n = this.n = Math.floor(half * 2 / NC); this.cells = new Array(n * n); this.nodes = [];
    const R = 0.3, buf = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * NC - half, z = (j + 0.5) * NC - half, bs = col.near(x - R, z - R, x + R, z + R, buf), list = []; this.cells[j * n + i] = list;
      const ys = [0]; for (const b of bs) if (!ys.includes(b.y1)) ys.push(b.y1);
      for (const y of ys) {
        if (y > 7.5) continue; let ok = true;
        for (const b of bs) if (b.y0 < y + 1.8 && b.y1 > y + 0.01) { ok = false; break; }
        if (ok) { const id = this.nodes.length; this.nodes.push({ id, x, y, z, i, j, l: [], ok: false, w: 0 }); list.push(id); }
      }
    }
    for (const a of this.nodes) for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue; const b = this._at(a.i + di, a.j + dj, a.y); if (!b) continue;
      if (di && dj && (!this._at(a.i + di, a.j, a.y) || !this._at(a.i, a.j + dj, a.y))) continue;
      a.l.push(b.id);
    }
    for (const a of this.nodes) a.w = a.l.length < 8 ? 1.2 : 0; // devorga yaqin yurmaslik
    const s = this.nearest(seedX, 0, seedZ, true), q = [s]; s.ok = true;
    while (q.length) { const a = q.pop(); for (const k of a.l) { const b = this.nodes[k]; if (!b.ok) { b.ok = true; q.push(b); } } }
    this.good = this.nodes.filter(a => a.ok); this.open = this.good.filter(a => a.l.length === 8);
    const N = this.nodes.length; this.g = new Float32Array(N); this.f = new Float32Array(N); this.from = new Int32Array(N); this.seen = new Int32Array(N); this.done = new Int32Array(N); this.run = 0;
  }
  _at(i, j, y) {
    if (i < 0 || j < 0 || i >= this.n || j >= this.n) return null;
    for (const id of this.cells[j * this.n + i]) if (Math.abs(this.nodes[id].y - y) <= 0.45) return this.nodes[id];
    return null;
  }
  nearest(x, y, z, any) {
    const ci = Math.floor((x + this.half) / NC), cj = Math.floor((z + this.half) / NC); let best = null, bd = 1e9;
    for (let r = 0; r < 8; r++) {
      for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
        if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r || i < 0 || j < 0 || i >= this.n || j >= this.n) continue;
        for (const id of this.cells[j * this.n + i]) { const a = this.nodes[id]; if (!any && !a.ok) continue; const d = Math.hypot(a.x - x, (a.y - y) * 3, a.z - z); if (d < bd) { bd = d; best = a; } }
      }
      if (best && bd < (r + 1) * NC) break;
    }
    return best;
  }
  random() { return this.open[Math.random() * this.open.length | 0]; }
  path(ax, ay, az, bx, by, bz) {
    const s = this.nearest(ax, ay, az), e = this.nearest(bx, by, bz); if (!s || !e) return null; if (s === e) return [e];
    const run = ++this.run, { g, f, from, seen, done, nodes } = this, heap = [s.id];
    const H = a => Math.hypot(a.x - e.x, a.y - e.y, a.z - e.z); g[s.id] = 0; f[s.id] = H(s); seen[s.id] = run; from[s.id] = -1;
    const push = id => { let i = heap.push(id) - 1; while (i) { const p = (i - 1) >> 1; if (f[heap[p]] <= f[id]) break; heap[i] = heap[p]; i = p; } heap[i] = id; };
    const pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && f[heap[c + 1]] < f[heap[c]]) c++; if (f[heap[c]] >= f[l]) break; heap[i] = heap[c]; i = c; } heap[i] = l; } return r; };
    let found = false, it = 0;
    while (heap.length && it++ < 30000) {
      const c = pop(); if (done[c] === run) continue; done[c] = run; if (c === e.id) { found = true; break; }
      const a = nodes[c];
      for (const k of a.l) {
        if (done[k] === run) continue; const b = nodes[k], ng = g[c] + Math.hypot(a.x - b.x, a.z - b.z) + Math.abs(a.y - b.y) + b.w * NC;
        if (seen[k] !== run || ng < g[k]) { seen[k] = run; g[k] = ng; f[k] = ng + H(b) * 1.15; from[k] = c; push(k); }
      }
    }
    if (!found) return null;
    const out = []; for (let c = e.id; c !== -1; c = from[c]) out.push(nodes[c]); out.reverse(); return out;
  }
  // Ikki tugun orasida to'g'ri yurish mumkinmi
  straight(ax, ay, az, b) {
    const d = Math.hypot(b.x - ax, b.z - az), n = Math.ceil(d / 0.3); let y = ay;
    for (let i = 1; i <= n; i++) { const t = i / n, a = this._at(Math.floor((ax + (b.x - ax) * t + this.half) / NC), Math.floor((az + (b.z - az) * t + this.half) / NC), y); if (!a) return false; y = a.y; }
    return Math.abs(y - b.y) < 0.5;
  }
}
