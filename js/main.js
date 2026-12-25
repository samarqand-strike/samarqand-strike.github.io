// Ishga tushirish, boshqaruv (kompyuter + telefon), interfeys va FPS boshqaruvi
import * as THREE from '../vendor/three.min.js';
import { World, HALF, uniforms } from './world.js';
import { Post } from './post.js';
import { FX, ViewModel } from './fx.js';
import { Human } from './humans.js';
import { Game, cleanName } from './game.js';
import { GUNS, PRIMARY, PISTOLS, gunIcons } from './weapons.js';
import { Net, newCode, CODE } from './net.js';
import { audio } from './audio.js';

const $ = id => document.getElementById(id), touch = matchMedia('(pointer:coarse)').matches || new URLSearchParams(location.search).has('touch');
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };

// ---------- Sozlamalar ----------
const DEF = { name: '', sens: touch ? 5 : 2, fov: 74, vol: 70, q: 'auto', maxfps: 'auto', cross: '#38f5c8', invert: false, bhop: false, showfps: true, autofire: true, prim: 'ak47', sec: 'usp', mode: 'tdm', size: 10, diff: 1, sky: 'day', limit: 100 };
let set = { ...DEF }; try { set = { ...DEF, ...JSON.parse(localStorage.getItem('samarqand-strike') || '{}') }; } catch { /* xotira yopiq */ }
if (!set.name) set.name = 'Burgut' + (100 + Math.random() * 900 | 0);
const save = () => { try { localStorage.setItem('samarqand-strike', JSON.stringify(set)); } catch { /* xotira yopiq */ } };

const Q = {
  low: { name: 'low', tex: 128, rich: false, aniso: 1, shadow: 1024, dynShadow: false, sky: 256, leaves: 70, parts: 160, decals: 50, human: 0.6, grass: 0, post: false, px: 1, aa: false },
  medium: { name: 'medium', tex: 256, rich: true, aniso: 4, shadow: 1024, dynShadow: true, sky: 512, leaves: 120, parts: 260, decals: 90, human: 0.75, grass: 900, post: false, px: 1.25, aa: true },
  high: { name: 'high', tex: 1024, rich: true, aniso: 8, shadow: 3072, dynShadow: true, sky: 1024, leaves: 190, parts: 420, decals: 160, human: 1, grass: 2600, post: true, px: 1.5, aa: false },
  ultra: { name: 'ultra', tex: 1024, rich: true, aniso: 16, shadow: 4096, dynShadow: true, sky: 1024, leaves: 260, parts: 600, decals: 260, human: 1, grass: 4500, post: true, px: 2, aa: false },
};
function detect() { // kompyuter/telefon kuchini aniqlash
  let g = ''; try { const c = document.createElement('canvas').getContext('webgl2'), x = c.getExtension('WEBGL_debug_renderer_info'); g = String(c.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : c.RENDERER)); c.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* aniqlanmadi */ }
  if (/swiftshader|llvmpipe|basic render|software/i.test(g)) return 'low'; if (touch) return (navigator.deviceMemory || 4) >= 6 || /apple|adreno.*(7[3-9]|8)\d|mali-g(7[1-9]|[1-9]\d\d)|immortalis|xclipse/i.test(g) ? 'medium' : 'low';
  if (/rtx|rx (6[6-9]|7|9)\d|gtx (1[0-9]|9[78])|apple m\d|radeon pro/i.test(g)) return 'high'; if (/nvidia|geforce|radeon rx|arc/i.test(g)) return 'high'; return 'medium';
}
const qn = new URLSearchParams(location.search).get('q') || (set.q === 'auto' ? detect() : set.q), q = Q[qn] || Q.medium;

// ---------- Render ----------
const canvas = $('c'); let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: q.aa, powerPreference: 'high-performance', stencil: false }); } catch { $('loadS').textContent = 'Brauzeringizda WebGL 2 yoqilmagan. Chrome yoki Edge ning yangi versiyasida oching.'; throw new Error('WebGL yoʻq'); }
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.autoClear = false; renderer.info.autoReset = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(74, 1, 0.06, 900); scene.add(camera);
let world, fx, view, game, hero, composer, icons = {}, scale = 1, W = 1, H = 1, basePx = 1;
function resize() { W = innerWidth; H = innerHeight; camera.aspect = W / H; camera.updateProjectionMatrix(); basePx = Math.min(devicePixelRatio || 1, q.px); applyScale(); }
function applyScale() { const p = basePx * scale; renderer.setPixelRatio(p); renderer.setSize(W, H, false); if (composer) { composer.setSize(W * p, H * p); } }
let fc = 0;
function draw() { renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = ++fc % 2 === 0 || fc < 9 || hz < 90; const vm = game.running && game.me?.alive && !(game.me.zoom && GUNS[game.me.gun].scope); renderer.info.reset(); if (composer) composer.render(world, vm); else { renderer.clear(); renderer.render(scene, camera); if (vm) { renderer.clearDepth(); renderer.render(view.scene, view.cam); } } }

