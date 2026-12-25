// Josh, sculpted from signed distance fields. Modelled facing +z, sitting on a
// swivel chair whose post is at the local origin.
import * as THREE from "three";
import { CUBE } from "./cube.js";
import { sculpt, sphere, ellipsoid, capsule, torus, smin, smax, touch } from "./sdf.js";
import { ball, box, clamp, cyl, damp, group, matte, mesh, paint, random, tube } from "./kit.js";

const LOOK = {
  skin: "#efbd9b", blush: "#e58d76", brow: "#33211b", hair: "#3c2720", lips: "#dc957f", mouth: "#8a4a41", iris: "#4d5f58",
  tee: "#2e2d37", jeans: "#292c3a", shoes: "#24262f",
};

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UPPER = 0.36, FORE = 0.4, HEAD = V(0, 1.665, 0.03), HEAD_SCALE = 0.74;

/* ---------- Shapes ---------- */

const headSdf = (x, y, z) => {
  const ax = Math.abs(x);
  let d = ellipsoid(x, y, z, 0, 0.06, -0.015, 0.302, 0.365, 0.345);
  d = smin(d, ellipsoid(x, y, z, 0, -0.155, 0.08, 0.258, 0.205, 0.215), 0.12); // jaw
  d = smin(d, capsule(x, y, z, -0.05, -0.29, 0.185, 0.05, -0.29, 0.185, 0.08), 0.08); // chin
  d = smin(d, sphere(ax, y, z, 0.142, -0.08, 0.195, 0.108), 0.1); // cheeks
  d = smin(d, ellipsoid(x, y, z, 0, -0.17, 0.2, 0.15, 0.13, 0.092), 0.12); // round the mouth
  d = smax(d, -sphere(ax, y, z, 0.118, 0.045, 0.385, 0.075), 0.07); // eye sockets
  d = smin(d, capsule(x, y, z, 0, 0.07, 0.3, 0, -0.045, 0.372, 0.022, 0.044), 0.05); // nose
  d = smin(d, sphere(ax, y, z, 0.034, -0.056, 0.345, 0.027), 0.03); // nostrils
  let ear = ellipsoid(ax, y, z, 0.322, -0.03, -0.02, 0.042, 0.095, 0.064);
  ear = smax(ear, -sphere(ax, y, z, 0.387, -0.02, 0.005, 0.042), 0.03);
  return smin(d, ear, 0.03);
};

// Short, dark undercoat hugging the skull; the locks sit on top of it.
const scalpSdf = (x, y, z) => {
  let d = ellipsoid(x, y, z, 0, 0.06, -0.022, 0.338, 0.4, 0.368);
  d = smax(d, -smax(0.05 - z, y - 0.36 + x * x * 1.9, 0.03), 0.03); // face
  d = smax(d, -smax(smax(0.215 - Math.abs(x), y - 0.07, 0.04), -0.13 - z, 0.04), 0.03); // ears
  return smax(d, -0.27 - y - z * 0.1, 0.04); // nape
};

// Hair is sculpted the way statues do it: soft, overlapping clumps following
// the head from front to back, each with one swirl cut into it.
const RAD = Math.PI / 180;
// A point over the head: `side` degrees across (+ to his left), and `along`
// degrees from straight ahead (0), over the top (90), to the back (180).
const over = (side, along, lift) => {
  const c = Math.cos(side * RAD) * lift;
  return V(Math.sin(side * RAD) * 0.33 * lift, 0.06 + c * Math.sin(along * RAD) * 0.385, -0.022 + c * Math.cos(along * RAD) * 0.36);
};
const bump = (v, at, wide) => Math.exp(-(((v - at) / wide) ** 2));

