// O'yin mantiqi: o'yinchilar, otish, botlar, raund, tarmoq sinxroni
import * as THREE from '../vendor/three.min.js';
import { MOVE, newBody, moveBody, eyeHeight } from './physics.js';
import { GUNS, IDS, PRIMARY, PISTOLS, recoilStep, gunGroup } from './weapons.js';
import { Human } from './humans.js';
import { audio } from './audio.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), U = 0.0254, D2R = Math.PI / 180, clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), R = Math.random;
const NAMES = ['Jasur', 'Bobur', 'Temur', 'Sardor', 'Ulugʻbek', 'Shoxrux', 'Alisher', 'Doston', 'Otabek', 'Sherzod', 'Rustam', 'Nodir', 'Farrux', 'Aziz', 'Botir', 'Elyor', 'Islom', 'Jahongir', 'Mirzo', 'Zafar'];
export const DIFF = [{ react: 0.62, err: 4.2, turn: 5, head: 0.08, see: 38 }, { react: 0.44, err: 2.7, turn: 7, head: 0.16, see: 52 }, { react: 0.2, err: 1.05, turn: 13, head: 0.42, see: 80 }];
const num = (v, a, b, d = 0) => Number.isFinite(v) ? clamp(v, a, b) : d;
export const cleanName = s => String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 14) || 'Oʻyinchi';

const dirOf = (yaw, pitch, o = V()) => { const c = Math.cos(pitch); return o.set(-Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c); };

export class Game {
  constructor({ world, fx, view, scene, camera, q, ui, set }) { Object.assign(this, { world, fx, view, scene, camera, q, ui, set }); this.col = world.col; this.nav = world.nav; this.ents = new Map(); this.nades = []; this.running = false; this.net = null; this.inp = { f: 0, s: 0, jump: false, duck: false, walk: false, fire: false, mx: 0, my: 0 }; this.cam = { yaw: 0, pitch: 0, shake: 0, fov: 74 }; this.t = 0; }
  get host() { return !this.net || this.net.host; }
  get online() { return !!this.net; }
  enemy(a, b) { return a !== b && (this.cfg.mode === 'ffa' || a.team !== b.team); }

  // ---------- Boshlash / tugatish ----------
  start(cfg, net, name, wel) {
    this.stop(); this.cfg = { mode: 'tdm', size: 10, limit: 50, time: 600, diff: 1, sky: 'day', ...cfg }; this.net = net; this.running = true; this.over = false; this.time = this.cfg.time; this.score = [0, 0]; this.snapT = 0; this.seq = this.rs = 0; this.stats = { shots: 0, hits: 0 }; this.nextId = 100; this.world.setTime(this.cfg.sky); this.bans = 0;
    const id = wel ? wel.id : 1, me = this.me = this.addEnt({ id, name, team: wel ? wel.team : 0, local: true }); me.loadout = { 1: PRIMARY.includes(this.set.prim) ? this.set.prim : 'ak47', 2: PISTOLS.includes(this.set.sec) ? this.set.sec : 'usp', 3: 'knife', 4: 'he' };
    if (wel) { this.score = wel.score; this.time = wel.time; for (const e of wel.ents) if (e[0] !== id) this.addEnt({ id: e[0], name: cleanName(e[1]), team: e[2] ? 1 : 0, kills: e[3], deaths: e[4], bot: !!e[5], remote: true }); }
    else { this.fill(); this.spawn(me); }
    this.view.arms.setTeam(this.skin(me)); this.ui.feedClear?.();
  }
  stop() { this.running = false; for (const e of this.ents.values()) { e.human.dispose(); } this.ents.clear(); for (const n of this.nades) n.m.removeFromParent(); this.nades = []; this.me = null; if (this.net) { this.net.on = {}; this.net.close(); this.net = null; } }
  skin(e) { return this.cfg.mode === 'ffa' ? (e === this.me ? 0 : 1) : e.team; }
  addEnt(o) {
    const e = { kills: 0, deaths: 0, hp: 100, armor: 100, alive: false, x: 0, y: -50, z: 0, vx: 0, vz: 0, yaw: 0, pitch: 0, duck: 0, ground: true, gun: 'ak47', body: newBody(0, 0, 0), next: 0, n: 0, rx: 0, ry: 0, rel: 0, relT: 0, buf: [], stepD: 0, prot: 0, last: 0, bolt: 0, ammo: {}, ...o };
    e.human = new Human(this.skin2(e), this.q); this.scene.add(e.human.root); e.human.root.visible = false; this.ents.set(e.id, e); if (e.bot && this.host) { e.loadout = { 1: PRIMARY[R() * PRIMARY.length | 0], 2: PISTOLS[R() * 2 | 0], 3: 'knife', 4: 'he' }; e.ai = { goal: null, path: null, i: 0, tgt: null, react: 0, think: 0, ex: 0, ey: 0, str: 1, strT: 0, stuck: 0, lx: 0, lz: 0, nade: 1, seenT: -9, burst: 0, pause: 0 }; } return e;
  }
  skin2(e) { return this.cfg.mode === 'ffa' ? (e.local ? 0 : 1) : e.team; }
  drop(id) { const e = this.ents.get(id); if (!e) return; e.human.dispose(); this.ents.delete(id); for (const o of this.ents.values()) if (o.ai?.tgt === e) o.ai.tgt = null; }
  fill() { // botlar bo'sh joylarni to'ldiradi
    const c = [0, 0], hum = [0, 0]; for (const e of this.ents.values()) { c[e.team]++; if (!e.bot) hum[e.team]++; } const half = Math.ceil(this.cfg.size / 2);
    for (const t of [0, 1]) { while (c[t] > half) { const b = [...this.ents.values()].find(e => e.bot && e.team === t); if (!b) break; this.drop(b.id); this.net?.send({ k: 'out', i: b.id }); c[t]--; } while (c[t] < half) { const used = new Set([...this.ents.values()].map(e => e.name)), n = NAMES.filter(x => !used.has(x)), b = this.addEnt({ id: this.nextId++, name: n[R() * n.length | 0] || 'Bot', team: t, bot: true }); this.net?.send({ k: 'in', e: this.pack(b) }); this.spawn(b); c[t]++; } }
  }
  pack(e) { return [e.id, e.name, e.team, e.kills, e.deaths, e.bot ? 1 : 0]; }