// ---------- Interfeys ----------
let screen = 'load', paused = false, buying = false, board = false, uiT = 0; const last = {};
const txt = (id, v) => { if (last[id] !== v) { last[id] = v; $(id).textContent = v; } };
function show(s) { screen = s; for (const n of ['home', 'online', 'sets', 'help', 'pause', 'buy', 'end']) $(n).hidden = n !== s; $('hud').hidden = !game?.running; document.body.classList.toggle('play', !!game?.running && !s); $('touch').hidden = !(touch && game?.running && !s); if (s) { keys.clear(); clearInp(); if (document.pointerLockElement) document.exitPointerLock(); } }
let toastT; const toast = (m, ms = 3200) => { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); };
const ui = {
  hit(h) { const e = $('hit'); e.className = ''; void e.offsetWidth; e.className = h ? 'on head' : 'on'; },
  hurt(d, a) { const v = $('dmg'); v.style.transition = 'none'; v.style.opacity = Math.min(0.9, 0.25 + d / 90); void v.offsetWidth; v.style.transition = 'opacity .7s'; v.style.opacity = 0; if (a != null) { const s = el('i'); s.style.transform = `rotate(${-a}rad)`; $('dirs').append(s); setTimeout(() => s.remove(), 1100); } if (touch) navigator.vibrate?.(25); },
  feed(a, v, gun, head) { const m = game.me, r = el('div', a === m || v === m ? 'me' : ''), n = e => { const b = el('b', game.cfg.mode === 'ffa' ? (e === m ? 't0' : 't1') : 't' + e.team, e.name); return b; }; if (a && a !== v) r.append(n(a)); if (icons[gun]) { const i = new Image(); i.src = icons[gun]; i.alt = GUNS[gun].name; r.append(i); } if (head) r.append(el('em', '', 'bosh')); r.append(n(v)); $('feed').append(r); while ($('feed').children.length > 5) $('feed').firstChild.remove(); setTimeout(() => r.remove(), 5500); },
  feedClear() { $('feed').textContent = ''; $('chat').textContent = ''; $('msg').textContent = ''; },
  died(a, gun) { $('msg').textContent = ''; if (a) $('msg').append(el('span', '', a === game.me ? 'Oʻzingizni portlatdingiz' : a.name + ' sizni oʻldirdi'), el('small', '', a === game.me ? 'Hozir qaytasiz' : GUNS[gun].name + ' bilan, ' + Math.max(1, Math.ceil(a.hp)) + ' joni qoldi')); clearInp(); },
  killed(v, head) { const k = $('kill'); k.textContent = (head ? 'Boshga aniq: ' : 'Yoʻq qilindi: ') + v.name; k.className = ''; void k.offsetWidth; k.className = 'on'; },
  spawned() { $('msg').textContent = ''; }, note(m) { toast(m); },
  chat(e, m) { const r = el('div'); r.append(el('b', 't' + (game.cfg.mode === 'ffa' ? (e === game.me ? 0 : 1) : e.team), e.name + ': '), document.createTextNode(m)); $('chat').append(r); while ($('chat').children.length > 5) $('chat').firstChild.remove(); setTimeout(() => r.remove(), 9000); },
  ended() { const g = game, m = g.me; let w; if (g.cfg.mode === 'ffa') { const top = [...g.ents.values()].sort((a, b) => b.kills - a.kills)[0]; w = top === m ? 1 : 0; $('endT').textContent = w ? 'Gʻalaba!' : top.name + ' yutdi'; } else { const d = g.score[m.team] - g.score[1 - m.team]; w = d > 0; $('endT').textContent = d > 0 ? 'Gʻalaba!' : d < 0 ? 'Magʻlubiyat' : 'Durang'; } audio.play(w ? 'win' : 'lose', 0.5); const s = g.stats; $('endS').textContent = `${m.kills} oʻldirish, ${m.deaths} oʻlim, aniqlik ${s.shots ? Math.round(s.hits / s.shots * 100) : 0}%`; table($('endB')); show('end'); },
  restarted() { ui.feedClear(); if (screen === 'end') resume(); },
};
function table(box) {
  box.textContent = ''; const g = game, ffa = g.cfg.mode === 'ffa', L = [...g.ents.values()].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths), t = el('table'), h = el('tr'); for (const x of ['Oʻyinchi', 'Oʻldirdi', 'Oʻldi', 'Nisbat']) h.append(el('th', '', x)); t.append(h);
  const row = e => { const r = el('tr', (ffa ? (e === g.me ? 't0' : 't1') : 't' + e.team) + (e === g.me ? ' me' : '')); r.append(el('td', '', e.name + (e.bot ? ' (bot)' : '')), el('td', '', e.kills), el('td', '', e.deaths), el('td', '', (e.kills / Math.max(1, e.deaths)).toFixed(1))); t.append(r); };
  if (ffa) L.forEach(row); else for (const k of [0, 1]) { const r = el('tr', 'cap t' + k), d = el('td', '', (k ? 'Qoplonlar' : 'Burgutlar') + ': ' + g.score[k]); d.colSpan = 4; r.append(d); t.append(r); L.filter(e => e.team === k).forEach(row); } box.append(t);
}
function resume() { if (!game.running) return show('home'); paused = false; buying = false; show(''); lock(); }
function lock() { if (touch || !game.running) return; const p = () => canvas.requestPointerLock({ unadjustedMovement: true }); try { const r = p(); r?.catch?.(e => { if (e.name === 'NotSupportedError') canvas.requestPointerLock(); }); } catch { canvas.requestPointerLock(); } }
async function full() { try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); if (touch) await screenLock(); else await navigator.keyboard?.lock?.(['ControlLeft', 'KeyW', 'KeyS', 'KeyD', 'KeyA', 'KeyR', 'KeyQ', 'KeyB', 'KeyG', 'Tab', 'Space']); } catch { /* to'liq ekran majburiy emas */ } }
const screenLock = () => window.screen.orientation?.lock?.('landscape');

