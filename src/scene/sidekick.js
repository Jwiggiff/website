// Sidekick, Shopify's assistant, as a clay figure. The face follows his icon: a
// squarish head, a sweep of hair with two spikes, a domino mask and a smile.
import * as THREE from "three";
import { cyl, clamp, fuse, group, lerp, matte, mesh, paint, tube } from "./kit.js";
import { capsule, ellipsoid, sculpt, smax, smin } from "./sdf.js";

const FACE = "#fbf1ff", HAIR = "#4a27c4", SUIT = "#8a5cff", DEEP = "#3a1d9e", CAPE = ["#8a5cff", "#4b8dff", "#35d0ba"];

// All in head heights, with the middle of the head at the origin
const skull = (x, y, z) => {
  const r = 0.27, qx = Math.abs(x) - (0.465 - Math.max(0, -y) * 0.1) + r, qy = Math.abs(y) - 0.49 + r, qz = Math.abs(z) - 0.4 + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
};
const mask = (x, y, z) => {
  const ax = Math.abs(x);
  let band = smin(ellipsoid(ax, y, 0, 0.29, -0.085, 0, 0.215, 0.17, 1), ellipsoid(ax, y, 0, 0, -0.072, 0, 0.2, 0.062, 1), 0.06);
  band = Math.min(band, Math.max(Math.abs(y + 0.07) - 0.06, 0.3 - ax)); // the strap, round the back
  const eye = 0.082 - Math.hypot(ax - 0.262, y + 0.085);
  return smax(smax(skull(x, y, z) - 0.018, band, 0.012), z > 0 ? eye : -1, 0.008);
};
const hair = (x, y, z) => {
  // Everything over the top and back, cut to a hairline at the front
  const back = clamp((0.2 - z) / 0.4), side = Math.max(0, Math.abs(x) - 0.3);
  const line = 0.255 - side * side * 5 - back * back * (3 - 2 * back) * 0.4;
  let d = smax(skull(x, y, z) - 0.05, line - y, 0.03);
  const spike = (sx, tip, wide) => {
    const up = clamp((y - tip) / (0.3 - tip));
    return Math.max(Math.abs(x - sx - (1 - up) * 0.015) - wide * up, y - 0.32, tip - y, skull(x, y, z) - 0.045, 0.1 - z) * 0.7;
  };
  d = smin(d, Math.min(spike(-0.235, 0.09, 0.085), spike(-0.075, 0.145, 0.07)), 0.012);
  // Volume swept up and over to one side
  d = smin(d, ellipsoid(x, y, z, -0.05, 0.4, 0.03, 0.4, 0.15, 0.36), 0.06);
  return smin(d, ellipsoid(x, y, z, 0.41, 0.25, 0.02, 0.12, 0.2, 0.3), 0.05);
};

