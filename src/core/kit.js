import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { surface, glow, glass } from './materials.js';

export const MOD = 1.2; // one wall panel is 1.2 m wide

let shared;
export function stationMaterials() {
  return (shared ??= {
    panel: surface({ color: 0xcfc8b4, rough: 0.62, grime: 0.55, bump: 0.18 }),
    pad: surface({ color: 0x9fa892, rough: 0.86, grime: 0.6, bump: 0.42, scale: 1.6 }),
    ochre: surface({ color: 0xa8762f, rough: 0.6, grime: 0.7, bump: 0.25 }),
    frame: surface({ color: 0x57564f, rough: 0.5, metal: 0.55, grime: 0.6, bump: 0.2 }),
    dark: surface({ color: 0x1d1e1d, rough: 0.7, metal: 0.2, grime: 0.4, bump: 0.3 }),
    floor: surface({ color: 0x4b4b45, rough: 0.55, metal: 0.35, grime: 0.8, bump: 0.2, tread: true, floorDirt: 0.2 }),
    steel: surface({ color: 0x8d8f8c, rough: 0.34, metal: 0.85, grime: 0.5, bump: 0.12 }),
    hull: surface({ color: 0x77756c, rough: 0.75, metal: 0.3, grime: 0.7, side: THREE.DoubleSide }),
    leaf: surface({ color: 0x3f5a2c, rough: 0.6, grime: 0.3, bump: 0.5, side: THREE.DoubleSide }),
    soil: surface({ color: 0x2a2019, rough: 0.95, grime: 0.6, bump: 0.8 }),
    cloth: surface({ color: 0x7d7a6b, rough: 0.95, grime: 0.6, bump: 0.7, scale: 2.2 }),
    paper: surface({ color: 0xd8d1bb, rough: 0.9, grime: 0.35, bump: 0.1 }),
    red: surface({ color: 0x7c1c12, rough: 0.5, grime: 0.5, bump: 0.15 }),
    glass: glass(),
  });
}

const T = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
export const mat = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz));

export class Kit {
  constructor(extra = {}) { this.bins = {}; this.m = { ...stationMaterials(), ...extra }; this.base = new THREE.Matrix4(); this.group = ''; }
  at(m) { this.base = m ?? new THREE.Matrix4(); return this; }
  add(geo, name, m) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.applyMatrix4(m ? T.multiplyMatrices(this.base, m) : this.base);
    (this.bins[this.group + '|' + name] ??= []).push(g); return this;
  }
  box(w, h, d, name, x, y, z, r = 0.015, rx = 0, ry = 0, rz = 0) {
    const rr = Math.min(r, w / 2.01, h / 2.01, d / 2.01);
    return this.add(rr > 0.001 ? new RoundedBoxGeometry(w, h, d, 2, rr) : new THREE.BoxGeometry(w, h, d), name, mat(x, y, z, rx, ry, rz));
  }
  cyl(r1, r2, h, name, x, y, z, rx = 0, ry = 0, rz = 0, seg = 16, open = false) {
    return this.add(new THREE.CylinderGeometry(r1, r2, h, seg, 1, open), name, mat(x, y, z, rx, ry, rz));
  }
  tube(points, r, name, seg = 24) {
    return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), seg, r, 7), name);
  }
  build(parent) {
    const out = {};
    for (const [key, list] of Object.entries(this.bins)) {
      const [group, name] = key.split('|');
      const mesh = new THREE.Mesh(mergeGeometries(list), this.m[name]);
      mesh.castShadow = name !== 'glass' && !this.m[name].isMeshBasicNodeMaterial; mesh.receiveShadow = name !== 'glass';
      if (name === 'glass') mesh.renderOrder = 5;
      mesh.name = key; parent.add(mesh); (out[group] ??= []).push(mesh);
    }
    this.bins = {}; return out;
  }
}

function roundedRect(shape, x, y, w, h, r) {
  shape.moveTo(x + r, y); shape.lineTo(x + w - r, y); shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + h - r); shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  shape.lineTo(x + r, y + h); shape.quadraticCurveTo(x, y + h, x, y + h - r);
  shape.lineTo(x, y + r); shape.quadraticCurveTo(x, y, x + r, y); return shape;
}
function plateWithHole(W, H, hx, hy, hw, hh, hr, depth, bevel = 0.012) {
  const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(W, 0); s.lineTo(W, H); s.lineTo(0, H); s.lineTo(0, 0);
  s.holes.push(roundedRect(new THREE.Path(), hx, hy, hw, hh, hr));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 8 });
}
function ring(w, h, r, t, depth) {
  const s = roundedRect(new THREE.Shape(), -w / 2 - t, -h / 2 - t, w + 2 * t, h + 2 * t, r + t);
  s.holes.push(roundedRect(new THREE.Path(), -w / 2, -h / 2, w, h, r));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 8 });
}

let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
export const reseed = (s) => { seed = s; };