// ---------- O'yinni boshlash ----------
let busy = false, quick = false; const cfgOf = () => ({ mode: set.mode, size: set.size, diff: set.diff, sky: set.sky, limit: set.mode === 'ffa' ? 25 : set.limit });
function begin(net, cfg, wel) { audio.init(); hero.root.visible = false; game.start(cfg, net, cleanName(set.name), wel); $('code').hidden = !net; $('codeV').textContent = net ? (/^PUB/.test(net.code) ? 'Ochiq server ' + (+net.code.slice(3)) : net.code) : ''; $('share').hidden = !net || /^PUB/.test(net.code); drawMap(); resume(); }
function solo() { if (busy) return; full(); begin(null, cfgOf()); }
function wire(net) { net.on.data = (d, id) => game.onData(d, id); net.on.leave = id => game.leave(id); net.on.lost = () => { const wasQuick = quick; leave(); toast('Xona egasi chiqib ketdi', 5000); if (wasQuick) setTimeout(online, 600); }; }
async function hostRoom(code, net = new Net(), cfg = cfgOf()) { await net.open(code); wire(net); begin(net, cfg); }
async function joinRoom(code, net = new Net()) {
  await net.join(code); const w = await new Promise((ok, no) => { let n = 0; const t = setInterval(() => { if (++n > 6) { clearInterval(t); net.close(); no(new Error('Xona javob bermadi')); } else net.send({ k: 'hi', n: cleanName(set.name) }); }, 1200); net.on.data = d => { if (d.k === 'wel') { clearInterval(t); ok(d); } else if (d.k === 'full') { clearInterval(t); net.close(); no(new Error('full')); } }; net.on.lost = () => { clearInterval(t); no(new Error('Aloqa uzildi')); }; net.send({ k: 'hi', n: cleanName(set.name) }); });
  wire(net); begin(net, w.cfg, w); if (w.over) game.over = true;
}
async function run(label, fn) { if (busy) return; busy = true; audio.init(); full(); $('busy').hidden = false; $('busyT').textContent = label; try { await fn(); } catch (e) { toast(e.message === 'full' ? 'Xona toʻla' : e.message === 'busy' ? 'Bu kod band, qayta urinib koʻring' : e.message, 6000); show(game.running ? '' : 'home'); } finally { busy = false; $('busy').hidden = true; } }
const online = () => run('Oʻyinchilar qidirilmoqda', async () => { quick = true; for (let i = 1; i <= 8; i++) { const c = 'PUB' + String(i).padStart(2, '0'); for (let k = 0; k < 2; k++) { try { return await joinRoom(c); } catch (e) { if (e.message === 'full') break; if (e.message === 'Bunday xona topilmadi') { try { return await hostRoom(c, new Net(), { mode: 'tdm', size: 10, diff: 1, sky: 'day', limit: 100 }); } catch (x) { if (x.message !== 'busy') throw x; } } else if (/tarmoq|javob bermadi|uzildi/i.test(e.message) && !/server/i.test(e.message)) break; else throw e; } } } throw new Error('Hozir boʻsh server topilmadi. Xona yarating yoki botlar bilan oʻynang'); });
function leave() { quick = false; game.stop(); hero.root.visible = true; game.cam.fov = 74; show('home'); history.replaceState(null, '', location.pathname); }
const link = () => location.origin + location.pathname + '?xona=' + game.net.code;

