import * as THREE from 'three/webgpu';
import { body } from './materials.js';

// People are grown from soft capsules (a distance field), then skinned to a small skeleton.
// The same recipe makes the crew and the thing that isn't crew: only the proportions change.

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (t) => t * t * (3 - 2 * t), a = f(x - i), b = f(y - j), c = f(z - k);
  const L = (p, q, t) => p + (q - p) * t;
  return L(L(L(h3(i, j, k), h3(i + 1, j, k), a), L(h3(i, j + 1, k), h3(i + 1, j + 1, k), a), b), L(L(h3(i, j, k + 1), h3(i + 1, j, k + 1), a), L(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), a), b), c) * 2 - 1;
}

export const CREW = { height: 1.76, arm: 1, leg: 1, neck: 1, girth: 1, head: 1, kind: 'crew' };
export const TALL = { height: 2.16, arm: 1.4, leg: 1.16, neck: 1.75, girth: 0.86, head: 1.06, kind: 'tall' };

function skeletonPlan(o) {
  const s = o.height / 1.76, hip = 0.93 * s * o.leg ** 0.5, sh = hip + 0.5 * s, sw = 0.185 * s * (0.6 + o.girth * 0.4);
  const ua = 0.29 * s * o.arm, fa = 0.26 * s * o.arm, th = hip * 0.49, shn = hip * 0.45, dx = 0.16;
  const j = {
    hips: [null, V(0, hip, 0)], spine: ['hips', V(0, hip + 0.16 * s, 0)], chest: ['spine', V(0, hip + 0.32 * s, -0.005)],
    neck: ['chest', V(0, sh + 0.05 * s, -0.012)], head: ['neck', V(0, sh + 0.05 * s + 0.085 * s * o.neck, 0.005)],
  };
  for (const [n, d] of [['L', 1], ['R', -1]]) {
    j['arm' + n] = ['chest', V(d * sw, sh - 0.005, -0.01)];
    j['fore' + n] = ['arm' + n, V(d * (sw + ua * dx), sh - ua, -0.01)];
    j['hand' + n] = ['fore' + n, V(d * (sw + (ua + fa) * dx), sh - ua - fa, 0.0)];
    j['thigh' + n] = ['hips', V(d * 0.092 * s * (0.6 + 0.4 * o.girth), hip - 0.03, 0)];
    j['shin' + n] = ['thigh' + n, V(d * 0.1 * s * (0.6 + 0.4 * o.girth), hip - 0.03 - th, 0.008)];
    j['foot' + n] = ['shin' + n, V(d * 0.104 * s * (0.6 + 0.4 * o.girth), hip - 0.03 - th - shn, -0.012)];
  }
  return { j, s, hip, sh, sw, ua, fa, th, shn };
}