function buildHair() {
  const size = 0.105, cut = 0.019, puff = 1, turns = 4.8;
  const rnd = random(11), curls = [];
  // Fullest on top at the front, out at the temples, and round the back
  const volume = (side, along) => 1 + puff * (0.1 * bump(along, 75, 45) * bump(side, 0, 50) + 0.15 * bump(Math.abs(side), 50, 17) * bump(along, 95, 45) + 0.06 * bump(along, 160, 50));
  const add = (side, along, r, long = 1.3, lift = volume(side, along) - r * 0.95 + 0.05) => {
    const c = over(side, along, lift);
    const flow = over(side * 0.97, along + 4, lift).sub(c).normalize();
    const out = c.clone().sub(V(0, 0.06, -0.022)).normalize();
    const across = V().crossVectors(out, flow).normalize();
    flow.crossVectors(across, out);
    curls.push({ c, flow, across, out, r, long, way: rnd() > 0.5 ? 1 : -1, phase: rnd() * 6.3, reach: r * long + 0.03 });
  };
  const rows = Math.round(1.75 / (size * 1.45));
  for (let j = 0; j <= rows; j++) {
    const row = j / rows, half = 64 - 25 * clamp((row - 0.62) / 0.35);
    const n = Math.max(2, Math.round((half * RAD * 0.66) / (size * 1.4)));
    for (let i = 0; i <= n; i++) {
      const side = ((i + (j & 1 ? 0.5 : 0)) / n) * 2 * half - half;
      if (side > half) continue;
      // The front row sits back from the hairline, more so towards the temples
      const front = 64 + 24 * clamp((Math.abs(side) - 14) / 40), along = front + (228 - front) * row;
      add(side + (rnd() - 0.5) * 5, along + (rnd() - 0.5) * 7, size * (0.85 + rnd() * 0.3) * (j ? 1 : 0.85), 1.2 + rnd() * 0.35);
    }
  }
  // Smaller ones growing straight out of the forehead, so there's no hard line
  for (let i = -5; i <= 5; i++) {
    const side = i * 11.5 + (rnd() - 0.5) * 6, r = 0.05 + rnd() * 0.022;
    add(side, 50 + (side / 14) ** 2 * 0.9 + (rnd() - 0.5) * 9, r, 1.35 + rnd() * 0.5, 0.97 + rnd() * 0.05);
  }

  const one = (k, x, y, z, near) => {
    const dx = x - k.c.x, dy = y - k.c.y, dz = z - k.c.z, far = k.reach + near;
    if (dx * dx + dy * dy + dz * dz > far * far) return 9;
    const u = (dx * k.flow.x + dy * k.flow.y + dz * k.flow.z) / k.long, v = dx * k.across.x + dy * k.across.y + dz * k.across.z, w = dx * k.out.x + dy * k.out.y + dz * k.out.z;
    const r = Math.sqrt(u * u + v * v), d = Math.sqrt(r * r + w * w * 1.1) - k.r;
    if (d > near + cut) return d - cut; // too far off for the swirl to matter
    return d + cut * Math.sin(Math.atan2(v, u) * k.way + (r / k.r) * turns + k.phase) * clamp(r / k.r / 0.35);
  };
  const hairSdf = (x, y, z) => {
    let d = scalpSdf(x, y, z);
    if (d < -0.06) return d; // deep inside
    if (d > 0.34) return d - 0.3; // well outside
    d = smin(d, capsule(Math.abs(x), y, z, 0.29, 0.17, 0.075, 0.297, 0.0, 0.088, 0.03, 0.017), 0.02); // sideburns
    for (const k of curls) d = smin(d, one(k, x, y, z, Math.min(d, 0.04) + 0.012), 0.012);
    return d;
  };
  // Darker down in the creases
  const tones = curls.map(() => 0.88 + rnd() * 0.3);
  return mesh(sculpt(hairSdf, [-0.6, -0.46, -0.64], [0.6, 0.7, 0.6], 0.0095, (x, y, z, c) => {
    let first = 9, second = 9, tone = 0.75;
    curls.forEach((k, i) => {
      const d = one(k, x, y, z, 0.05);
      if (d < first) (second = first), (first = d), (tone = tones[i]);
      else if (d < second) second = d;
    });
    if (first > 0.03) tone = 0.75;
    c.multiplyScalar(tone * (0.6 + 0.4 * clamp((second - first) / 0.03)));
  }), clay(LOOK.hair));
}

const neckSdf = (x, y, z) => capsule(x, y, z, 0, 1.2, -0.02, 0, 1.56, 0.02, 0.112, 0.108);