// ---------- Klaviatura va sichqoncha (CS2) ----------
const keys = new Set(); let I;
function clearInp() { if (!I) return; Object.assign(I, { f: 0, s: 0, jump: false, duck: false, walk: false, fire: false, tap: false, wheel: 0 }); }
const active = () => game?.running && !screen && !$('say').contains(document.activeElement);
function move() { I.f = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0); I.s = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0); I.jump = keys.has('Space'); I.duck = keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('KeyC'); I.walk = keys.has('ShiftLeft') || keys.has('ShiftRight'); }
function openBuy() { if (!game.running || game.over) return; buying = true; buildBuy(); show('buy'); }
function pause() { if (!game.running) return; paused = true; show('pause'); }
addEventListener('keydown', e => {
  if (document.activeElement?.tagName === 'INPUT') { if (e.code === 'Escape' || (e.code === 'Enter' && document.activeElement === $('sayI'))) { if (e.code === 'Enter') game.say($('sayI').value); $('sayI').value = ''; $('say').hidden = true; document.activeElement.blur(); e.preventDefault(); } return; }
  if (screen === 'buy' && (e.code === 'KeyB' || e.code === 'Escape')) { resume(); return; } if (e.code === 'Tab' && game?.running) { e.preventDefault(); board = true; return; } if (!active()) return; if (['Space', 'ControlLeft', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Tab', 'KeyQ', 'KeyF'].includes(e.code) || e.ctrlKey) e.preventDefault(); if (e.repeat) return; keys.add(e.code); move(); const m = game.me;
  switch (e.code) { case 'KeyR': game.reload(m); break; case 'Digit1': game.switchTo(m, 1); break; case 'Digit2': game.switchTo(m, 2); break; case 'Digit3': game.switchTo(m, 3); break; case 'Digit4': game.switchTo(m, 4); break; case 'KeyQ': if (m.alive) game.switchTo(m, m.prev || 2); break; case 'KeyF': view.insp = view.insp || 0.001; break; case 'KeyB': openBuy(); break; case 'KeyY': case 'KeyU': $('say').hidden = false; keys.clear(); clearInp(); setTimeout(() => $('sayI').focus()); break; case 'Escape': pause(); break; }
});
addEventListener('keyup', e => { if (e.code === 'Tab') board = false; keys.delete(e.code); if (I) move(); });
addEventListener('blur', () => { keys.clear(); clearInp(); board = false; });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && active() && !touch) pause(); });
addEventListener('mousemove', e => { if (document.pointerLockElement && active()) { if (Math.abs(e.movementX) < 700 && Math.abs(e.movementY) < 700) game.look(e.movementX, e.movementY); } });
addEventListener('mousedown', e => { if (!active() || touch) return; if (!document.pointerLockElement) { if (e.target === canvas || e.target === document.body) lock(); return; } if (e.button === 0) I.fire = true; if (e.button === 2) game.scope(); if (e.button >= 1) e.preventDefault(); });
addEventListener('mouseup', e => { if (e.button === 0 && I && !touch) I.fire = false; }); addEventListener('contextmenu', e => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
addEventListener('wheel', e => { if (!active()) return; const m = game.me; if (!m.alive) return; if (e.deltaY > 0) I.wheel = 0.06; else { let s = m.slot; do s = s % 4 + 1; while (s === 4 && !(m.ammo[4]?.[0] > 0)); game.switchTo(m, s); } }, { passive: true });
addEventListener('beforeunload', e => { if (game?.running && !touch) { e.preventDefault(); e.returnValue = ''; } });

// ---------- Telefon ----------
function touchInit() {
  const stick = $('stick'), knob = $('knob'), pad = $('pad'); let sid = null, sx = 0, sy = 0; const looks = new Map(), slow = () => (nearEnemy ? 0.55 : 1);
  const lookMove = (e, o) => { const dx = e.clientX - o.x, dy = e.clientY - o.y; o.x = e.clientX; o.y = e.clientY; const a = 1 + Math.min(1.1, Math.hypot(dx, dy) / 28); game.look(dx * 1.9 * a * slow(), dy * 1.6 * a * slow()); };
  pad.addEventListener('pointerdown', e => { e.preventDefault(); pad.setPointerCapture(e.pointerId); if (e.clientX < W * 0.42 && sid === null) { sid = e.pointerId; sx = Math.max(75, e.clientX); sy = Math.min(H - 70, e.clientY); stick.style.left = sx + 'px'; stick.style.top = sy + 'px'; stick.classList.add('on'); } else looks.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
  pad.addEventListener('pointermove', e => { if (e.pointerId === sid) { let x = (e.clientX - sx) / 52, y = (e.clientY - sy) / 52; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } knob.style.transform = `translate(${x * 40}px,${y * 40}px)`; I.s = Math.abs(x) < 0.14 ? 0 : x; I.f = Math.abs(y) < 0.14 ? 0 : -y; I.walk = false; } else { const o = looks.get(e.pointerId); if (o) lookMove(e, o); } });
  const up = e => { if (e.pointerId === sid) { sid = null; I.f = I.s = 0; knob.style.transform = ''; stick.classList.remove('on'); stick.style.left = stick.style.top = ''; } looks.delete(e.pointerId); }; pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
  const hold = (id, dn, un, drag) => { const b = $(id); let o = null; b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('dn'); o = { x: e.clientX, y: e.clientY }; dn(); }); if (drag) b.addEventListener('pointermove', e => { if (o) lookMove(e, o); }); const u = () => { b.classList.remove('dn'); o = null; un?.(); }; b.addEventListener('pointerup', u); b.addEventListener('pointercancel', u); };
  const fd = () => { I.fire = I.tf = true; I.tap = true; }, fu = () => { I.fire = I.tf = false; }; hold('bFire', fd, fu, true); hold('bFire2', fd, fu, true); hold('bJump', () => { I.jump = true; }, () => { I.jump = false; }); hold('bDuck', () => { I.duck = !I.duck; $('bDuck').classList.toggle('on', I.duck); }); hold('bRel', () => game.reload(game.me)); hold('bAim', () => game.scope()); hold('bSwap', () => { const m = game.me; game.switchTo(m, m.slot === 1 ? 2 : m.slot === 2 ? 3 : 1); }); hold('bNade', () => { const m = game.me; if (m.slot === 4) { I.tap = true; } else game.switchTo(m, 4); }); hold('bBuy', openBuy); hold('bMenu', pause); hold('bTab', () => { board = !board; });
}
let nearEnemy = false, asT = 0;
function assist(dt) { asT += dt; if (asT < 0.05) return; asT = 0; const m = game.me; if (!m?.alive || game.over) { nearEnemy = false; if (!I.tf) I.fire = false; return; } const f = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion), o = camera.position; nearEnemy = false; for (const e of game.ents.values()) { if (!e.alive || !game.enemy(m, e)) continue; const d = Math.hypot(e.x - o.x, e.z - o.z), v = new THREE.Vector3(e.x - o.x, e.y + 1.25 - e.duck * 0.35 - o.y, e.z - o.z).normalize(); if (d < 60 && v.dot(f) > Math.cos(0.035 + 0.55 / Math.max(3, d))) nearEnemy = true; } let hit = false; if (set.autofire && nearEnemy && GUNS[m.gun].slot < 3) { const y = game.cam.yaw, p = game.cam.pitch, h = game.trace(m, o, f, 70); hit = !!h.ent; } if (!I.tf) { I.fire = hit; if (hit && !GUNS[m.gun].auto) I.tap = true; } }