function primitives(o, K, look) {
  const { j, s } = K, g = o.girth, tall = o.kind === 'tall', P = (n) => j[n][1], out = [];
  const suit = look.suit, skin = look.skin, hair = look.hair, boot = look.boot;
  const cap = (bone, a, b, ra, rb, col, kind = 0, k = 0.035, flat = 1) => out.push({ bone, a, b, ra, rb, col, kind, k, flat });
  const off = (v, x, y, z) => V(v.x + x, v.y + y, v.z + z);
  const c = P('chest'), hp = P('hips'), sp = P('spine');
  cap('hips', off(hp, -0.055 * g * s, -0.02, 0), off(hp, 0.055 * g * s, -0.02, 0), 0.108 * g * s, 0.108 * g * s, suit, 0, 0.06, 0.86);
  cap('spine', off(sp, -0.035 * g, -0.03, 0.006), off(sp, 0.035 * g, 0.06, 0), 0.106 * g * s, 0.112 * g * s, suit, 0, 0.07, 0.82);
  cap('chest', off(c, -0.07 * g, 0.03, 0), off(c, 0.07 * g, 0.03, 0), 0.115 * g * s, 0.115 * g * s, suit, 0, 0.07, 0.84);
  cap('spine', off(hp, 0, 0.02, 0.0), off(c, 0, 0.0, 0.0), 0.112 * g * s, 0.12 * g * s, suit, 0, 0.09, 0.8);
  if (tall) { cap('chest', off(c, 0, 0.1, -0.05), off(c, 0, -0.08, -0.055), 0.07, 0.08, suit, 0, 0.08); for (const d of [1, -1]) cap('chest', V(d * 0.02, K.sh + 0.03, 0.035), V(d * K.sw * 0.8, K.sh + 0.012, 0.0), 0.021, 0.024, suit, 0, 0.03); }
  cap('chest', V(-K.sw * 0.82, K.sh - 0.02, -0.012), V(K.sw * 0.82, K.sh - 0.02, -0.012), 0.068 * s * (0.5 + g * 0.5), 0.068 * s * (0.5 + g * 0.5), suit, 0, 0.06);
  cap('neck', off(P('neck'), 0, -0.05, 0), off(P('head'), 0, 0.03, 0.006), 0.05 * s * (tall ? 0.72 : 1), 0.046 * s * (tall ? 0.7 : 1), skin, 1, 0.03);
  if (!tall) cap('neck', off(P('neck'), 0, -0.045, -0.002), off(P('neck'), 0, -0.012, 0.0), 0.066 * s, 0.062 * s, suit, 0, 0.012);
  const hd = P('head'), hs = s * o.head / (tall ? 1.18 : 1);
  if (tall) {
    cap('head', off(hd, 0, 0.07 * hs, 0.012), off(hd, 0, 0.2 * hs, -0.004), 0.066 * hs, 0.086 * hs, skin, 1, 0.04);
    cap('head', off(hd, 0, 0.015 * hs, 0.03), off(hd, 0, 0.07 * hs, 0.026), 0.04 * hs, 0.054 * hs, skin, 1, 0.045);
  } else {
    cap('head', off(hd, 0, 0.135 * hs, -0.022), off(hd, 0, 0.142 * hs, 0.018), 0.083 * hs, 0.079 * hs, skin, 1, 0.03);
    cap('head', off(hd, 0, 0.034 * hs, 0.044), off(hd, 0, 0.1 * hs, 0.036), 0.043 * hs, 0.058 * hs, skin, 1, 0.035);
    cap('head', off(hd, 0, 0.082 * hs, 0.103), off(hd, 0, 0.118 * hs, 0.092), 0.0125, 0.008, skin, 1, 0.018);
    cap('head', off(hd, -0.03, 0.137 * hs, 0.083), off(hd, 0.03, 0.137 * hs, 0.083), 0.011, 0.011, skin, 1, 0.022);
    for (const d of [1, -1]) cap('head', off(hd, d * 0.078, 0.09 * hs, -0.008), off(hd, d * 0.084, 0.125 * hs, -0.012), 0.012, 0.015, skin, 1, 0.012);
    if (look.hairStyle !== 'none') {
      cap('head', off(hd, 0, 0.158 * hs, -0.03), off(hd, 0, 0.172 * hs, 0.018), 0.086 * hs, 0.074 * hs, hair, 0.35, 0.012);
      if (look.hairStyle === 'long') cap('head', off(hd, 0, 0.03 * hs, -0.066), off(hd, 0, 0.14 * hs, -0.045), 0.05, 0.075, hair, 0.35, 0.03);
      if (look.hairStyle === 'bun') cap('head', off(hd, 0, 0.16 * hs, -0.12), off(hd, 0, 0.175 * hs, -0.118), 0.036, 0.034, hair, 0.35, 0.012);
    }
  }
  for (const [n, d] of [['L', 1], ['R', -1]]) {
    const a = P('arm' + n), f = P('fore' + n), h = P('hand' + n), t = P('thigh' + n), q = P('shin' + n), ft = P('foot' + n), r = s * (0.42 + g * 0.58) / (tall ? 1.1 : 1);
    cap('arm' + n, a, f, 0.054 * r, 0.044 * r, suit, 0, 0.035);
    if (tall) { const cuff = f.clone().lerp(h, 0.42); cap('fore' + n, f, cuff, 0.045 * r, 0.047 * r, suit, 0, 0.02); cap('fore' + n, cuff.clone().lerp(f, 0.3), h, 0.03 * r, 0.022 * r, skin, 1, 0.004); }
    else cap('fore' + n, f, h, 0.043 * r, 0.036 * r, suit, 0, 0.02);
    const dir = h.clone().sub(f).normalize(), L = (tall ? 0.105 : 0.078) * s, palm = h.clone().addScaledVector(dir, L * 0.55);
    cap('hand' + n, h.clone().addScaledVector(dir, 0.006), h.clone().addScaledVector(dir, L), 0.026 * s * (tall ? 0.8 : 1), 0.031 * s * (tall ? 0.78 : 1), skin, 1, 0.02);
    for (let i = 0; i < 4; i++) {
      const z = (i - 1.5) * 0.0185 * s, r0 = palm.clone().add(V(0, 0, z)).addScaledVector(dir, L * 0.4), len = (tall ? 0.19 : 0.074) * s * [0.86, 1, 0.97, 0.78][i];
      const mid = r0.clone().addScaledVector(dir, len * 0.5).add(V(-d * 0.006, 0, z * 0.08)), tip = r0.clone().addScaledVector(dir, len).add(V(-d * 0.026, 0, z * 0.1));
      cap('hand' + n, r0, mid, 0.0098 * s, 0.009 * s, skin, 1, 0.006); cap('hand' + n, mid, tip, 0.009 * s, 0.0062 * s, skin, 1, 0.004);
    }
    cap('hand' + n, palm.clone().add(V(-d * 0.006, 0.01, 0.026)), palm.clone().add(V(-d * 0.02, -0.052 * (tall ? 1.7 : 1), 0.055)), 0.011 * s, 0.008 * s, skin, 1, 0.012);
    cap('thigh' + n, t, q, 0.082 * r, 0.056 * r, suit, 0, 0.045);
    if (tall) { const hem = q.clone().lerp(ft, 0.56); cap('shin' + n, q, hem, 0.056 * r, 0.058 * r, suit, 0, 0.03); cap('shin' + n, hem.clone().lerp(q, 0.3), ft, 0.034 * r, 0.025 * r, skin, 1, 0.004); }
    else cap('shin' + n, q, ft, 0.056 * r, 0.042 * r, suit, 0, 0.03);
    cap('foot' + n, V(ft.x, tall ? 0.03 : 0.045, -0.045), V(ft.x + d * 0.012, tall ? 0.022 : 0.036, 0.15 * s), tall ? 0.03 : 0.044, tall ? 0.022 : 0.036, boot, tall ? 1 : 0.2, 0.025);
    if (!tall) cap('shin' + n, V(ft.x, 0.06, -0.012), V(ft.x, 0.2, -0.008), 0.05, 0.054, boot, 0.2, 0.012);
  }
  // hollows, carved out after the union
  const cut = [];
  if (tall) for (const d of [1, -1]) cut.push({ c: off(hd, d * 0.034 * hs, 0.128 * hs, 0.094 * hs), r: 0.027 * hs, k: 0.03 });
  else for (const d of [1, -1]) cut.push({ c: off(hd, d * 0.031, 0.114 * hs, 0.103), r: 0.014, k: 0.014 });
  return { prims: out, cut };
}

