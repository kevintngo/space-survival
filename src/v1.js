import * as THREE from 'three/webgpu';
import { Kit, mat, wall, floorAndCeiling, tubeLight, MOD, reseed } from './core/kit.js';
import { glow, planet, stars, sunUniform } from './core/materials.js';
import { Figure, TALL } from './core/figure.js';
import { pressureSuit, plant, crate, sign, handprints } from './core/props.js';
import { makePost, onResize, disposeScene } from './core/engine.js';
import { Orbit } from './core/cycle.js';
import { Hud } from './core/ui.js';
import { keys, mouse, hit, lock, unlock } from './core/input.js';
import { sfx, bed, ownBreath, listen, duck } from './core/audio.js';

const NAMES = ['Window', 'Garden', 'Airlock', 'Stores'], C0 = 3.6, LEN = 8 * MOD, FAR = C0 + LEN, DEEP = 4 * MOD, UNIT = 3, BASE = 6;
const toWorld = (i, x, z, v = new THREE.Vector3(), y = 0) => { const a = -i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); return v.set(x * c + z * s, y, -x * s + z * c); };
const clamp = THREE.MathUtils.clamp, damp = THREE.MathUtils.damp;

export const info = {
  title: 'Keep the lights on',
  lines: ['You are alone on the station. In sunlight, find power cells and carry them to the battery in the middle.', 'In shadow, something walks in from the far rooms. It will not cross a lit corridor, and you can’t afford to light them all.', 'Watch the rows of small floor lights. Where they start going out, it is coming.'],
  keys: [['<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>', 'Walk, hold Shift to hurry'], ['Mouse', 'Look'], ['<kbd>E</kbd> or click', 'Pick up, load the battery, pull a light lever']],
};