  spawnPoint(e) { let best = null, bs = -1e9; for (let i = 0; i < 26; i++) { const n = this.nav.random(); if (n.y > 0.5) continue; let s = R() * 6, near = 1e9; for (const o of this.ents.values()) { if (!o.alive || o === e) continue; const d = Math.hypot(o.x - n.x, o.z - n.z); if (this.enemy(e, o)) { near = Math.min(near, d); if (d < 34 && this.col.clear(o.x, o.y + 1.6, o.z, n.x, n.y + 1.4, n.z)) s -= 40; } else if (this.cfg.mode !== 'ffa') s -= Math.abs(d - 9) * 0.25; } s += Math.min(near, 38); if (s > bs) { bs = s; best = n; } } return best || this.nav.random(); }
  spawn(e) { const n = this.spawnPoint(e), yaw = Math.atan2(n.x, n.z); e.hp = 100; e.armor = 100; e.prot = this.t + 1.6; this.place(e, n.x, n.y, n.z, yaw); this.net?.send({ k: 'sp', i: e.id, p: [n.x, n.y, n.z, yaw] }); }
  place(e, x, y, z, yaw) {
    e.alive = true; e.hp = 100; e.armor = 100; e.dead = 0; Object.assign(e.body, newBody(x, y + 0.01, z)); Object.assign(e, { x, y, z, yaw, pitch: 0, vx: 0, vz: 0, buf: [], duck: 0, rx: 0, ry: 0, n: 0, reloadEnd: 0, rel: 0 }); e.human.root.position.set(x, y, z); e.human.root.visible = !e.local;
    if (e.local) for (const s of [1, 2]) if (e['want' + s]) e.loadout[s] = e['want' + s];
    if (e.loadout) { e.ammo = {}; for (const s of [1, 2]) { const g = GUNS[e.loadout[s]]; e.ammo[s] = [g.mag, g.res]; } e.ammo[4] = [1, 0]; e.slot = 0; e.prev = 2; this.switchTo(e, 1); e.next = this.t + 0.5; }
    if (e.ai) { e.ai.path = null; e.ai.tgt = null; e.ai.nade = 1; } if (e.local) { this.cam.yaw = yaw; this.cam.pitch = 0; this.killer = null; this.ui.spawned?.(); }
  }
  gunId(e) { return e.loadout ? e.loadout[e.slot] : e.gun; }
  switchTo(e, s) {
    if (!e.alive || e.slot === s || !e.loadout?.[s] || (s === 4 && !(e.ammo[4]?.[0] > 0))) return; if (e.slot) e.prev = e.slot; e.slot = s; e.gun = e.loadout[s]; e.reloadEnd = 0; e.rel = 0; e.n = 0; e.zoom = 0; e.next = Math.max(e.next, this.t + (s === 3 ? 0.25 : 0.42)); e.human.setGun(e.gun); if (e.local) { this.view.set(e.gun); audio.play('draw', 0.4); }
  }
  setLoadout(prim, sec) { const e = this.me; if (!e) return; if (prim) { this.set.prim = prim; e.want1 = prim; } if (sec) { this.set.sec = sec; e.want2 = sec; } if (e.alive) for (const s of [1, 2]) { const w = e['want' + s]; if (w && w !== e.loadout[s]) { const g = GUNS[w]; e.loadout[s] = w; e.ammo[s] = [g.mag, g.res]; e.slot = 0; this.switchTo(e, s); } } }
  reload(e) { const g = GUNS[e.gun], a = e.ammo[e.slot]; if (!e.alive || g.melee || g.nade || !a || a[0] >= g.mag || a[1] <= 0 || e.reloadEnd) return; e.zoom = 0; e.relLen = g.shell ? g.reload * Math.min(g.mag - a[0], a[1]) + 0.5 : g.reload; e.reloadStart = this.t; e.reloadEnd = this.t + e.relLen; e.n = 0; const p = e.local ? null : e, v = e.local ? 0.6 : 0.4; if (g.shell) for (let i = 0; i < Math.min(g.mag - a[0], a[1]); i++) audio.play('shell', v, p, 1, 0.3 + i * g.reload); else { audio.play('magOut', v, p, 1, g.reload * 0.18); audio.play('magIn', v, p, 1, g.reload * 0.62); audio.play('bolt', v, p, 1, g.reload * 0.85); } }