// ---------- HUD ----------
let mapC; const RAD = 200;
function drawMap() { const S = 768, c = mapC = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), k = S / (HALF * 2); g.fillStyle = '#6f6450'; g.fillRect(0, 0, S, S); g.fillStyle = '#87795f'; g.fillRect((HALF - 13) * k, (HALF - 26) * k, 26 * k, 41 * k); g.fillStyle = '#5d584e'; for (const [x, z, w, d] of [[-48, 17.5, 96, 5.5], [-27, -48, 4.4, 65.5], [22.6, -48, 4.4, 65.5]]) g.fillRect((x + HALF) * k, (z + HALF) * k, w * k, d * k); g.fillStyle = '#a99a7d'; for (const o of world.occ) g.fillRect((o[0] + HALF) * k, (o[1] + HALF) * k, (o[2] - o[0]) * k, (o[3] - o[1]) * k); g.fillStyle = '#2a2c29'; for (const b of world.col.b) if (b.y0 < 1.3 && b.y1 > 0.8 && b.x1 - b.x0 < 97) g.fillRect((b.x0 + HALF) * k, (b.z0 + HALF) * k, Math.max(1.4, (b.x1 - b.x0) * k), Math.max(1.4, (b.z1 - b.z0) * k)); }
const rc = $('radar').getContext('2d');
function radar() {
  const m = game.me, S = RAD, g = rc, z = 2.9, k = 768 / 96, yaw = game.cam.yaw; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, S, S); g.save(); g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 1, 0, 7); g.clip(); g.fillStyle = '#23251f'; g.fillRect(0, 0, S, S); g.translate(S / 2, S / 2); g.rotate(yaw); g.scale(z / k, z / k); g.globalAlpha = 0.92; g.drawImage(mapC, -(m.x + HALF) * k, -(m.z + HALF) * k); g.restore(); const c = Math.cos(yaw), s = Math.sin(yaw);
  for (const e of game.ents.values()) { if (e === m || !e.alive) continue; const en = game.enemy(m, e); if (en && !(game.t - (e.shotT ?? -9) < 1.4)) continue; let x = (e.x - m.x) * z, y = (e.z - m.z) * z, X = x * c - y * s, Y = x * s + y * c; const l = Math.hypot(X, Y), M = S / 2 - 9; if (l > M) { X *= M / l; Y *= M / l; } g.fillStyle = en ? '#ff5a3c' : '#5fb4ff'; g.strokeStyle = '#0008'; g.beginPath(); g.arc(S / 2 + X, S / 2 + Y, 6, 0, 7); g.fill(); g.stroke(); }
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(S / 2, S / 2 - 10); g.lineTo(S / 2 + 7, S / 2 + 7); g.lineTo(S / 2, S / 2 + 3); g.lineTo(S / 2 - 7, S / 2 + 7); g.fill();
}
const tags = new Map(), pv = new THREE.Vector3();
function hud(dt) {
  const g = game, m = g.me, G = GUNS[m.gun], a = m.ammo?.[m.slot], zoom = m.alive && m.zoom && G.scope; uiT += dt; const gap = m.alive ? Math.min(60, 4 + g.spread(m, G) * H / g.camera.fov * 0.5 + Math.abs(m.ry) * 1.6) : 4; $('cross').style.setProperty('--g', gap.toFixed(1) + 'px'); $('cross').hidden = !m.alive || !!zoom || !!G.scope; $('scope').hidden = !zoom;
  for (const e of g.ents.values()) { let t = tags.get(e.id); const ok = e !== m && e.alive && !g.enemy(m, e); if (ok) { pv.set(e.x, e.y + 2.05 - e.duck * 0.4, e.z).project(camera); if (pv.z < 1 && Math.abs(pv.x) < 1.05 && Math.abs(pv.y) < 1.05) { if (!t) { t = el('div', '', e.name); $('tags').append(t); tags.set(e.id, t); } t.style.display = ''; t.style.transform = `translate(${((pv.x + 1) / 2 * W).toFixed(1)}px,${((1 - pv.y) / 2 * H).toFixed(1)}px) translate(-50%,-100%)`; continue; } } if (t) t.style.display = 'none'; } for (const [id, t] of tags) if (!g.ents.has(id)) { t.remove(); tags.delete(id); }
  if (uiT < 0.066) return; uiT = 0; radar(); txt('hp', Math.max(0, m.hp)); txt('ar', Math.ceil(m.armor)); $('hpB').style.transform = `scaleX(${Math.max(0, m.hp) / 100})`; $('hpB').classList.toggle('low', m.hp <= 25); txt('mag', G.melee ? '' : a ? a[0] : ''); txt('res', G.melee || G.nade || !a ? '' : '/ ' + a[1]); txt('gun', G.name); if (last.gi !== m.gun) { last.gi = m.gun; $('gunI').src = icons[m.gun] || ''; } $('mag').classList.toggle('low', !!a && !G.nade && a[0] <= (G.mag || 0) * 0.2);
  for (const s of [1, 2, 3, 4]) { const k = 's' + s, on = m.slot === s, id = m.loadout[s], h = s !== 4 || m.ammo[4]?.[0] > 0; const key = id + on + h; if (last[k] !== key) { last[k] = key; const b = $(k); b.className = on ? 'on' : ''; b.style.opacity = h ? '' : 0.3; b.querySelector('img').src = icons[id] || ''; } }
  const ffa = g.cfg.mode === 'ffa', mt = m.team, best = ffa ? Math.max(0, ...[...g.ents.values()].filter(e => e !== m).map(e => e.kills)) : 0; txt('scA', ffa ? m.kills : g.score[mt]); txt('scB', ffa ? best : g.score[1 - mt]); const t = Math.ceil(g.time); txt('tm', `${t / 60 | 0}:${String(t % 60).padStart(2, '0')}`); const pl = [...g.ents.values()].filter(e => !e.bot).length; txt('goal', `${g.cfg.limit} tagacha` + (g.online ? ` · ${pl} kishi onlayn` : ''));
  $('board').hidden = !board; if (board) { bT -= 1; if (bT <= 0) { bT = 6; table($('board')); } } else bT = 0; if (touch) { $('bAim').style.visibility = G.scope ? 'visible' : 'hidden'; txt('nN', m.ammo?.[4]?.[0] ?? 0); } if (!m.alive && !g.over && last.dead !== 1) last.dead = 1;
}
let bT = 0;

