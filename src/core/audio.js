// Every sound is made in the browser. No music: only the station, your breath, and whatever else is aboard.
// House rule: nothing arrives suddenly loud. Attacks are softened and a limiter sits on the output.
let ctx, master, wet, dry, noiseBuf, brownBuf, muted = false;
const loops = new Set();

export function initAudio() {
  if (ctx) { ctx.resume(); return; }
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -16; lim.ratio.value = 8; lim.attack.value = 0.004; lim.release.value = 0.3;
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9; master.connect(lim).connect(ctx.destination);
  dry = ctx.createGain(); dry.connect(master);
  const conv = ctx.createConvolver(); conv.buffer = metalRoom(2.6); wet = ctx.createGain(); wet.gain.value = 0.5; wet.connect(conv).connect(master);
  noiseBuf = buf(4, () => Math.random() * 2 - 1); let b = 0; brownBuf = buf(6, () => (b = (b + (Math.random() * 2 - 1) * 0.02) / 1.02) * 3.4);
}
export const audioReady = () => !!ctx;
export function setMuted(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.05); }
export const isMuted = () => muted;
export function duck(level, secs = 1) { if (ctx && !muted) master.gain.setTargetAtTime(0.9 * level, ctx.currentTime, secs / 3); }
export function suspend(on) { if (ctx) on ? ctx.suspend() : ctx.resume(); }

function buf(secs, f) { const b = ctx.createBuffer(1, secs * ctx.sampleRate, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = f(i); return b; }
function metalRoom(secs) {
  const n = secs * ctx.sampleRate, b = ctx.createBuffer(2, n, ctx.sampleRate), modes = [83, 131, 197, 263, 347, 431, 587];
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const t = i / ctx.sampleRate; lp += ((Math.random() * 2 - 1) - lp) * (0.5 * Math.exp(-t * 1.6) + 0.04); let m = 0; for (const f of modes) m += Math.sin(6.283 * f * (1 + c * 0.004) * t + f) * Math.exp(-t * 3.2) * 0.012; d[i] = (lp * 0.5 + m) * Math.exp(-t * 2.4); } }
  return b;
}
export function listen(pos, fwd) {
  if (!ctx) return; const l = ctx.listener, t = ctx.currentTime;
  if (l.positionX) { l.positionX.setTargetAtTime(pos.x, t, 0.02); l.positionY.setTargetAtTime(pos.y, t, 0.02); l.positionZ.setTargetAtTime(pos.z, t, 0.02); l.forwardX.setTargetAtTime(fwd.x, t, 0.02); l.forwardY.setTargetAtTime(fwd.y, t, 0.02); l.forwardZ.setTargetAtTime(fwd.z, t, 0.02); l.upY.value = 1; l.upX.value = l.upZ.value = 0; }
}
function out(pos, gain = 1, send = 0.4, ref = 2, roll = 1.1) {
  const g = ctx.createGain(); g.gain.value = gain; let node = g;
  if (pos) { const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = roll; p.positionX.value = pos.x; p.positionY.value = pos.y ?? 1; p.positionZ.value = pos.z; g.connect(p); node = p; g.panner = p; }
  node.connect(dry); const s = ctx.createGain(); s.gain.value = send; node.connect(s).connect(wet); return g;
}
const filt = (type, f, q = 1) => { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; };
function env(g, t, a, peak, d) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function burst(dest, t, { f = 800, q = 1, type = 'bandpass', a = 0.004, d = 0.1, g = 0.5, src = 'white', rate = 1 }) {
  const s = ctx.createBufferSource(); s.buffer = src === 'brown' ? brownBuf : noiseBuf; s.playbackRate.value = rate; const F = filt(type, f, q), G = ctx.createGain(); env(G, t, a, g, d); s.connect(F).connect(G).connect(dest); s.start(t, Math.random() * 3); s.stop(t + a + d + 0.05);
}
function ping(dest, t, { f = 300, a = 0.003, d = 0.5, g = 0.2, type = 'sine', to = null }) {
  const o = ctx.createOscillator(), G = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + a + d); env(G, t, a, g, d); o.connect(G).connect(dest); o.start(t); o.stop(t + a + d + 0.05);
}

