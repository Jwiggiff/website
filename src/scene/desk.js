// Josh's desk, modelled from a photo. The desktop surface is y = 1, the monitor
// is towards -z, and he sits at +z.
import * as THREE from "three";
import { faApple } from "@fortawesome/free-brands-svg-icons/faApple";
import { ConvexGeometry } from "three/examples/jsm/geometries/ConvexGeometry.js";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { createBag } from "./bag.js";
import { ball, box, clamp, cyl, group, lathe, matte, mesh, paint, random, tube } from "./kit.js";
import { capsule, ellipsoid, sculpt, smax, smin, touch } from "./sdf.js";

export const TOP = 1;
const BLACK = paint("#3e4765");
const SOFT = paint("#424b6b");
const METAL = paint("#495477");

/* ---------- Table ---------- */

const slab = (x0, x1, z0, z1, corners, depth, bevel) => {
  const s = new THREE.Shape(), [a, b, c, d] = corners; // front-left, front-right, back-right, back-left
  const y0 = -z1, y1 = -z0;
  s.moveTo(x0 + a, y0);
  s.lineTo(x1 - b, y0); s.absarc(x1 - b, y0 + b, b, -Math.PI / 2, 0);
  s.lineTo(x1, y1 - c); s.absarc(x1 - c, y1 - c, c, 0, Math.PI / 2);
  s.lineTo(x0 + d, y1); s.absarc(x0 + d, y1 - d, d, Math.PI / 2, Math.PI);
  s.lineTo(x0, y0 + a); s.absarc(x0 + a, y0 + a, a, Math.PI, Math.PI * 1.5);
  const g = new THREE.ExtrudeGeometry(s, { depth: depth - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 4, curveSegments: 14 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, bevel, 0);
  return g;
};

function createTable() {
  const root = group(
    mesh(slab(-2.3, 2.3, -0.33, 0.64, [0.2, 0.2, 0.004, 0.004], 0.08, 0.018), "#a8623f", 0, TOP - 0.08, 0),
    mesh(slab(-2.3, 2.3, -1.0, -0.336, [0.004, 0.004, 0.2, 0.2], 0.08, 0.018), "#5c3a42", 0, TOP - 0.08, 0));
  for (const s of [-1, 1])
    root.add(
      box(0.17, 0.86, 0.11, METAL, s * 1.6, 0.47, -0.2, 0.012),
      box(0.13, 0.05, 1.35, METAL, s * 1.6, 0.035, -0.18, 0.02),
      box(0.12, 0.05, 1.2, METAL, s * 1.6, 0.893, -0.18, 0.01));
  root.add(box(3.2, 0.05, 0.1, METAL, 0, 0.885, -0.2, 0.01));
  for (const [x, z] of [[-1.38, -0.74], [1.02, -0.8]]) {
    const ring = mesh(new THREE.TorusGeometry(0.075, 0.009, 6, 20), paint("#a9a9b2"), x, TOP + 0.003, z);
    ring.rotation.x = Math.PI / 2;
    root.add(ring, cyl(0.07, 0.07, 0.006, "#535f87", x, TOP + 0.001, z));
  }
  // Desk mat with a stitched edge
  root.add(mesh(slab(-1.35, 1.35, -0.29, 0.56, [0.05, 0.05, 0.05, 0.05], 0.012, 0.004), "#4f5a81", 0, TOP, 0));
  root.add(mesh(slab(-1.335, 1.335, -0.275, 0.545, [0.04, 0.04, 0.04, 0.04], 0.012, 0.003), SOFT, 0, TOP + 0.0015, 0));
  return root;
}

/* ---------- Monitor ---------- */

export const SCREEN = { w: 2.24, h: 0.96, y: 1.77, z: -0.6 };

function createMonitor(texture) {
  const { w, h } = SCREEN;
  const root = group(box(w + 0.07, h + 0.085, 0.05, BLACK, 0, -0.012, -0.03, 0.014));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
  screen.position.z = -0.0035;
  // Light bar
  const bar = mesh(new THREE.CapsuleGeometry(0.034, 1.24, 4, 12), BLACK, -0.12, h / 2 + 0.085, 0.035);
  bar.rotation.z = Math.PI / 2;
  const led = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.008, 0.02), new THREE.MeshBasicMaterial({ color: "#ffe9c4", toneMapped: false }));
  led.position.set(-0.12, h / 2 + 0.053, 0.044);
  root.add(screen, bar, led, box(0.13, 0.08, 0.09, BLACK, -0.12, h / 2 + 0.075, 0.0, 0.012));
  root.position.set(0, SCREEN.y, SCREEN.z);
  const pole = group(cyl(0.032, 0.032, 0.75, BLACK, 0.45, TOP + 0.37, -0.82), cyl(0.12, 0.13, 0.025, BLACK, 0.45, TOP + 0.012, -0.82), box(0.62, 0.06, 0.05, BLACK, 0.2, SCREEN.y - 0.05, -0.8, 0.02), box(0.14, 0.14, 0.16, BLACK, 0, SCREEN.y - 0.05, -0.72, 0.01));
  return group(root, pole);
}

