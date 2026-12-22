import * as THREE from 'three/webgpu';
import { initRenderer, renderer, resize, setQuality } from './core/engine.js';
import { clear, card, mount, el } from './core/ui.js';
import { initAudio, stopLoops, suspend, setMuted, isMuted, sfx } from './core/audio.js';
import { endFrame, setActive, lockChanged, locked, hit, unlock, keys, mouse, press } from './core/input.js';

const hint = el('div', 'hint', 'Click to look around');
const q = new URLSearchParams(location.search), load = mount(el('div', 'load', 'Loading'));
const MODS = { 1: () => import('./v1.js'), 2: () => import('./v2.js'), 3: () => import('./v3.js') };
let game = null, mode = 'boot', which = 0, last = 0, clock = 0, slow = 0, fast = 0, quality = 1, busy = false, manual = false, infoNow = null;

async function show(n) {
  if (busy) return; busy = true; const cover = mount(el('div', 'load', n ? 'Loading' : '')); await new Promise((r) => setTimeout(r, 40));
  try {
    game?.dispose(); game = null; stopLoops(); which = n; clear(); document.getElementById('ui').append(cover);
    const m = n ? await MODS[n]() : await import('./title.js'); infoNow = m.info; game = m.create({ finish, pick: (k) => { initAudio(); show(k); }, sound: { get: () => !isMuted(), toggle: () => { setMuted(!isMuted()); return !isMuted(); } } });
    game.update(0.016, clock); await renderer.compileAsync?.(new THREE.Scene(), new THREE.PerspectiveCamera()).catch(() => {}); game.render(); game.render();
    if (n) { mode = 'intro'; if (q.has('auto')) begin(); else card({ ...m.info, onGo: begin, onBack: () => show(0) }); } else { mode = 'title'; game.start?.(); setActive(true); }
  } catch (e) { console.error(e); cover.textContent = 'This version could not start. ' + e.message; busy = false; return; }
  cover.classList.add('off'); setTimeout(() => cover.remove(), 900); busy = false;
}
function begin() { initAudio(); suspend(false); mode = 'play'; setActive(true); game.start(); }
function pause() { if (mode !== 'play') return; mode = 'pause'; unlock(); setActive(false); suspend(true); card({ title: 'Paused', lines: [], keys: infoNow.keys, button: 'Continue', onGo: () => { suspend(false); mode = 'play'; setActive(true); game.resume?.(); }, onBack: () => { suspend(false); show(0); } }); }
function finish(r) { mode = 'over'; setActive(false); unlock(); card({ title: r.title, lines: r.lines, button: r.won ? 'Play again' : 'Try again', onGo: () => show(which).then(() => {}), onBack: () => show(0) }); }
lockChanged((on) => { if (!on && game?.needsLock && mode === 'play') pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && !manual) pause(); });

function step(dt) { clock += dt; if (mode === 'play' || mode === 'title' || mode === 'over') game.update(dt, clock); if (mode === 'play' && hit('Escape')) pause(); endFrame(); }
function frame(t) {
  requestAnimationFrame(frame); const raw = (t - last) / 1000; last = t; if (!game || busy || manual) return; const free = mode === 'play' && game.needsLock && !locked; if (free !== hint.isConnected) free ? mount(hint) : hint.remove(); step(Math.min(0.05, raw)); game.render();
  // lower the resolution a little if this machine can't keep up
  if (mode === 'play') { if (raw > 0.024) slow++; else slow = Math.max(0, slow - 0.5); if (slow > 90 && quality > 0.6) { quality -= 0.15; slow = 0; setQuality(quality); } }
}
addEventListener('resize', resize);
try {
  await Promise.all([initRenderer(document.getElementById('stage')), document.fonts.load('700 20px B612'), document.fonts.load('400 20px B612'), document.fonts.load('400 20px "B612 Mono"')]);
  load.remove(); await show(+(q.get('v') || 0)); requestAnimationFrame(frame);
} catch (e) { console.error(e); load.textContent = 'Nightside needs a browser with WebGPU or WebGL 2. ' + e.message; }
// hooks for automated play-testing
window.__ns = { get game() { return game; }, get mode() { return mode; }, get clock() { return clock; }, show, keys, mouse, press, manual(v) { manual = v; }, step(n, dt = 1 / 30) { for (let i = 0; i < n; i++) step(dt); game.render(); }, backend: () => renderer.backend.constructor.name };