const teeSdf = (x, y, z) => {
  let d = capsule(x, y, z * 1.12, 0, 0.8, 0.01, 0, 1.12, -0.005, 0.26, 0.245);
  d = smin(d, capsule(x, y, z * 1.1, -0.225, 1.21, -0.01, 0.225, 1.21, -0.01, 0.11), 0.13);
  // Slack fabric gathering above the waist
  const low = clamp((0.98 - y) / 0.25);
  d += Math.sin(y * 46 + Math.sin(x * 9) * 1.6 + z * 7) * 0.004 * low;
  d = smin(d, torus(x, y, z * 1.1, 0, 0.66, 0.01, 0.235, 0.04), 0.03);
  d = smin(d, capsule(x, y, z, -0.13, 0.75, 0.0, 0.13, 0.75, 0.0, 0.165), 0.05); // over the hips
  const neck = y + z * 0.22;
  return smin(d, torus(x, neck, z, 0, 1.325, 0.0, 0.122, 0.027), 0.035);
};

const handSdf = (side) => (x, y, z) => {
  const s = x * side;
  let d = ellipsoid(x, y, z, 0, 0.004, 0.05, 0.068, 0.036, 0.075);
  for (let i = 0; i < 4; i++) {
    const f = (i - 1.5) * 0.034, long = [0.148, 0.165, 0.158, 0.135][i];
    d = smin(d, capsule(s, y, z, f, 0.01, 0.09, f * 1.3, 0.014, long - 0.03, 0.019, 0.018), 0.01);
    d = smin(d, capsule(s, y, z, f * 1.3, 0.014, long - 0.03, f * 1.35, -0.022, long + 0.006, 0.018, 0.0155), 0.008);
  }
  return smin(d, capsule(s, y, z, -0.045, -0.004, 0.03, -0.092, -0.016, 0.105, 0.024, 0.019), 0.025);
};

const shoeSdf = (x, y, z) => {
  let d = ellipsoid(x, y, z, 0, 0.055, 0.1, 0.092, 0.088, 0.175);
  d = smin(d, capsule(x, y, z, 0, 0.08, 0, 0, 0.15, -0.01, 0.08), 0.06);
  return smax(d, -y, 0.02);
};

const clay = (color, extra) => paint(color, { vertexColors: true, ...extra });
const SKIN = clay(LOOK.skin);

/* ---------- Head ---------- */

function buildHead() {
  const skin = new THREE.Color(LOOK.skin), blush = new THREE.Color(LOOK.blush);
  const ratio = new THREE.Color(blush.r / skin.r, blush.g / skin.g, blush.b / skin.b);
  const inverse = new THREE.Color(1 / skin.r, 1 / skin.g, 1 / skin.b), pink = new THREE.Color(LOOK.lips).multiply(inverse);
  const head = group(
    mesh(sculpt(headSdf, [-0.4, -0.42, -0.4], [0.4, 0.46, 0.46], 0.0072, (x, y, z, c) => {
      const cheek = Math.hypot((Math.abs(x) - 0.19) / 0.1, (y + 0.1) / 0.075);
      const nose = Math.hypot(x / 0.07, (y + 0.05) / 0.06);
      const ear = clamp((Math.abs(x) - 0.32) / 0.03);
      c.lerp(pink, 0.3 * clamp(1.5 - Math.hypot(x / 0.045, (y + 0.194) / 0.016)));
      c.lerp(ratio, clamp(z > 0 ? 0.42 * clamp(1.2 - Math.min(cheek, nose)) : 0) + ear * 0.45);
    }), SKIN),
    buildHair());

  const onFace = (x, y, lift = 0) => {
    const p = touch(headSdf, V(x, y, 0.8), V(0, 0, -1));
    p.z += lift;
    return p;
  };
  // All iris and pupil: any white and it turns into a stare
  const eyes = [-1, 1].map((s) => {
    const eye = group(
      ball(1, paint(LOOK.iris)),
      ball(0.7, paint("#1d1a1b"), 0, 0, 0.42),
      ball(0.25, paint("#ffffff", { emissive: "#ffffff" }), 0.3, 0.38, 0.86));
    eye.children.forEach((m) => (m.castShadow = false));
    eye.position.copy(onFace(s * 0.112, 0.03, -0.012));
    eye.rotation.y = s * 0.2;
    eye.scale.set(0.036, 0.043, 0.022);
    eye.userData.open = eye.scale.y;
    head.add(eye);
    return eye;
  });
  // A tapered, rounded line laid on the face
  const stroke = (line, fat, color) => {
    const { min, max } = new THREE.Box3().setFromPoints(line).expandByScalar(0.03);
    return mesh(sculpt((x, y, z) => {
      let d = 1;
      for (let i = 1; i < line.length; i++) d = smin(d, capsule(x, y, z, ...line[i - 1].toArray(), ...line[i].toArray(), fat[i - 1], fat[i]), 0.004);
      return d;
    }, min.toArray(), max.toArray(), 0.0045), clay(color));
  };
  for (const s of [-1, 1])
    head.add(stroke([[0.06, 0.133], [0.09, 0.14], [0.122, 0.142], [0.154, 0.134], [0.182, 0.116]].map(([x, y]) => onFace(s * x, y, 0.001)),
      [0.013, 0.0165, 0.0165, 0.013, 0.008], LOOK.brow));

  // Eyes shut, for when he's lost in it
  const lids = group(...[-1, 1].map((s) => tube([-1, -0.5, 0, 0.5, 1].map((t) => onFace(s * 0.112 + t * 0.037, 0.02 + 0.014 * t * t, 0.001)), 0.0055, LOOK.brow)));
  lids.visible = false;
  head.add(lids);
  // Mouth closed, corners just turned up
  const lips = [-1, -0.7, -0.35, 0, 0.35, 0.7, 1].map((t) => onFace(t * 0.064, -0.174 + 0.011 * t * t, -0.001));
  head.add(tube(lips, 0.0055, LOOK.mouth), ...[lips[0], lips.at(-1)].map((p) => ball(0.0055, LOOK.mouth, ...p)));
  return { head, eyes, lids };
}