/* ---------- Keyboard and mouse ---------- */

const ROWS = [
  "Esc F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 Del".split(" "),
  "` 1 2 3 4 5 6 7 8 9 0 - = ⌫:2".split(" "),
  "Tab:1.5 Q W E R T Y U I O P [ ] \\:1.5".split(" "),
  "Caps:1.75 A S D F G H J K L ; ' ⏎:2.25".split(" "),
  "⇧:2.25 Z X C V B N M , . / ⇧:1.75 ↑".split(" "),
  "Ctrl:1.25 ⌘:1.25 Alt:1.25 _:6.25 Fn Ctrl ← ↓ →".split(" "),
];

function createKeyboard() {
  const U = 0.0665, gap = 0.006, cols = 15;
  const w = U * cols, d = U * ROWS.length;
  const keys = [];
  ROWS.forEach((row, r) => {
    let x = -w / 2;
    const units = row.reduce((n, k) => n + +(k.split(":")[1] ?? 1), 0);
    row.forEach((k, c) => {
      const [label, size = 1] = k.split(":");
      // Function row gets gaps between its clusters so every row ends flush.
      if (r === 0 && c && (c - 1) % 4 === 0) x += ((cols - units) / 4) * U;
      if (r > 0 && units < cols && c === row.length - (r === 5 ? 3 : 1)) x += (cols - units) * U;
      keys.push({ label, x: x + (size * U) / 2, z: -d / 2 + U * (r + 0.5), w: size * U - gap, r, c });
      x += size * U;
    });
  });
  const tones = ["#454f70", "#525e86"];
  const color = (k) => {
    if (k.label === "Esc") return "#f0568f";
    if (k.label === "⏎") return "#8d7ad6";
    if (k.label === "Del" || k.label === "⌫") return "#f0568f";
    if (k.label === "_") return "#efe6d2";
    return k.w > U || k.r === 0 || "↑←↓→".includes(k.label) ? tones[1] : tones[0];
  };
  const root = group(box(w + 0.07, 0.06, d + 0.07, BLACK, 0, 0.03, 0, 0.018));
  for (const k of keys) {
    // Tapered keycap: a rounded box pinched towards the top
    const cap = box(k.w, 0.04, U - gap, color(k), k.x, 0.077, k.z, 0.011);
    const p = cap.geometry.attributes.position;
    for (let i = 0; i < p.count; i++)
      if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) - Math.sign(p.getX(i)) * 0.006, p.getY(i), p.getZ(i) - Math.sign(p.getZ(i)) * 0.006);
    k.cap = cap;
    k.y = cap.position.y;
    k.dip = 0;
    root.add(cap);
  }
  root.position.set(0, TOP + 0.014, 0.265);
  root.rotation.x = 0.05;

  const rnd = random(5);
  let next = 0;
  return {
    root,
    update(t, dt, hands) {
      if (t > next) {
        next = t + 0.06 + rnd() * 0.12;
        for (const h of hands) {
          if (h.busy < 0.4) continue;
          // Hands are in Josh's frame, which faces the other way.
          const near = keys.filter((k) => k.r > 0 && Math.abs(k.x + h.x) < 0.13);
          near[Math.floor(rnd() * near.length)].dip = 1;
        }
      }
      for (const k of keys) {
        if (!k.dip) continue;
        k.dip = Math.max(0, k.dip - dt * 8);
        k.cap.position.y = k.y - k.dip * 0.014;
      }
    },
  };
}

