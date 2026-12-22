import * as THREE from 'three/webgpu';
import { Figure, CREW } from './figure.js';
import { surface, glow } from './materials.js';
import { mat } from './kit.js';

let visorMat, shellMat;
// A pressure suit. Empty, as far as you know.
export function pressureSuit(stripe = '#a23b1e') {
  const f = new Figure({ ...CREW, girth: 1.42, height: 1.74 }, { suit: '#c9c3b2', skin: '#b9b3a2', hair: '#c9c3b2', boot: '#77746a', band: stripe, hairStyle: 'none' }, { step: 0.016 });
  visorMat ??= new THREE.MeshPhysicalNodeMaterial({ color: 0x060606, roughness: 0.12, metalness: 0.3, clearcoat: 1 }); shellMat ??= surface({ color: 0xc9c3b2, rough: 0.5, grime: 0.6 });
  const h = new THREE.Mesh(new THREE.SphereGeometry(0.158, 40, 28), shellMat), v = new THREE.Mesh(new THREE.SphereGeometry(0.15, 40, 28, 0, Math.PI * 2, 0, 1.12), visorMat), pack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.6, 0.2, 2, 2, 2), shellMat), neck = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.022, 12, 32), shellMat);
  h.position.y = v.position.y = 0.11; v.rotation.x = Math.PI / 2 + 0.08; v.position.z = 0.022; neck.rotation.x = Math.PI / 2; neck.position.y = -0.035; pack.position.set(0, 0.03, -0.21);
  f.b.head.add(h, v, neck); f.b.chest.add(pack); for (const m of [h, v, pack, neck]) { m.castShadow = true; m.receiveShadow = true; } return f;
}
export function plant(kit, x, y, z, s = 1, lean = [0, 0], r = Math.random) {
  const n = 7 + Math.floor(r() * 5);
  for (let i = 0; i < n; i++) {
    const a = i / n * 6.283 + r(), len = (0.16 + r() * 0.2) * s, g = new THREE.PlaneGeometry(0.055 * s, len, 2, 6), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const t = p.getY(k) / len + 0.5, w = Math.sin(Math.min(1, t * 1.02) * Math.PI) * 0.9 + 0.12; p.setXYZ(k, p.getX(k) * w, t * len * (1 - t * 0.22), t * t * len * 0.75 + Math.abs(p.getX(k)) * 0.5); }
    g.computeVertexNormals(); kit.add(g, 'leaf', mat(x + lean[0] * 0.04, y, z + lean[1] * 0.04, lean[1] * 0.4, a, -lean[0] * 0.4));
  }
}
export function crate(kit, x, y, z, w, h, d, name = 'ochre', ry = 0) {
  kit.box(w, h, d, name, x, y + h / 2, z, 0.025, 0, ry); kit.box(w * 1.01, 0.035, d * 1.01, 'frame', x, y + h * 0.72, z, 0.01, 0, ry); const c = Math.cos(ry), s = Math.sin(ry);
  kit.box(0.09, 0.07, 0.03, 'steel', x + s * d * 0.51, y + h * 0.7, z + c * d * 0.51, 0.008, 0, ry); kit.box(w * 0.36, h * 0.22, 0.006, 'paper', x + s * d * 0.505 - c * w * 0.2, y + h * 0.36, z + c * d * 0.505 + s * w * 0.2, 0, 0, ry);
}
export function sign(text, sub, w = 0.9, h = 0.26) {
  const c = document.createElement('canvas'); c.width = 768; c.height = Math.round(768 * h / w); const x = c.getContext('2d'); x.fillStyle = '#15140f'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#e4dcc6'; x.font = `700 ${c.height * 0.52}px B612`; x.textBaseline = 'middle'; x.fillText(text, 34, c.height * 0.53); if (sub) { x.font = `400 ${c.height * 0.3}px B612`; x.textAlign = 'right'; x.fillText(sub, c.width - 34, c.height * 0.55); }
  x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 220; i++) { x.globalAlpha = Math.random() * 0.4; x.fillRect(Math.random() * c.width, Math.random() * c.height, Math.random() * 16, 1.4); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardNodeMaterial({ map: t, roughness: 0.7, transparent: true }));
}
export function handprints(n = 3) {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.filter = 'blur(2.4px)'; x.lineCap = 'round';
  for (let i = 0; i < n; i++) { x.save(); x.translate(130 + i * 128, 230 + (i % 2) * 70); x.rotate((i - 1) * 0.16); x.scale(i === 1 ? -1 : 1, 1); x.strokeStyle = 'rgba(214,205,186,.62)'; x.fillStyle = 'rgba(214,205,186,.5)'; x.beginPath(); x.ellipse(0, 20, 25, 33, 0, 0, 7); x.fill(); [[-24, 0.42, 96], [-9, 0.12, 124], [8, -0.06, 128], [23, -0.24, 104]].forEach(([fx, a, l]) => { x.lineWidth = 12; x.beginPath(); x.moveTo(fx, -6); x.lineTo(fx - Math.sin(a) * l, -6 - Math.cos(a) * l); x.stroke(); }); x.lineWidth = 13; x.beginPath(); x.moveTo(22, 26); x.lineTo(58, -4); x.stroke(); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.72), new THREE.MeshStandardNodeMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.9, side: THREE.DoubleSide })); m.renderOrder = 6; return m;
}
export { glow };