function makeField({ prims, cut }, o, K) {
  const ab = prims.map((p) => ({ ...p, d: p.b.clone().sub(p.a), l2: p.b.distanceToSquared(p.a) || 1e-9 }));
  const one = (p, x, y, z) => {
    const px = x - p.a.x, py = y - p.a.y, pz = z - p.a.z, t = Math.max(0, Math.min(1, (px * p.d.x + py * p.d.y + pz * p.d.z) / p.l2));
    const ex = px - p.d.x * t, ey = py - p.d.y * t, ez = (pz - p.d.z * t) / p.flat;
    return (Math.sqrt(ex * ex + ey * ey + ez * ez) - (p.ra + (p.rb - p.ra) * t)) * (p.flat < 1 ? 0.92 : 1);
  };
  const tall = o.kind === 'tall', kneeY = K.hip - 0.03 - K.th, elbowY = K.sh - K.ua;
  const field = (x, y, z, detail = true) => {
    let d = 1e3;
    for (const p of ab) { const e = one(p, x, y, z); if (e > d + 0.12) continue; const h = Math.max(0, Math.min(1, 0.5 + 0.5 * (d - e) / p.k)); d = d * (1 - h) + e * h - p.k * h * (1 - h); }
    for (const c of cut) { const e = c.r - Math.hypot(x - c.c.x, y - c.c.y, z - c.c.z), h = Math.max(0, Math.min(1, 0.5 - 0.5 * (d - e) / c.k)); d = d * (1 - h) + e * h + c.k * h * (1 - h); }
    if (detail && Math.abs(d) < 0.05 && y < K.sh + 0.02 && y > 0.12) {
      const near = Math.exp(-(((y - kneeY) / 0.1) ** 2)) + Math.exp(-(((y - elbowY) / 0.09) ** 2)) + Math.exp(-(((y - K.hip) / 0.12) ** 2)) + 0.35;
      const w = vnoise(x * 9 + 3, y * 26 + z * 9, z * 9) * 0.6 + vnoise(x * 21, y * 52 + x * 14, z * 21) * 0.4;
      d += w * (tall ? 0.0105 : 0.0085) * near;
    }
    return d;
  };
  return { field, one, ab };
}