// ---------- Menyu ----------
function seg(box, key, opts, cb) { const b = $(box); b.textContent = ''; for (const [v, n] of opts) { const x = el('button', '', n); x.type = 'button'; x.setAttribute('aria-pressed', set[key] === v); x.onclick = () => { set[key] = v; save(); audio.play('ui', 0.3); seg(box, key, opts, cb); cb?.(v); }; b.append(x); } }
function buildBuy() {
  const b = $('buyL'); b.textContent = ''; const sect = (t, L, k, slot) => { b.append(el('h3', '', t)); const w = el('div', 'guns'); for (const id of L) { const g = GUNS[id], c = el('button', 'gun'), i = new Image(); c.type = 'button'; i.src = icons[id]; i.alt = ''; c.setAttribute('aria-pressed', set[k] === id); c.append(i, el('b', '', g.name)); for (const [n, v] of [['Zarar', g.dmg * (g.pellets || 1) / 115], ['Tezlik', g.rpm / 1100], ['Aniqlik', 1 - Math.min(0.92, (g.scope ? 0.05 : g.stand + (g.cone || 0)) / 1.1)]]) { const r = el('span', 'st', n), m = el('i'); m.style.setProperty('--v', Math.min(1, v).toFixed(2)); r.append(m); c.append(r); } c.onclick = () => { set[k] = id; save(); audio.play('magIn', 0.5); if (game.running) { game.setLoadout(k === 'prim' ? id : null, k === 'sec' ? id : null); if (k === 'prim' || touch) return resume(); } heroGun(); buildBuy(); }; w.append(c); } b.append(w); };
  sect('Avtomatlar', PRIMARY.filter(k => GUNS[k].type === 'avto'), 'prim'); sect('Pistolet-pulemyotlar va pulemyotlar', PRIMARY.filter(k => /pulemyot/.test(GUNS[k].type)), 'prim'); sect('Snayper va pompali', PRIMARY.filter(k => /snayper|pompali/.test(GUNS[k].type)), 'prim'); sect('Toʻpponchalar', PISTOLS, 'sec');
}
const heroGun = () => hero.setGun(set.prim);
function menuInit() {
  $('name').value = set.name; $('name').onchange = () => { set.name = cleanName($('name').value); $('name').value = set.name; save(); };
  seg('oMode', 'mode', [['tdm', 'Jamoaviy jang'], ['ffa', 'Har kim oʻziga']]); seg('oSize', 'size', [[2, '1 ga 1'], [6, '3 ga 3'], [10, '5 ga 5'], [16, '8 ga 8']]); seg('oDiff', 'diff', [[0, 'Oson'], [1, 'Oʻrta'], [2, 'Qiyin']]); seg('oSky', 'sky', [['day', 'Kunduz'], ['dusk', 'Shom']], v => world.setTime(v)); seg('oLim', 'limit', [[50, '50'], [100, '100'], [200, '200']]);
  $('bOnline').onclick = online; $('bSolo').onclick = solo; $('bRoom').onclick = () => show('online'); $('bCreate').onclick = () => run('Xona yaratilmoqda', () => hostRoom(newCode())); const jn = () => { const c = $('codeI').value.trim().toUpperCase(); if (!CODE.test(c)) return toast('Kod 5 ta belgidan iborat'); run('Xonaga ulanilmoqda', () => joinRoom(c)); }; $('bJoin').onclick = jn; $('codeI').addEventListener('keydown', e => { if (e.key === 'Enter') jn(); });
  $('bGuns').onclick = () => { buildBuy(); show('buy'); }; $('bSets').onclick = $('pSets').onclick = () => { sets(); show('sets'); }; $('bHelp').onclick = () => show('help'); for (const b of document.querySelectorAll('[data-back]')) b.onclick = () => game.running ? (b.dataset.back === 'resume' ? resume() : show('pause')) : show('home'); $('pGo').onclick = resume; $('pBuy').onclick = openBuy; $('pOut').onclick = $('eOut').onclick = leave; $('eStay').onclick = resume;
  $('share').onclick = async () => { const u = link(); try { if (touch && navigator.share) await navigator.share({ title: 'Samarqand Strike', text: 'Oʻyinga kir, kod: ' + game.net.code, url: u }); else { await navigator.clipboard.writeText(u); toast('Havola nusxalandi. Doʻstingizga yuboring'); } } catch { toast(u, 9000); } };
  for (const s of [1, 2, 3, 4]) $('s' + s).addEventListener('pointerdown', e => { if (touch && game.running) { e.preventDefault(); game.switchTo(game.me, s); } });
}
function sets() {
  const b = $('setL'); b.textContent = ''; const row = (n, c, note) => { const l = el('label', 'row'); l.append(el('span', '', n), c); if (note) l.append(el('small', '', note)); b.append(l); }, rng = (k, a, z, s, f) => { const w = el('div', 'rng'), i = el('input'), o = el('output', '', set[k]); Object.assign(i, { type: 'range', min: a, max: z, step: s }); i.value = set[k]; i.oninput = () => { set[k] = +i.value; o.textContent = set[k]; save(); f?.(); }; w.append(i, o); return w; }, chk = k => { const i = el('input'); i.type = 'checkbox'; i.checked = set[k]; i.onchange = () => { set[k] = i.checked; save(); }; return i; }, sel = (k, L, f) => { const s = el('select'); for (const [v, n] of L) { const o = el('option', '', n); o.value = v; s.append(o); } s.value = set[k]; s.onchange = () => { set[k] = s.value; save(); f?.(); }; return s; };
  row('Sichqoncha sezgirligi', rng('sens', 0.2, 12, 0.05), touch ? 'Barmoq bilan qarash tezligi' : 'CS2 dagi raqam bilan bir xil ishlaydi'); row('Koʻrish burchagi', rng('fov', 60, 90, 1), 'CS2 dagi standart: 74'); row('Ovoz', rng('vol', 0, 100, 5, () => audio.volume(set.vol / 100)));
  row('Grafika', sel('q', [['auto', 'Avtomatik (' + ({ low: 'past', medium: 'oʻrta', high: 'yuqori', ultra: 'ultra' })[detect()] + ')'], ['low', 'Past, eng koʻp FPS'], ['medium', 'Oʻrta'], ['high', 'Yuqori'], ['ultra', 'Ultra']], () => { if (game.running) toast('Grafika oʻyindan chiqib, sahifa yangilanganda oʻzgaradi', 5000); else location.reload(); }));
  row('FPS uchun aniqlikni moslash', sel('maxfps', [['auto', 'Avtomatik'], ['off', 'Oʻchiq']], () => { scale = 1; useless = lowF = 0; if (composer) composer.lite = false; applyScale(); }), 'Kuchsiz qurilmada tasvir aniqligi pasayib, FPS koʻtariladi'); const c = el('input'); c.type = 'color'; c.value = set.cross; c.oninput = () => { set.cross = c.value; save(); $('cross').style.color = set.cross; }; row('Nishon rangi', c); row('FPS ni koʻrsatish', chk('showfps')); if (touch) row('Avtomatik oʻq otish', chk('autofire'), 'Nishon raqibga tushganda oʻzi otadi'); else row('Probelni bosib turib sakrash', chk('bhop')); row('Vertikal qarashni teskari qilish', chk('invert'));
}