export const sfx = {
  step(kind = 'player', pos = null) {
    if (!ctx) return; const t = ctx.currentTime;
    if (kind === 'player') { const o = out(pos, 0.34, 0.25); burst(o, t, { f: 190 + Math.random() * 60, q: 1.2, d: 0.07, g: 0.8, src: 'brown' }); burst(o, t + 0.012, { f: 1500 + Math.random() * 500, q: 0.8, d: 0.035, g: 0.09 }); }
    else { // bare, slow, with a drag after the weight lands
      const o = out(pos, 1.0, 0.75, 2.6, 0.9); burst(o, t, { f: 95, q: 1.4, a: 0.02, d: 0.22, g: 1.5, src: 'brown' }); ping(o, t, { f: 61, to: 44, a: 0.015, d: 0.24, g: 0.3 }); burst(o, t + 0.16, { f: 620 + Math.random() * 260, q: 2.2, a: 0.14, d: 0.34, g: 0.12 });
    }
  },
  tick(pos, soft = 1) { // cooling metal
    if (!ctx) return; const t = ctx.currentTime, o = out(pos, 0.26 * soft, 1.1, 3), f = 420 + Math.random() * 1500; ping(o, t, { f, d: 0.16 + Math.random() * 0.3, g: 0.26 }); ping(o, t, { f: f * 2.71, d: 0.09, g: 0.1 }); burst(o, t, { f: f * 1.4, q: 5, d: 0.04, g: 0.3 });
  },
  groan(pos) {
    if (!ctx) return; const t = ctx.currentTime, o = out(pos, 0.3, 1.4, 5), d = 3 + Math.random() * 2, osc = ctx.createOscillator(), G = ctx.createGain(), F = filt('bandpass', 240, 4); osc.type = 'sawtooth'; const f = 44 + Math.random() * 22;
    osc.frequency.setValueAtTime(f, t); osc.frequency.linearRampToValueAtTime(f * (0.8 + Math.random() * 0.5), t + d); F.frequency.setValueAtTime(180, t); F.frequency.linearRampToValueAtTime(420, t + d * 0.6); F.frequency.linearRampToValueAtTime(150, t + d); G.gain.setValueAtTime(0.0001, t); G.gain.linearRampToValueAtTime(0.5, t + d * 0.45); G.gain.linearRampToValueAtTime(0.0001, t + d); osc.connect(F).connect(G).connect(o); osc.start(t); osc.stop(t + d + 0.1);
  },
  knock(pos, n = 3, gap = 0.62, level = 1) { // from outside the hull, patient
    if (!ctx) return; for (let i = 0; i < n; i++) { const t = ctx.currentTime + i * gap * (1 + (Math.random() - 0.5) * 0.06), o = out(pos, 0.95 * level, 1.0, 4, 0.8); ping(o, t, { f: 92, to: 70, a: 0.008, d: 0.32, g: 0.62 }); ping(o, t, { f: 233, a: 0.006, d: 0.22, g: 0.12 }); burst(o, t, { f: 210, q: 1.1, a: 0.006, d: 0.12, g: 0.95, src: 'brown' }); }
  },
  scrape(pos, d = 1.6, level = 1) { if (!ctx) return; const t = ctx.currentTime, o = out(pos, 0.42 * level, 0.9, 3); burst(o, t, { f: 760 + Math.random() * 500, q: 6, a: d * 0.5, d: d * 0.6, g: 0.45 }); burst(o, t + 0.1, { f: 280, q: 3, a: d * 0.4, d: d * 0.6, g: 0.6, src: 'brown' }); },
  lever(pos, on) { if (!ctx) return; const t = ctx.currentTime, o = out(pos, 0.55, 0.5); burst(o, t, { f: 900, q: 1.6, d: 0.05, g: 0.6 }); ping(o, t + 0.03, { f: on ? 170 : 120, d: 0.14, g: 0.35 }); burst(o, t + 0.09, { f: 2600, q: 2, d: 0.03, g: 0.22 }); },
  strike(pos) { if (!ctx) return; const o = out(pos, 0.3, 0.5, 4); [0, 0.13, 0.31].forEach((dt, i) => { ping(o, ctx.currentTime + dt, { f: 2350 + i * 130, d: 0.09, g: 0.12 }); burst(o, ctx.currentTime + dt, { f: 5200, q: 2, d: 0.03, g: 0.14 }); }); },
  take() { if (!ctx) return; const t = ctx.currentTime, o = out(null, 0.4, 0.2); burst(o, t, { f: 1500, q: 1.2, a: 0.01, d: 0.08, g: 0.35 }); ping(o, t + 0.04, { f: 310, d: 0.12, g: 0.2 }); },
  slot() { if (!ctx) return; const t = ctx.currentTime, o = out(null, 0.5, 0.35); burst(o, t, { f: 420, q: 1.2, d: 0.09, g: 0.8, src: 'brown' }); ping(o, t + 0.07, { f: 148, d: 0.2, g: 0.35 }); ping(o, t + 0.16, { f: 660, a: 0.05, d: 0.35, g: 0.07 }); },
  button() { if (!ctx) return; const t = ctx.currentTime, o = out(null, 0.42, 0.12); burst(o, t, { f: 1900, q: 1.5, d: 0.025, g: 0.4 }); burst(o, t + 0.055, { f: 1200, q: 1.5, d: 0.03, g: 0.28 }); },
  switchCam() { if (!ctx) return; const t = ctx.currentTime, o = out(null, 0.3, 0.1); burst(o, t, { f: 3200, q: 0.5, a: 0.01, d: 0.14, g: 0.22 }); ping(o, t, { f: 118, d: 0.12, g: 0.25 }); },
  bell() { if (!ctx) return; const t = ctx.currentTime, o = out(null, 0.36, 0.9), F = filt('bandpass', 1300, 0.7); F.connect(o); [0, 0.42].forEach((dt, i) => [784, 1568 * 1.005, 2370].forEach((f, k) => ping(F, t + dt, { f: f * (i ? 0.84 : 1), a: 0.012, d: 0.9 - k * 0.2, g: 0.34 / (k + 1) }))); },
  vent() { if (!ctx) return; const t = ctx.currentTime, o = out(null, 0.62, 0.7); burst(o, t, { f: 1400, q: 0.5, a: 0.5, d: 3.2, g: 0.5 }); burst(o, t, { f: 240, q: 0.7, a: 0.35, d: 3.4, g: 1, src: 'brown' }); ping(o, t + 0.05, { f: 74, to: 38, a: 0.1, d: 2.2, g: 0.5 }); },
  board(pos) { if (!ctx) return; for (let i = 0; i < 2; i++) { const t = ctx.currentTime + i * 0.2, o = out(pos, 0.7, 0.5); burst(o, t, { f: 520, q: 1.4, d: 0.07, g: 0.9, src: 'brown' }); ping(o, t, { f: 205 + i * 22, d: 0.13, g: 0.3 }); burst(o, t, { f: 2400, q: 2, d: 0.025, g: 0.2 }); } },
  crack(pos) { if (!ctx) return; const o = out(pos, 0.72, 0.8, 3); for (let i = 0; i < 6; i++) burst(o, ctx.currentTime + i * 0.045 + Math.random() * 0.03, { f: 700 + Math.random() * 900, q: 2.4, a: 0.008, d: 0.07, g: 0.5 }); ping(o, ctx.currentTime + 0.05, { f: 96, to: 60, a: 0.02, d: 0.3, g: 0.4 }); },
  push(pos, level = 1) { if (!ctx) return; const t = ctx.currentTime, o = out(pos, 0.75 * level, 0.7, 3, 0.9); burst(o, t, { f: 120, q: 1.2, a: 0.03, d: 0.3, g: 1.5, src: 'brown' }); burst(o, t + 0.06, { f: 540, q: 4, a: 0.1, d: 0.3, g: 0.22 }); },
  breathOnce(pos, level = 1, deep = 1) { // someone else's
    if (!ctx) return; const t = ctx.currentTime, o = out(pos, 0.62 * level, 0.45, 1.6, 1.2);
    for (const [dt, f, a, d, g] of [[0, 480, 0.75, 0.7, 0.36], [1.55, 300, 0.4, 1.5, 0.52]]) { burst(o, t + dt, { f: f * deep, q: 1.6, a, d, g }); burst(o, t + dt, { f: f * 3.1 * deep, q: 3, a: a * 1.1, d: d * 0.8, g: g * 0.24 }); }
  },
  paper() { if (!ctx) return; const o = out(null, 0.3, 0.05), t = ctx.currentTime; for (let i = 0; i < 3; i++) burst(o, t + i * 0.05, { f: 3800 + i * 300, q: 1.2, a: 0.012, d: 0.05, g: 0.3 }); },
  tele() { if (!ctx) return; const o = out(null, 0.09, 0.1); burst(o, ctx.currentTime, { f: 2400 + Math.random() * 400, q: 4, a: 0.002, d: 0.018, g: 0.7 }); },
  power(on) { if (!ctx) return; const t = ctx.currentTime, o = out(null, 0.4, 0.7); ping(o, t, { f: on ? 48 : 104, to: on ? 100 : 28, a: 0.15, d: on ? 1.3 : 2.6, g: 0.5, type: 'triangle' }); },
};