// MX Master 3: a low nose rising to a tall hump at the back, sweeping down on
// the left into a wide flared rest for the thumb. Front is -z.
const mouseSdf = (x, y, z) => {
  const slope = y + (x - 0.01) * 0.22;
  let d = ellipsoid(x, slope, z, 0.02, 0, 0.026, 0.055, 0.08, 0.094);
  d = smin(d, ellipsoid(x, slope, z, 0.016, 0, -0.058, 0.048, 0.043, 0.066), 0.045);
  d = smax(d, -capsule(x, y, z, -0.066, 0.034, -0.07, -0.07, 0.03, 0.03, 0.034), 0.005); // hollow for the thumb
  // The rest: a thin fin, widest towards the back
  const wide = 0.066 + clamp((z + 0.05) / 0.12) * 0.03;
  const fin = smax(Math.hypot(Math.max(0, -x - wide + 0.02, x), Math.max(0, Math.abs(z - 0.026) - 0.05)) - 0.02, y - 0.012 - (x + 0.09) * 0.24, 0.006);
  d = smin(d, fin, 0.016);
  return smax(d, -y, 0.003);
};

function createMouse() {
  const steel = paint("#c9ccd4"), dark = "#20263a";
  const down = (x, z) => touch(mouseSdf, new THREE.Vector3(x, 0.3, z), new THREE.Vector3(0, -1, 0));
  const shell = mesh(sculpt(mouseSdf, [-0.125, -0.012, -0.14], [0.09, 0.11, 0.14], 0.0018), paint("#333a50", { vertexColors: true }));
  const nose = down(0.014, -0.082), wheel = cyl(0.017, 0.017, 0.013, steel, 0.014, nose.y - 0.007, -0.082, 18);
  wheel.rotation.z = Math.PI / 2;
  const side = touch(mouseSdf, new THREE.Vector3(-0.2, 0.058, -0.018), new THREE.Vector3(1, 0, 0));
  const thumbWheel = cyl(0.011, 0.011, 0.024, steel, side.x + 0.006, 0.058, -0.018, 18);
  thumbWheel.rotation.x = Math.PI / 2;
  const root = group(shell, wheel, thumbWheel,
    box(0.008, 0.006, 0.034, dark, side.x + 0.002, 0.041, -0.014, 0.002),
    // The split between the buttons, and the line where they end
    tube([-0.112, -0.095].map((z) => down(0.012, z)), 0.0016, dark),
    tube([-0.045, -0.03, -0.014].map((z) => down(0.012, z)), 0.0016, dark),
    tube([-0.02, 0.0, 0.02, 0.045].map((x) => down(x, -0.014)), 0.0016, dark));
  root.scale.setScalar(1.5);
  root.position.set(0.8, TOP + 0.013, 0.22);
  root.rotation.y = 0.12;
  return root;
}

/* ---------- Under the monitor ---------- */

function createSpeaker(x, z, yaw) {
  const face = group(
    cyl(0.079, 0.085, 0.02, "#38405b", 0, 0, 0.133),
    mesh(new THREE.TorusGeometry(0.078, 0.01, 6, 20), paint("#4a5579"), 0, 0, 0.142));
  face.children[0].rotation.x = Math.PI / 2;
  const cone = ball(0.054, paint("#c98f62"), 0, 0, 0.13);
  cone.scale.z = 0.5;
  face.add(cone);
  face.children.forEach((m) => (m.position.z += 0.022));
  face.rotation.x = -0.6;
  const body = ball(0.16, BLACK, 0, 0, 0);
  const root = group(body, face, cyl(0.08, 0.09, 0.02, BLACK, 0, -0.15, 0));
  root.position.set(x, TOP + 0.158, z);
  root.rotation.y = yaw;
  return root;
}

