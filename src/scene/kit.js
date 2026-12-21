// Shared helpers for building toy-like props.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const cache = new Map();
export function paint(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!cache.has(key))
    cache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.72, ...opts }));
  return cache.get(key);
}

export function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, typeof material === "string" ? paint(material) : material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}

export const box = (w, h, d, material, x, y, z, r = 0.02) =>
  mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), material, x, y, z);

export const cyl = (r1, r2, h, material, x, y, z, seg = 32) =>
  mesh(new THREE.CylinderGeometry(r1, r2, h, seg), material, x, y, z);

export const ball = (r, material, x, y, z) =>
  mesh(new THREE.SphereGeometry(r, 28, 20), material, x, y, z);

export const tube = (points, r, material, closed = false) =>
  mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(points.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p))), closed),
      Math.max(12, points.length * 8), r, 10, closed),
    material);

export const lathe = (profile, material, x, y, z) =>
  mesh(new THREE.LatheGeometry(profile.map(([a, b]) => new THREE.Vector2(a, b)), 40), material, x, y, z);

export const group = (...children) => {
  const g = new THREE.Group();
  if (children.length) g.add(...children);
  return g;
};

// A canvas-backed texture. `draw(ctx, w, h)` can be called again to repaint.
export function canvasTexture(w, h, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const repaint = (fn = draw) => {
    fn(ctx, w, h);
    texture.needsUpdate = true;
  };
  if (draw) repaint();
  return { texture, ctx, repaint };
}

export const loadImage = (src) =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

export const DISPLAY = '"Bagel Fat One"';
export const TEXT = '"Onest Variable"';

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * t * (t * (t * 6 - 15) + 10);
};
// Frame-rate independent easing towards a target.
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));

// Deterministic random numbers so the room looks the same on every visit.
export function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