function polygonise(field, box, step) {
  const nx = Math.ceil((box.max.x - box.min.x) / step), ny = Math.ceil((box.max.y - box.min.y) / step), nz = Math.ceil((box.max.z - box.min.z) / step);
  const X = nx + 1, Y = ny + 1, Z = nz + 1, val = new Float32Array(X * Y * Z).fill(1), id = (i, j, k) => i + X * (j + Y * k), B = 4;
  for (let k = 0; k < Z; k += B) for (let j = 0; j < Y; j += B) for (let i = 0; i < X; i += B) {
    const cx = box.min.x + (i + B / 2) * step, cy = box.min.y + (j + B / 2) * step, cz = box.min.z + (k + B / 2) * step, d = field(cx, cy, cz, false);
    const reach = step * B * 0.9 + 0.05, inside = d < -reach;
    if (d > reach) continue;
    for (let c = k; c < Math.min(Z, k + B); c++) for (let b = j; b < Math.min(Y, j + B); b++) for (let a = i; a < Math.min(X, i + B); a++)
      val[id(a, b, c)] = inside ? -1 : field(box.min.x + a * step, box.min.y + b * step, box.min.z + c * step);
  }
  const vert = new Int32Array(X * Y * Z).fill(-1), pos = [], idx = [];
  const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], ED = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const v = C.map((c) => val[id(i + c[0], j + c[1], k + c[2])]); let m = 0; v.forEach((q, n) => { if (q < 0) m |= 1 << n; });
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of ED) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); sx += C[a][0] + (C[b][0] - C[a][0]) * t; sy += C[a][1] + (C[b][1] - C[a][1]) * t; sz += C[a][2] + (C[b][2] - C[a][2]) * t; n++; }
    vert[id(i, j, k)] = pos.length / 3; pos.push(box.min.x + (i + sx / n) * step, box.min.y + (j + sy / n) * step, box.min.z + (k + sz / n) * step);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = 1; i < nx; i++) {
    const s0 = val[id(i, j, k)] < 0;
    if (s0 !== val[id(i + 1, j, k)] < 0) quad(vert[id(i, j - 1, k - 1)], vert[id(i, j, k - 1)], vert[id(i, j, k)], vert[id(i, j - 1, k)], !s0);
    if (s0 !== val[id(i, j + 1, k)] < 0) quad(vert[id(i - 1, j, k - 1)], vert[id(i - 1, j, k)], vert[id(i, j, k)], vert[id(i, j, k - 1)], !s0);
    if (s0 !== val[id(i, j, k + 1)] < 0) quad(vert[id(i - 1, j - 1, k)], vert[id(i, j - 1, k)], vert[id(i, j, k)], vert[id(i - 1, j, k)], !s0);
  }
  return { pos, idx };
}