function createPrint() {
  // White 3D print on a wooden coaster: one closed path that draws a square on
  // each face of a cube in turn. Every other edge is shared by two squares; the
  // rest are doubled, each bar set in from the edge along its own face.
  const s = 0.08, u = 0.044, loop = [
    [-u, s, s], [u, s, s], [u, s, -u], [-s, s, -u], // top
    [-s, s, u], [-s, -u, u], [-s, -u, -s], // left
    [-s, u, -s], [u, u, -s], [u, -s, -s], // back
    [-u, -s, -s], [-u, -s, u], [s, -s, u], // bottom
    [s, -s, -u], [s, u, -u], [s, u, s], // right
    [s, -u, s], [-u, -u, s], [-u, s, s], // front
  ].map((p) => new THREE.Vector3(...p));
  const pla = paint("#efece4"), g = new THREE.Group(), t = 0.023;
  for (let i = 0; i < loop.length - 1; i++) {
    const a = loop[i], b = loop[i + 1], mid = a.clone().add(b).multiplyScalar(0.5);
    const len = a.distanceTo(b);
    const dir = b.clone().sub(a);
    g.add(box(Math.abs(dir.x) > 1e-4 ? len + t : t, Math.abs(dir.y) > 1e-4 ? len + t : t, Math.abs(dir.z) > 1e-4 ? len + t : t, pla, mid.x, mid.y, mid.z, 0.003));
  }
  g.position.y = 0.022 + s + t / 2;
  g.rotation.y = 1.15;
  const root = group(cyl(0.135, 0.135, 0.02, paint("#b87a45"), 0, 0.01, 0, 48), g);
  root.position.set(1.03, TOP, -0.4);
  return root;
}

/* ---------- Ducks ---------- */

const DUCK = paint("#ffc928"), BEAK = paint("#ff7f2a"), INK = paint("#39415d");

function createDuck({ x, y = TOP, z, yaw, size, shades }) {
  const body = mesh(new THREE.SphereGeometry(1, 26, 18), DUCK, 0, 0.066, 0);
  body.scale.set(0.076, 0.064, 0.096);
  const chest = ball(0.05, DUCK, 0, 0.075, 0.042);
  const tail = mesh(new THREE.ConeGeometry(0.034, 0.075, 20), DUCK, 0, 0.108, -0.085);
  tail.rotation.x = -0.75;
  const head = group(ball(0.056, DUCK, 0, 0, 0)), wings = [];
  const beak = mesh(new THREE.SphereGeometry(1, 10, 7), BEAK, 0, -0.01, 0.06);
  beak.scale.set(0.031, 0.0105, 0.03);
  head.add(beak);
  for (const s of [-1, 1]) {
    const wing = mesh(new THREE.SphereGeometry(1, 18, 12), DUCK, s * 0.068, 0.066, -0.015);
    wing.scale.set(0.016, 0.027, 0.054);
    wing.rotation.x = 0.2;
    wings.push(wing);
    if (shades) {
      const lens = box(0.04, 0.027, 0.01, INK, s * 0.0235, 0.012, 0.052, 0.0048);
      lens.rotation.y = s * 0.28;
      head.add(lens, tube([[s * 0.042, 0.016, 0.044], [s * 0.057, 0.014, 0.0]], 0.0032, INK));
    } else head.add(ball(0.0088, INK, s * 0.027, 0.014, 0.0465));
  }
  if (shades) head.add(box(0.016, 0.006, 0.008, INK, 0, 0.017, 0.056, 0.002));
  head.position.set(0, 0.156, 0.03);
  const duck = group(body, chest, tail, head, ...wings);
  const root = group(duck);
  root.position.set(x, y, z);
  root.rotation.y = yaw;
  root.scale.setScalar(size);
  let v = 0, h = 0, spin = 0;
  return {
    root,
    hop() { if (!h) { v = 1.9; spin = Math.PI * 2; } },
    update(dt) {
      if (!h && !v) return;
      v -= 9 * dt;
      h = Math.max(0, h + v * dt);
      if (!h) v = spin = 0;
      spin = Math.max(0, spin - dt * 15);
      duck.position.y = h;
      duck.rotation.y = -spin;
      duck.scale.y = 1 + clamp(v * 0.09, -0.16, 0.16);
    },
  };
}

/* ---------- Left and right ends of the desk ---------- */

