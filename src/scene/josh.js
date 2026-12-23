// Josh, sculpted from signed distance fields. Modelled facing +z, sitting on a
// swivel chair whose post is at the local origin.
import * as THREE from "three";
import { CUBE } from "./cube.js";
import { sculpt, sphere, ellipsoid, capsule, torus, smin, smax, touch } from "./sdf.js";
import { ball, box, clamp, cyl, damp, group, matte, mesh, paint, random, tube } from "./kit.js";

const LOOK = {
  skin: "#efbd9b", blush: "#e58d76", hair: "#3d241b", hairLight: "#4d2f22", iris: "#6f8ea3",
  tee: "#2e2d37", jeans: "#292c3a", shoes: "#24262f",
};

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UPPER = 0.36, FORE = 0.4, HEAD = V(0, 1.665, 0.03), HEAD_SCALE = 0.74;

/* ---------- Shapes ---------- */

const headSdf = (x, y, z) => {
  const ax = Math.abs(x);
  let d = ellipsoid(x, y, z, 0, 0.05, -0.01, 0.31, 0.365, 0.345);
  d = smin(d, ellipsoid(x, y, z, 0, -0.2, 0.09, 0.2, 0.17, 0.19), 0.16); // jaw
  d = smin(d, sphere(ax, y, z, 0.16, -0.1, 0.17, 0.135), 0.1); // cheeks
  d = smin(d, capsule(x, y, z, 0, 0.03, 0.32, 0, -0.04, 0.37, 0.026, 0.044), 0.05); // nose
  let ear = ellipsoid(ax, y, z, 0.33, -0.03, -0.02, 0.04, 0.09, 0.062);
  ear = smax(ear, -sphere(ax, y, z, 0.387, -0.02, 0.005, 0.042), 0.03);
  return smin(d, ear, 0.03);
};

// Short, dark undercoat hugging the skull; the locks sit on top of it.
const scalpSdf = (x, y, z) => {
  let d = ellipsoid(x, y, z, 0, 0.06, -0.022, 0.338, 0.4, 0.368);
  const side = clamp((Math.abs(x) - 0.2) / 0.1);
  d = smax(d, -smax(0.05 - z, y - 0.3 + side * 0.1, 0.03), 0.03); // face
  d = smax(d, -smax(smax(0.215 - Math.abs(x), y - 0.07, 0.04), -0.13 - z, 0.04), 0.03); // ears
  return smax(d, -0.27 - y - z * 0.1, 0.04); // nape
};

// The hair is one smooth mass of long strands, all combed the same way: up off
// the forehead, back over the top, and in towards the nape.
const RAD = Math.PI / 180;
// A point over the top of the head: `side` degrees across (+ to his left), and
// `along` degrees from straight ahead (0), over the top (90), to the back (180).
const over = (side, along, lift) => {
  const c = Math.cos(side * RAD) * lift;
  return V(Math.sin(side * RAD) * 0.338 * lift, 0.06 + c * Math.sin(along * RAD) * 0.4, -0.022 + c * Math.cos(along * RAD) * 0.368);
};
// A point round the side of the head: `turn` degrees from the back, `drop` from the crown.
const round = (turn, drop, lift) => {
  const r = Math.sin(drop * RAD) * lift;
  return V(r * Math.sin(turn * RAD) * 0.338, 0.06 + Math.cos(drop * RAD) * 0.4 * lift, -0.022 - r * Math.cos(turn * RAD) * 0.368);
};

function strand(points, fat, root = 0.42) {
  const N = 12, line = new THREE.CatmullRomCurve3(points).getPoints(N), ball = new THREE.Sphere().setFromPoints(line);
  const size = line.map((_, i) => {
    const t = i / N;
    return fat * Math.min(root + t * 2.2, 1) * (0.1 + 0.9 * Math.sqrt(clamp((1 - t) / 0.42)));
  });
  return { line, size, mid: ball.center, reach: ball.radius + fat, gap: fat + Math.max(...line.slice(1).map((p, i) => p.distanceTo(line[i]))) / 2 };
}

