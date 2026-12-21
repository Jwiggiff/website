// Lighting for a whole working day. Every value is keyed by hour and blended.
import * as THREE from "three";
import { clamp, lerp } from "./kit.js";

//        hour  page bg    window sky  city       sun        int  from (x, y, z)     sky fill   floor fill  fill  env  lamp screen
const KEYS = [
  [9,     "#cfeaff", "#a9defa", "#7fb0ea", "#fff0d2", 5.6, [-6, 4.6, 2.6],  "#eaf4ff", "#ffd9b0", 1.15, 0.36, 0,    0.1],
  [13,    "#c4e6ff", "#8fd3fb", "#6fa4e6", "#fff6e4", 5.6, [-5, 5.4, 2.8],  "#eef6ff", "#ffdcb8", 1.25,  0.38, 0,    0.1],
  [16,    "#ffe2b8", "#ffdca0", "#e8a27a", "#ffd79a", 4.8, [-6, 4.4, 2.0],  "#fff0dc", "#ffc79a", 1.4,  0.4,  0,    0.15],
  [18.5,  "#ffab7d", "#ff9d6e", "#a8557f", "#ff9a5c", 4.6, [-7, 3.4, 1.6],  "#ffd2c4", "#d98aa0", 1.0,  0.3,  0.45, 0.4],
  [20,    "#5a4a9c", "#6b56b0", "#33306f", "#a98bff", 1.5, [-7, 4.2, 2.0],  "#9d8fe0", "#5a4a8c", 0.95, 0.22, 1,    0.8],
  [24,    "#1b1d4a", "#1e2358", "#0f1235", "#7f9bff", 1.3, [-6, 5.0, 2.6],  "#7280dd", "#3a3374", 0.85, 0.16, 1,    1],
].map(([hour, bg, sky, city, sun, sunI, dir, hemi, ground, hemiI, env, lamp, screen]) => ({
  hour, sunI, dir, hemiI, env, lamp, screen,
  ...Object.fromEntries(Object.entries({ bg, sky, city, sun, hemi, ground }).map(([k, v]) => [k, new THREE.Color(v)])),
}));

export function createDaylight(scene, shadowSize) {
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(sun.shadow.camera, { left: -4.2, right: 4.2, top: 4, bottom: -4, near: 1, far: 16 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 4;
  sun.target.position.set(0, 1.2, 0.6);

  // The open side of the room lets in a soft front light, so faces read.
  const front = new THREE.DirectionalLight("#fff4ea", 0.9);
  front.position.set(4, 4, 7);
  const hemi = new THREE.HemisphereLight();
  const lamp = new THREE.SpotLight("#ffd08a", 0, 5, 1.05, 0.7, 1.6);
  lamp.position.set(-0.98, 1.66, -0.41);
  lamp.target.position.set(-1.0, 0, 0.05);
  const glow = new THREE.PointLight("#9fb2ff", 0, 4.5, 1.6);
  glow.position.set(0, 1.75, 0.05);
  // Overhead spot that follows whatever the page is talking about.
  const focus = new THREE.SpotLight("#ffe3b8", 0, 7, 0.36, 0.9, 1.2);
  scene.add(sun, sun.target, front, hemi, lamp, lamp.target, glow, focus, focus.target);

  const bg = new THREE.Color(), sky = new THREE.Color(), city = new THREE.Color();
  scene.background = bg;

  return {
    bg, sky, city, focus,
    set(hour) {
      const i = clamp(KEYS.findIndex((k) => k.hour > hour) - 1, 0, KEYS.length - 2);
      const last = hour >= KEYS.at(-1).hour;
      const a = KEYS[last ? KEYS.length - 2 : i], b = KEYS[last ? KEYS.length - 1 : i + 1];
      const f = clamp((hour - a.hour) / (b.hour - a.hour));
      const mix = (k) => lerp(a[k], b[k], f);
      bg.lerpColors(a.bg, b.bg, f);
      sky.lerpColors(a.sky, b.sky, f);
      city.lerpColors(a.city, b.city, f);
      sun.color.lerpColors(a.sun, b.sun, f);
      sun.intensity = mix("sunI");
      sun.position.set(...a.dir.map((v, n) => lerp(v, b.dir[n], f)));
      hemi.color.lerpColors(a.hemi, b.hemi, f);
      hemi.groundColor.lerpColors(a.ground, b.ground, f);
      hemi.intensity = mix("hemiI");
      front.intensity = lerp(0.9, 1.0, mix("lamp"));
      scene.environmentIntensity = mix("env");
      lamp.intensity = mix("lamp") * 7;
      glow.intensity = mix("screen") * 3.2;
      return mix("lamp");
    },
  };
}
