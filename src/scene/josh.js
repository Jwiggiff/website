// The character. Modelled facing +z, sitting on a swivel chair whose post is
// at the local origin.
import * as THREE from "three";
import look from "../josh.config.js";
import { sculpt, sphere, ellipsoid, capsule, torus, smin, smax, touch } from "./sdf.js";
import { ball, box, clamp, cyl, damp, group, lathe, lerp, mesh, paint, random, tube } from "./kit.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const HEAD_Y = 1.74;
const UPPER = 0.36, FORE = 0.37;

/* ---------- Sculpted parts ---------- */

const headSdf = (x, y, z) => {
  let d = ellipsoid(x, y, z, 0, 0.02, 0, 0.385, 0.375, 0.365);
  d = smin(d, sphere(Math.abs(x), y, z, 0.15, -0.15, 0.13, 0.2), 0.16);
  d = smin(d, ellipsoid(Math.abs(x), y, z, 0.39, -0.03, -0.01, 0.055, 0.085, 0.06), 0.04);
  return smin(d, ellipsoid(x, y, z, 0, -0.045, 0.385, 0.042, 0.038, 0.045), 0.03);
};

// Keeps hair off the face: a soft-edged slab in front, below the hairline.
const faceCut = (x, y, z, hairline) =>
  smax(smax(0.03 - z + Math.max(0, -y) * 0.2, y - hairline, 0.12), -0.6 - y, 0.05);

const hairSdfs = {
  wavy() {
    const locks = [
      [-0.2, 0.3, 0.2, 0.1, 0.37, 0.3, 0.12, 0.13],
      [-0.05, 0.36, 0.2, 0.25, 0.3, 0.29, 0.13, 0.1],
      [0.1, 0.4, 0.05, 0.33, 0.22, 0.17, 0.13, 0.08],
      [-0.25, 0.28, 0.12, -0.34, 0.12, 0.15, 0.1, 0.06],
      [-0.12, 0.42, 0.02, 0.12, 0.47, 0.06, 0.1, 0.1],
      [-0.2, 0.34, -0.16, 0.05, 0.44, -0.12, 0.13, 0.12],
      [-0.26, 0.1, -0.27, -0.14, -0.16, -0.32, 0.13, 0.08],
      [0.02, 0.18, -0.36, 0.04, -0.2, -0.33, 0.13, 0.08],
      [0.28, 0.12, -0.24, 0.2, -0.17, -0.28, 0.13, 0.07],
      [0.3, 0.26, -0.1, 0.12, 0.38, -0.24, 0.13, 0.12],
    ];
    return (x, y, z) => {
      let d = ellipsoid(x, y, z, 0, 0.06, -0.035, 0.412, 0.4, 0.4);
      d = smax(d, -faceCut(x, y, z, 0.24), 0.05);
      d = smax(d, -0.2 - y, 0.06);
      for (const l of locks) d = smin(d, capsule(x, y, z, ...l), 0.035);
      return d;
    };
  },
  curly() {
    const rnd = random(4);
    const curls = [];
    for (let i = 0; i < 95; i++) {
      const y = 1 - (i / 95) * 1.5, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996;
      const p = [Math.cos(a) * r * 0.37, 0.05 + y * 0.38, Math.sin(a) * r * 0.36 - 0.03];
      if (p[2] > 0.06 && p[1] < 0.24) continue;
      curls.push([...p, 0.075 + rnd() * 0.035]);
    }
    return (x, y, z) => {
      let d = ellipsoid(x, y, z, 0, 0.06, -0.04, 0.39, 0.39, 0.38);
      d = smax(d, -faceCut(x, y, z, 0.24), 0.05);
      for (const c of curls) d = smin(d, sphere(x, y, z, ...c), 0.022);
      return d;
    };
  },
  buzz: () => (x, y, z) =>
    smax(
      smax(ellipsoid(x, y, z, 0, 0.035, -0.012, 0.396, 0.386, 0.378), -faceCut(x, y, z, 0.22), 0.03),
      -0.16 - y, 0.05),
};

const beardSdf = (x, y, z) => {
  let d = headSdf(x, y, z) - 0.022;
  d = smax(d, y + 0.09 - Math.abs(x) * 0.3, 0.05);
  return smax(d, 0.02 - z, 0.05);
};