function buildHair() {
  const rnd = random(5), waves = [];
  // Rises at the hairline, rolls back, then settles against the head
  const height = (along) => 1 + 0.17 * Math.sin(clamp((along - 28) / 150) * Math.PI) ** 0.7;
  const back = (side, from, to, fat, lift, flick) => waves.push(strand([0, 1, 2, 3, 4, 5, 6].map((i) => {
    const t = i / 6, along = from + (to - from) * t;
    // They all wind together, and draw in towards the nape
    const sway = Math.sin(along * 0.05 + side * 0.012) * 8.5, roll = Math.sin(along * 0.075 + side * 0.03) * 0.028;
    return over(side * (1 - 0.35 * clamp((along - 130) / 100)) + sway, along, height(along) + roll + lift + (i === 6 ? flick : 0) - (i ? 0 : 0.13)); // rooted under the hairline
  }), fat));
  for (const [side, from, to] of [[-54, 50, 212], [-35, 41, 230], [-15, 36, 238], [6, 38, 233], [26, 37, 236], [46, 46, 216]])
    back(side, from, to, 0.088, -0.03, 0.2);
  // A looser layer on top, stopping at different lengths
  for (const [side, from, to] of [[-44, 56, 168], [-24, 40, 205], [-4, 44, 178], [17, 39, 212], [37, 52, 184]])
    back(side, from, to, 0.074, 0.065, 0.13);
  // Sides: from the temple, over the ear and tucked in behind it
  for (const s of [-1, 1]) {
    waves.push(strand([round(s * 128, 60, 1), round(s * 108, 58, 1.05), round(s * 82, 66, 1.07), round(s * 60, 84, 1.06), round(s * 46, 106, 1.03), round(s * 40, 124, 1.24)], 0.072));
    waves.push(strand([round(s * 122, 68, 0.98), round(s * 102, 68, 1.01), round(s * 80, 74, 1.03), round(s * 64, 92, 1.02), round(s * 56, 116, 1.04)], 0.056));
    waves.push(strand([round(s * 90, 50, 1.02), round(s * 64, 62, 1.06), round(s * 42, 84, 1.05), round(s * 28, 108, 1.03), round(s * 20, 128, 1.24)], 0.082));
  }

  // Anything further off than `near` can't matter, so don't measure it properly
  const one = (w, x, y, z, near) => {
    const dx = x - w.mid.x, dy = y - w.mid.y, dz = z - w.mid.z, r = w.reach + near;
    if (r <= 0 || dx * dx + dy * dy + dz * dz > r * r) return 9;
    let d = 1;
    for (let i = 1; i < w.line.length; i++) {
      const p = w.line[i - 1], q = w.line[i];
      const ex = x - (p.x + q.x) / 2, ey = y - (p.y + q.y) / 2, ez = z - (p.z + q.z) / 2, far = w.gap + near;
      if (ex * ex + ey * ey + ez * ez > far * far) continue;
      d = Math.min(d, capsule(x, y, z, p.x, p.y, p.z, q.x, q.y, q.z, w.size[i - 1], w.size[i]));
    }
    return d;
  };
  // Creases between waves stay soft but readable
  const hairSdf = (x, y, z) => {
    let d = scalpSdf(x, y, z);
    if (d < -0.06) return d; // deep inside
    if (d > 0.34) return d - 0.3; // well outside
    for (const w of waves) d = smin(d, one(w, x, y, z, Math.min(d, 0.04) + 0.014), 0.014);
    return d;
  };
  // Each wave a slightly different brown, darker where it tucks under the next
  const tones = waves.map(() => 0.82 + rnd() * 0.3);
  return mesh(sculpt(hairSdf, [-0.6, -0.46, -0.64], [0.6, 0.7, 0.62], 0.0135, (x, y, z, c) => {
    let first = 9, second = 9, tone = 0.7;
    waves.forEach((w, i) => {
      const d = one(w, x, y, z, 0.05);
      if (d < first) (second = first), (first = d), (tone = tones[i]);
      else if (d < second) second = d;
    });
    if (first > 0.03) tone = 0.7;
    c.multiplyScalar(tone * (0.62 + 0.38 * clamp((second - first) / 0.035)));
  }), clay(LOOK.hairLight));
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
  const head = group(
    mesh(sculpt(headSdf, [-0.44, -0.42, -0.4], [0.44, 0.46, 0.46], 0.0155, (x, y, z, c) => {
      const cheek = Math.hypot((Math.abs(x) - 0.19) / 0.1, (y + 0.09) / 0.08);
      const nose = Math.hypot(x / 0.07, (y + 0.05) / 0.06);
      const ear = clamp((Math.abs(x) - 0.32) / 0.03);
      c.lerp(ratio, clamp(z > 0 ? 0.55 * clamp(1.2 - Math.min(cheek, nose)) : 0) + ear * 0.45);
    }), SKIN),
    buildHair());

  const onFace = (x, y, lift = 0) => {
    const p = touch(headSdf, V(x, y, 0.8), V(0, 0, -1));
    p.z += lift;
    return p;
  };
  const eyes = [-1, 1].map((s) => {
    const eye = group(
      ball(1, paint("#ffffff")),
      ball(0.62, paint(LOOK.iris), 0, 0, 0.5),
      ball(0.36, paint("#39415d"), 0, 0, 0.82),
      ball(0.12, paint("#ffffff", { emissive: "#ffffff" }), 0.2, 0.25, 1.12),
      mesh(new THREE.SphereGeometry(1.2, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.3), paint(LOOK.skin)));
    eye.children.at(-1).rotation.x = 0.2;
    eye.children.forEach((m) => (m.castShadow = false));
    eye.position.copy(onFace(s * 0.125, 0.045, -0.018));
    eye.rotation.y = s * 0.22;
    eye.scale.set(0.05, 0.043, 0.036);
    head.add(eye);
    return eye;
  });
  for (const s of [-1, 1])
    head.add(tube([0.058, 0.09, 0.13, 0.17, 0.2].map((x, i) => onFace(s * x, [0.128, 0.139, 0.146, 0.138, 0.12][i], 0.002)), 0.021, LOOK.hair));

  // Open grin: a strip stretched between two curves drawn on the face.
  const strip = (top, bottom, half, lift, color) => {
    const pos = [], idx = [], n = 22;
    for (let i = 0; i <= n; i++) {
      const x = ((i / n) * 2 - 1) * half;
      for (const y of [top(x / half), bottom(x / half)]) pos.push(...onFace(x, y, lift).toArray());
      if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = mesh(g, paint(color, { side: THREE.DoubleSide }));
    m.castShadow = false;
    return m;
  };
  const upper = (t) => -0.178 + t * t * 0.04;
  head.add(
    strip(upper, (t) => -0.232 + t * t * 0.094, 0.118, 0.004, "#7a2c33"),
    strip(upper, (t) => -0.206 + t * t * 0.068, 0.108, 0.007, "#fffaf2"));
  return { head, eyes };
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
  return { side, upper, fore, hand, shoulder: V(side * 0.285, 1.205, 0), target: V(0, 0, 0) };
}

const to = V(), pole = V(), elbow = V(), wrist = V(), aim = V(), Z = V(0, 0, 1);

function solveArm({ side, shoulder, target, upper, fore, hand }) {
  to.copy(target).sub(shoulder);
  const len = Math.min(to.length(), (UPPER + FORE) * 0.995);
  to.normalize();
  const along = (UPPER * UPPER - FORE * FORE + len * len) / (2 * len);
  pole.set(side * 0.7, -1, -0.2).addScaledVector(to, -pole.dot(to)).normalize();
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
  const { head, eyes } = buildHead();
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
     * `act` is what the cube wants from him: see cube.js.
     * @returns how hard each hand is pressing, for the keyboard
     */
    update(t, dt, act) {
      const lean = act.lean * REACH;
      body.rotation.x = SLOUCH + lean;
      const from = V(0, HIP, 0).applyMatrix4(upright), to = V(0, HIP, 0).applyAxisAngle(V(1, 0, 0), SLOUCH + lean);
      body.position.copy(from).sub(to);
      body.position.y += Math.sin(t * 1.6) * 0.004;
      body.updateMatrix();
      body.updateWorldMatrix(true, false);
      steady.copy(body.matrix).invert().multiply(upright);
      level.setFromAxisAngle(V(1, 0, 0), -lean);

      const press = arms.map((a) => {
        // Hands hop between keys in small, uneven bursts, with pauses to think.
        const s = a.side, beat = t * 10.5 + (s > 0 ? 1.7 : 0), w = s > 0 ? act.left : act.right;
        const busy = clamp(Math.sin(t * 0.8) * 3 + Math.sin(t * 0.31) + 2.1) * (act.look > 0.02 ? 0 : 1);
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
        solveArm(a);
        return { side: s, x: a.target.x, busy, down: 1 - down };
      });
      // Eyes drift across the wide screen, with the odd glance at the keys.
      const glance = Math.sin(t * 0.43) > 0.86 ? 0.24 : 0, idle = 1 - act.look;
      turn = damp(turn, (Math.sin(t * 0.37) * 0.16 + Math.sin(t * 0.9) * 0.04) * idle - act.lean * 0.2, 4, dt);
      nod = damp(nod, (glance + 0.02) * idle + act.look * 0.4 - lean * 0.8, 5, dt);
      head.rotation.set(nod + Math.sin(t * 1.6) * 0.006, turn, Math.sin(t * 0.5) * 0.018);
      if (t > blinkAt + 0.15) blinkAt = t + 1.8 + ((t * 7919) % 1) * 3;
      for (const e of eyes) e.scale.y = t > blinkAt ? 0.006 : 0.043;
      return press;
    },
  };
}