function createGrass() {
  const rnd = random(9), blades = [];
  for (let i = 0; i < 46; i++) {
    const tall = 0.3 + rnd() * 0.3, g = new THREE.ConeGeometry(0.02 + rnd() * 0.01, tall, 5, 4);
    g.translate(0, tall / 2, 0);
    const p = g.attributes.position, lean = rnd() * 0.32 * (0.4 + rnd()), droop = rnd() * 0.55;
    for (let k = 0; k < p.count; k++) {
      const y = p.getY(k) / tall;
      p.setX(k, p.getX(k) + (lean * y + droop * 0.35 * y * y) * tall * 1.5);
      p.setY(k, p.getY(k) - droop * 0.4 * y * y * y * tall);
    }
    g.rotateY(rnd() * 7);
    const a = rnd() * 7, r = Math.sqrt(rnd()) * 0.1;
    g.translate(Math.cos(a) * r, 0.27, Math.sin(a) * r);
    const c = new THREE.Color().setHSL(0.27 + rnd() * 0.05, 0.42 + rnd() * 0.12, 0.4 + rnd() * 0.14);
    g.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: p.count }, () => c.toArray()).flat(), 3));
    g.computeVertexNormals();
    blades.push(g);
  }
  const root = group(
    lathe([[0, 0], [0.105, 0], [0.112, 0.02], [0.145, 0.27], [0.152, 0.275], [0.152, 0.3], [0.138, 0.3], [0.132, 0.26], [0, 0.26]], BLACK),
    mesh(mergeGeometries(blades), matte({ vertexColors: true })));
  root.position.set(-1.97, TOP, -0.66);
  return root;
}

// A squarish mini tower: plain front with a hexagon badge, flat top, and one
// side of dark glass. Built with its front towards +x and the glass towards +z.
function createTower() {
  const W = 0.94, H = 0.9, D = 0.54, FOOT = 0.03, mid = FOOT + H / 2;
  const inside = paint("#2c3450"), part = paint("#465173"), side = W / 2;
  const glow = (c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
  const shell = group(
    box(0.075, H, D, BLACK, side - 0.0375, mid, 0, 0.034), // front, corners rounded
    box(W - 0.07, 0.024, D - 0.004, BLACK, -0.035, FOOT + H - 0.012, 0, 0.008),
    box(W - 0.13, 0.008, D - 0.07, "#4d577a", -0.03, FOOT + H + 0.002, 0, 0.003), // textured top
    box(0.02, 0.006, 0.2, "#2f3751", side - 0.1, FOOT + H + 0.006, D / 2 - 0.16, 0.002), // ports
    box(W - 0.06, 0.03, D - 0.004, BLACK, -0.03, FOOT + 0.015, 0, 0.008),
    box(W - 0.06, H - 0.03, 0.018, BLACK, -0.03, mid, -D / 2 + 0.011, 0.005),
    box(0.02, H - 0.02, D - 0.01, inside, -side + 0.012, mid, 0, 0.005),
    // Frame around the glass
    box(0.03, H - 0.03, 0.012, BLACK, -side + 0.017, mid, D / 2 - 0.008, 0.004),
    box(0.03, H - 0.03, 0.012, BLACK, side - 0.085, mid, D / 2 - 0.008, 0.004));
  for (const x of [-0.37, 0.37]) for (const z of [-0.2, 0.2]) shell.add(box(0.09, 0.035, 0.05, "#38405b", x, 0.0175, z, 0.008));
  const badge = mesh(new THREE.TorusGeometry(0.036, 0.0035, 4, 6), "#2f3751", side + 0.001, FOOT + H * 0.26, 0);
  badge.rotation.set(0, Math.PI / 2, 0);
  shell.add(badge);

  // Through the glass: power supply cover, board, graphics card, drive
  shell.add(
    box(W - 0.15, 0.19, D - 0.05, inside, -0.03, FOOT + 0.115, 0, 0.006),
    box(0.5, 0.55, 0.014, "#3a4466", -0.15, 0.57, -D / 2 + 0.03, 0.004),
    box(0.54, 0.055, 0.23, part, -0.16, 0.42, -0.1, 0.012),
    box(0.46, 0.006, 0.01, glow("#8f7bff"), -0.16, 0.452, 0.01, 0.002),
    box(0.04, 0.25, 0.2, part, 0.29, 0.64, -0.03, 0.006),
    box(0.17, 0.23, 0.035, "#8f98b5", 0.21, 0.63, -0.16, 0.006),
    box(0.13, 0.12, 0.003, "#e9ecf5", 0.21, 0.65, -0.141, 0.001),
    box(0.13, 0.05, 0.003, "#3f63d8", 0.21, 0.56, -0.141, 0.001));
  for (let i = 0; i < 4; i++) shell.add(box(0.014, 0.2, 0.045, "#5a679a", 0.03 + i * 0.028, 0.65, -0.215, 0.003));
  // Rows of vent holes down the back
  const holes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.004, 0.012, 0.026), paint("#6d7aa8"), 60);
  for (let i = 0; i < 60; i++) holes.setMatrixAt(i, new THREE.Matrix4().makeTranslation(-side + 0.024, 0.3 + (i % 20) * 0.028, 0.02 + Math.floor(i / 20) * 0.045));
  shell.add(holes);

  const blades = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const b = box(0.075, 0.036, 0.005, "#5a679a", 0.045, 0, 0, 0.002);
    b.rotation.x = 0.5;
    const arm = group(b);
    arm.rotation.z = (i / 7) * Math.PI * 2;
    blades.add(arm);
  }
  const ring = mesh(new THREE.TorusGeometry(0.095, 0.007, 6, 20), glow("#6e5cff"));
  ring.castShadow = false;
  const fan = group(ring, blades);
  fan.position.set(-0.17, 0.65, -0.15);
  shell.add(fan);

  const glass = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.12, H - 0.04), matte({ color: "#161c30", transparent: true, opacity: 0.5 }));
  glass.position.set(-0.035, mid, D / 2 - 0.004);
  const light = new THREE.PointLight("#9d8bff", 1.1, 1, 1.6);
  light.position.set(-0.05, 0.62, 0.08);
  shell.add(glass, light);
  // Side on, so the glass faces the monitor and the plain front faces Josh
  shell.position.set(1.86, TOP, -0.45);
  shell.rotation.y = -Math.PI / 2;
  return { root: shell, top: TOP + FOOT + H + 0.006, update: (dt) => (blades.rotation.z -= dt * 5) };
}