const torsoSdf = (x, y, z) => {
  let d = capsule(x, y, z * 1.08, 0, 0.86, 0, 0, 1.18, -0.01, 0.285, 0.21);
  d = smin(d, capsule(x, y, z, -0.19, 1.2, -0.01, 0.19, 1.2, -0.01, 0.115), 0.1);
  d = smin(d, torus(x, y, z, 0, 0.7, 0, 0.235, 0.05), 0.02); // hem
  d = smin(d, capsule(x, y, z, -0.1, 0.86, 0.25, 0.1, 0.86, 0.25, 0.07), 0.03); // pocket
  // Hood: a thick collar that slumps down the back.
  const ty = y + z * 0.35;
  d = smin(d, torus(x, ty, z, 0, 1.36, -0.015, 0.185, 0.068), 0.025);
  return smin(d, ellipsoid(x, y, z, 0, 1.29, -0.23, 0.2, 0.15, 0.1), 0.05);
};

// Mitten-ish hand: fingers along +z, palm facing down.
const handSdf = (side) => (x, y, z) => {
  const s = x * side;
  let d = ellipsoid(x, y, z, 0, 0, 0.05, 0.075, 0.045, 0.08);
  for (let i = 0; i < 4; i++) {
    const f = (i - 1.5) * 0.037;
    d = smin(d, capsule(s, y, z, f, 0, 0.09, f * 1.25, -0.022, 0.165 - Math.abs(i - 1.4) * 0.012, 0.023, 0.021), 0.012);
  }
  return smin(d, capsule(s, y, z, -0.05, -0.005, 0.03, -0.108, -0.012, 0.09, 0.027, 0.023), 0.03);
};

const shoeSdf = (x, y, z) => {
  let d = ellipsoid(x, y, z, 0, 0.06, 0.09, 0.1, 0.1, 0.17);
  d = smin(d, capsule(x, y, z, 0, 0.08, 0, 0, 0.16, -0.01, 0.085), 0.06);
  return smax(d, -y, 0.02);
};

const clay = (color, extra) => paint(color, { vertexColors: true, ...extra });

/* ---------- Assembly ---------- */

function buildHead() {
  const blush = new THREE.Color(look.blush);
  const skin = new THREE.Color(look.skin);
  const ratio = new THREE.Color(blush.r / skin.r, blush.g / skin.g, blush.b / skin.b);
  const head = group(
    mesh(
      sculpt(headSdf, [-0.5, -0.42, -0.42], [0.5, 0.44, 0.48], 0.017, (x, y, z, c) => {
        const cheek = Math.hypot((Math.abs(x) - 0.23) / 0.1, (y + 0.12) / 0.075);
        if (z > 0) c.lerp(ratio, 0.75 * clamp(1.15 - cheek));
      }),
      clay(look.skin, { roughness: 0.62 })),
    mesh(sculpt(hairSdfs[look.hairStyle](), [-0.56, -0.42, -0.56], [0.56, 0.64, 0.5], 0.018), clay(look.hair, { roughness: 0.55 }))
  );
  if (look.beard)
    head.add(mesh(sculpt(beardSdf, [-0.5, -0.45, -0.1], [0.5, 0.1, 0.46], 0.018), clay(look.hair)));

  const onFace = (x, y, lift = 0) => {
    const p = touch(headSdf, V(x, y, 0.8), V(0, 0, -1));
    p.z += lift;
    return p;
  };
  const ink = paint("#22182b", { roughness: 0.25 });
  const eyes = [-1, 1].map((s) => {
    const eye = group(ball(1, ink), ball(0.3, paint("#ffffff", { emissive: "#ffffff", emissiveIntensity: 0.5 }), 0.3, 0.4, 0.8));
    eye.children[0].scale.set(1, 1, 0.55);
    eye.children[1].scale.z = 0.4;
    eye.children.forEach((m) => (m.castShadow = false));
    eye.position.copy(onFace(s * 0.135, 0.005, -0.004));
    eye.rotation.y = s * 0.28;
    eye.scale.set(0.043, 0.056, 0.043);
    head.add(eye);
    return eye;
  });
  const brows = [-1, 1].map((s) => {
    const pts = [0.085, 0.135, 0.19].map((x, i) => onFace(s * x, [0.122, 0.14, 0.12][i], 0.006));
    const brow = tube(pts, 0.014, look.hair);
    head.add(brow);
    return brow;
  });
  const smile = tube([-0.085, -0.045, 0, 0.045, 0.085].map((x) => onFace(x, -0.165 + x * x * 5.5, look.beard ? 0.034 : 0.002)), 0.0115, look.beard ? "#fff4ec" : "#7c2f35");
  smile.castShadow = false;
  head.add(smile);

  if (look.glasses) {
    const frame = paint("#22182b", { roughness: 0.3 });
    for (const s of [-1, 1]) {
      const rim = mesh(new THREE.TorusGeometry(0.1, 0.012, 12, 40), frame, s * 0.137, 0.005, 0.4);
      rim.rotation.y = s * 0.2;
      head.add(rim, tube([[s * 0.235, 0.02, 0.37], [s * 0.36, 0.03, 0.2], [s * 0.4, 0.02, 0]], 0.011, frame));
    }
    head.add(tube([[-0.04, 0.02, 0.415], [0, 0.03, 0.425], [0.04, 0.02, 0.415]], 0.011, frame));
  }
  if (look.headphones) {
    const arc = [];
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI;
      arc.push([Math.cos(a) * 0.47, Math.sin(a) * 0.52 - 0.01, -0.03]);
    }
    head.add(tube(arc, 0.032, "#fdfdff"));
    for (const s of [-1, 1]) {
      const cup = cyl(0.135, 0.135, 0.07, "#fdfdff", s * 0.475, -0.03, -0.02);
      const pad = mesh(new THREE.TorusGeometry(0.095, 0.045, 14, 32), "#2b2d55", s * 0.43, -0.03, -0.02);
      const dot = cyl(0.075, 0.075, 0.02, "#ffc531", s * 0.512, -0.03, -0.02);
      cup.rotation.z = dot.rotation.z = Math.PI / 2;
      pad.rotation.y = Math.PI / 2;
      head.add(cup, pad, dot);
    }
  }
  return { head, eyes, brows };
}