// A wall runs along local +x from 0, faces +z, height h. kinds: per panel 'wall' | 'window' | 'open'
export function wall(kit, M, kinds, h = 2.5, { chamfer = 0.38, skirt = true, lean = true } = {}) {
  const keep = kit.base; kit.at(new THREE.Matrix4().multiplyMatrices(keep, M));
  kinds.forEach((kind, i) => {
    const x = i * MOD, cx = x + MOD / 2, top = h - chamfer;
    if (kind === 'open') return;
    if (kind === 'window') {
      const ww = 0.78, wh = 0.86, wy = 0.92;
      kit.add(plateWithHole(MOD, h, (MOD - ww) / 2, wy, ww, wh, 0.2, 0.05, 0), 'hull', mat(x, 0, -0.2));
      kit.add(plateWithHole(MOD - 0.03, top - 0.03, (MOD - 0.03 - ww) / 2, wy, ww, wh, 0.2, 0.05), 'panel', mat(x + 0.015, 0.015, -0.06));
      kit.add(ring(ww, wh, 0.2, 0.06, 0.13), 'frame', mat(cx, wy + wh / 2, -0.12));
      kit.add(ring(ww - 0.05, wh - 0.05, 0.18, 0.03, 0.05), 'dark', mat(cx, wy + wh / 2, -0.16));
      kit.box(ww, wh, 0.008, 'glass', cx, wy + wh / 2, -0.1, 0);
      for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283 + 0.39; kit.cyl(0.012, 0.012, 0.02, 'steel', cx + Math.cos(a) * (ww / 2 + 0.035) * 1.02, wy + wh / 2 + Math.sin(a) * (wh / 2 + 0.035) * 1.02, 0.02, Math.PI / 2); }
    } else {
      kit.box(MOD + 0.02, h, 0.05, 'hull', cx, h / 2, -0.17, 0);
      const v = rnd();
      if (v < 0.5) {
        kit.box(MOD - 0.035, 0.84, 0.07, 'panel', cx, 0.44, -0.035, 0.025);
        kit.box(MOD - 0.035, top - 0.9, 0.09, 'pad', cx, 0.88 + (top - 0.9) / 2, -0.035, 0.04);
        for (let q = 1; q < 3; q++) kit.box(MOD - 0.12, 0.008, 0.012, 'dark', cx, 0.88 + (top - 0.9) * q / 3, 0.012, 0);
      } else if (v < 0.8) {
        for (let r = 0; r < 3; r++) { const hh = (top - 0.02) / 3; kit.box(MOD - 0.035, hh - 0.025, 0.07, r === 1 ? 'pad' : 'panel', cx, hh * (r + 0.5) + 0.01, -0.035 - (r === 0 ? 0.01 : 0), 0.022); }
        kit.box(0.2, 0.03, 0.03, 'steel', cx + 0.3, 0.52, 0.02, 0.012); kit.box(0.12, 0.05, 0.004, 'paper', cx - 0.4, top - 0.12, 0.002, 0);
      } else {
        kit.box(MOD - 0.035, 0.6, 0.07, 'panel', cx, 0.32, -0.035, 0.022);
        kit.box(MOD - 0.035, top - 1.34, 0.07, 'panel', cx, 1.32 + (top - 1.34) / 2, -0.035, 0.022);
        kit.box(MOD - 0.06, 0.66, 0.02, 'dark', cx, 0.96, -0.1, 0);
        for (let p = 0; p < 5; p++) { const yy = 0.7 + p * 0.13; kit.cyl(0.018 + rnd() * 0.02, 0.02 + rnd() * 0.02, MOD - 0.08, ['steel', 'ochre', 'dark', 'frame'][Math.floor(rnd() * 4)], cx, yy, -0.05, 0, 0, Math.PI / 2, 8); }
      }
    }
    // sloped piece between wall and ceiling
    if (lean) kit.box(MOD - 0.035, chamfer * 1.38, 0.05, 'panel', cx, h - chamfer / 2 - 0.01, chamfer / 2 - 0.01, 0.018, Math.PI / 4);
    if (skirt) kit.box(MOD, 0.1, 0.05, 'dark', cx, 0.05, 0.02, 0.01);
  });
  // ribs at each seam
  for (let i = 0; i <= kinds.length; i++) {
    const L = kinds[i - 1], R = kinds[i]; if ((L === 'open' || !L) && (R === 'open' || !R)) continue;
    const x = i * MOD; kit.box(0.09, h - chamfer, 0.13, 'frame', x, (h - chamfer) / 2, 0.0, 0.02);
    if (lean) kit.box(0.09, chamfer * 1.5, 0.1, 'frame', x, h - chamfer / 2, chamfer / 2, 0.02, Math.PI / 4);
  }
  kit.at(keep);
}

export function floorAndCeiling(kit, x, z, nx, nz, h = 2.5, { ceiling = true, lights = [] } = {}) {
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const cx = x + (i + 0.5) * MOD, cz = z + (j + 0.5) * MOD;
    kit.box(MOD - 0.02, 0.06, MOD - 0.02, 'floor', cx, -0.03, cz, 0.012);
    if (ceiling) {
      const g = kit.group; kit.group = g + 'ceil';
      kit.box(MOD - 0.03, 0.05, MOD - 0.03, (i + j) % 3 ? 'panel' : 'pad', cx, h + 0.025, cz, 0.018); kit.group = g;
    }
  }
  kit.box(nx * MOD + 0.3, 0.05, nz * MOD + 0.3, 'hull', x + nx * MOD / 2, -0.09, z + nz * MOD / 2, 0);
  if (ceiling) { const g = kit.group; kit.group = g + 'ceil'; kit.box(nx * MOD + 0.3, 0.05, nz * MOD + 0.3, 'hull', x + nx * MOD / 2, h + 0.12, z + nz * MOD / 2, 0); kit.group = g; }
}

export function tubeLight(kit, x, y, z, along = 'z', len = 1, name = 'tube') {
  const ry = along === 'x' ? Math.PI / 2 : 0;
  kit.box(0.2, 0.05, len + 0.1, 'frame', x, y - 0.02, z, 0.015, 0, ry);
  kit.box(0.1, 0.03, len, name, x, y - 0.055, z, 0.012, 0, ry);
}

export { glow };