// Continuous beds: fans, hum, breath. Each returns a handle with .level(v) and .stop().
export function bed({ hum = 0.5, air = 0.5, pitch = 50 } = {}) {
  if (!ctx) return { level() {}, air() {}, stop() {} };
  const g = ctx.createGain(); g.gain.value = 0; g.connect(dry); const s = ctx.createGain(); s.gain.value = 0.15; g.connect(s).connect(wet); const src = [];
  const ha = ctx.createGain(); ha.gain.value = hum * 0.1; ha.connect(g); for (const [m, v] of [[1, 1], [2, 0.5], [3.01, 0.16], [4.98, 0.05]]) { const o = ctx.createOscillator(), a = ctx.createGain(); o.frequency.value = pitch * m; a.gain.value = v; o.connect(a).connect(ha); o.start(); src.push(o); }
  const n = ctx.createBufferSource(); n.buffer = brownBuf; n.loop = true; const F = filt('lowpass', 520, 0.4), A = ctx.createGain(); A.gain.value = air * 0.3; n.connect(F).connect(A).connect(g); n.start(); src.push(n);
  const h = { level(v, secs = 1.5) { g.gain.setTargetAtTime(v, ctx.currentTime, secs / 3); }, air(v, secs = 1.5) { A.gain.setTargetAtTime(v * 0.3, ctx.currentTime, secs / 3); }, stop() { g.gain.setTargetAtTime(0, ctx.currentTime, 0.15); setTimeout(() => { src.forEach((x) => { try { x.stop(); } catch {} }); g.disconnect(); }, 900); loops.delete(h); } };
  loops.add(h); return h;
}
export function ownBreath() { // yours: close, inside the head
  let rate = 0.2, level = 0, t = 0, on = true;
  return { set(r, l) { rate = r; level = l; }, update(dt) { if (!ctx || !on) return; t += dt * rate; if (t > 1) { t = 0; if (level > 0.02) { const o = out(null, 0.5 * level, 0.04), n = ctx.currentTime, d = 1 / rate; burst(o, n, { f: 900, q: 0.9, a: d * 0.22, d: d * 0.16, g: 0.1 }); burst(o, n + d * 0.45, { f: 560, q: 0.8, a: d * 0.12, d: d * 0.36, g: 0.13 }); } } }, stop() { on = false; } };
}
export function stopLoops() { [...loops].forEach((l) => l.stop()); }