const cache = new Map();
function grow(o, look, step) {
  const key = JSON.stringify([o, look, step]); if (cache.has(key)) return cache.get(key);
  const K = skeletonPlan(o), shape = primitives(o, K, look), F = makeField(shape, o, K), names = Object.keys(K.j);
  const w = K.sw + (K.ua + K.fa) * 0.16 + 0.16, box = new THREE.Box3(V(-w, -0.02, -0.2), V(w, o.height * 1.1 * Math.max(1, o.leg) + 0.12, 0.26));
  const { pos, idx } = polygonise(F.field, box, step), n = pos.length / 3;
  const nor = new Float32Array(n * 3), col = new Float32Array(n * 3), kind = new Float32Array(n), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), e = 0.004, c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    let gx = F.field(x + e, y, z) - F.field(x - e, y, z), gy = F.field(x, y + e, z) - F.field(x, y - e, z), gz = F.field(x, y, z + e) - F.field(x, y, z - e); const l = Math.hypot(gx, gy, gz) || 1;
    nor[i * 3] = gx / l; nor[i * 3 + 1] = gy / l; nor[i * 3 + 2] = gz / l;
    let best = 1e3, bp = null; const near = {};
    for (const p of F.ab) { const d = F.one(p, x, y, z); if (d < best) { best = d; bp = p; } if (!(near[p.bone] <= d)) near[p.bone] = d; }
    const ws = Object.entries(near).map(([b, d]) => [names.indexOf(b), Math.exp(-(d - best) / 0.016)]).sort((a, b) => b[1] - a[1]).slice(0, 4), tot = ws.reduce((a, b) => a + b[1], 0);
    ws.forEach(([b, q], k) => { si[i * 4 + k] = b; sw[i * 4 + k] = q / tot; });
    c.set(bp.col); let shade = 1; if (o.kind === 'crew' && bp.bone.startsWith('arm') && look.band && y < K.sh - K.ua * 0.42 && y > K.sh - K.ua * 0.68) c.set(look.band);
    if (o.kind === 'crew' && Math.abs(y - (K.hip + 0.035)) < 0.02 && bp.col === look.suit && Math.abs(x) < 0.17) shade = 0.28;
    if (o.kind === 'tall') {
      const hd = K.j.head[1], hs = K.s * o.head / 1.18, m = h3(Math.floor(x * 60), Math.floor(y * 60), Math.floor(z * 60));
      if (bp.kind === 1) { const sock = Math.hypot(Math.abs(x) - 0.034 * hs, y - hd.y - 0.128 * hs, z - 0.085 * hs); shade = (0.86 + m * 0.14) * Math.min(1, 0.16 + Math.max(0, sock - 0.008) * 22);
        const tip = Math.abs(x) > K.sw * 0.9 ? Math.max(0, (K.sh - K.ua - K.fa * 0.75 - y) / 0.3) : y < 0.3 ? (0.3 - y) / 0.3 : 0; shade *= 1 - Math.min(0.86, tip * 0.95); }
      else shade = (0.85 + m * 0.15) * (y < 0.75 ? 0.72 + y * 0.37 : 1);
    }
    col[i * 3] = c.r * shade; col[i * 3 + 1] = c.g * shade; col[i * 3 + 2] = c.b * shade; kind[i] = bp.kind;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('kind', new THREE.BufferAttribute(kind, 1)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(idx);
  const r = { g, K, names }; cache.set(key, r); return r;
}

const DEFAULT_LOOK = {
  crew: { suit: '#8b8f86', skin: '#b98d6e', hair: '#241a13', boot: '#22211f', band: '#c0662a', hairStyle: 'short' },
  tall: { suit: '#26281f', skin: '#6f6453', hair: '#000000', boot: '#6f6453', band: null, hairStyle: 'none' },
};