  // ---------- Otish ----------
  spread(e, g) { const sp = Math.hypot(e.vx, e.vz) / (g.speed * U), mv = clamp((sp - 0.34) / 0.61, 0, 1); let s = g.stand * (e.duck > 0.7 ? 0.72 : 1) + g.move * mv + (e.ground ? 0 : g.jump) + (e.inacc || 0); if (g.scope && e.zoom) s = s - g.stand + 0.03; return s; }
  tryFire(e, yaw, pitch, pressed) {
    const g = GUNS[e.gun]; if (!e.alive || this.over || this.t < e.next || (!g.auto && !pressed)) return false; const a = e.ammo[e.slot];
    if (g.nade) { if (!a[0]) return false; a[0]--; e.next = this.t + 0.9; const d = dirOf(yaw, pitch + 0.13), o = this.eye(e), v = d.clone().multiplyScalar(750 * U * 0.92); v.x += e.vx; v.z += e.vz; this.throwNade(e, o, v); this.net?.send({ k: 'gr', i: e.id, o: o.toArray(), v: v.toArray() }); e.human.fire(); if (e.local) { this.view.fire(); audio.play('knife', 0.5); } e.swap = this.t + 0.5; return true; }
    if (g.melee) { e.next = this.t + 60 / g.rpm; const o = this.eye(e), d = dirOf(yaw, pitch); if (e.local) this.view.fire(); e.human.fire(); audio.play('knife', 0.6, e.local ? null : e); const h = this.trace(e, o, d, 1.75); if (h.ent) this.report(e, h.ent, 'knife', h.part, h.t, d, h.p); else if (h.w) { this.fx.impact(h.p, V(h.w.nx, h.w.ny, h.w.nz), h.w.mat); audio.play('imp', 0.7, h.p); } this.net?.send({ k: 'f', i: e.id, g: IDS.indexOf(e.gun), h: [] }); return true; }
    if (e.reloadEnd) { if (g.shell && a[0] > 0 && pressed) { e.reloadEnd = 0; e.rel = 0; } else return false; } if (a[0] <= 0) { if (pressed && e.local) audio.play('dry', 0.5); this.reload(e); e.next = this.t + 0.2; return false; }
    a[0]--; const iv = 60 / g.rpm; e.next = (this.t - e.next < 0.02 && g.auto ? e.next : this.t) + iv; const o = this.eye(e), sp = this.spread(e, g), n = g.pellets || 1, ends = []; let hits = 0;
    for (let i = 0; i < n; i++) { const r = Math.sqrt(R()) * (sp + (g.cone || 0)) * D2R * 0.5, th = R() * 6.283, d = dirOf(yaw + e.rx * D2R + Math.cos(th) * r, pitch + e.ry * D2R + Math.sin(th) * r), h = this.trace(e, o, d, 160); ends.push(h); if (h.ent) { hits++; this.report(e, h.ent, e.gun, h.part, h.t, d, h.p); } }
    this.shotFx(e, e.gun, ends.map(h => ({ p: h.p, w: h.w, ent: h.ent }))); this.net?.send({ k: 'f', i: e.id, g: IDS.indexOf(e.gun), h: ends.map(h => [+h.p.x.toFixed(2), +h.p.y.toFixed(2), +h.p.z.toFixed(2), h.w ? h.w.nx + 1 + (h.w.ny + 1) * 3 + (h.w.nz + 1) * 9 : -1, h.w ? h.w.mat : '']) });
    const k = recoilStep(e.gun, e.n++); e.rx += k[0]; e.ry += k[1]; e.inacc = Math.min(3, (e.inacc || 0) + g.inc); e.shotT = this.t; if (e.local) { this.view.fire(g.kick > 1.5 ? 1.7 : g.kick > 0.55 ? 1.1 : 0.85); this.cam.shake = Math.min(0.02, this.cam.shake + 0.0018 * g.kick); this.stats.shots++; if (hits) this.stats.hits++; if (g.bolt && g.scope && e.zoom) { e.rez = e.zoom; e.zoom = 0; } } return true;
  }
  eye(e, o = V()) { return o.set(e.x, e.y + (e.body && !e.remote ? eyeHeight(e.body) : MOVE.eye + (MOVE.eyeD - MOVE.eye) * e.duck), e.z); }
  trace(me, o, d, max) {
    const w = this.col.ray(o.x, o.y, o.z, d.x, d.y, d.z, max); let t = w ? w.t : max, ent = null, part = '';
    for (const e of this.ents.values()) {
      if (e === me || !e.alive || !this.enemy(me, e)) continue; const dx = e.x - o.x, dz = e.z - o.z, pr = dx * d.x + dz * d.z + (e.y + 1 - o.y) * d.y; if (pr < -1 || pr > t + 1) continue; const u = e.duck, fx = -Math.sin(e.yaw), fz = -Math.cos(e.yaw), lean = 0.03 + u * 0.13;
      const hs = sphere(o, d, e.x + fx * lean, e.y + 1.67 - u * 0.4, e.z + fz * lean, 0.135); if (hs > 0 && hs < t) { t = hs; ent = e; part = 'h'; }
      const bs = cyl(o, d, e.x + fx * lean * 0.5, e.z + fz * lean * 0.5, e.y + 0.86 - u * 0.36, e.y + 1.5 - u * 0.4, 0.235); if (bs > 0 && bs < t) { t = bs; ent = e; part = o.y + d.y * bs - e.y < 1.1 - u * 0.4 ? 's' : 'b'; }
      const ls = cyl(o, d, e.x, e.z, e.y, e.y + 0.86 - u * 0.36, 0.19 + u * 0.08); if (ls > 0 && ls < t) { t = ls; ent = e; part = 'l'; }
    } return { t, ent, part, w: ent ? null : w, p: V(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t) };
  }
  report(a, v, gun, part, dist, d, p) { this.fx.body(p, d); if (a.local) { this.ui.hit(part === 'h'); audio.play(part === 'h' ? 'head' : 'hit', part === 'h' ? 0.55 : 0.4); } if (this.host) this.damage(v, a, gun, part, dist); else if (a.local) this.net.send({ k: 'h', v: v.id, g: IDS.indexOf(gun), p: part, d: +dist.toFixed(1) }); }
  damage(v, a, gun, part, dist, raw) {
    if (!v.alive || this.over || this.t < v.prot) return; const g = GUNS[gun]; let d = raw ?? g.dmg * Math.pow(g.fall ?? 1, dist / 12.7) * (part === 'h' ? (g.melee ? 2 : 4) : part === 's' ? 1.25 : part === 'l' ? 0.75 : 1);
    if (v.armor > 0 && part !== 'l') { const r = d * g.arm || d * 0.6; v.armor = Math.max(0, v.armor - (d - r) * 0.5); d = r; } d = Math.max(1, Math.round(d)); v.hp -= d; v.hurtT = this.t; v.lastHit = a; if (v.ai && a) { v.ai.alert = { x: a.x, y: a.y, z: a.z, t: this.t }; }
    const kill = v.hp <= 0; if (v.local) this.hurt(d, a); else this.net?.send({ k: 'd', d, h: Math.max(0, v.hp), a: v.armor | 0, f: a ? [a.x, a.z] : null }, v.net); if (kill) this.kill(v, a, gun, part === 'h');
  }
  hurt(d, a) { audio.play('hurt', 0.8); this.cam.shake = Math.min(0.05, this.cam.shake + d * 0.0006); this.ui.hurt(d, a ? wrap(Math.atan2(-(a.x - this.me.x), -(a.z - this.me.z)) - this.cam.yaw) : null); this.me.body.slow = Math.min(this.me.body.slow, 0.62); }
  kill(v, a, gun, head) { // faqat host
    if (!v.alive) return; v.respawn = this.t + 3.2; if (a && a !== v) { a.kills++; if (this.cfg.mode === 'tdm') this.score[a.team]++; } this.net?.send({ k: 'k', v: v.id, a: a ? a.id : 0, g: IDS.indexOf(gun), h: head ? 1 : 0, s: this.score }); this.onKill(v, a, gun, head, true);
    const top = this.cfg.mode === 'tdm' ? Math.max(...this.score) : Math.max(...[...this.ents.values()].map(e => e.kills)); if (top >= this.cfg.limit) this.end();
  }
  onKill(v, a, gun, head, counted) {
    v.alive = false; v.hp = 0; v.deaths++; v.dead = this.t; v.zoom = 0; if (!counted && a && a !== v) a.kills++; const toward = a ? Math.cos(wrap(Math.atan2(-(a.x - v.x), -(a.z - v.z)) - v.yaw)) : 1; v.human.fall = toward > 0 ? 1 : -1; v.human.root.visible = true; audio.play('land', 0.7, v); this.ui.feed(a, v, gun, head);
    if (v.local) { this.killer = a; this.ui.died(a, gun); } else if (a?.local) { audio.play('kill', 0.4); this.ui.killed(v, head); } for (const e of this.ents.values()) if (e.ai?.tgt === v) e.ai.tgt = null;
  }
  end() { if (this.over) return; this.over = true; this.net?.send({ k: 'end', s: this.score }); this.ui.ended(); if (this.host) this.restartT = this.t + 12; }
  restart() { this.over = false; this.score = [0, 0]; this.time = this.cfg.time; this.stats = { shots: 0, hits: 0 }; for (const e of this.ents.values()) { e.kills = e.deaths = 0; } this.net?.send({ k: 're' }); for (const e of this.ents.values()) this.spawn(e); this.ui.restarted(); }

