import { renderer } from './engine.js';
export const keys = new Set();
export const mouse = { x: 0, y: 0, nx: 0, ny: 0, dx: 0, dy: 0, down: false, clicked: false };
let pressed = new Set(), wantLock = false, drag = false; export let locked = false;
const onLockChange = new Set(); export const lockChanged = (f) => { onLockChange.add(f); return () => onLockChange.delete(f); };
addEventListener('keydown', (e) => { if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code) && keysActive) e.preventDefault(); if (!e.repeat) pressed.add(e.code); keys.add(e.code); });
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
let keysActive = false; export function setActive(v) { keysActive = v; pressed.clear(); mouse.clicked = false; mouse.dx = mouse.dy = 0; keys.clear(); mouse.down = false; }
addEventListener('mousemove', (e) => {
  mouse.x = e.clientX; mouse.y = e.clientY; mouse.nx = (e.clientX / innerWidth) * 2 - 1; mouse.ny = -(e.clientY / innerHeight) * 2 + 1;
  if (locked || drag) { mouse.dx += Math.max(-120, Math.min(120, e.movementX)); mouse.dy += Math.max(-120, Math.min(120, e.movementY)); }
});
addEventListener('mousedown', (e) => { if (e.target !== renderer?.domElement) return; mouse.down = true; if (wantLock && !locked) { lock(); drag = true; } else mouse.clicked = true; });
addEventListener('mouseup', () => { mouse.down = false; drag = false; });
document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === renderer.domElement; onLockChange.forEach((f) => f(locked)); });
export function lock() { wantLock = true; try { const p = renderer.domElement.requestPointerLock(); p?.catch?.(() => {}); } catch {} }
export function unlock() { wantLock = false; if (document.pointerLockElement) document.exitPointerLock(); }
export const hit = (c) => pressed.has(c);
export function endFrame() { pressed.clear(); mouse.clicked = false; mouse.dx = mouse.dy = 0; }
export const press = (c) => pressed.add(c); // used by the test driver
