// Internet orqali o'yin: WebRTC (PeerJS). Bir o'yinchi "host", qolganlar unga istalgan tarmoqdan ulanadi.
const PRE = 'samarqand-strike-v1-';
export const CODE = /^[A-Z0-9]{5}$/;
export const newCode = () => { const a = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', r = crypto.getRandomValues(new Uint8Array(5)); return Array.from(r, v => a[v % a.length]).join(''); };
const ERR = { 'peer-unavailable': 'Bunday xona topilmadi', 'unavailable-id': 'busy', network: 'Internet aloqasi yoʻq', 'server-error': 'Ulanish serveri javob bermayapti', 'socket-error': 'Ulanish serveri javob bermayapti', 'browser-incompatible': 'Brauzeringiz onlayn rejimni qoʻllamaydi' };

export class Net {
  constructor() { this.peer = null; this.conns = new Map(); this.host = false; this.on = {}; this.nid = 1; }
  _peer(id) {
    return new Promise((ok, no) => {
      if (!window.Peer) return no(new Error('Onlayn modul yuklanmadi')); const base = window.peerjs?.util?.defaultConfig || {}, cfg = { ...base, iceServers: [...(base.iceServers || []), { urls: 'stun:stun.cloudflare.com:3478' }] };
      const p = this.peer = id ? new Peer(id, { config: cfg, debug: 0 }) : new Peer({ config: cfg, debug: 0 }), t = setTimeout(() => { fail('Ulanish serveri javob bermadi'); }, 12000); let done = false;
      const fail = m => { if (done) return; done = true; clearTimeout(t); p.destroy(); no(new Error(m)); };
      p.on('open', () => { if (done) return; done = true; clearTimeout(t); ok(p); }); p.on('error', e => { fail(ERR[e.type] || 'Ulanishda xato: ' + e.type); this._err?.(e); }); p.on('disconnected', () => { if (!p.destroyed && this.peer === p) setTimeout(() => { if (!p.destroyed && p.disconnected) p.reconnect(); }, 1500); });
    });
  }
  async open(code) {
    this.close(); const p = await this._peer(PRE + code); this.host = true; this.code = code;
    p.on('connection', c => {
      const id = this.nid++, o = { id, c, t: performance.now() }; c.on('open', () => { this.conns.set(id, o); }); c.on('data', d => { o.t = performance.now(); if (this.conns.has(id) && d && typeof d === 'object') this.on.data?.(d, id); });
      const end = () => { if (this.conns.delete(id)) this.on.leave?.(id); }; c.on('close', end); c.on('error', end); o.end = end;
    });
    this._beat = setInterval(() => { const n = performance.now(); for (const o of [...this.conns.values()]) { if (n - o.t > 9000) { o.c.close(); o.end(); } } this.send({ k: 'pi' }); }, 1500);
  }
  async join(code) {
    this.close(); const p = await this._peer(); this.host = false; this.code = code;
    await new Promise((ok, no) => {
      const c = this.c = p.connect(PRE + code, { serialization: 'json', reliable: false }), t = setTimeout(() => { this._err = null; this.close(); no(new Error('Xonaga ulanib boʻlmadi. Tarmoq toʻgʻridan-toʻgʻri aloqani toʻsayotgan boʻlishi mumkin')); }, 13000);
      this._err = e => { clearTimeout(t); this._err = null; this.close(); no(new Error(ERR[e.type] || 'Ulanishda xato')); };
      c.on('open', () => { clearTimeout(t); this._err = null; this.last = performance.now(); this._beat = setInterval(() => { this.send({ k: 'pi' }); if (performance.now() - this.last > 9000) this._lost(); }, 1500); ok(); });
      c.on('data', d => { this.last = performance.now(); if (d && typeof d === 'object') this.on.data?.(d, 0); }); c.on('close', () => this._lost());
    });
  }
  _lost() { if (!this.c) return; const f = this.on.lost; this.close(); f?.(); }
  _tx(c, d, lossy) { const ch = c.dataChannel; if (!c.open || (lossy && ch && ch.bufferedAmount > 60000)) return; try { c.send(d); } catch { /* ulanish yopilmoqda */ } }
  send(d, to, lossy, except) { if (this.host) { if (to) { const o = this.conns.get(to); if (o) this._tx(o.c, d, lossy); } else for (const o of this.conns.values()) if (o.id !== except) this._tx(o.c, d, lossy); } else if (this.c) this._tx(this.c, d, lossy); }
  kick(id) { const o = this.conns.get(id); if (o) setTimeout(() => { o.c.close(); o.end(); }, 400); }
  close() { clearInterval(this._beat); this.c = null; this.conns.clear(); const p = this.peer; this.peer = null; if (p && !p.destroyed) p.destroy(); this.host = false; }
}
