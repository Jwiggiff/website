// Josh, sculpted from signed distance fields. Modelled facing +z, sitting on a
// swivel chair whose post is at the local origin.
import * as THREE from "three";
import { CUBE } from "./cube.js";
import { sculpt, sphere, ellipsoid, capsule, torus, smin, smax, touch } from "./sdf.js";
import { ball, box, clamp, cyl, damp, group, matte, mesh, paint, random, tube } from "./kit.js";

const LOOK = {
  skin: "#efbd9b", blush: "#e58d76", hair: "#3d241b", hairLight: "#6a4330", iris: "#6f8ea3",
  tee: "#7fa9d1", jeans: "#4a5788", shoes: "#f3f3f5",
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

// One lock of hair: a flat, tapered ribbon with a lazy S-bend, kept
// chunky so the hair reads as a few big shapes. Runs along +x, about one unit long, and curves
// down with the head; +y points away from the scalp.
function lockGeometry(rnd) {
  const SEG = 7, RAD = 6, phase = rnd() * 6, sway = 0.1 + rnd() * 0.1;
  const pts = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    return V(t, Math.sin(t * Math.PI) * 0.13 - 0.42 * t * t - 0.03, Math.sin(phase + t * 6.6) * sway * (0.3 + t));
  });
  const curve = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(curve, SEG, 1, RAD);
  const p = g.attributes.position, c = V(), v = V();
  for (let i = 0; i <= SEG; i++) {
    const t = i / SEG;
    curve.getPointAt(t, c);
    const thick = Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.78)) ** 0.75 + 0.01;
    for (let k = 0; k <= RAD; k++) {
      const n = i * (RAD + 1) + k, groove = thick * 1.25;
      v.fromBufferAttribute(p, n).sub(c);
      p.setXYZ(n, c.x + v.x * groove * 0.1, c.y + v.y * groove * 0.105, c.z + v.z * groove * 0.215);
    }
  }
  g.computeVertexNormals();
  return g;
}

function buildHair() {
  const rnd = random(31), N = 150, KINDS = 6;
  const kinds = Array.from({ length: KINDS }, () => []);
  const m = new THREE.Matrix4(), X = V(), Y = V(), Zz = V(), scale = V();
  for (let i = 0; i < N; i++) {
    const y = 1 - ((i + 0.5) / N) * 1.6, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996;
    Y.set(Math.cos(a) * r, y, Math.sin(a) * r);
    const p = V(Y.x * 0.325, 0.06 + Y.y * 0.375, Y.z * 0.352 - 0.02), ax = Math.abs(p.x);
    // Hairline, sideburns, ears and nape
    if (p.z > 0.05 && p.y < 0.3 - clamp((ax - 0.18) / 0.1) * 0.1) continue;
    if (ax > 0.2 && p.z > -0.14 && p.y < 0.13) continue;
    if (p.y < (p.z < -0.1 ? -0.21 : -0.12)) continue;
    const top = clamp((p.y - 0.06) / 0.24); // 0 = short sides, 1 = full length
    const long = 0.17 + top * 0.13 + rnd() * 0.05;
    p.addScaledVector(Y, -0.004 + top * (0.03 + rnd() * 0.035));
    // Everything falls away from the crown, pushed over to one side on top.
    X.set(p.x + top * 0.12, -0.25 - (1 - top) * 0.6, (p.z + 0.13) * (0.4 + top)).applyAxisAngle(Y, (rnd() - 0.5) * (0.4 + top * 0.8));
    // At the forehead it lifts up and off to the side instead of hanging down.
    const fringe = clamp((p.z - 0.1) / 0.1) * clamp((0.47 - p.y) / 0.08);
    if (fringe) {
      X.lerp(pole.set(p.x > -0.08 ? 0.9 : -0.9, 1.05, -0.3).applyAxisAngle(Y, (rnd() - 0.5) * 0.5), fringe);
      p.addScaledVector(Y, fringe * 0.022);
    }
    X.addScaledVector(Y, -X.dot(Y)).normalize();
    Zz.crossVectors(X, Y);
    m.makeBasis(X, Y, Zz).scale(scale.set(long, long * (0.7 + top * 0.55), long * (1 + top * 0.25))).setPosition(p);
    kinds[i % KINDS].push([m.clone(), rnd()]);
  }
  // A whorl over the crown, where the locks above all point away from each other
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4, long = 0.23 + rnd() * 0.05;
    Y.set(0, 1, -0.18).normalize();
    X.set(Math.cos(a), 0, Math.sin(a)).addScaledVector(Y, -Y.z * Math.sin(a)).normalize();
    Zz.crossVectors(X, Y);
    const p = V(0, 0.468 + rnd() * 0.02, -0.09).addScaledVector(X, -long * (0.2 + rnd() * 0.25));
    m.makeBasis(X, Y, Zz).scale(scale.set(long, long, long * 1.2)).setPosition(p);
    kinds[i % KINDS].push([m.clone(), rnd()]);
  }
  const material = matte({});
  const dark = new THREE.Color(LOOK.hair), lightest = new THREE.Color(LOOK.hairLight), c = new THREE.Color();
  return group(...kinds.map((list) => {
    const locks = new THREE.InstancedMesh(lockGeometry(rnd), material, list.length);
    list.forEach(([matrix, tone], i) => {
      locks.setMatrixAt(i, matrix);
      locks.setColorAt(i, c.lerpColors(dark, lightest, tone * tone));
    });
    locks.castShadow = locks.receiveShadow = true;
    return locks;
  }));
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
    mesh(sculpt(scalpSdf, [-0.42, -0.34, -0.44], [0.42, 0.5, 0.4], 0.017), clay(LOOK.hair)),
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