/* ---------- Arms ---------- */

function buildArm(side) {
  const limb = (len, r1, r2, step = 0.016) =>
    sculpt((x, y, z) => capsule(x, y, z, 0, 0, 0, 0, 0, len, r1, r2), [-0.13, -0.13, -0.13], [0.13, 0.13, len + 0.12], step);
  const upper = group(
    mesh(limb(UPPER, 0.078, 0.07), SKIN),
    mesh(sculpt((x, y, z) => {
      let d = capsule(x, y, z, 0, 0, -0.01, 0, 0, 0.3, 0.108, 0.114);
      d = smax(d, z - 0.225, 0.02);
      return smin(d, torus(x, z, y, 0, 0.212, 0, 0.104, 0.013), 0.008); // hem
    }, [-0.16, -0.16, -0.16], [0.16, 0.16, 0.27], 0.0095), clay(LOOK.tee)));
  const fore = group(mesh(limb(FORE - 0.02, 0.071, 0.046), SKIN));
  if (side > 0) {
    // Gold watch, black strap, left wrist
    const strap = mesh(new THREE.CylinderGeometry(0.056, 0.0575, 0.042, 32), paint("#3a435f"), 0, 0, FORE - 0.075);
    strap.rotation.x = Math.PI / 2;
    const gold = paint("#d9a441");
    fore.add(strap, cyl(0.04, 0.042, 0.018, gold, 0, 0.058, FORE - 0.075), cyl(0.033, 0.033, 0.003, paint("#b98b45"), 0, 0.0685, FORE - 0.075));
  }
  const hand = mesh(sculpt(handSdf(side), [-0.13, -0.08, -0.05], [0.13, 0.08, 0.21], 0.0046), SKIN);
  return { side, upper, fore, hand, shoulder: V(side * 0.285, 1.205, 0), target: V(0, 0, 0), bend: V(0, 0, 0) };
}

const DOWN = V(0.7, -1, -0.2);
const to = V(), pole = V(), elbow = V(), wrist = V(), aim = V(), Z = V(0, 0, 1);

function solveArm({ side, shoulder, target, upper, fore, hand, bend }) {
  to.copy(target).sub(shoulder);
  const len = Math.min(to.length(), (UPPER + FORE) * 0.995);
  to.normalize();
  const along = (UPPER * UPPER - FORE * FORE + len * len) / (2 * len);
  pole.copy(bend).addScaledVector(to, -pole.dot(to)).normalize();
  elbow.copy(shoulder).addScaledVector(to, along).addScaledVector(pole, Math.sqrt(Math.max(0, UPPER * UPPER - along * along)));
  wrist.copy(shoulder).addScaledVector(to, len);
  upper.position.copy(shoulder);
  upper.quaternion.setFromUnitVectors(Z, aim.copy(elbow).sub(shoulder).normalize());
  fore.position.copy(elbow);
  fore.quaternion.setFromUnitVectors(Z, aim.copy(wrist).sub(elbow).normalize());
  hand.position.copy(wrist);
}