function buildArm(side) {
  const sleeve = clay(look.hoodie);
  const limb = (len, r1, r2) =>
    mesh(sculpt((x, y, z) => capsule(x, y, z, 0, 0, 0, 0, 0, len, r1, r2), [-0.14, -0.14, -0.14], [0.14, 0.14, len + 0.13], 0.02), sleeve);
  const upper = limb(UPPER, 0.108, 0.094);
  const fore = limb(FORE - 0.05, 0.094, 0.08);
  const cuff = mesh(new THREE.TorusGeometry(0.066, 0.026, 12, 28), look.hoodie, 0, 0, FORE - 0.02);
  fore.add(cuff);
  const hand = mesh(sculpt(handSdf(side), [-0.15, -0.09, -0.06], [0.15, 0.09, 0.22], 0.0095), clay(look.skin, { roughness: 0.62 }));
  return { side, upper, fore, hand, shoulder: V(side * 0.245, 1.2, 0), target: V(0, 0, 0), quat: new THREE.Quaternion() };
}

function buildChair() {
  const shell = "#2b2d55", metal = paint("#d9dcf0", { roughness: 0.35, metalness: 0.3 });
  const spin = group(
    box(0.66, 0.13, 0.62, shell, 0, 0.56, 0.02, 0.06),
    box(0.56, 0.42, 0.09, shell, 0, 0.98, -0.37, 0.045),
    tube([[0, 0.5, -0.2], [0, 0.55, -0.4], [0, 0.85, -0.43]], 0.03, metal)
  );
  const base = group(cyl(0.045, 0.045, 0.34, metal, 0, 0.33, 0));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    base.add(
      tube([[0, 0.17, 0], [Math.cos(a) * 0.17, 0.15, Math.sin(a) * 0.17], [Math.cos(a) * 0.33, 0.1, Math.sin(a) * 0.33]], 0.027, metal),
      ball(0.05, "#23244a", Math.cos(a) * 0.33, 0.05, Math.sin(a) * 0.33));
  }
  return { spin, base };
}

const tmpA = V(), tmpB = V(), tmpC = V(), pole = V(), Z = V(0, 0, 1);

function solveArm(arm) {
  const { shoulder, side } = arm;
  const to = tmpA.copy(arm.target).sub(shoulder);
  const len = Math.min(to.length(), (UPPER + FORE) * 0.995);
  to.normalize();
  const along = (UPPER * UPPER - FORE * FORE + len * len) / (2 * len);
  const out = Math.sqrt(Math.max(0, UPPER * UPPER - along * along));
  pole.set(side * 0.75, -1, -0.25).addScaledVector(to, -pole.dot(to)).normalize();
  const elbow = tmpB.copy(shoulder).addScaledVector(to, along).addScaledVector(pole, out);
  const wrist = tmpC.copy(shoulder).addScaledVector(to, len);
  arm.upper.position.copy(shoulder);
  arm.upper.quaternion.setFromUnitVectors(Z, pole.copy(elbow).sub(shoulder).normalize());
  arm.fore.position.copy(elbow);
  arm.fore.quaternion.setFromUnitVectors(Z, pole.copy(wrist).sub(elbow).normalize());
  arm.hand.position.copy(wrist);
  arm.hand.quaternion.copy(arm.quat);
}

const euler = new THREE.Euler();
const q = (x, y, z) => new THREE.Quaternion().setFromEuler(euler.set(x, y, z));