export function createSidekick() {
  const LOW = [-0.6, -0.56, -0.5], HIGH = [0.6, 0.64, 0.5];
  const clay = (c) => paint(c, { vertexColors: true });
  const smile = Array.from({ length: 7 }, (_, i) => {
    const t = i / 3 - 1;
    return [t * 0.115, -0.318 + t * t * 0.045, 0.385];
  });
  const head = group(
    mesh(sculpt(skull, LOW, HIGH, 0.03), clay(FACE)), mesh(sculpt(mask, LOW, HIGH, 0.0105), clay(HAIR)), mesh(sculpt(hair, LOW, HIGH, 0.013), clay(HAIR)),
    tube(smile, 0.03, DEEP));
  head.position.y = 1.18;

  const part = (...a) => mesh(sculpt((x, y, z) => capsule(x, y, z, ...a), [-0.3, -0.5, -0.3], [0.3, 0.3, 0.3], 0.022), SUIT);
  const torso = mesh(sculpt((x, y, z) => smin(ellipsoid(x, y, z, 0, 0.47, 0, 0.2, 0.25, 0.155), ellipsoid(x, y, z, 0, 0.32, 0, 0.17, 0.12, 0.145), 0.05), [-0.3, 0.1, -0.25], [0.3, 0.8, 0.25], 0.022), clay(SUIT));
  const belt = cyl(0.203, 0.203, 0.055, "#ffd23f", 0, 0.345, 0, 20);
  belt.scale.z = 0.82;
  const limb = (x, y, length, fat, end) => {
    const tip = mesh(new THREE.SphereGeometry(end, 14, 10), DEEP, 0, -length, end > 0.08 ? 0.02 : 0);
    if (end > 0.08) tip.scale.set(0.9, 0.75, 1.25);
    const l = fuse(group(part(0, 0, 0, 0, -length, 0, fat, fat * 0.9), tip));
    l.position.set(x, y, 0);
    return l;
  };
  const legs = [-1, 1].map((s) => limb(s * 0.09, 0.27, 0.2, 0.07, 0.092)), arms = [-1, 1].map((s) => limb(s * 0.2, 0.58, 0.25, 0.055, 0.075));

  // The cape: a sheet that hangs from his shoulders and trails behind him
  const COLS = 8, ROWS = 9, sheet = new THREE.PlaneGeometry(1, 1, COLS, ROWS), at = sheet.attributes.position;
  const tones = CAPE.map((c) => new THREE.Color(c)), tone = new THREE.Color(), shades = [];
  for (let i = 0; i < at.count; i++) {
    const v = Math.floor(i / (COLS + 1)) / ROWS;
    tone.lerpColors(tones[v < 0.5 ? 0 : 1], tones[v < 0.5 ? 1 : 2], (v * 2) % 1 || +(v === 1));
    shades.push(tone.r, tone.g, tone.b);
  }
  sheet.setAttribute("color", new THREE.Float32BufferAttribute(shades, 3));
  const cape = mesh(sheet, matte({ vertexColors: true, side: THREE.DoubleSide }));
  cape.frustumCulled = false;

  const root = group(head, torso, belt, ...legs, ...arms, cape);
  let stride = 0, blow = 0, hop = 0;
  return {
    root,
    hop() { hop ||= 0.001; },
    /** `going` is how fast he's walking (0 to 1), `cast` how far his arm is up. */
    update(t, dt, going, cast) {
      stride += dt * 11 * going;
      blow += (going - blow) * Math.min(1, dt * 4);
      if (hop) hop = hop + dt * 2 > 1 ? 0 : hop + dt * 2;
      const step = Math.sin(stride) * going, idle = Math.sin(t * 2.2);
      const up = Math.sin(hop * Math.PI) * 0.4 + Math.abs(Math.cos(stride)) * 0.05 * going;
      root.children.forEach((c) => (c.userData.y ??= c.position.y));
      for (const c of root.children) c.position.y = c.userData.y + up;
      legs.forEach((l, i) => (l.rotation.x = step * (i ? 0.75 : -0.75)));
      // One arm goes up to work; the other sits on his hip
      arms[0].rotation.set(lerp(step * 0.7, -1.95 + Math.sin(t * 14) * 0.16, cast), 0, lerp(-0.35, -0.2, cast));
      arms[0].scale.y = 1 + cast * 0.75; // it has to reach past that head
      arms[1].rotation.set(-step * 0.7, 0, lerp(0.35, 0.9, cast));
      head.rotation.set(-cast * 0.14, 0, step * 0.05 + idle * 0.02);
      for (let i = 0; i < at.count; i++) {
        const u = (i % (COLS + 1)) / COLS - 0.5, v = Math.floor(i / (COLS + 1)) / ROWS;
        const wave = Math.sin(t * (3 + blow * 6) - v * 4 + u * 3) * (0.02 + blow * 0.045) * v;
        at.setXYZ(i, u * (0.34 + v * 0.36), 0.68 - v * (0.56 - blow * 0.12), -0.13 - v * (0.13 + blow * 0.27) + u * u * (0.5 - v * 0.3) + wave);
      }
      at.needsUpdate = true;
      sheet.computeVertexNormals();
    },
  };
}