  shotFx(e, gun, ends) {
    const g = GUNS[gun], me = e === this.me; if (g.melee) { e.human.fire(); if (!me) audio.play('knife', 0.6, e); return; } const mz = V(); if (me && this.view.hold.parent) { mz.set(this.view.info.muz[0] * 0 + 0.06, -0.07, -0.75).applyQuaternion(this.camera.quaternion).add(this.camera.position); } else { e.human.root.position.set(e.x, e.y, e.z); e.human.root.updateMatrixWorld(true); e.human.muzzle(mz); e.human.fire(); this.fx.flash(mz, gun === 'usp' || g.quiet ? 0.2 : 0.5); }
    audio.play(g.snd, me ? 0.62 : 1, me ? null : e); if (me) { this.fx.lit(mz, 5); const r = V(1, 0, 0).applyQuaternion(this.camera.quaternion); if (gun !== 'nova' && !g.scope) this.fx.shell(V(0.09, -0.07, -0.3).applyQuaternion(this.camera.quaternion).add(this.camera.position), r, { x: e.vx, z: e.vz }); this.fx.smoke(mz, dirOf(this.cam.yaw, this.cam.pitch)); }
    ends.forEach((h, i) => { if (g.pellets ? i % 3 === 0 : (g.auto ? (e.n || 0) % 2 === 0 || !me : gun !== 'usp') && !g.quiet) this.fx.tracer(mz, h.p, me); if (h.w) { this.fx.impact(h.p, V(h.w.nx, h.w.ny, h.w.nz), h.w.mat); if (i < 2) audio.play(h.w.mat === 'metal' ? 'ping' : 'imp', 0.45, h.p, 1); } });
    if (!me && this.me?.alive && ends[0]) { const o = this.camera.position, d = ends[0].p.clone().sub(mz), l = d.length(); d.divideScalar(l || 1); const t = clamp(o.clone().sub(mz).dot(d), 0, l); if (t > 3 && mz.clone().addScaledVector(d, t).distanceTo(o) < 1.6) audio.play('imp', 0.5, null, 2.4); }
    if (this.host) for (const b of this.ents.values()) if (b.ai && b.alive && this.enemy(b, e) && Math.hypot(b.x - e.x, b.z - e.z) < (gun === 'usp' || g.quiet ? 9 : 34) && R() < 0.35) b.ai.alert = { x: e.x + (R() - 0.5) * 5, y: e.y, z: e.z + (R() - 0.5) * 5, t: this.t };
  }
  throwNade(e, o, v) { const m = gunGroup('he', this.q); this.scene.add(m); m.position.copy(o); this.nades.push({ e, x: o.x, y: o.y, z: o.z, vx: v.x, vy: v.y, vz: v.z, t: 1.65, m }); if (e.human && !e.local) e.human.fire(); }
  stepNades(dt) {
    for (let i = this.nades.length - 1; i >= 0; i--) {
      const n = this.nades[i]; n.t -= dt; let left = dt; n.vy -= 0.45 * MOVE.gravity * dt;
      for (let k = 0; k < 3 && left > 1e-4; k++) { const sp = Math.hypot(n.vx, n.vy, n.vz); if (sp < 0.05) break; const h = this.col.ray(n.x, n.y, n.z, n.vx / sp, n.vy / sp, n.vz / sp, sp * left + 0.04); if (h) { const t = Math.max(0, h.t - 0.04) / sp; n.x += n.vx * t; n.y += n.vy * t; n.z += n.vz * t; left -= t; const d = n.vx * h.nx + n.vy * h.ny + n.vz * h.nz; n.vx = (n.vx - 2 * d * h.nx) * 0.45; n.vy = (n.vy - 2 * d * h.ny) * 0.45; n.vz = (n.vz - 2 * d * h.nz) * 0.45; if (sp > 1.2) audio.play('bounce', 0.5, n); if (h.ny > 0 && Math.abs(n.vy) < 0.8) n.vy = 0; } else { n.x += n.vx * left; n.y += n.vy * left; n.z += n.vz * left; left = 0; } }
      if (n.y < 0.03) n.y = 0.03; n.m.position.set(n.x, n.y, n.z); n.m.rotation.x += dt * 9; n.m.rotation.z += dt * 5; if (n.t > 0) continue;
      n.m.removeFromParent(); this.nades.splice(i, 1); const p = V(n.x, n.y + 0.1, n.z); this.fx.boom(p); audio.play('boom', 1.5, p); const cd = this.camera.position.distanceTo(p); this.cam.shake = Math.min(0.09, this.cam.shake + 0.5 / (cd * cd + 5));
      if (this.host) for (const e of this.ents.values()) { if (!e.alive || (e !== n.e && !this.enemy(n.e, e))) continue; const d = Math.hypot(e.x - p.x, e.y + 0.9 - p.y, e.z - p.z); if (d < 8.5 && (this.col.clear(p.x, p.y + 0.2, p.z, e.x, e.y + 1, e.z) || this.col.clear(p.x, p.y + 0.2, p.z, e.x, e.y + 1.55, e.z))) { if (n.e.local && e !== n.e) { this.ui.hit(false); audio.play('hit', 0.4); } this.damage(e, n.e, 'he', 'b', 0, 125 * Math.exp(-(d * d) / 17)); } }
    }
  }

