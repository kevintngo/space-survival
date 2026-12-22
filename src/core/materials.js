import * as THREE from 'three/webgpu';
import {
  Fn, texture, positionWorld, normalWorld, positionGeometry, normalGeometry, normalView, vec2, vec3, vec4, float, mix,
  smoothstep, abs, select, cameraViewMatrix, uniform, attribute, dot, normalize, max, fract, clamp, modelViewMatrix,
  positionViewDirection, pow,
} from 'three/tsl';

// One tiling noise texture drives every surface.
// R: soft blotches, G: fine height, B/A: slope of the fine height (for bumps).
function buildNoise(size = 512) {
  const rand = (() => { let s = 77123; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
  const lattice = (n) => { const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = rand(); return a; };
  const layer = (cells) => {
    const g = lattice(cells), out = new Float32Array(size * size);
    const f = (t) => t * t * t * (t * (t * 6 - 15) + 10);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = x / size * cells, v = y / size * cells, i = Math.floor(u), j = Math.floor(v);
      const a = f(u - i), b = f(v - j), i1 = (i + 1) % cells, j1 = (j + 1) % cells;
      out[y * size + x] = (g[j * cells + i] * (1 - a) + g[j * cells + i1] * a) * (1 - b) + (g[j1 * cells + i] * (1 - a) + g[j1 * cells + i1] * a) * b;
    }
    return out;
  };
  const fbm = (cells, oct, gain = 0.5) => {
    const out = new Float32Array(size * size); let amp = 1, tot = 0;
    for (let o = 0; o < oct; o++) { const l = layer(cells << o); for (let i = 0; i < out.length; i++) out[i] += l[i] * amp; tot += amp; amp *= gain; }
    for (let i = 0; i < out.length; i++) out[i] /= tot; return out;
  };
  const low = fbm(4, 6, 0.55), hi = fbm(16, 5, 0.7);
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, xr = y * size + (x + 1) % size, yd = ((y + 1) % size) * size + x;
    data[i * 4] = Math.max(0, Math.min(255, (low[i] - 0.5) * 420 + 128));
    data[i * 4 + 1] = Math.max(0, Math.min(255, (hi[i] - 0.5) * 420 + 128));
    data[i * 4 + 2] = Math.max(0, Math.min(255, (hi[xr] - hi[i]) * 900 + 128));
    data[i * 4 + 3] = Math.max(0, Math.min(255, (hi[yd] - hi[i]) * 900 + 128));
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
export const noiseTex = buildNoise();

// Project the texture along whichever axis the surface mostly faces.
const facing = (p, n) => {
  const a = abs(n).mul(vec3(1, 1.06, 0.97)); // the nudge keeps 45 degree faces from flickering between axes
  const useX = a.x.greaterThan(a.y).and(a.x.greaterThanEqual(a.z));
  const useY = a.y.greaterThanEqual(a.x).and(a.y.greaterThan(a.z));
  return {
    uv: select(useX, p.zy, select(useY, p.xz, p.xy)),
    t: select(useX, vec3(0, 0, 1), vec3(1, 0, 0)),
    b: select(useY, vec3(0, 0, 1), vec3(0, 1, 0)),
  };
};

export function surface({ color = 0xffffff, rough = 0.7, metal = 0, grime = 0.5, bump = 0.3, scale = 1, stain = 0x2b2117, floorDirt = 0.5, tread = false, side = THREE.FrontSide } = {}) {
  const m = new THREE.MeshStandardNodeMaterial({ side });
  const p = positionWorld.mul(scale), n = normalWorld, f = facing(p, n);
  const big = texture(noiseTex, f.uv.mul(0.23)), fine = texture(noiseTex, f.uv.mul(1.7));
  const base = vec3(...new THREE.Color(color).toArray()), dirt = vec3(...new THREE.Color(stain).toArray());
  const low = smoothstep(0.55, 0.0, positionWorld.y).mul(floorDirt);
  const mask = clamp(smoothstep(0.42, 0.85, big.r.add(fine.g.mul(0.22)).sub(0.06)).mul(0.62).add(low.mul(big.r)), 0, 1).mul(grime);
  let col = mix(base.mul(fine.g.mul(0.22).add(0.88)), dirt.mul(base.add(0.25)), mask);
  let r = float(rough).add(fine.g.sub(0.5).mul(0.35)).add(mask.mul(0.18));
  let slope = fine.ba.sub(0.5).mul(bump);
  if (tread) {
    const q = fract(f.uv.mul(9)).sub(0.5), dotp = smoothstep(0.34, 0.2, q.length());
    col = col.mul(dotp.mul(0.35).add(0.7)); r = r.sub(dotp.mul(0.22));
    slope = slope.add(q.mul(smoothstep(0.42, 0.3, q.length()).mul(smoothstep(0.12, 0.26, q.length()))).mul(1.6));
  }
  m.colorNode = col; m.roughnessNode = clamp(r, 0.12, 1); m.metalnessNode = float(metal);
  m.normalNode = normalize(n.sub(f.t.mul(slope.x)).sub(f.b.mul(slope.y))).transformDirection(cameraViewMatrix);
  return m;
}

export function glow(color, strength = 1) {
  const m = new THREE.MeshBasicNodeMaterial();
  const u = uniform(strength), c = uniform(new THREE.Color(color));
  m.colorNode = c.mul(u); m.userData.level = u; m.userData.tint = c;
  return m;
}

export function glass() {
  const m = new THREE.MeshPhysicalNodeMaterial({ transparent: true, roughness: 0.08, metalness: 0, depthWrite: false, fog: false });
  const f = facing(positionWorld, normalWorld), s = texture(noiseTex, f.uv.mul(0.9));
  m.colorNode = vec3(0.75, 0.8, 0.78);
  m.opacityNode = smoothstep(0.5, 0.95, s.r).mul(0.05).add(0.012);
  m.roughnessNode = s.r.mul(0.35).add(0.05);
  return m;
}

// Cloth and skin share one skinned mesh. Colours and wetness are baked per vertex.
export function body({ wet = 0, tint = 0xffffff } = {}) {
  const m = new THREE.MeshStandardNodeMaterial();
  const f = facing(positionGeometry, normalGeometry);
  const cloth = texture(noiseTex, f.uv.mul(3.1)), blotch = texture(noiseTex, f.uv.mul(0.9));
  const vc = attribute('color', 'vec3'), kind = attribute('kind', 'float'); // 0 cloth, 1 skin
  const t = uniform(new THREE.Color(tint));
  m.userData.tint = t;
  m.colorNode = vc.mul(t).mul(blotch.r.mul(0.3).add(0.82)).mul(cloth.g.mul(0.22).add(0.88));
  m.roughnessNode = clamp(mix(float(0.92), float(0.66), kind).add(cloth.g.sub(0.5).mul(0.3)).sub(float(wet).mul(kind).mul(0.12)), 0.16, 1);
  const s = cloth.ba.sub(0.5).mul(mix(float(0.5), float(0.16), kind));
  const off = modelViewMatrix.mul(vec4(f.t.mul(s.x).add(f.b.mul(s.y)), 0)).xyz;
  m.normalNode = normalize(normalView.sub(off));
  return m;
}

export const sunUniform = uniform(new THREE.Vector3(0, 1, 0));
export const sunPower = uniform(1);

export function planet(radius) {
  const geo = new THREE.SphereGeometry(radius, 128, 96);
  const m = new THREE.MeshBasicNodeMaterial({ fog: false });
  const drift = uniform(0);
  m.colorNode = Fn(() => {
    const n = normalize(normalWorld), g = normalize(normalGeometry);
    const p = vec2(g.x.atan(g.z).div(6.2832), g.y.mul(0.5)).add(vec2(drift, 0));
    const w = texture(noiseTex, p.mul(vec2(3, 2))).rg.sub(0.5);
    const cloud = texture(noiseTex, p.mul(vec2(2, 5)).add(w.mul(0.16))).r;
    const fineC = texture(noiseTex, p.mul(vec2(9, 13)).add(w.mul(0.3))).r;
    const land = texture(noiseTex, p.mul(vec2(3, 3)).add(0.37)).r;
    const ground = mix(vec3(0.05, 0.045, 0.04), vec3(0.22, 0.15, 0.1), smoothstep(0.4, 0.62, land));
    const cover = smoothstep(0.42, 0.8, cloud.mul(0.7).add(fineC.mul(0.36)));
    const alb = mix(ground, vec3(0.72, 0.68, 0.6), cover);
    const d = dot(n, normalize(sunUniform));
    const day = smoothstep(-0.05, 0.3, d);
    const dusk = smoothstep(-0.12, 0.04, d).mul(smoothstep(0.3, 0.04, d));
    const rim = pow(float(1).sub(max(dot(normalView, positionViewDirection), 0)), 4);
    return alb.mul(day).mul(1.1).add(vec3(0.9, 0.24, 0.07).mul(dusk).mul(cover.mul(0.5).add(0.12)))
      .add(vec3(0.75, 0.66, 0.5).mul(rim).mul(smoothstep(-0.2, 0.25, d)).mul(1.5)).add(vec3(0.0015, 0.002, 0.003));
  })();
  const mesh = new THREE.Mesh(geo, m);
  mesh.userData.drift = drift; mesh.frustumCulled = false;
  return mesh;
}

export function stars(count = 1600, dist = 900) {
  const g = new THREE.PlaneGeometry(1, 1), m = new THREE.MeshBasicNodeMaterial({ fog: false });
  const inst = new THREE.InstancedMesh(g, m, count), o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const u = Math.random() * 2 - 1, a = Math.random() * 6.283, r = Math.sqrt(1 - u * u);
    o.position.set(r * Math.cos(a), u, r * Math.sin(a)).multiplyScalar(dist); o.lookAt(0, 0, 0);
    const b = Math.pow(Math.random(), 5); o.scale.setScalar(0.7 + b * 1.7); o.updateMatrix(); inst.setMatrixAt(i, o.matrix);
    inst.setColorAt(i, c.setHSL(0.08 + Math.random() * 0.5, 0.25, 0.75).multiplyScalar(0.25 + b * 2.2));
  }
  inst.frustumCulled = false; return inst;
}