/* ---------- Chair ---------- */

function buildChair() {
  const fabric = paint("#495377"), metal = paint("#63719f");
  const back = mesh(sculpt((x, y, z) => {
    // A curved, softly padded shell
    const bend = z + 0.36 - x * x * 0.55 + (y - 0.95) * 0.12;
    const px = Math.max(0, Math.abs(x) - 0.2), py = Math.max(0, Math.abs(y - 0.95) - 0.14);
    return smax(Math.hypot(px, py) - 0.09, Math.abs(bend) - 0.032, 0.045);
  }, [-0.36, 0.66, -0.48], [0.36, 1.25, -0.18], 0.017), clay("#495377"));
  const chair = group(back, box(0.64, 0.12, 0.6, fabric, 0, 0.555, 0.03, 0.055), tube([[0, 0.5, -0.15], [0, 0.52, -0.38], [0, 0.85, -0.41]], 0.028, metal), cyl(0.035, 0.035, 0.38, metal, 0, 0.32, 0));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3, x = Math.cos(a), z = Math.sin(a);
    chair.add(tube([[0, 0.17, 0], [x * 0.18, 0.15, z * 0.18], [x * 0.36, 0.1, z * 0.36]], 0.026, metal), ball(0.048, "#3d4664", x * 0.36, 0.048, z * 0.36));
  }
  return chair;
}

/* ---------- Assembly ---------- */