// ---------- Asosiy sikl ----------
let pt = 0, fT = 0, fN = 0, hz = 60, good = 0, mt = 0, lowF = 0, useless = 0; const gaps = [];
function frame(t) { requestAnimationFrame(frame); tick(t); }
function tick(t) {
  const raw = (t - pt) / 1000; pt = t; if (raw <= 0 || document.hidden) return; const dt = Math.min(raw, 0.1); fT += raw; fN++; if (gaps.length < 90) { gaps.push(raw); if (gaps.length === 90) hz = Math.max(60, Math.min(360, 1 / [...gaps].sort((a, b) => a - b)[45])); }
  if (fT >= 0.5) { const f = fN / fT; if (set.showfps) txt('fps', `${Math.round(f)} FPS`); else txt('fps', ''); if (set.maxfps === 'auto' && fT < 1.5 && gaps.length >= 90 && document.hasFocus()) { if (lowF && f < lowF * 1.04) useless++; else if (lowF) useless = 0; lowF = 0; if (useless >= 3) { if (scale < 1) { scale = 1; applyScale(); } } else if (f < hz * 0.9 && composer && !composer.lite) { composer.lite = true; good = -6; } else if (f < hz * 0.86 && scale > 0.5) { lowF = f; scale = Math.max(0.5, scale * (f < hz * 0.6 ? 0.82 : 0.92)); good = -6; applyScale(); } else if (f > hz * 0.965 && scale < 1 && ++good > 8) { scale = Math.min(1, scale * 1.06); good = 0; applyScale(); } } fT = fN = 0; }
  const run = game.running && !((paused || buying) && !game.online && screen); if (run) { if (touch) assist(dt); game.update(dt); } if (!game.running) { mt += dt; menuCam(dt); }
  const me = game.me; if (game.running) { const g = GUNS[me.gun]; if (me.alive) { const sp = Math.hypot(me.vx, me.vz) / 6.35; view.update(run ? dt : 0, { mx: I.mx, my: I.my, speed01: Math.min(1, sp), ground: me.ground, reload: me.rel, landed: run ? game.landed || 0 : 0, duck: me.duck, bolt: g.bolt ? 60 / g.rpm * 0.85 : 0.09 }); lightProbe(); } I.mx = I.my = 0; hud(dt); view.place(camera, world, pS, pO); }
  uniforms.uT.value = t / 1000 % 3600; if (run || !game.running) fx.update(dt, H * renderer.getPixelRatio() / (2 * Math.tan(camera.fov * Math.PI / 360))); world.follow(camera.position); camera.updateMatrixWorld(); if (game.running) audio.listen(camera.position, pv.set(0, 0, -1).applyQuaternion(camera.quaternion)); draw();
}
let pS = 1, pO = 1, lp = 0; function lightProbe() { if (++lp % 6) return; const p = camera.position, d = world.dir; pS = world.col.ray(p.x, p.y, p.z, d.x, d.y, d.z, 60) ? 0 : 1; pO = world.col.ray(p.x, p.y, p.z, 0.001, 1, 0.001, 12) ? 0.42 : 1; }
let free = null; function menuCam(dt) { if (free) return free(dt); const n = W / H < 1, a = Math.sin(mt * 0.16) * 0.12; camera.position.set(n ? 0.1 : -0.35 + a, 1.45, n ? 15.4 : 14.0); camera.lookAt(n ? 1 : 0.1 + a * 0.3, n ? 0.9 : 1.75, 0); if (camera.fov !== 50) { camera.fov = 50; camera.updateProjectionMatrix(); } hero.root.position.set(1.05, 0.012, 11.1); hero.update(dt, { vx: 0, vz: 0, yaw: Math.PI + 0.32 + Math.sin(mt * 0.5) * 0.05, pitch: -0.22 + Math.sin(mt * 0.7) * 0.02, duck: 0, ground: true }); }
// Oyna yashiringanda ham host o'yinni davom ettiradi
function ticker() { try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),40)'], { type: 'text/javascript' }))); let l = performance.now(); w.onmessage = () => { const n = performance.now(), d = (n - l) / 1000; l = n; if (document.hidden && game.running && game.online) { clearInp(); game.update(Math.min(d, 0.1)); } }; } catch { /* worker yo'q */ } }