  // ---------- Har kadr ----------
  update(dt) {
    if (!this.running) return; dt = Math.min(dt, 0.1); this.t += dt; const me = this.me; if (!this.over) this.time = Math.max(0, this.time - dt); if (this.host) { if (this.time <= 0 && !this.over) this.end(); if (this.over && this.t > this.restartT) this.restart(); }
    for (const e of this.ents.values()) { this.gunTick(e, dt); if (e.local) this.local(e, dt); else if (e.ai) this.bot(e, dt); else this.interp(e); if (this.host && !e.alive && !this.over && this.t > (e.respawn || 0)) this.spawn(e); this.animate(e, dt); }
    this.stepNades(dt); this.camUpdate(dt); if (this.net) this.netTick(dt);
  }
  gunTick(e, dt) {
    if (!e.loadout || !e.alive) return; const since = this.t - (e.shotT ?? -9), k = since > 0.13 ? Math.exp(-dt * 8.5) : Math.exp(-dt * 1.1); e.rx *= k; e.ry *= k; if (since > 0.32) e.n = Math.max(0, e.n - dt * 34) | 0; e.inacc = (e.inacc || 0) * Math.exp(-dt * (since > 0.12 ? 6 : 1.4));
    if (e.reloadEnd) { e.rel = clamp((this.t - e.reloadStart) / e.relLen, 0, 1); if (this.t >= e.reloadEnd) { const g = GUNS[e.gun], a = e.ammo[e.slot], n = Math.min(g.mag - a[0], a[1]); a[0] += n; if (!e.bot) a[1] -= n; e.reloadEnd = 0; e.rel = 0; } else { const g = GUNS[e.gun], a = e.ammo[e.slot]; if (g.shell && a[1] > 0 && (e.shT = (e.shT || 0) + dt) > g.reload && this.t - e.reloadStart > 0.4 && a[0] < g.mag) { e.shT = 0; a[0]++; if (!e.bot) a[1]--; } } } else e.rel = 0;
    if (e.swap && this.t > e.swap) { e.swap = 0; this.switchTo(e, e.prev === 4 ? 1 : e.prev || 1); } if (e.rez && this.t > e.next - 0.12) { if (e.slot === 1 && !e.reloadEnd) e.zoom = e.rez; e.rez = 0; }
  }
  local(e, dt) {
    const I = this.inp, C = this.cam, g = GUNS[e.gun]; if (!e.alive) { this.wasFire = I.fire; I.mx = I.my = 0; return; } const f = this.over ? 0 : I.f, s = this.over ? 0 : I.s, cy = Math.cos(C.yaw), sy = Math.sin(C.yaw);
    let l = Math.hypot(f, s); const an = l > 1 ? 1 / l : 1; let jump = I.jump || I.wheel; if (jump && !I.wheel && I.jumpHeld && !this.set.bhop) jump = false; if (e.body.ground && jump) { I.jumpHeld = true; } if (!I.jump) I.jumpHeld = false;
    moveBody(this.col, e.body, { fx: (-sy * f + cy * s) * an, fz: (-cy * f - sy * s) * an, speed: (e.zoom && g.scoped ? g.scoped : g.speed) * U, jump: jump && !this.over, duck: I.duck, walk: I.walk }, dt); if (I.wheel) I.wheel = Math.max(0, I.wheel - dt);
    const b = e.body; b.x = clamp(b.x, -47, 47); b.z = clamp(b.z, -47, 47); e.x = b.x; e.y = b.y; e.z = b.z; e.vx = b.vx; e.vz = b.vz; e.ground = b.ground; e.duck = b.duck; e.yaw = C.yaw; e.pitch = C.pitch; if (b.landed > 5) audio.play('land', 0.5); this.landed = b.landed;
    const pressed = I.fire && !this.wasFire; if (I.fire || I.tap) this.tryFire(e, C.yaw, C.pitch, pressed || I.tap); I.tap = false; this.wasFire = I.fire;
  }
  interp(e) {
    const B = e.buf, t = performance.now() - 110; if (!B.length || !e.alive) return; while (B.length > 2 && B[1].t < t) B.shift(); const a = B[0], b = B[1]; if (!b) { Object.assign(e, { x: a.x, y: a.y, z: a.z, yaw: a.yaw, pitch: a.pitch, duck: a.duck, vx: 0, vz: 0, ground: a.ground }); return; }
    const k = clamp((t - a.t) / Math.max(1, b.t - a.t), 0, 1.25), dt = Math.max(0.02, (b.t - a.t) / 1000), far = Math.hypot(b.x - a.x, b.z - a.z) > 4; e.x = far ? b.x : a.x + (b.x - a.x) * k; e.y = far ? b.y : a.y + (b.y - a.y) * k; e.z = far ? b.z : a.z + (b.z - a.z) * k; e.yaw = a.yaw + wrap(b.yaw - a.yaw) * k; e.pitch = a.pitch + (b.pitch - a.pitch) * k; e.duck = a.duck + (b.duck - a.duck) * Math.min(1, k); e.vx = far || k > 1.2 ? 0 : (b.x - a.x) / dt; e.vz = far || k > 1.2 ? 0 : (b.z - a.z) / dt; e.ground = b.ground;
  }
  animate(e, dt) {
    const h = e.human, sp = Math.hypot(e.vx, e.vz), me = e === this.me; if (e.alive) { h.root.position.set(e.x, e.y, e.z); h.setGun(e.gun); if (e.ground && sp > 3.4 && e.duck < 0.5) { e.stepD += sp * dt; if (e.stepD > 1.85) { e.stepD = 0; const s = this.floor(e); audio.play(s, me ? 0.2 : 0.75, me ? null : e, 0.9 + R() * 0.2); } } }
    if (me && e.alive) return; if (!e.alive) { h.root.visible = e.dead && this.t - e.dead < 9; if (h.root.visible && this.t - e.dead < 1.2) h.update(dt, { vx: 0, vz: 0, yaw: e.yaw, pitch: 0, duck: 0, ground: true, dead: true }); return; }
    const d = Math.hypot(e.x - this.camera.position.x, e.z - this.camera.position.z), skip = d > 40 ? 2 : 1; e.fr = (e.fr || 0) + 1; e.ad = (e.ad || 0) + dt; if (e.fr % skip) return; h.root.visible = true; h.update(e.ad, { vx: e.vx, vz: e.vz, yaw: e.yaw, pitch: e.pitch, duck: e.duck, ground: e.ground, reload: e.rel }); e.ad = 0;
  }
  floor(e) { const h = this.col.ray(e.x, e.y + 0.3, e.z, 0.0001, -1, 0.0001, 0.7); return h?.mat === 'wood' ? 'stepW' : h?.mat === 'metal' ? 'stepM' : 'step'; }
  camUpdate(dt) {
    const c = this.camera, C = this.cam, me = this.me; C.shake *= Math.exp(-dt * 9); const sh = C.shake, base = this.set.fov || 74; let fov = base;
    if (me.alive) { const g = GUNS[me.gun]; if (me.zoom && g.scope) fov = g.scope[me.zoom - 1]; c.position.set(me.x, me.y + eyeHeight(me.body) + me.body.step - Math.min(0.09, (this.land = Math.max(this.land * Math.exp(-dt * 9) || 0, (this.landed || 0) * 0.011))), me.z); c.rotation.set(C.pitch + me.ry * D2R * 0.5 + (R() - 0.5) * sh, C.yaw + me.rx * D2R * 0.5 + (R() - 0.5) * sh, (R() - 0.5) * sh, 'YXZ'); }
    else if (me.dead) { const k = Math.min(1, (this.t - me.dead) * 1.4), yaw = this.killer?.alive ? Math.atan2(-(this.killer.x - me.x), -(this.killer.z - me.z)) : C.yaw; C.yaw += wrap(yaw - C.yaw) * Math.min(1, dt * 3); const b = dirOf(C.yaw, 0), h = this.col.ray(me.x, me.y + 1.6, me.z, -b.x, 0.25, -b.z, 3 * k + 0.2), l = Math.max(0.1, (h ? h.t - 0.25 : 3 * k)); c.position.set(me.x - b.x * l, me.y + 1.5 + l * 0.25, me.z - b.z * l); c.rotation.set(-0.22 * k, C.yaw, 0, 'YXZ'); }
    C.fov += (fov - C.fov) * Math.min(1, dt * 22); if (Math.abs(c.fov - C.fov) > 0.02) { c.fov = C.fov; c.updateProjectionMatrix(); }
  }
  look(dx, dy) { const me = this.me; if (!me?.alive) return; const z = me.zoom ? this.camera.fov / (this.set.fov || 74) : 1, k = 0.022 * D2R * this.set.sens * z; this.cam.yaw = wrap(this.cam.yaw - dx * k); this.cam.pitch = clamp(this.cam.pitch - dy * k * (this.set.invert ? -1 : 1), -1.55, 1.55); this.inp.mx += dx; this.inp.my += dy; }
  scope() { const e = this.me; if (!e?.alive) return; const g = GUNS[e.gun]; if (!g.scope) { if (g.melee) this.tryFire(e, this.cam.yaw, this.cam.pitch, true); return; } if (e.reloadEnd || (this.t < e.next && !e.rez)) return; e.zoom = ((e.zoom || 0) + 1) % 3; audio.play('scope', 0.5); }