export function create({ finish }) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000000); scene.fog = new THREE.FogExp2(0x050505, 0.012);
  const camera = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, 0.05, 2400); camera.rotation.order = 'YXZ'; scene.add(camera);
  const off = onResize((w, h) => { camera.aspect = w / h; camera.updateProjectionMatrix(); });
  reseed(9);

  // ---- station
  const tubes = NAMES.map(() => glow(0xe8f2e4, 0)), coreGlow = glow(0xff9a4a, 0.6), cellGlow = glow(0xffb44a, 3.2), growGlow = glow(0xffc9a0, 0);
  const kit = new Kit({ t0: tubes[0], t1: tubes[1], t2: tubes[2], t3: tubes[3], core: coreGlow, grow: growGlow });
  const solids = [], levers = [], cellSpots = [];
  kit.at(); floorAndCeiling(kit, -C0, -C0, 6, 6, 2.5);
  for (let i = 0; i < 4; i++) {
    const R = mat(0, 0, 0, 0, -i * Math.PI / 2, 0); kit.at(R);
    wall(kit, mat(-C0, 0, -C0), ['wall', 'wall', 'open', 'open', 'wall', 'wall']);
    const L = ['wall', 'window', 'wall', 'wall', 'window', 'wall', 'window', 'wall'], Rr = ['window', 'wall', 'wall', 'window', 'wall', 'wall', 'window', 'wall'];
    wall(kit, mat(-1.2, 0, -C0, 0, Math.PI / 2, 0), L); wall(kit, mat(1.2, 0, -FAR, 0, -Math.PI / 2, 0), Rr);
    floorAndCeiling(kit, -1.2, -FAR, 2, 8, 2.5); floorAndCeiling(kit, -3.6, -FAR - DEEP, 6, 4, 2.5);
    wall(kit, mat(3.6, 0, -FAR, 0, Math.PI, 0), ['wall', 'wall', 'open', 'open', 'wall', 'wall']);
    wall(kit, mat(-3.6, 0, -FAR - DEEP), i === 0 ? Array(6).fill('window') : i === 2 ? ['window', 'wall', 'wall', 'wall', 'wall', 'window'] : ['wall', 'window', 'wall', 'wall', 'window', 'wall']);
    wall(kit, mat(-3.6, 0, -FAR, 0, Math.PI / 2, 0), ['wall', 'window', i === 0 ? 'window' : 'wall', 'wall']); wall(kit, mat(3.6, 0, -FAR - DEEP, 0, -Math.PI / 2, 0), ['wall', 'wall', 'window', 'wall']);
    for (const z of [-C0, -C0 - LEN / 2, -FAR]) { // bulkhead rings
      for (const x of [-1.2, 1.2]) kit.box(0.17, 2.5, 0.22, z === -C0 ? 'ochre' : 'frame', x, 1.25, z, 0.03); kit.box(2.5, 0.17, 0.22, z === -C0 ? 'ochre' : 'frame', 0, 2.44, z, 0.03); for (const x of [-1, 1]) kit.box(0.6, 0.13, 0.2, 'frame', x * 0.98, 2.25, z, 0.03, 0, 0, -x * Math.PI / 4); kit.box(2.4, 0.03, 0.24, 'steel', 0, 0.012, z, 0.01);
    }
    for (const x of [-1.05, 1.05]) { kit.tube(Array.from({ length: 9 }, (_, k) => [x * 0.99, 2.02 - (k % 2) * 0.035, -C0 - 0.2 - k * (LEN - 0.4) / 8]), 0.019, 'dark', 48); kit.tube(Array.from({ length: 9 }, (_, k) => [x * 1.02, 1.95 - ((k + 1) % 2) * 0.05, -C0 - 0.2 - k * (LEN - 0.4) / 8]), 0.012, 'red', 48); kit.cyl(0.017, 0.017, LEN - 0.6, 'ochre', x * 1.0, 0.82, -C0 - LEN / 2, Math.PI / 2, 0, 0, 10); for (let k = 0; k < 6; k++) kit.cyl(0.012, 0.012, 0.1, 'steel', x * 1.04, 0.82, -C0 - 0.6 - k * 1.65, 0, 0, Math.PI / 2, 8); }
    for (const z of [-C0 - 2.4, -C0 - 7.2]) tubeLight(kit, 0, 2.5, z, 'z', 1.5, 't' + i);
    // lever by the doorway, on the right as you face it
    kit.box(0.26, 0.42, 0.07, 'ochre', 1.72, 1.24, -C0 + 0.08, 0.02); kit.box(0.05, 0.3, 0.03, 'dark', 1.72, 1.24, -C0 + 0.12, 0.005);
    const lv = new THREE.Group(), arm = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.2, 10), kit.m.steel), knob = new THREE.Mesh(new THREE.SphereGeometry(0.036, 20, 14), kit.m.red); arm.position.y = 0.1; knob.position.y = 0.21; lv.add(arm, knob); lv.rotation.order = 'YXZ';
    toWorld(i, 1.72, -C0 + 0.13, lv.position, 1.24); lv.rotation.y = -i * Math.PI / 2; lv.rotation.x = 2.3; scene.add(lv);
    const pilot = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 8), glow(0xffb44a, 0.4)); toWorld(i, 1.72, -C0 + 0.12, pilot.position, 1.49); scene.add(pilot); levers.push({ g: lv, pilot, pos: toWorld(i, 1.72, -C0 + 0.2, new THREE.Vector3(), 1.25) });
    const sg = sign(NAMES[i], '', 0.78, 0.2); toWorld(i, -1.85, -C0 + 0.045, sg.position, 1.62); sg.rotation.y = -i * Math.PI / 2; scene.add(sg);
  }
  // rooms
  const local = (i) => kit.at(mat(0, 0, 0, 0, -i * Math.PI / 2, 0)), solid = (i, x, z, w, d) => { const a = toWorld(i, x - w / 2, z - d / 2), b = toWorld(i, x + w / 2, z + d / 2, new THREE.Vector3()); solids.push([Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z)]); }, spot = (i, x, y, z) => cellSpots.push({ i, p: toWorld(i, x, z, new THREE.Vector3(), y) });
  local(0); kit.box(2.2, 0.42, 0.62, 'pad', 0, 0.21, -FAR - 3.7, 0.08); solid(0, 0, -FAR - 3.7, 2.2, 0.62); kit.box(0.7, 0.95, 0.4, 'panel', -3.1, 0.47, -FAR - 0.9, 0.03); solid(0, -3.1, -FAR - 0.9, 0.7, 0.5); kit.cyl(0.06, 0.09, 0.5, 'steel', 2.6, 1.1, -FAR - 4, 1.2, 0, 0); kit.cyl(0.02, 0.03, 1, 'frame', 2.6, 0.5, -FAR - 4); spot(0, 0.7, 0.44, -FAR - 3.7); spot(0, -3.1, 0.96, -FAR - 0.9); spot(0, 2.6, 0.02, -FAR - 2.6);
  local(1); for (const x of [-2.75, 2.75]) { for (let s = 0; s < 3; s++) { kit.box(0.7, 0.16, 3.5, 'steel', x, 0.35 + s * 0.66, -FAR - 2.5, 0.02); kit.box(0.62, 0.05, 3.4, 'soil', x, 0.43 + s * 0.66, -FAR - 2.5, 0); kit.box(0.08, 0.03, 3.3, 'grow', x, 0.88 + s * 0.66, -FAR - 2.5, 0.01); for (let k = 0; k < 9; k++) plant(kit, x + (Math.random() - 0.5) * 0.3, 0.44 + s * 0.66, -FAR - 1 - k * 0.37, 0.85 + Math.random() * 0.5, [-Math.sign(x) * 0.8, 0.9]); } for (const z of [-0.75, -4.25]) for (const q of [-0.32, 0.32]) kit.box(0.045, 2.2, 0.045, 'frame', x + q, 1.1, -FAR + z, 0.008); solid(1, x, -FAR - 2.5, 0.8, 3.7); }
  spot(1, 0, 0.02, -FAR - 4.3); spot(1, 1.9, 0.02, -FAR - 0.5); spot(1, -1.8, 0.02, -FAR - 3.4);
  local(2); kit.cyl(0.98, 0.98, 0.16, 'frame', 0, 1.2, -FAR - DEEP + 0.07, Math.PI / 2, 0, 0, 48); kit.cyl(0.84, 0.84, 0.22, 'steel', 0, 1.2, -FAR - DEEP + 0.09, Math.PI / 2, 0, 0, 48); kit.add(new THREE.TorusGeometry(0.3, 0.026, 12, 36), 'red', mat(0, 1.2, -FAR - DEEP + 0.32)); for (let k = 0; k < 3; k++) kit.box(0.58, 0.03, 0.03, 'red', 0, 1.2, -FAR - DEEP + 0.32, 0.01, 0, 0, k * Math.PI / 3); for (let k = 0; k < 12; k++) kit.cyl(0.03, 0.03, 0.05, 'steel', Math.cos(k * 0.5236) * 0.91, 1.2 + Math.sin(k * 0.5236) * 0.91, -FAR - DEEP + 0.17, Math.PI / 2, 0, 0, 8);
  for (const x of [-3.25, 3.25]) { kit.box(0.1, 0.06, 4, 'frame', x, 2.12, -FAR - 2.4, 0.01); kit.box(0.55, 0.12, 4.1, 'dark', x, 0.06, -FAR - 2.4, 0.02); solid(2, x, -FAR - 2.4, 0.75, 4.1); } spot(2, 1.5, 0.02, -FAR - 4.2); spot(2, -2.2, 0.02, -FAR - 0.5); spot(2, -1.4, 0.02, -FAR - 4.3);
  local(3); for (const x of [-2.9, 2.9, 0]) { const z = x ? -FAR - 2.5 : -FAR - 4.3, w = x ? 0.7 : 2.6, d = x ? 3.4 : 0.6; for (let s = 0; s < 4; s++) kit.box(w, 0.035, d, 'frame', x, 0.12 + s * 0.62, z, 0.008); for (const a of [-1, 1]) for (const b of [-1, 1]) kit.box(0.045, 2.15, 0.045, 'frame', x + a * (w / 2 - 0.02), 1.08, z + b * (d / 2 - 0.02), 0.006); for (let s = 0; s < 3; s++) { let q = -(x ? d : w) / 2 + 0.3; while (q < (x ? d : w) / 2 - 0.2) { const e = 0.28 + Math.random() * 0.26, hh = 0.22 + Math.random() * 0.26; if (Math.random() < 0.8) crate(kit, x ? x : q, 0.14 + s * 0.62, x ? z + q : z, x ? 0.46 : e, hh, x ? e : 0.42, ['ochre', 'panel', 'pad', 'cloth', 'frame'][Math.floor(Math.random() * 5)], (Math.random() - 0.5) * 0.24); q += e + 0.1; } } solid(3, x, z, w + 0.1, d + 0.1); }
  spot(3, 1.2, 0.02, -FAR - 3.4); spot(3, -1.6, 0.02, -FAR - 0.6); spot(3, 1.9, 0.02, -FAR - 1);
  // the battery: a column of slots
  kit.at(); kit.cyl(0.52, 0.6, 0.34, 'frame', 0, 0.17, 0, 0, 0, 0, 8); kit.cyl(0.4, 0.4, 2.2, 'dark', 0, 1.3, 0, 0, 0, 0, 8); kit.cyl(0.6, 0.5, 0.22, 'frame', 0, 2.4, 0, 0, 0, 0, 8); kit.cyl(0.46, 0.46, 0.1, 'ochre', 0, 0.62, 0, 0, 0, 0, 8); kit.cyl(0.46, 0.46, 0.1, 'ochre', 0, 1.72, 0, 0, 0, 0, 8);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; kit.box(0.5, 0.035, 0.04, 'core', Math.cos(a) * 2.6, 2.44, Math.sin(a) * 2.6, 0.01, 0, -a + Math.PI / 2); kit.tube([[Math.cos(a) * 0.4, 2.2, Math.sin(a) * 0.4], [Math.cos(a) * 1.2, 2.36, Math.sin(a) * 1.2], [Math.cos(a) * 3.3, 2.42, Math.sin(a) * 3.3]], 0.035, 'dark'); }
  kit.build(scene);
  const slots = []; for (let k = 0; k < 16; k++) { const a = (k % 8) / 8 * 6.283 + 0.39, y = k < 8 ? 0.92 : 1.42, m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 16), glow(0xffb44a, 0.02)); m.position.set(Math.cos(a) * 0.405, y, Math.sin(a) * 0.405); scene.add(m); slots.push(m); }

  // ---- lights
  const sun = new THREE.DirectionalLight(0xfff1dc, 7); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -21, right: 21, top: 21, bottom: -21, near: 1, far: 90 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun, sun.target);
  const bounce = new THREE.HemisphereLight(0xfff0d8, 0x8a7a62, 0.5), dim = new THREE.AmbientLight(0x6f7f8c, 0.02); scene.add(bounce, dim);
  const lampLights = NAMES.map((_, i) => [-C0 - 2.4, -C0 - 7.2].map((z) => { const l = new THREE.PointLight(0xe3efdf, 0, 8.5, 1.7); toWorld(i, 0, z, l.position, 2.25); scene.add(l); return l; }));
  const coreLight = new THREE.PointLight(0xff9a4a, 0, 7, 1.6); coreLight.position.set(0, 2.15, 0.9); scene.add(coreLight); const cellLight = new THREE.PointLight(0xffb060, 0, 4, 2); cellLight.position.set(0, 1.2, 0); scene.add(cellLight);
  const torch = new THREE.SpotLight(0xf4efe0, 0, 26, 0.52, 1, 1.45); torch.castShadow = true; torch.shadow.mapSize.set(1024, 1024); torch.shadow.camera.near = 0.2; torch.shadow.bias = -0.0008; torch.shadow.normalBias = 0.02; scene.add(torch, torch.target);
  const pl = planet(620), sky = new THREE.Group(); pl.position.set(396, -475, -360); sky.add(pl, stars()); scene.add(sky); const disk = new THREE.Mesh(new THREE.CircleGeometry(9, 40), glow(0xfff3da, 40)); disk.material.fog = false; scene.add(disk);

  // the row of small lights along each corridor floor
  const MARK = 9, marks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.03, 0.16), new THREE.MeshBasicNodeMaterial(), 4 * MARK * 2), mv = new Float32Array(4 * MARK).fill(1), o3 = new THREE.Object3D(), mc = new THREE.Color();
  for (let i = 0; i < 4; i++) for (let k = 0; k < MARK; k++) for (let s = 0; s < 2; s++) { toWorld(i, s ? 1.08 : -1.08, -C0 - 0.6 - k * 1.06, o3.position, 0.13); o3.rotation.y = -i * Math.PI / 2; o3.updateMatrix(); marks.setMatrixAt((i * MARK + k) * 2 + s, o3.matrix); marks.setColorAt((i * MARK + k) * 2 + s, mc.set(1, 1, 1)); } marks.frustumCulled = false; scene.add(marks);

  // ---- people-shaped things
  const suits = []; for (let k = 0; k < 5; k++) { const s = pressureSuit(['#a23b1e', '#2f5d73', '#a8762f', '#54663a', '#c9c3b2'][k]), side = k < 3 ? -1 : 1; toWorld(2, side * 3.05, -FAR - 1 - (k % 3) * 1.25, s.position, 0.1); s.rotation.y = -2 * Math.PI / 2 + (side < 0 ? Math.PI / 2 : -Math.PI / 2); s.pose(0.1, { breathe: 0, slump: 0.7 }); s.scale.setScalar(1); scene.add(s); suits.push(s); } suits[4].visible = false;
  const watcher = new Figure(TALL, {}); watcher.pose(0.1, { breathe: 0 }); scene.add(watcher); const prints = handprints(3); toWorld(0, 0.6, -FAR - DEEP - 0.09, prints.position, 1.36); prints.visible = false; scene.add(prints);
  const beasts = [0, 1].map(() => { const f = new Figure(TALL, {}); f.visible = false; scene.add(f); return { f, state: 'away', t: 3, i: 0, z: -16, vel: 0, stepAt: 0, breath: 0 }; });

  const cells = Array.from({ length: 8 }, () => { const g = new THREE.Group(), a = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.26, 18), cellGlow), t = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.05, 18), kit.m.steel), b = t.clone(); t.position.y = 0.28; a.position.y = 0.15; b.position.y = 0.025; g.add(a, t, b); g.children.forEach((m) => (m.castShadow = true)); scene.add(g); return { g, spot: null, live: false }; });

  const post = makePost(scene, camera, { rays: sun, bloomStrength: 0.3 });
  // ---- state
  const orbit = new Orbit({ sun: 62, dark: 38, total: 3, onPhase }), hud = new Hud(orbit), hum = bed({ hum: 0.55, air: 0.6, pitch: 49 }), breath = ownBreath();
  const S = { x: 0, z: 2.2, yaw: 0, pitch: 0, vx: 0, vz: 0, bob: 0, carry: 0, power: BASE, on: [false, false, false, false], lv: [0, 0, 0, 0], strike: [0, 0, 0, 0], over: null, overT: 0, used: 0, tick: 4, fear: 0, spent: 0 };
  hud.aim(true);
  const blocked = (x, z) => { const r = 0.28; if (Math.hypot(x, z) < 0.62 + r) return true; for (const b of solids) if (x > b[0] - r && x < b[2] + r && z > b[1] - r && z < b[3] + r) return true; if (Math.abs(x) < C0 - r - 0.08 && Math.abs(z) < C0 - r - 0.08) return false; for (let i = 0; i < 4; i++) { const p = toWorld((4 - i) % 4, x, z, tmp); if (Math.abs(p.x) < 1.1 - r && p.z < -C0 + 0.7 && p.z > -FAR - 0.6) return false; if (Math.abs(p.x) < 3.6 - r - 0.08 && p.z < -FAR - r - 0.06 && p.z > -FAR - DEEP + r + 0.08) return false; } return true; };
  const tmp = new THREE.Vector3(), eye = new THREE.Vector3(), fwd = new THREE.Vector3(), sunDir = new THREE.Vector3(), v = new THREE.Vector3();

  function placeCells() { const byRoom = [0, 1, 2, 3].map((i) => cellSpots.filter((c) => c.i === i).sort(() => Math.random() - 0.5)); cells.forEach((c, k) => { c.spot = byRoom[k % 4][Math.floor(k / 4)]; c.g.position.copy(c.spot.p); c.live = true; c.g.visible = true; }); }
  function onPhase(p, n) {
    if (p === 'sun') {
      placeCells(); S.power = n === 1 ? BASE : clamp(S.power, BASE, BASE * 2); S.on.fill(false); hum.level(0.8, 3); hum.air(0.9); beasts.forEach((b) => { b.state = 'away'; b.f.visible = false; });
      hud.goal(n === 1 ? 'Carry power cells to the battery in the middle.' : 'The station used most of the charge to wake up. Fill the battery again.');
      if (n === 1) { hud.say('Ground', 'Good morning. You have about a minute of sun. Fill the battery.'); toWorld(0, 9, -FAR - 64, watcher.position, 6); watcher.visible = true; }
      if (n === 2) { hud.say('Ground', 'Good morning. Both heart rates look steady.'); toWorld(0, 2.4, -FAR - DEEP - 9, watcher.position, 0.9); suits[4].visible = true; }
      if (n === 3) { hud.say('Ground', 'This is Ground. We have been trying to reach you for two orbits. Who have you been talking to?', 6); watcher.visible = false; prints.visible = true; suits[4].rotation.y += Math.PI * 0.42; suits[4].lookYaw = 0.5; }
    }
    if (p === 'dusk') { if (n === 1) hud.say('Ground', 'Going behind the planet now. We lose you for a while.'); if (n === 2) hud.say('Ground', 'Leave a light on for us.'); sfx.groan({ x: 5, y: 3, z: -6 }); }
    if (p === 'dark') { sfx.power(false); hum.level(0.22, 4); hum.air(0.12); hud.goal('Where the small floor lights go out, it is coming. Pull that lever.'); S.carry && (hud.say('You', 'Still carrying a cell. It’s no use in my hands.', 2)); beasts.forEach((b, k) => { b.state = k === 0 || n === 3 ? 'away' : 'none'; b.t = 3 + k * 9; b.i = -1; }); }
    if (p === 'dawn') { hud.goal(''); sfx.power(true); beasts.forEach((b) => { if (b.state !== 'none') b.state = 'leaving'; }); S.on.fill(false); hum.level(0.8, 4); }
    if (p === 'end') win();
  }
  function win() { if (S.over) return; S.over = 'win'; unlock(); finish({ won: true, title: 'Sunrise', lines: ['You lasted three orbits.', 'The airlock log shows the outer door opened once, eleven days ago. It shows it opening from the outside.'] }); }
  function lose(b) { if (S.over) return; S.over = 'lose'; S.overT = 0; S.by = b; hud.goal(''); hud.prompt(''); hud.hush(); orbit.running = false; hum.level(0.02, 3); }

  function beast(b, dt) {
    if (b.state === 'none') return; const n = orbit.n, f = b.f, lit = b.i >= 0 && S.lv[b.i] > 0.5, sp = [0.98, 1.12, 1.2][n - 1]; let moved = 0, walk = 0, dir = 1;
    if (b.state === 'away') { f.visible = false; b.t -= dt; if (b.t <= 0 && orbit.phase === 'dark' && orbit.left > 7) { const busy = beasts.filter((q) => q !== b && q.state !== 'away').map((q) => q.i), opts = [0, 1, 2, 3].filter((k) => k !== b.i && !busy.includes(k)); b.i = opts[Math.floor(Math.random() * opts.length)]; b.z = -FAR - 2.6; b.state = 'knock'; b.t = 2.6; sfx.knock(toWorld(b.i, 0, -FAR - DEEP, v, 1.4), 3, 0.7); } return; }
    if (b.state === 'knock') { b.t -= dt; if (b.t <= 0) { b.state = 'come'; b.hold = 0; } return; }
    f.visible = true;
    if (b.state === 'come') { if (lit) { b.state = 'held'; b.hold = 0; } else { walk = 1; moved = sp * dt * (0.72 + 0.5 * Math.max(0, Math.sin(f.gait * 1 + 0.6))); b.z += moved; } if (b.z > -C0 - 0.35) lose(b); }
    else if (b.state === 'held') { b.hold += dt; if (!lit) b.state = 'come'; else if (b.hold > 3) b.state = 'back'; }
    else if (b.state === 'back') { if (!lit) { b.hold = (b.hold ?? 0) - dt; if (b.hold < 0.9) b.state = 'come'; } else b.hold = 1.7; walk = 0.8; dir = -1; moved = 1.3 * dt; b.z -= moved; if (b.z < -FAR - 2.6) { b.state = 'away'; b.t = [3.4, 2.4, 2.6][n - 1] + Math.random() * 1.6; } }
    else if (b.state === 'leaving') { walk = 0.8; dir = -1; moved = 2.2 * dt; b.z -= moved; if (b.z < -FAR - 3.4) b.state = 'none', f.visible = false; }
    toWorld(b.i, Math.sin(b.z * 0.7) * 0.1, b.z, f.position); f.rotation.y = -b.i * Math.PI / 2; f.tilt = damp(f.tilt ?? 0, b.state === 'held' ? 0.34 : 0.04, 0.9, dt); f.pose(dt, { dist: moved * dir, walk, slump: b.state === 'held' ? 0.1 : 0.55, breathe: 1.6, hitch: 0.7 });
    const q = Math.floor(f.gait / Math.PI + 0.5); if (q !== b.stepAt && moved) { b.stepAt = q; sfx.step('it', f.position); } b.breath -= dt; if (b.breath < 0 && b.z > -FAR + 2) { b.breath = 4.2; sfx.breathOnce(v.copy(f.position).setY(2), 0.6, 0.8); }
    if (Math.hypot(f.position.x - S.x, f.position.z - S.z) < 1.25) lose(b);
  }

  function interact() {
    fwd.set(0, 0, -1).applyQuaternion(camera.quaternion); let best = null, bs = 0.8; const test = (p, reach, o) => { v.copy(p).sub(eye); const d = v.length(); if (d > reach) return; const a = v.normalize().dot(fwd); if (a > bs) { bs = a; best = o; } };
    if (S.carry < 2) for (const c of cells) if (c.live) test(tmp.copy(c.g.position).setY(c.g.position.y + 0.14), 2.3, { text: 'Take power cell', go() { c.live = false; c.g.visible = false; S.carry++; sfx.take(); } });
    if (S.carry && Math.hypot(S.x, S.z) < 2) { v.set(-S.x, 0, -S.z).normalize(); if (v.x * fwd.x + v.z * fwd.z > 0.7) { bs = 0.9; best = { text: S.carry > 1 ? 'Load both cells' : 'Load cell', go() { const room = 16 * UNIT; S.power = Math.min(room, S.power + S.carry * UNIT); S.carry = 0; sfx.slot(); } }; } }
    levers.forEach((l, i) => test(l.pos, 2.1, { text: S.on[i] ? `Turn off ${NAMES[i]} lights` : `Turn on ${NAMES[i]} lights`, go() { if (!S.on[i] && S.power <= 0) { sfx.lever(l.pos, false); return; } S.on[i] = !S.on[i]; sfx.lever(l.pos, S.on[i]); if (S.on[i]) { S.strike[i] = 0; sfx.strike(lampLights[i][0].position); } } }));
    hud.prompt(best ? `<kbd>E</kbd>${best.text}` : ''); if (best && (hit('KeyE') || mouse.clicked)) best.go();
  }

  function update(dt, tNow) {
    orbit.update(dt); const L = orbit.light, dark = orbit.phase === 'dark';
    // the sun drops below the station, so its light climbs the walls before it goes
    const k = orbit.phase === 'sun' ? orbit.k : orbit.phase === 'dawn' ? 0 : 1, el = THREE.MathUtils.lerp(0.62, -0.3, k), az = 0.75 + k * 1.05; sunDir.set(Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az)); sun.position.copy(sunDir).multiplyScalar(45); sunUniform.value.copy(sunDir); disk.position.copy(sunDir).multiplyScalar(850).add(eye); disk.lookAt(eye); disk.visible = L > 0.02; disk.scale.setScalar(0.5 + L * 0.5); sky.position.copy(eye);
    const red = 1 - Math.min(1, L * 1.15); sun.color.setRGB(1, 0.93 - red * 0.62, 0.82 - red * 0.76); sun.intensity = 15 * Math.pow(L, 0.75); sun.castShadow = true; sun.visible = true; bounce.intensity = 2.1 * L; bounce.color.setRGB(1, 0.94 - red * 0.4, 0.84 - red * 0.5); post.u.shafts.value = 0.5 * L; post.u.rayTint.value.copy(sun.color);
    dim.intensity = 0.1 + 0.25 * L; growGlow.userData.level.value = 1.6 * L; post.u.exposure.value = damp(post.u.exposure.value, dark || S.over ? 1.55 : 1.15, 1.2, dt); post.u.sat.value = 0.92; post.u.vignette.value = damp(post.u.vignette.value, dark ? 0.72 : 0.4, 1, dt);
    pl.userData.drift.value = (orbit.n + orbit.pos) * 0.05;
    // walking
    if (!S.over) {
      const sens = 0.0021; S.yaw -= mouse.dx * sens; S.pitch = clamp(S.pitch - mouse.dy * sens, -1.35, 1.35);
      let ix = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0), iz = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0); const m = Math.hypot(ix, iz) || 1, sp = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 4.5 : 3.1) * (S.carry ? 1 - S.carry * 0.07 : 1); ix /= m; iz /= m; const c = Math.cos(S.yaw), s = Math.sin(S.yaw);
      S.vx = damp(S.vx, (ix * c + iz * s) * sp, 11, dt); S.vz = damp(S.vz, (-ix * s + iz * c) * sp, 11, dt); const nx = S.x + S.vx * dt, nz = S.z + S.vz * dt; if (!blocked(nx, S.z)) S.x = nx; else S.vx = 0; if (!blocked(S.x, nz)) S.z = nz; else S.vz = 0; const v0 = Math.hypot(S.vx, S.vz), pb = S.bob; S.bob += v0 * dt * 1.42; if (Math.floor(S.bob) !== Math.floor(pb)) sfx.step('player');
    } else S.vx = S.vz = 0;
    const move = Math.min(1, Math.hypot(S.vx, S.vz) / 3); eye.set(S.x, 1.62 + Math.abs(Math.sin(S.bob * Math.PI)) * 0.035 * move + Math.sin(tNow * 1.3) * 0.004, S.z); camera.position.copy(eye); camera.rotation.set(S.pitch, S.yaw, Math.sin(S.bob * Math.PI) * 0.0035 * move);
    camera.updateMatrixWorld(); fwd.set(0, 0, -1).applyQuaternion(camera.quaternion); listen(eye, fwd);
    // power and lamps
    let using = 0; for (let i = 0; i < 4; i++) { if (S.on[i] && S.power <= 0) { S.on[i] = false; sfx.lever(levers[i].pos, false); } if (S.on[i]) using++; S.strike[i] += dt; const st = S.strike[i], want = S.on[i] ? (st < 0.1 ? 0.6 : st < 0.2 ? 0.05 : st < 0.3 ? 0.8 : st < 0.42 ? 0.2 : 1) : 0; S.lv[i] = S.on[i] ? want : damp(S.lv[i], 0, 14, dt); const waver = 1 - 0.04 * Math.random() * (S.power < 5 ? 6 : 1); tubes[i].userData.level.value = S.lv[i] * 2.6 * waver + 0.015; lampLights[i].forEach((l) => (l.intensity = S.lv[i] * 5.2 * waver)); levers[i].g.rotation.x = damp(levers[i].g.rotation.x, S.on[i] ? 0.8 : 2.3, 16, dt); levers[i].pilot.material.userData.level.value = S.on[i] ? 3 : 0.25; }
    if (orbit.running && using) { S.power = Math.max(0, S.power - using * dt); S.spent += using * dt; }
    slots.forEach((s, i) => { const f = clamp(S.power / UNIT - i, 0, 1); s.material.userData.level.value = damp(s.material.userData.level.value, f > 0 ? 0.25 + f * 2 : 0.02, 8, dt); }); cellLight.intensity = Math.min(2.2, S.power * 0.07) * (S.over ? 0.2 : 1);
    if (!S.over) beasts.forEach((b) => beast(b, dt));
    // floor lights go out behind it
    for (let i = 0; i < 4; i++) for (let q = 0; q < MARK; q++) { const z = -C0 - 0.6 - q * 1.06; let on = 1; for (const b of beasts) if (b.i === i && ['come', 'held', 'back'].includes(b.state) && z < b.z + 0.7) on = 0; if (S.over === 'lose' && S.by?.i === i) on = 0; const x = i * MARK + q; mv[x] = damp(mv[x], on, on ? 2.2 : 7, dt); const lvl = mv[x] * (0.35 + 1.5 * (1 - L)) + 0.004; mc.setRGB(1.0 * lvl, 0.42 * lvl, 0.1 * lvl); marks.setColorAt(x * 2, mc); marks.setColorAt(x * 2 + 1, mc); } marks.instanceColor.needsUpdate = true;
    // how close is it?
    let near = 0; for (const b of beasts) if (['come', 'held', 'back'].includes(b.state)) near = Math.max(near, clamp((b.z + FAR) / LEN, 0, 1)); S.fear = damp(S.fear, near, 1.5, dt); breath.set(0.2 + S.fear * 0.3 + move * 0.05, dark ? 0.35 + S.fear * 0.8 : 0.08); breath.update(dt);
    const gone = S.over === 'lose' ? Math.max(0, 1 - S.overT / 2.6) : 1; coreGlow.userData.level.value = (0.5 + (1 - L) * 0.9) * (1 - S.fear * 0.55 * (0.7 + 0.3 * Math.sin(tNow * 9))) * gone; coreLight.intensity = (1 - L * 0.7) * 1.5 * (1 - S.fear * 0.5) * gone;
    torch.intensity = damp(torch.intensity, (dark || L < 0.25 ? 26 : 0) * gone, 5, dt); torch.position.copy(eye).addScaledVector(v.set(1, 0, 0).applyQuaternion(camera.quaternion), 0.16).setY(eye.y - 0.14); torch.target.position.lerp(tmp.copy(eye).addScaledVector(fwd, 6), 1 - Math.exp(-dt * 13)); torch.target.updateMatrixWorld();
    if (!S.over) { interact(); hud.stat(`<b>${Math.ceil(S.power)} s</b> of light left${S.carry ? `<br>Carrying ${S.carry} of 2` : ''}`); }
    else if (S.over === 'lose') { S.overT += dt; const t = S.overT, b = S.by; if (t < 4.4) { const f = b.f; f.visible = true; const a = Math.atan2(S.x - f.position.x, S.z - f.position.z), d = Math.hypot(S.x - f.position.x, S.z - f.position.z); if (d > 0.95) { const g = 0.75 * dt; f.position.x += Math.sin(a) * g; f.position.z += Math.cos(a) * g; f.pose(dt, { dist: g, walk: 1, slump: 0.4, hitch: 0.7 }); } else f.pose(dt, { slump: 0.3 }); let ty = Math.atan2(-(f.position.x - S.x), -(f.position.z - S.z)) - S.yaw; ty = Math.atan2(Math.sin(ty), Math.cos(ty)); S.yaw += ty * (1 - Math.exp(-dt * 1.1)); S.pitch = damp(S.pitch, 0.12, 1, dt); } if (!S.b1 && t > 1.5) { S.b1 = 1; sfx.breathOnce(v.copy(eye).addScaledVector(fwd, -0.5), 1.1, 0.8); } if (!S.b2 && t > 5) { S.b2 = 1; sfx.breathOnce(v.copy(eye).addScaledVector(fwd, -0.3), 1.2, 0.7); } post.u.fade.value = clamp((t - 2.2) / 2.2, 0, 1); if (t > 7 && !S.done) { S.done = 1; unlock(); finish({ won: false, title: 'It came all the way in', lines: [`You lasted ${orbit.n === 1 ? 'less than one orbit' : orbit.n === 2 ? 'one orbit' : 'two orbits'}.`, S.power < 1 ? 'The battery was empty. More cells would have bought you more light.' : `You still had ${Math.ceil(S.power)} seconds of light. It was in the ${NAMES[b.i]} corridor.`] }); } }
    // the hull settling as it cools
    S.tick -= dt; if (S.tick < 0) { S.tick = dark ? 2 + Math.random() * 6 : L < 1 ? 0.5 + Math.random() : 6 + Math.random() * 9; const a = Math.random() * 6.28; sfx.tick({ x: S.x + Math.cos(a) * 7, y: 2.5, z: S.z + Math.sin(a) * 7 }, 0.6); if (dark && Math.random() < 0.16) sfx.groan({ x: S.x + Math.cos(a) * 12, y: 0, z: S.z + Math.sin(a) * 12 }); }
    hud.update(dt);
  }
  return {
    start() { lock(); orbit.start(); }, resume() { lock(); }, update, render: () => post.render(), needsLock: true, orbit,
    dispose() { off(); hum.stop(); breath.stop(); hud.remove(); unlock(); duck(1, 0.2); post.dispose(); disposeScene(scene); },
    debug: { S, beasts, cells, levers, orbit, camera, scene, post, toWorld, NAMES, blocked, C0, FAR, torch, sun },
  };
}