// A closed laptop standing on its edge in a faceted stand, lid towards Josh.
function createLaptop() {
  const LONG = 0.94, HIGH = 0.66, LIFT = 0.02, metal = paint("#7e88a6");
  const slab = (thick, x) => {
    const r = 0.036, a = LONG / 2, s = new THREE.Shape();
    s.moveTo(-a + r, 0);
    s.lineTo(a - r, 0); s.absarc(a - r, r, r, -Math.PI / 2, 0);
    s.lineTo(a, HIGH - r); s.absarc(a - r, HIGH - r, r, 0, Math.PI / 2);
    s.lineTo(-a + r, HIGH); s.absarc(-a + r, HIGH - r, r, Math.PI / 2, Math.PI);
    s.lineTo(-a, r); s.absarc(-a + r, r, r, Math.PI, Math.PI * 1.5);
    const bevel = 0.004, m = mesh(new THREE.ExtrudeGeometry(s, { depth: thick - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 6 }), metal, x + bevel, LIFT, 0);
    m.rotation.y = Math.PI / 2; // the shape's x runs along -z
    return m;
  };
  const logo = new THREE.Group(), k = 0.115 / 512;
  const { paths } = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${faApple.icon[4]}"/></svg>`);
  for (const shape of paths.flatMap((q) => q.toShapes())) logo.add(mesh(new THREE.ExtrudeGeometry(shape, { depth: 8, bevelEnabled: false, curveSegments: 6 }), "#d5dcec"));
  logo.scale.set(k, -k, k);
  logo.position.set(0.0265, LIFT + HIGH / 2 + 256 * k, faApple.icon[0] * k * 0.5);
  logo.rotation.y = Math.PI / 2;

  // Two folded-paper wedges on a plate. The top edge of each runs downhill.
  const stand = paint("#39425e");
  const wedge = (turn) => {
    const m = mesh(new ConvexGeometry([
      [0.03, 0, -0.19], [0.03, 0, 0.19], [0.13, 0, -0.14], [0.115, 0, 0.17],
      [0.03, 0.23, -0.15], [0.03, 0.13, 0.18], [0.042, 0.225, -0.15], [0.05, 0.12, 0.175],
      [0.1, 0.07, -0.17], [0.09, 0.05, 0.185],
    ].map((q) => new THREE.Vector3(...q))), stand);
    m.rotation.y = turn;
    return m;
  };
  const root = group(slab(0.016, 0.009), slab(0.03, -0.0225), logo, wedge(0), wedge(Math.PI), box(0.14, 0.016, 0.34, stand, 0, 0.008, 0, 0.004),
    tube([[0, 0.42, -LONG / 2], [0, 0.4, -LONG / 2 - 0.07], [0.02, 0.14, -LONG / 2 - 0.13], [0.08, 0.012, -LONG / 2 - 0.2], [0.2, 0.01, -LONG / 2 - 0.42]], 0.009, "#38405b"));
  // Ports on the end that faces the room
  for (const [y, h] of [[0.1, 0.05], [0.17, 0.022], [0.25, 0.09]]) root.add(box(0.012, h, 0.004, "#2f3751", -0.008, LIFT + y, LONG / 2, 0.001));
  root.position.set(-1.57, TOP, 0.1);
  return root;
}