async function boot() {
  const wait = m => { $('loadS').textContent = m; return new Promise(r => setTimeout(r, 30)); };
  await wait('Shahar qurilmoqda'); world = new World(renderer, scene, q); await wait('Osmon va yorugʻlik'); world.setTime(set.sky); await wait('Askarlar va qurollar'); fx = new FX(scene, q); hero = new Human(0, q); scene.add(hero.root); view = new ViewModel(q); game = new Game({ world, fx, view, scene, camera, q, ui, set }); I = game.inp; heroGun(); icons = gunIcons(renderer, world.envMap, q); if (q.post) composer = new Post(renderer, scene, camera, view, q); audio.hrtf = !touch; audio.volume(set.vol / 100); $('cross').style.color = set.cross;
  resize(); addEventListener('resize', resize); if (touch) { document.body.classList.add('touch'); touchInit(); } menuInit(); menuCam(0.016); world.follow(camera.position); await wait('Oxirgi tayyorgarlik'); renderer.compile(scene, camera); renderer.compile(view.scene, view.cam); draw(); $('load').hidden = true; show('home'); ticker(); requestAnimationFrame(t => { pt = t; frame(t + 16); });
  const c = (new URLSearchParams(location.search).get('xona') || '').toUpperCase(); if (CODE.test(c)) { $('codeI').value = c; show('online'); toast('Doʻstingiz xonasi: ' + c + '. Kirish tugmasini bosing', 6000); }
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__tb = { game, world, view, hero, fx, renderer, camera, scene, set, q, solo, hostRoom, joinRoom, online, leave, show, resume, I, frame: draw, tick: d => tick(pt + d), set free(f) { free = f; }, get scale() { return scale; }, get composer() { return composer; }, get hz() { return hz; } };
}
boot().catch(e => { console.error(e); $('loadS').textContent = 'Xatolik: ' + e.message; });