export function createJosh() {
  const { head, eyes, lids } = buildHead();
  head.position.copy(HEAD);
  head.scale.setScalar(HEAD_SCALE);
  const body = group(
    mesh(sculpt(teeSdf, [-0.4, 0.58, -0.36], [0.4, 1.42, 0.36], 0.0095), clay(LOOK.tee)),
    mesh(sculpt(neckSdf, [-0.15, 1.12, -0.16], [0.15, 1.7, 0.16], 0.02), SKIN),
    head);
  const arms = [buildArm(-1), buildArm(1)];
  for (const a of arms) body.add(a.upper, a.fore, a.hand);

  const root = group(buildChair(), body);
  const denim = clay(LOOK.jeans);
  for (const s of [-1, 1]) {
    const leg = (x, y, z) => smin(
      capsule(x, y, z, 0.12, 0.72, 0.0, 0.15, 0.71, 0.4, 0.13, 0.108),
      capsule(x, y, z, 0.15, 0.71, 0.4, 0.17, 0.2, 0.42, 0.104, 0.085), 0.03);
    root.add(mesh(sculpt((x, y, z) => leg(x * s, y, z), [-0.32, 0.06, -0.17], [0.32, 0.88, 0.56], 0.02), denim));
    const shoe = mesh(sculpt(shoeSdf, [-0.13, -0.04, -0.13], [0.13, 0.27, 0.3], 0.016), clay(LOOK.shoes), s * 0.17, 0.01, 0.42);
    root.add(shoe);
  }

  let blinkAt = 2, turn = 0, nod = 0;
  // Leaning pivots at the hips. `upright` is his normal posture; anything that
  // should stay put while he leans goes through `steady` first.
  const HIP = 0.7, SLOUCH = 0.045, REACH = 0.52;
  const upright = new THREE.Matrix4().makeRotationX(SLOUCH), steady = new THREE.Matrix4(), level = new THREE.Quaternion();
  const grip = V(), turned = new THREE.Quaternion(), tilt = new THREE.Euler();
  return {
    root, head,
    /** Where a point fixed to his head goes as he leans (world space). */
    ride(point) {
      return root.localToWorld(root.worldToLocal(point).applyMatrix4(upright.clone().invert()).applyMatrix4(body.matrix));
    },
    /**
     * `act` is what the cube wants from him: see cube.js. `gig` is what the band
     * does: see band.js. `ears` is how much his hands are up at his headphones.
     * @returns how hard each hand is pressing, for the keyboard
     */
    update(t, dt, act, gig, ears = 0) {
      const lean = act.lean * REACH + gig.lean;
      body.rotation.set(SLOUCH + lean, 0, gig.sway);
      const from = V(0, HIP, 0).applyMatrix4(upright), to = V(0, HIP, 0).applyEuler(body.rotation);
      body.position.copy(from).sub(to);
      body.position.y += Math.sin(t * 1.6) * 0.004;
      body.updateMatrix();
      body.updateWorldMatrix(true, false);
      steady.copy(body.matrix).invert().multiply(upright);
      level.setFromAxisAngle(V(1, 0, 0), -lean);
      gig.follow(body);

      const press = arms.map((a) => {
        // Hands hop between keys in small, uneven bursts, with pauses to think.
        const s = a.side, beat = t * 10.5 + (s > 0 ? 1.7 : 0), w = s > 0 ? act.left : act.right;
        const busy = clamp(Math.sin(t * 0.8) * 3 + Math.sin(t * 0.31) + 2.1) * (act.look > 0.02 || gig.away || ears > 0.02 ? 0 : 1);
        const down = Math.abs(Math.sin(beat));
        a.target.set(
          s * 0.15 + Math.sin(beat * 0.37) * 0.032 * busy,
          1.128 + down * 0.022 * busy,
          0.585 + Math.sin(beat * 0.53) * 0.02 * busy).applyMatrix4(steady);
        a.hand.quaternion.setFromEuler(tilt.set(0.1 - down * 0.07 * busy, -s * 0.12, 0));
        if (w > 0) {
          // Palm flat against the side of the cube, fingers pointing away
          body.worldToLocal(grip.copy(act.at));
          grip.add(V(s * (CUBE / 2 + 0.036), -0.012, -0.085).applyQuaternion(level));
          grip.y += Math.sin(w * Math.PI) * 0.1;
          a.target.lerp(grip, w);
          turned.setFromEuler(tilt.set(act.twist * s * 0.22, -s * 0.1, -s * 1.4));
          a.hand.quaternion.slerp(turned, w);
        }
        a.hand.quaternion.premultiply(level);
        a.bend.copy(DOWN);
        a.bend.x *= s;
        if (gig.away) {
          // Hands in his lap while he rolls about, then on the instrument
          const h = s > 0 ? gig.left : gig.right;
          a.target.lerp(grip.set(s * 0.17, 0.9, 0.33), gig.lap);
          a.target.lerp(body.worldToLocal(grip.copy(h.at)), h.w);
          a.hand.quaternion.slerp(turned.copy(body.getWorldQuaternion(turned)).invert().multiply(h.q), h.w);
          if (h.pole) a.bend.lerp(h.pole, h.w);
        }
        if (ears) {
          // Up and round to the sides of his head, palms in
          grip.set(s * 0.52, -0.1, 0.02).applyMatrix4(head.matrix);
          grip.x += s * Math.sin(ears * Math.PI) * 0.12;
          a.target.lerp(grip, ears);
          a.hand.quaternion.slerp(turned.setFromEuler(tilt.set(-1.25, 0, -s * 1.5, "YXZ")), ears);
          tilt.order = "XYZ";
          a.bend.lerp(grip.set(s * 0.9, -0.5, 0.25), ears);
        }
        solveArm(a);
        return { side: s, x: a.target.x, busy, down: 1 - down };
      });
      // Eyes drift across the wide screen, with the odd glance at the keys.
      const glance = Math.sin(t * 0.43) > 0.86 ? 0.24 : 0, idle = 1 - act.look;
      turn = damp(turn, (Math.sin(t * 0.37) * 0.16 + Math.sin(t * 0.9) * 0.04) * idle - act.lean * 0.2, 4, dt);
      nod = damp(nod, (glance + 0.02) * idle + act.look * 0.4 - lean * 0.8, 5, dt);
      if (gig.away) {
        turn = damp(turn, gig.turn, 9, dt);
        nod = damp(nod, gig.nod, 14, dt);
      }
      head.rotation.set(nod + Math.sin(t * 1.6) * 0.006, turn, Math.sin(t * 0.5) * 0.018 * (1 - gig.lap));
      if (t > blinkAt + 0.15) blinkAt = t + 1.8 + ((t * 7919) % 1) * 3;
      lids.visible = gig.shut;
      for (const e of eyes) e.visible = !gig.shut;
      for (const e of eyes) e.scale.y = t > blinkAt ? 0.006 : e.userData.open;
      return press;
    },
  };
}
