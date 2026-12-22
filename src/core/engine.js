import * as THREE from 'three/webgpu';
import { pass, mrt, output, normalView, uniform, uv, vec2, vec3, vec4, float, mix, smoothstep, dot, fract, sin, floor, time, screenUV, renderOutput, screenCoordinate, clamp, max } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { godrays } from 'three/addons/tsl/display/GodraysNode.js';
import { gaussianBlur } from 'three/addons/tsl/display/GaussianBlurNode.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';

export let renderer;
export async function initRenderer(el) {
  renderer = new THREE.WebGPURenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  await renderer.init(); el.appendChild(renderer.domElement); resize(); return renderer;
}
export let quality = 1;
export function setQuality(q) { quality = q; resize(); }
const hooks = new Set();
export function onResize(fn) { hooks.add(fn); return () => hooks.delete(fn); }
export function resize() {
  const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5) * quality); renderer.setSize(w, h); hooks.forEach((f) => f(w, h));
}

// The look of the whole game: contact shadow, light shafts, soft glow, then film-like finishing.
export function makePost(scene, camera, { rays = null, useAO = true, bloomStrength = 0.35, rayColor = 0xffe2b8 } = {}) {
  const u = {
    exposure: uniform(1), vignette: uniform(0.5), grain: uniform(0.05), fade: uniform(0), shafts: uniform(0), tint: uniform(new THREE.Color(1, 1, 1)), sat: uniform(1), lift: uniform(0), smear: uniform(0),
    rayTint: uniform(new THREE.Color(rayColor)),
  };
  const sp = pass(scene, camera); const nodes = [];
  if (useAO) sp.setMRT(mrt({ output, normal: normalView }));
  const color = sp.getTextureNode('output'), depth = sp.getTextureNode('depth');
  let c = color.rgb;
  if (useAO) {
    const a = ao(depth, sp.getTextureNode('normal'), camera); a.resolutionScale = 0.5; a.radius.value = 0.45; a.thickness.value = 0.8; a.scale.value = 1.15; nodes.push(a);
    c = c.mul(mix(float(1), a.getTextureNode().r, 0.9));
  }
  if (rays) {
    const g = godrays(depth, camera, rays); g.density.value = 0.42; g.maxDensity.value = 0.55; g.distanceAttenuation.value = 0.0; g.raymarchSteps.value = 40; g.resolutionScale = 0.5; nodes.push(g);
    const b = gaussianBlur(g.getTextureNode(), 1.2, 4); nodes.push(b);
    c = c.add(vec3(u.rayTint).mul(b.r).mul(u.shafts).mul(smoothstep(-24, -11, sp.getViewZNode())));
  }
  const bl = bloom(vec4(c, 1), bloomStrength, 0.6, 0.85); nodes.push(bl);
  c = c.add(bl.rgb).mul(u.exposure);
  const lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(lum), c, u.sat).mul(vec3(u.tint));
  const shown = fxaa(renderOutput(vec4(c, 1), renderer.toneMapping, renderer.outputColorSpace));
  const d = screenUV.sub(0.5).mul(vec2(1.05, 1)).length();
  let f = shown.rgb.mul(float(1).sub(smoothstep(0.28, 0.92, d).mul(u.vignette).mul(1.5).clamp(0, 1)));
  const n = fract(sin(dot(floor(screenCoordinate.xy.div(1.5)).add(floor(time.mul(24)).mul(17.13)), vec2(12.9898, 78.233))).mul(43758.5453)).sub(0.5);
  f = f.add(n.mul(u.grain).mul(mix(float(1), float(0.35), clamp(dot(f, vec3(0.33)).mul(2), 0, 1)))).add(vec3(0.62, 0.7, 0.66).mul(u.lift));
  const pipe = new THREE.RenderPipeline(renderer, vec4(max(f, 0).mul(float(1).sub(u.fade)), 1)); pipe.outputColorTransform = false;
  return { pipe, u, render: () => pipe.render(), dispose() { nodes.forEach((x) => x.dispose?.()); sp.dispose?.(); pipe.dispose(); } };
}

export function disposeScene(scene, keep = new Set()) {
  scene.traverse((o) => { o.dispose?.call?.(o); if (o.geometry && !keep.has(o.geometry)) o.geometry.dispose(); o.shadow?.dispose?.(); });
}
