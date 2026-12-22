// Josh, sculpted from signed distance fields. Modelled facing +z, sitting on a
// swivel chair whose post is at the local origin.
import * as THREE from "three";
import { CUBE } from "./cube.js";
import { sculpt, sphere, ellipsoid, capsule, torus, smin, smax, touch } from "./sdf.js";
import { ball, box, canvasTexture, clamp, cyl, damp, group, matte, mesh, paint, random, tube } from "./kit.js";

const LOOK = {
  skin: "#efbd9b", blush: "#e58d76", hair: "#3d241b", hairLight: "#6a4330", iris: "#6f8ea3",
  tee: "#2e2d37", print: "#e8743b", jeans: "#292c3a", shoes: "#24262f",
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

// One curl: a thick lock that follows the head, then flicks up and out at the
// end like a comma. Runs along +x, about one unit long; +y points off the scalp.
function curlGeometry(rnd) {
  const SEG = 9, RAD = 6, pts = [V(0, -0.04, 0)], hook = 2.3 + rnd() * 0.9, sway = (rnd() - 0.5) * 1.5;
  for (let i = 1; i <= 12; i++) {
    const t = i / 12, bend = 0.55 - 1.5 * Math.min(1, t / 0.55) + hook * clamp((t - 0.5) / 0.5) ** 1.3;
    const step = 0.105 * (1 - 0.35 * t), side = Math.sin(t * 4.5) * sway * 0.6;
    pts.push(pts.at(-1).clone().add(V(Math.cos(bend) * step, Math.sin(bend) * step, side * step)));
  }
  const curve = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(curve, SEG, 1, RAD);
  const p = g.attributes.position, c = V(), v = V();
  for (let i = 0; i <= SEG; i++) {
    const t = i / SEG, fat = Math.min(1, 0.55 + t * 1.6) * Math.sqrt(1 - t * t * 0.985);
    curve.getPointAt(t, c);
    for (let k = 0; k <= RAD; k++) {
      const n = i * (RAD + 1) + k;
      v.fromBufferAttribute(p, n).sub(c);
      p.setXYZ(n, c.x + v.x * fat * 0.13, c.y + v.y * fat * 0.13, c.z + v.z * fat * 0.2);
    }
  }
  g.computeVertexNormals();
  return g;
}

function buildHair() {
  const rnd = random(12), N = 112, KINDS = 7;
  const kinds = Array.from({ length: KINDS }, () => []);
  const m = new THREE.Matrix4(), X = V(), Y = V(), Zz = V(), scale = V();
  for (let i = 0; i < N; i++) {
    const y = 1 - ((i + 0.5) / N) * 1.66, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996;
    Y.set(Math.cos(a) * r, y, Math.sin(a) * r);
    const p = V(Y.x * 0.325, 0.06 + Y.y * 0.375, Y.z * 0.352 - 0.02), ax = Math.abs(p.x);
    // Hairline, sideburns, ears and nape
    if (p.z > 0.05 && p.y < 0.3 - clamp((ax - 0.18) / 0.1) * 0.08) continue;
    if (ax > 0.2 && p.z > -0.12 && p.y < 0.14) continue;
    if (p.y < (p.z < -0.1 ? -0.2 : -0.04)) continue;
    if (p.y < -0.13 && ax > 0.19) continue;
    const top = clamp((p.y - 0.02) / 0.26), nape = clamp((-0.02 - p.y) / 0.15);
    const long = 0.23 + top * 0.09 + nape * 0.05 + rnd() * 0.06;
    p.addScaledVector(Y, 0.004 + top * (0.025 + rnd() * 0.04));
    // Everything falls away from the crown, each curl wandering off a little
    X.set(p.x + top * 0.1, -0.3 - (1 - top) * 0.6, (p.z + 0.13) * (0.4 + top)).applyAxisAngle(Y, (rnd() - 0.5) * (0.9 + top * 0.9));
    // At the forehead it lifts up and off to the side instead of hanging down
    const fringe = clamp((p.z - 0.1) / 0.1) * clamp((0.47 - p.y) / 0.08);
    if (fringe) {
      X.lerp(pole.set(p.x > -0.08 ? 0.9 : -0.9, 0.8, -0.1).applyAxisAngle(Y, (rnd() - 0.5) * 0.7), fringe);
      p.addScaledVector(Y, fringe * 0.02);
    }
    X.addScaledVector(Y, -X.dot(Y)).normalize();
    Zz.crossVectors(X, Y);
    // Roll some over, so the flicks don't all point the same way
    m.makeBasis(X, Y, Zz).multiply(new THREE.Matrix4().makeRotationX((rnd() - 0.5) * 1.3)).scale(scale.set(long, long, long * 1.15)).setPosition(p);
    kinds[i % KINDS].push([m.clone(), rnd()]);
  }
  // Loose curls tumbling onto the forehead
  for (const [x, y, dx, long] of [[-0.2, 0.36, -0.5, 0.2], [-0.1, 0.4, 0.5, 0.23], [0.01, 0.405, -0.45, 0.22], [0.1, 0.4, 0.55, 0.24], [0.2, 0.36, 0.4, 0.2]]) {
    const p = touch(scalpSdf, V(x, y, 0.8), V(0, 0, -1));
    Y.set(p.x / 0.114, (p.y - 0.06) / 0.16, (p.z + 0.022) / 0.135).normalize();
    p.addScaledVector(Y, 0.03);
    X.set(dx, -1, 0).addScaledVector(Y, -Y.dot(pole.set(dx, -1, 0))).normalize();
    Zz.crossVectors(X, Y);
    m.makeBasis(X, Y, Zz).scale(scale.set(long, long, long * 1.2)).setPosition(p);
    kinds[Math.floor(rnd() * KINDS)].push([m.clone(), rnd()]);
  }
  // A whorl over the crown, where the curls above all point away from each other
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4, long = 0.26 + rnd() * 0.06;
    Y.set(0, 1, -0.18).normalize();
    X.set(Math.cos(a), 0, Math.sin(a)).addScaledVector(Y, -Y.z * Math.sin(a)).normalize();
    Zz.crossVectors(X, Y);
    const p = V(0, 0.475 + rnd() * 0.02, -0.09).addScaledVector(X, -long * (0.15 + rnd() * 0.25));
    m.makeBasis(X, Y, Zz).scale(scale.set(long, long * 0.8, long * 1.2)).setPosition(p);
    kinds[i % KINDS].push([m.clone(), rnd()]);
  }
  const material = matte({});
  const dark = new THREE.Color(LOOK.hair), lightest = new THREE.Color(LOOK.hairLight), c = new THREE.Color();
  return group(...kinds.map((list) => {
    const locks = new THREE.InstancedMesh(curlGeometry(rnd), material, list.length);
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

// The shrimp on his tee, in orange line work
function drawShrimp(ctx) {
  ctx.strokeStyle = LOOK.print;
  ctx.lineCap = ctx.lineJoin = "round";
  const line = (d, w = 11) => { ctx.lineWidth = w; ctx.stroke(new Path2D(d)); };
  line("M318 128 L250 92 C130 74 74 160 84 236 C92 296 134 332 186 340"); // back
  line("M318 128 L252 158 C190 160 164 196 172 232 C178 258 196 272 214 280"); // belly
  line("M192 86 C178 118 184 144 206 164 M130 118 C132 150 152 172 182 184 M94 178 C112 200 140 212 170 212 M88 250 C112 246 144 244 174 240 M122 312 C136 290 160 270 188 266", 8);
  line("M186 340 C206 372 246 388 282 380 C262 356 262 340 276 318 C252 318 232 300 214 280 M204 322 C228 334 246 346 262 360", 9); // tail
  line("M222 164 L236 204 M204 178 L226 222 M190 200 L218 240 M184 224 L212 254", 8); // legs
  line("M314 122 C376 96 372 42 292 34 C214 26 146 34 106 62 M316 134 C360 150 372 196 340 234", 7); // feelers
  ctx.fillStyle = LOOK.print;
  ctx.beginPath(); ctx.arc(250, 122, 10, 0, 7); ctx.fill();
}

// Printed on the chest like the real one, and on the back, which is what you see
function buildPrints() {
  const material = matte({ map: canvasTexture(400, 420, drawShrimp).texture, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  return [-1, 1].map((face) => {
    const size = 0.27, g = new THREE.PlaneGeometry(size, size * 1.05, 14, 14), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const at = touch(teeSdf, V(p.getX(i) * face, (face > 0 ? 1.09 : 1.2) + p.getY(i), face * 0.6), V(0, 0, -face));
      p.setXYZ(i, at.x, at.y, at.z + face * 0.006);
    }
    g.computeVertexNormals();
    const m = mesh(g, material);
    m.castShadow = false;
    return m;
  });
}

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
  // Moustache: two tapered halves following the lip
  const lip = [0.004, 0.04, 0.075, 0.106].map((x, i) => onFace(x, [-0.128, -0.131, -0.143, -0.166][i], 0.002));
  head.add(mesh(sculpt((x, y, z) => {
    const ax = Math.abs(x);
    let d = 1;
    for (let i = 0; i < 3; i++) d = smin(d, capsule(ax, y, z, ...lip[i].toArray(), ...lip[i + 1].toArray(), [0.021, 0.023, 0.018][i], [0.023, 0.018, 0.007][i]), 0.006);
    return d;
  }, [-0.14, -0.2, 0.2], [0.14, -0.08, 0.44], 0.0062), clay(LOOK.hair)));

  // White sunglasses
  const white = paint("#f4f3f1"), tint = paint("#1d2130");
  for (const s of [-1, 1]) {
    const lens = group(box(0.205, 0.142, 0.026, white, 0, 0, 0, 0.012), box(0.158, 0.098, 0.03, tint, 0, -0.002, 0.003, 0.014));
    lens.position.set(s * 0.122, 0.042, 0.362);
    lens.rotation.set(-0.06, s * 0.24, s * 0.05);
    const arm = tube([[s * 0.216, 0.078, 0.335], [s * 0.3, 0.07, 0.22], [s * 0.342, 0.064, 0.07], [s * 0.34, 0.06, 0.01]], 0.017, white);
    head.add(lens, arm);
  }
  head.add(box(0.06, 0.03, 0.026, white, 0, 0.062, 0.385, 0.01));

  const upper = (t) => -0.186 + t * t * 0.03;
  head.add(
    strip(upper, (t) => -0.222 + t * t * 0.066, 0.092, 0.004, "#7a2c33"),
    strip(upper, (t) => -0.206 + t * t * 0.05, 0.083, 0.007, "#fffaf2"));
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
    ...buildPrints(),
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