export function createJosh({ calm }) {
  const { head, eyes, brows } = buildHead();
  const chair = buildChair();
  const neck = group(head);
  neck.position.set(0, HEAD_Y - 0.3, 0.02);
  head.position.y = 0.3;

  const torso = mesh(sculpt(torsoSdf, [-0.42, 0.6, -0.44], [0.42, 1.5, 0.42], 0.02), clay(look.hoodie));
  const upperBody = group(torso, neck);
  for (const s of [-1, 1]) {
    const top = touch(torsoSdf, V(s * 0.075, 1.24, 0.8), V(0, 0, -1));
    const end = touch(torsoSdf, V(s * 0.085, 1.06, 0.8), V(0, 0, -1));
    upperBody.add(tube([top, V(s * 0.085, 1.15, Math.max(top.z, end.z) + 0.012), end.setZ(end.z + 0.012)], 0.0115, "#fff6ee"));
  }

  const legs = group();
  const denim = clay(look.pants);
  for (const s of [-1, 1]) {
    const leg = (x, y, z) =>
      smin(capsule(x, y, z, 0.13, 0.73, 0.02, 0.16, 0.71, 0.4, 0.135, 0.115), capsule(x, y, z, 0.16, 0.71, 0.4, 0.17, 0.24, 0.44, 0.112, 0.095), 0.03);
    legs.add(mesh(sculpt((x, y, z) => leg(x * s, y, z), [-0.34, 0.1, -0.16], [0.34, 0.9, 0.6], 0.022), denim));
    const shoe = mesh(sculpt(shoeSdf, [-0.14, -0.04, -0.14], [0.14, 0.3, 0.3], 0.018), clay(look.shoes), s * 0.17, 0.05, 0.44);
    shoe.add(box(0.2, 0.045, 0.36, "#ffc531", 0, 0.01, 0.075, 0.022));
    legs.add(shoe);
  }

  const arms = [buildArm(-1), buildArm(1)];
  for (const a of arms) upperBody.add(a.upper, a.fore, a.hand);
  chair.spin.add(legs, upperBody);
  const root = group(chair.spin, chair.base);

  const typing = q(0.12, 0, 0), lap = q(0.5, 0, 0), up = q(-Math.PI / 2, 0, 0);
  const pose = { wave: 0, type: 0, rest: 0 };
  const gaze = { x: 0, y: 0 };
  const from = V(), wave = V(), rest = V(), turn = new THREE.Quaternion();
  let blinkAt = 2;

  /**
   * @param want  { x, z, yaw, wave, type, look: {x, y} }; wave and type are 0..1
   */
  function update(t, dt, want) {
    root.position.x = want.x;
    root.position.z = want.z;
    chair.spin.rotation.y = want.yaw;
    chair.base.rotation.y = want.x * 2.2;
    pose.wave = damp(pose.wave, want.wave, 7, dt);
    pose.type = damp(pose.type, want.type, 7, dt);
    const time = calm ? 0 : t;

    for (const a of arms) {
      const s = a.side;
      // Typing: hands hop between keys in small, uneven bursts.
      const beat = time * 11 + (s > 0 ? 1.7 : 0);
      const burst = clamp(Math.sin(time * 0.9) * 3 + 2);
      from.set(
        s * 0.15 + Math.sin(beat * 0.37) * 0.035 * burst,
        1.105 + Math.abs(Math.sin(beat)) * 0.03 * burst,
        0.52 + Math.sin(beat * 0.53) * 0.018 * burst);
      rest.set(s * 0.17, 0.9, 0.33);
      a.target.lerpVectors(rest, from, pose.type);
      a.quat.slerpQuaternions(lap, typing, pose.type);
      if (s < 0) {
        const w = Math.sin(time * 7.5);
        wave.set(-0.66 + w * 0.05, 1.62, 0.16);
        a.target.lerp(wave, pose.wave);
        // Swing out in front on the way up so the hand clears the face.
        a.target.z += Math.sin(pose.wave * Math.PI) * 0.2;
        a.quat.slerp(turn.copy(q(0, 0, 0.12 - w * 0.32)).multiply(up), pose.wave);
      }
      solveArm(a);
    }

    const breath = Math.sin(time * 1.7);
    upperBody.position.y = breath * 0.006;
    upperBody.rotation.x = lerp(0, 0.05, pose.type);
    gaze.x = damp(gaze.x, want.look.x, 5, dt);
    gaze.y = damp(gaze.y, want.look.y, 5, dt);
    neck.rotation.set(-gaze.y + breath * 0.008, gaze.x, Math.sin(time * 0.8) * 0.02 - pose.wave * 0.09);

    if (time > blinkAt + 0.16) blinkAt = time + 1.6 + ((time * 7919) % 1) * 3;
    const lid = time > blinkAt ? 0.12 : 1;
    for (const e of eyes) e.scale.y = 0.056 * lid;
    for (const b of brows) b.position.y = pose.wave * 0.018;
  }

  return { root, update };
}
