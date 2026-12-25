// Ovozlar: fayl yo'q, hammasi hisoblab chiqariladi
let ctx, master, bufs = {}, vol = 0.7;
const SR = 32000;

function make(sec, fn) { const n = SR * sec | 0, b = ctx.createBuffer(1, n, SR), d = b.getChannelData(0), st = {}; let mx = 0; for (let i = 0; i < n; i++) { d[i] = fn(i / SR, i, st); mx = Math.max(mx, Math.abs(d[i])); } for (let i = 0; i < n; i++) d[i] = Math.tanh(d[i] / mx * 1.5) / 0.905 * Math.min(1, (n - i) / 400); return b; }
const rnd = () => Math.random() * 2 - 1;
function shot({ body, crack, tail, f, len, lp }) {
  return make(len, (t, i, s) => {
    const w = rnd(); s.a = (s.a || 0) + (w - (s.a || 0)) * lp; s.b = (s.b || 0) + (s.a - (s.b || 0)) * 0.12; s.c = (s.c || 0) + (w - (s.c || 0)) * 0.035;
    const ph = 6.283 * f * (t + 0.028 * (1 - Math.exp(-t * 34))); return w * crack * Math.exp(-t * 190) + s.a * body * Math.exp(-t * 30) + Math.sin(ph) * 1.1 * Math.exp(-t * 21) + s.b * tail * 2.4 * Math.exp(-t * 7) + s.c * tail * 3.2 * Math.exp(-t * 3.6) * Math.min(1, t * 14);
  });
}
export const audio = {
  init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ctx = new AC({ latencyHint: 'interactive' }); const c = ctx.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 5; master = ctx.createGain(); master.gain.value = vol; master.connect(c); c.connect(ctx.destination);
    const click = (seq, len) => make(len, (t, i, s) => { let o = 0; for (const [a, f, g, k] of seq) if (t >= a) { const u = t - a; o += (rnd() * 0.6 + Math.sin(u * f * 6.283) * 0.6) * g * Math.exp(-u * k); } s.a = (s.a || 0) + (o - (s.a || 0)) * 0.55; return s.a; });
    bufs = {
      rifle: shot({ body: 1.5, crack: 1.3, tail: 0.5, f: 78, len: 0.75, lp: 0.5 }), rifleH: shot({ body: 1.7, crack: 1.1, tail: 0.65, f: 62, len: 0.85, lp: 0.38 }), quiet: shot({ body: 0.9, crack: 0.3, tail: 0.16, f: 120, len: 0.3, lp: 0.26 }), smg: shot({ body: 1.2, crack: 1, tail: 0.28, f: 118, len: 0.42, lp: 0.55 }), sniper: shot({ body: 2, crack: 1.6, tail: 1.3, f: 46, len: 1.5, lp: 0.34 }), shotgun: shot({ body: 2.1, crack: 0.9, tail: 0.85, f: 52, len: 1, lp: 0.28 }), pistol: shot({ body: 0.7, crack: 0.35, tail: 0.14, f: 170, len: 0.25, lp: 0.3 }), deagle: shot({ body: 1.8, crack: 1.4, tail: 0.6, f: 70, len: 0.8, lp: 0.42 }),
      boom: make(2.2, (t, i, s) => { const w = rnd(); s.a = (s.a || 0) + (w - (s.a || 0)) * (0.02 + 0.3 * Math.exp(-t * 9)); return s.a * 3 * Math.exp(-t * 2.6) + Math.sin(6.283 * 40 * (t + 0.05 * (1 - Math.exp(-t * 12)))) * 1.3 * Math.exp(-t * 6) + w * Math.exp(-t * 60); }),
      step: make(0.13, (t, i, s) => { s.a = (s.a || 0) + (rnd() - (s.a || 0)) * 0.13; return s.a * Math.exp(-t * 42) * Math.min(1, t * 300) + Math.sin(t * 6.283 * 72) * 0.1 * Math.exp(-t * 50); }),
      stepW: make(0.15, (t, i, s) => { s.a = (s.a || 0) + (rnd() - (s.a || 0)) * 0.1; return s.a * Math.exp(-t * 36) + Math.sin(t * 6.283 * 135) * 0.16 * Math.exp(-t * 38); }), stepM: make(0.18, (t, i, s) => { s.a = (s.a || 0) + (rnd() - (s.a || 0)) * 0.2; return s.a * Math.exp(-t * 40) + (Math.sin(t * 6.283 * 410) + Math.sin(t * 6.283 * 655)) * 0.06 * Math.exp(-t * 24); }),
      land: make(0.22, (t, i, s) => { s.a = (s.a || 0) + (rnd() - (s.a || 0)) * 0.1; return s.a * Math.exp(-t * 24) + Math.sin(t * 6.283 * 60) * 0.3 * Math.exp(-t * 28); }),
      magOut: click([[0, 1900, 0.7, 90], [0.035, 900, 0.8, 60]], 0.18), magIn: click([[0, 700, 0.7, 60], [0.05, 1600, 1, 80]], 0.2), bolt: click([[0, 1500, 0.8, 70], [0.09, 2200, 1, 80], [0.095, 800, 0.8, 55]], 0.28), dry: click([[0, 2600, 0.7, 140]], 0.06), draw: click([[0, 500, 0.4, 40], [0.07, 1300, 0.5, 70]], 0.2), shell: click([[0, 900, 0.8, 60], [0.05, 1700, 0.5, 90]], 0.14),
      hit: make(0.07, t => (Math.sin(t * 6.283 * 1050) + rnd() * 0.3) * Math.exp(-t * 60)), head: make(0.28, t => (Math.sin(t * 6.283 * 2350) + 0.6 * Math.sin(t * 6.283 * 3710) + rnd() * 0.25 * Math.exp(-t * 80)) * Math.exp(-t * 20)), kill: make(0.32, t => (Math.sin(t * 6.283 * (t < 0.08 ? 660 : 990))) * Math.exp(-(t % 0.08) * 8 - t * 7)), hurt: make(0.14, (t, i, s) => { s.a = (s.a || 0) + (rnd() - (s.a || 0)) * 0.12; return s.a * Math.exp(-t * 32) + Math.sin(t * 6.283 * 95) * 0.3 * Math.exp(-t * 35); }),
      imp: make(0.1, (t, i, s) => { s.a = (s.a || 0) + (rnd() - (s.a || 0)) * 0.4; return s.a * Math.exp(-t * 60); }), ping: make(0.35, t => Math.sin(6.283 * (2300 * t - 1500 * t * t)) * Math.exp(-t * 14)), knife: make(0.22, (t, i, s) => { s.a = (s.a || 0) + (rnd() - (s.a || 0)) * (0.1 + t * 1.6); return s.a * Math.sin(Math.min(1, t / 0.2) * 3.14); }), bounce: click([[0, 1250, 0.7, 60]], 0.1), scope: click([[0, 1100, 0.35, 70]], 0.08), ui: make(0.05, t => Math.sin(t * 6.283 * 900) * Math.exp(-t * 90)), win: make(1.3, t => [523, 659, 784, 1046].reduce((a, f, i) => a + (t > i * 0.13 ? Math.sin((t - i * 0.13) * 6.283 * f) * Math.exp(-(t - i * 0.13) * 4) : 0), 0)), lose: make(1.2, t => [440, 370, 311].reduce((a, f, i) => a + (t > i * 0.2 ? Math.sin((t - i * 0.2) * 6.283 * f) * Math.exp(-(t - i * 0.2) * 4) : 0), 0)),
    };
  },
  volume(v) { vol = v; if (master) master.gain.value = v; },
  listen(p, f) { if (!ctx) return; const l = ctx.listener, t = ctx.currentTime; if (l.positionX) { l.positionX.setValueAtTime(p.x, t); l.positionY.setValueAtTime(p.y, t); l.positionZ.setValueAtTime(p.z, t); l.forwardX.setValueAtTime(f.x, t); l.forwardY.setValueAtTime(f.y, t); l.forwardZ.setValueAtTime(f.z, t); l.upX.setValueAtTime(0, t); l.upY.setValueAtTime(1, t); l.upZ.setValueAtTime(0, t); } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, 0, 1, 0); } this.p = { x: p.x, y: p.y, z: p.z }; },
  play(name, gain = 1, at = null, rate = 1, delay = 0) {
    if (!ctx || !bufs[name] || document.hidden) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = bufs[name]; s.playbackRate.value = rate * (0.97 + Math.random() * 0.06); g.gain.value = gain; s.connect(g); let out = g;
    if (at) { const d = this.p ? Math.hypot(at.x - this.p.x, at.y - this.p.y, at.z - this.p.z) : 0; if (d > 110) return; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(900, 16000 * Math.exp(-d / 26)); const p = ctx.createPanner(); p.panningModel = this.hrtf ? 'HRTF' : 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = 4; p.rolloffFactor = 1.1; if (p.positionX) { p.positionX.value = at.x; p.positionY.value = at.y; p.positionZ.value = at.z; } else p.setPosition(at.x, at.y, at.z); g.connect(f); f.connect(p); out = p; delay += d / 340; }
    out.connect(master); s.start(ctx.currentTime + delay);
  },
};