  // ---------- Botlar ----------
  bot(e, dt) {
    const A = e.ai, L = DIFF[this.cfg.diff] || DIFF[1], b = e.body; if (!e.alive) return; const eye = this.eye(e, ev); A.think -= dt;
    if (A.think <= 0) { A.think = 0.12 + R() * 0.08; let best = null, bd = L.see; for (const o of this.ents.values()) { if (!o.alive || !this.enemy(e, o)) continue; const d = Math.hypot(o.x - e.x, o.z - e.z); if (d > bd) continue; const an = Math.abs(wrap(Math.atan2(-(o.x - e.x), -(o.z - e.z)) - e.yaw)); if (an > 1.25 && d > 4 && o !== A.tgt && !(o === e.lastHit && this.t - (e.hurtT || -9) < 1.5)) continue; const hy = 1.62 - o.duck * 0.4; if (this.col.clear(eye.x, eye.y, eye.z, o.x, o.y + hy, o.z) || this.col.clear(eye.x, eye.y, eye.z, o.x, o.y + 1.1 - o.duck * 0.3, o.z)) { best = o; bd = d * (o === A.tgt ? 0.7 : 1); } }
      if (best && best !== A.tgt) { A.react = L.react * (0.7 + R() * 0.7); A.head = R() < L.head; A.ex = (R() - 0.5) * L.err * 2.4; A.ey = (R() - 0.5) * L.err * 1.4; } if (!best && A.tgt) { A.alert = { x: A.tgt.x, y: A.tgt.y, z: A.tgt.z, t: this.t }; A.path = null; } A.tgt = best; }
    let fx = 0, fz = 0, walk = false, duck = false, jump = false, ty = e.yaw, tp = 0; const g = GUNS[e.gun], T = A.tgt;
    if (T) {
      const d = Math.hypot(T.x - e.x, T.z - e.z), hy = A.head || g.scope ? 1.6 - T.duck * 0.4 : 1.2 - T.duck * 0.35; A.seenT = this.t; A.react -= dt; const er = Math.exp(-dt * 2.2); A.ex = A.ex * er + (R() - 0.5) * L.err * dt * 7; A.ey = A.ey * er + (R() - 0.5) * L.err * dt * 4; const lead = 0.04; ty = Math.atan2(-(T.x + T.vx * lead - e.x), -(T.z + T.vz * lead - e.z)) + A.ex * D2R - e.rx * D2R * 0.72; tp = Math.atan2(T.y + hy - eye.y, d) + A.ey * D2R - e.ry * D2R * 0.72;
      A.strT -= dt; if (A.strT <= 0) { A.strT = 0.45 + R() * 0.8; A.str = R() < 0.42 ? 0 : R() < 0.5 ? -1 : 1; A.duck = R() < 0.14 && d > 9; } const yy = e.yaw, far = g.fall < 0.9 && d > 13; fx = Math.cos(yy) * A.str; fz = -Math.sin(yy) * A.str; if (far) { fx += -Math.sin(yy); fz += -Math.cos(yy); } else if (d < 4 && !g.pellets) { fx += Math.sin(yy) * 0.7; fz += Math.cos(yy) * 0.7; } duck = A.duck; if (g.scope && A.react < 0.25) { fx = fz = 0; e.zoom = 1; }
      if ((fx || fz) && this.col.hit(e.x + fx * 0.7 - 0.25, e.y + 0.5, e.z + fz * 0.7 - 0.25, e.x + fx * 0.7 + 0.25, e.y + 1.5, e.z + fz * 0.7 + 0.25) > -Infinity) A.str = -A.str;
      if (A.react <= 0) { const off = Math.abs(wrap(ty - e.yaw)) + Math.abs(tp - e.pitch); A.pause -= dt; if (off < 0.05 + 0.25 / Math.max(2, d) && A.pause <= 0) { const nb = d > 24 ? 3 : d > 12 ? 7 : 16; if (this.tryFire(e, e.yaw, e.pitch, true) && ++A.burst >= nb) { A.burst = 0; A.pause = 0.22 + R() * 0.3; if (!g.auto) A.pause *= 0.6; } } }
      if (e.ammo[e.slot][0] === 0 && e.slot === 1 && d < 14) this.switchTo(e, 2);
    } else {
      e.zoom = 0; if (this.t - A.seenT > 1.4) { if (e.slot !== 1) this.switchTo(e, 1); if (e.ammo[1][0] < GUNS[e.loadout[1]].mag * 0.55) this.reload(e); }
      if (A.alert && this.t - A.alert.t > 7) A.alert = null; if (A.alert && !A.alert.used) { A.alert.used = 1; A.path = null; A.goal = A.alert; if (A.nade && R() < 0.3 + this.cfg.diff * 0.12) this.botNade(e, A.alert); }
      if (!A.path) { this.pathBudget = (this.pathBudget ?? 2); if (this.pathT !== this.t) { this.pathT = this.t; this.pathBudget = 2; } if (this.pathBudget-- > 0) { let q = A.goal; if (!q) { const en = [...this.ents.values()].filter(o => o.alive && this.enemy(e, o)), o = en[R() * en.length | 0]; q = o && R() < 0.62 ? { x: o.x + (R() - 0.5) * 18, y: o.y, z: o.z + (R() - 0.5) * 18 } : this.nav.random(); } A.path = this.nav.path(e.x, e.y, e.z, clamp(q.x, -46, 46), q.y, clamp(q.z, -46, 46)) || null; A.i = 0; A.goal = null; if (!A.path) { A.alert = null; } } }
      if (A.path) { const P = A.path; for (let k = Math.min(P.length - 1, A.i + 6); k > A.i; k--) if (Math.abs(P[k].y - e.y) < 0.3 && this.nav.straight(e.x, e.y, e.z, P[k])) { A.i = k; break; } const n = P[A.i], dx = n.x - e.x, dz = n.z - e.z, d = Math.hypot(dx, dz); if (d < 0.32) { if (++A.i >= P.length) { A.path = null; A.wait = this.t + R() * 0.9; } } if (d > 0.01) { fx = dx / d; fz = dz / d; } const la = P[Math.min(P.length - 1, A.i + 5)], ax = la.x - e.x, az = la.z - e.z; if (ax * ax + az * az > 0.6) { ty = Math.atan2(-ax, -az); tp = clamp(Math.atan2(la.y - e.y, Math.hypot(ax, az)), -0.4, 0.4); } if (A.alert && this.t - A.alert.t < 2.5) { ty = Math.atan2(-(A.alert.x - e.x), -(A.alert.z - e.z)); } }
      if (A.wait > this.t) { fx = fz = 0; ty = e.yaw + Math.sin(this.t * 1.7 + e.id) * 0.03; }
      A.stT = (A.stT || 0) + dt; if (A.stT > 0.8) { if (A.path && Math.hypot(e.x - A.lx, e.z - A.lz) < 0.35 && !(A.wait > this.t)) { if (++A.stuck > 1) { A.path = null; A.stuck = 0; const s = R() * 6.28; b.vx = Math.cos(s) * 3; b.vz = Math.sin(s) * 3; } else jump = true; } else A.stuck = 0; A.lx = e.x; A.lz = e.z; A.stT = 0; }
    }
    // botlar bir-birini itaradi
    for (const o of this.ents.values()) if (o !== e && o.alive) { const dx = e.x - o.x, dz = e.z - o.z, d = dx * dx + dz * dz; if (d < 0.5 && d > 1e-4 && Math.abs(o.y - e.y) < 1.5) { const s = Math.sqrt(d); fx += dx / s * 0.6; fz += dz / s * 0.6; } }
    const m = L.turn * dt, dy = wrap(ty - e.yaw); e.yaw = wrap(e.yaw + clamp(dy * Math.min(1, m * 1.4), -m, m)); e.pitch += clamp((tp - e.pitch) * Math.min(1, m * 1.4), -m, m); if (this.over) fx = fz = 0;
    moveBody(this.col, b, { fx, fz, speed: g.speed * U * (T ? 0.8 : 0.92), jump, duck, walk }, dt); b.x = clamp(b.x, -47, 47); b.z = clamp(b.z, -47, 47); e.x = b.x; e.y = b.y; e.z = b.z; e.vx = b.vx; e.vz = b.vz; e.ground = b.ground; e.duck = b.duck;
  }
  botNade(e, q) { const d = Math.hypot(q.x - e.x, q.z - e.z); if (d < 9 || d > 27 || this.t < e.prot) return; e.ai.nade = 0; const G = 0.45 * MOVE.gravity, v = 17.5, s = clamp(d * 0.86 * G / (v * v), 0, 1), a = 0.5 * Math.asin(s) + 0.12, yaw = Math.atan2(-(q.x - e.x), -(q.z - e.z)), dv = dirOf(yaw, a, V()).multiplyScalar(v), o = this.eye(e); if (!this.col.clear(o.x, o.y, o.z, o.x + dv.x * 0.25, o.y + dv.y * 0.25, o.z + dv.z * 0.25)) return; this.throwNade(e, o, dv); this.net?.send({ k: 'gr', i: e.id, o: o.toArray(), v: dv.toArray() }); }