export class Figure extends THREE.Group {
  constructor(shape = CREW, look = {}, { step = 0.0125, wet } = {}) {
    super(); const l = { ...DEFAULT_LOOK[shape.kind], ...look }, { g, K, names } = grow(shape, l, step); this.K = K; this.shape = shape; this.b = {}; this.rest = {};
    const bones = names.map((n) => { const b = new THREE.Bone(); b.name = n; this.b[n] = b; return b; });
    for (const n of names) { const [par, p] = K.j[n]; const b = this.b[n]; if (par) { b.position.copy(p).sub(K.j[par][1]); this.b[par].add(b); } else b.position.copy(p); this.rest[n] = b.position.clone(); }
    this.mesh = new THREE.SkinnedMesh(g, body({ wet: wet ?? (shape.kind === 'tall' ? 1 : 0) })); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this.mesh.add(this.b.hips); this.add(this.mesh); this.updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(bones));
    this.gait = 0; this.breath = Math.random() * 9; this.lookYaw = 0; this.lookPitch = 0;
  }
  set(n, x = 0, y = 0, z = 0) { this.b[n].rotation.set(x, y, z); }
  // amount 0 = standing still, 1 = full stride. dist = metres moved since last call.
  pose(dt, { dist = 0, walk = 0, breathe = 1, slump = 0, sit = 0, hitch = 0 } = {}) {
    const S = this.K.s, stride = 0.62 * S * Math.sqrt(this.shape.leg); this.gait += dist / stride * Math.PI; this.breath += dt * 1.45;
    this.walkAmt = (this.walkAmt ?? 0) + (walk - (this.walkAmt ?? 0)) * Math.min(1, dt * 7);
    const w = this.walkAmt, p = this.gait + hitch * Math.sin(this.gait * 2) * 0.35, sn = Math.sin(p), cs = Math.cos(p), br = Math.sin(this.breath) * 0.018 * breathe, sway = Math.sin(this.breath * 0.31) * 0.012 * breathe;
    const hp = this.rest.hips; this.b.hips.position.set(hp.x + cs * 0.012 * w, hp.y - w * 0.018 - Math.abs(sn) * 0.02 * w - sit * this.K.hip * 0.47, hp.z);
    this.set('hips', 0.03 * w, sn * 0.08 * w, cs * 0.025 * w);
    this.set('spine', 0.02 + slump * 0.16 + br * 0.3, -sn * 0.06 * w, sway); this.set('chest', slump * 0.24 - br, -sn * 0.09 * w, -cs * 0.02 * w + sway);
    this.set('neck', slump * 0.22 + this.lookPitch * 0.4, this.lookYaw * 0.4, 0); this.set('head', slump * 0.3 + br * 0.4 + this.lookPitch * 0.6, this.lookYaw * 0.6, this.tilt ?? 0);
    for (const [n, d, ph] of [['L', 1, sn], ['R', -1, -sn]]) {
      this.set('thigh' + n, -ph * 0.44 * w - sit * 1.5, 0, d * 0.012 + d * sit * 0.07);
      this.set('shin' + n, (0.06 + Math.max(0, d === 1 ? cs : -cs) * 0.75) * w + sit * 1.5, 0, 0);
      this.set('foot' + n, (ph * 0.2 - 0.04) * w, 0, 0);
      this.set('arm' + n, ph * 0.34 * w * (this.shape.kind === 'tall' ? 0.35 : 1) - slump * 0.1 - sit * 0.55 + br * 0.4, 0, -d * (0.07 - (this.shape.kind === 'tall' ? 0.03 : 0)) + d * br * 0.5);
      this.set('fore' + n, -(0.16 + Math.max(0, ph) * 0.25 * w) - sit * 0.75, 0, 0); this.set('hand' + n, -0.05, 0, 0);
    }
  }
  dispose() { this.mesh.skeleton.dispose(); this.mesh.material.dispose(); }
}