function createCharger() {
  const phone = group(box(0.15, 0.3, 0.018, "#535f87", 0, 0.16, 0, 0.008), box(0.136, 0.284, 0.002, paint("#5f6d9b"), 0, 0.16, 0.0096, 0.0008));
  phone.rotation.x = -0.3;
  phone.position.set(0, 0.025, 0.04);
  const root = group(box(0.17, 0.022, 0.18, BLACK, 0, 0.011, 0, 0.009), box(0.17, 0.02, 0.03, BLACK, 0, 0.03, 0.055, 0.008), phone);
  root.position.set(1.37, TOP, -0.38);
  root.rotation.y = -0.18;
  return root;
}

function createHeadphones() {
  // Hanging from a hook on the right edge of the desk
  const arc = Array.from({ length: 13 }, (_, i) => {
    const a = (i / 12) * Math.PI;
    return [0, Math.sin(a) * 0.23, Math.cos(a) * 0.19];
  });
  const root = group(tube(arc, 0.022, BLACK), box(0.14, 0.02, 0.05, METAL, 0.05, 0.19, 0, 0.006));
  for (const s of [-1, 1]) {
    const cup = cyl(0.09, 0.09, 0.05, BLACK, 0, -0.04, s * 0.19), pad = mesh(new THREE.TorusGeometry(0.062, 0.028, 6, 15), SOFT, 0, -0.04, s * 0.155);
    cup.rotation.x = Math.PI / 2;
    root.add(cup, pad);
  }
  root.position.set(2.37, TOP - 0.22, 0.12);
  root.rotation.y = Math.PI;
  return root;
}

/* ---------- Everything ---------- */

export function createDesk(screenTexture) {
  const bag = createBag(), keyboard = createKeyboard(), tower = createTower();
  const ducks = [
    { x: -1.15, z: -0.42, yaw: 0.5, size: 1.35 },
    { x: 1.14, z: 0.02, yaw: 0.25, size: 0.8 },
    { x: 0.03, z: -0.42, yaw: 0.3, size: 1, shades: true },
    { x: 1.86, y: tower.top, z: -0.28, yaw: 0.3, size: 1.1 },
  ].map(createDuck);
  bag.position.set(-0.34, TOP, -0.42);
  bag.rotation.y = 0.35;
  const root = group(
    createTable(), createMonitor(screenTexture), keyboard.root, createMouse(),
    createSpeaker(-0.7, -0.45, 0.3), createSpeaker(0.72, -0.45, -0.3),
    bag, createPrint(), createGrass(), tower.root, createLaptop(), createCharger(), createHeadphones(),
    box(0.5, 0.09, 0.09, BLACK, -0.12, TOP + 0.045, -0.66, 0.012),
    ...ducks.map((d) => d.root));
  return {
    root, ducks,
    update(t, dt, hands) {
      keyboard.update(t, dt, hands);
      tower.update(dt);
      ducks.forEach((d) => d.update(dt));
    },
  };
}