  // ---------- Tarmoq ----------
  pose(e) { return [e.id, +e.x.toFixed(2), +e.y.toFixed(2), +e.z.toFixed(2), +e.yaw.toFixed(3), +e.pitch.toFixed(3), +e.duck.toFixed(1), (e.ground ? 1 : 0) | (e.alive ? 2 : 0) | (e.rel ? 4 : 0), IDS.indexOf(e.gun)]; }
  netTick(dt) { this.snapT += dt; if (this.snapT < 0.05) return; this.snapT = 0; this.seq = (this.seq || 0) + 1; if (this.host) this.net.send({ k: 's', n: this.seq, t: Math.round(this.time), s: this.score, e: [...this.ents.values()].map(e => this.pose(e)) }, 0, true); else if (this.me.alive) this.net.send({ k: 'p', n: this.seq, p: this.pose(this.me) }, 0, true); }
  applyPose(e, p) { const f = num(p[7], 0, 7) | 0; e.buf.push({ t: performance.now(), x: num(p[1], -48, 48), y: num(p[2], -1, 30), z: num(p[3], -48, 48), yaw: num(p[4], -7, 7), pitch: num(p[5], -1.6, 1.6), duck: num(p[6], 0, 1), ground: !!(f & 1) }); if (e.buf.length > 12) e.buf.shift(); const g = IDS[p[8]]; if (g) e.gun = g; e.rel = f & 4 ? ((this.t * 0.45) % 1) : 0; }
  hello(d, cid) { // host: yangi o'yinchi
    if ([...this.ents.values()].some(e => e.net === cid)) return; const hum = [...this.ents.values()].filter(e => !e.bot); if (hum.length >= 10) { this.net.send({ k: 'full' }, cid); this.net.kick(cid); return; } const c = [0, 0]; for (const e of hum) c[e.team]++; const team = c[1] < c[0] ? 1 : 0, id = this.nextId++, e = this.addEnt({ id, name: cleanName(d.n), team, net: cid, remote: true, bank: 0, bankT: 0 });
    this.fill(); this.net.send({ k: 'in', e: this.pack(e) }, 0, false, cid); this.net.send({ k: 'wel', id, team, cfg: this.cfg, score: this.score, time: this.time, over: this.over, ents: [...this.ents.values()].map(x => this.pack(x)), room: this.net.code }, cid); this.ui.note(e.name + ' oʻyinga kirdi'); this.spawn(e); for (const o of this.ents.values()) if (o.alive && o !== e) this.net.send({ k: 'sp', i: o.id, p: [o.x, o.y, o.z, o.yaw] }, cid);
  }
  leave(cid) { const e = [...this.ents.values()].find(x => x.net === cid); if (!e) return; this.ui.note(e.name + ' chiqib ketdi'); this.drop(e.id); this.net?.send({ k: 'out', i: e.id }); this.fill(); }
  onData(d, cid) { try { this.host ? this.hostData(d, cid) : this.clientData(d); } catch (x) { console.warn('tarmoq xabari', x); } }
  hostData(d, cid) {
    if (d.k === 'hi') return this.hello(d, cid); const e = [...this.ents.values()].find(x => x.net === cid); if (!e) return;
    if (d.k === 'p' && Array.isArray(d.p)) { if (d.n <= (e.sq || 0) && d.n > (e.sq || 0) - 400) return; e.sq = d.n; if (e.alive) this.applyPose(e, d.p); }
    else if (d.k === 'f') { const g = IDS[d.g]; if (!g || !e.alive || !Array.isArray(d.h)) return; const m = { k: 'f', i: e.id, g: d.g, h: d.h.slice(0, 9) }; this.net.send(m, 0, false, cid); this.remoteFire(e, m); }
    else if (d.k === 'h') { // urilishni tekshirish: qurol tezligi va masofa
      const v = this.ents.get(d.v), id = IDS[d.g], g = GUNS[id]; if (!v || !g || g.nade || !e.alive || !this.enemy(e, v)) return; const per = 60 / g.rpm / (g.pellets || 1); e.bank = Math.min((g.pellets || 1) * per * 3, (e.bank || 0) + this.t - (e.bankT || 0)); e.bankT = this.t; if (e.bank < per * 0.5) return; e.bank -= per; const dist = Math.hypot(e.x - v.x, e.z - v.z); if (g.melee && dist > 4) return; this.damage(v, e, id, ['h', 'b', 's', 'l'].includes(d.p) ? d.p : 'b', dist);
    } else if (d.k === 'gr' && vec(d.o) && vec(d.v) && e.alive && this.t - (e.grT || -9) > 1.5) { e.grT = this.t; const v = V(...d.v); v.clampLength(0, 26); this.throwNade(e, V(e.x, clamp(d.o[1], e.y, e.y + 2), e.z), v); this.net.send({ k: 'gr', i: e.id, o: d.o, v: v.toArray() }, 0, false, cid); }
    else if (d.k === 'c') { const s = String(d.m ?? '').slice(0, 90); if (s && this.t - (e.chT || -9) > 0.7) { e.chT = this.t; this.ui.chat(e, s); this.net.send({ k: 'c', i: e.id, m: s }, 0, false, cid); } }
  }
  remoteFire(e, d) { e.n = (e.n || 0) + 1; this.shotFx(e, IDS[d.g] || 'ak47', d.h.filter(h => Array.isArray(h) && vec(h)).map(h => ({ p: V(h[0], h[1], h[2]), w: h[3] >= 0 ? { nx: h[3] % 3 - 1, ny: ((h[3] / 3) | 0) % 3 - 1, nz: ((h[3] / 9) | 0) % 3 - 1, mat: String(h[4]) } : null }))); }
  clientData(d) {
    const E = i => this.ents.get(i);
    if (d.k === 's') { if (d.n <= (this.rs || 0)) return; this.rs = d.n; if (!this.over) this.time = d.t; this.score = d.s; for (const p of d.e) { const e = E(p[0]); if (!e) continue; if (!e.alive && (p[7] & 2) && this.t - (e.dead || 0) > 1.2 && this.t > 0.6) this.place(e, p[1], p[2], p[3], p[4]); if (e !== this.me && e.alive) this.applyPose(e, p); } }
    else if (d.k === 'f') { const e = E(d.i); if (e && e !== this.me) this.remoteFire(e, d); } else if (d.k === 'sp') { const e = E(d.i); if (e) this.place(e, ...d.p); }
    else if (d.k === 'd') { const m = this.me; m.hp = d.h; m.armor = d.a; this.hurt(d.d, d.f ? { x: d.f[0], z: d.f[1] } : null); } else if (d.k === 'k') { this.score = d.s; const v = E(d.v); if (v && v.alive) this.onKill(v, E(d.a), IDS[d.g], !!d.h); }
    else if (d.k === 'gr') { const e = E(d.i); if (e && e !== this.me) this.throwNade(e, V(...d.o), V(...d.v)); } else if (d.k === 'in') { if (!E(d.e[0])) this.addEnt({ id: d.e[0], name: cleanName(d.e[1]), team: d.e[2] ? 1 : 0, kills: d.e[3], deaths: d.e[4], bot: !!d.e[5], remote: true }); } else if (d.k === 'out') this.drop(d.i);
    else if (d.k === 'end') { this.score = d.s; if (!this.over) { this.over = true; this.ui.ended(); } } else if (d.k === 're') { this.over = false; this.stats = { shots: 0, hits: 0 }; for (const e of this.ents.values()) e.kills = e.deaths = 0; this.ui.restarted(); } else if (d.k === 'c') { const e = E(d.i); if (e) this.ui.chat(e, String(d.m).slice(0, 90)); }
  }
  say(m) { m = m.trim().slice(0, 90); if (!m || !this.me) return; this.ui.chat(this.me, m); this.net?.send(this.host ? { k: 'c', i: this.me.id, m } : { k: 'c', m }); }
  stats = { shots: 0, hits: 0 };
}
const ev = V(), vec = a => Array.isArray(a) && Number.isFinite(a[0]) && Number.isFinite(a[1]) && Number.isFinite(a[2]);
function sphere(o, d, x, y, z, r) { const a = o.x - x, b = o.y - y, c = o.z - z, h = a * d.x + b * d.y + c * d.z, q = h * h - (a * a + b * b + c * c - r * r); return q < 0 ? -1 : -h - Math.sqrt(q); }
function cyl(o, d, x, z, y0, y1, r) { const a = d.x * d.x + d.z * d.z, ox = o.x - x, oz = o.z - z; if (a > 1e-7) { const b = ox * d.x + oz * d.z, q = b * b - a * (ox * ox + oz * oz - r * r); if (q < 0) return -1; const t = (-b - Math.sqrt(q)) / a, y = o.y + d.y * t; if (t > 0 && y >= y0 && y <= y1) return t; } if (Math.abs(d.y) > 1e-5) { const t = ((d.y < 0 ? y1 : y0) - o.y) / d.y, px = ox + d.x * t, pz = oz + d.z * t; if (t > 0 && px * px + pz * pz < r * r) return t; } return -1; }
