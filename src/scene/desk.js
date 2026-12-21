// Josh's desk, modelled from a photo. The desktop surface is y = 1, the monitor
// is towards -z, and he sits at +z.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ball, box, canvasTexture, clamp, cyl, group, lathe, mesh, paint, random, tube } from "./kit.js";
import { ellipsoid, sculpt, smax, smin, touch } from "./sdf.js";

export const TOP = 1;
const BLACK = paint("#1b1b21", { roughness: 0.55 });
const SOFT = paint("#202027", { roughness: 0.9 });
const METAL = paint("#2b2b33", { roughness: 0.4, metalness: 0.4 });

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

const wood = (base, streaks, seed) => {
  const { texture } = canvasTexture(1024, 512, (ctx, w, h) => {
    const rnd = random(seed);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 110; i++) {
      const y = rnd() * h, wob = 3 + rnd() * 9, f = 0.004 + rnd() * 0.006, p = rnd() * 6;
      ctx.strokeStyle = streaks[i % streaks.length];
      ctx.globalAlpha = 0.12 + rnd() * 0.3;
      ctx.lineWidth = 0.8 + rnd() * 3.5;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 16) ctx.lineTo(x, y + Math.sin(x * f + p) * wob);
      ctx.stroke();
    }
  });
  texture.wrapS = texture.wrapT = THREE.MirroredRepeatWrapping;
  texture.repeat.set(0.42, 0.84);
  return new THREE.MeshStandardMaterial({ map: texture, roughness: 0.42 });
};

function createTable() {
  const root = group(
    mesh(slab(-2.3, 2.3, -0.33, 0.64, [0.2, 0.2, 0.004, 0.004], 0.08, 0.018), wood("#6e3c25", ["#432013", "#925532", "#542c19"], 2), 0, TOP - 0.08, 0),
    mesh(slab(-2.3, 2.3, -1.0, -0.336, [0.004, 0.004, 0.2, 0.2], 0.08, 0.018), wood("#2b1a18", ["#1a0f0e", "#40282a"], 5), 0, TOP - 0.08, 0));
  for (const s of [-1, 1])
    root.add(
      box(0.17, 0.86, 0.11, METAL, s * 1.6, 0.47, -0.2, 0.012),
      box(0.13, 0.05, 1.35, METAL, s * 1.6, 0.035, -0.18, 0.02),
      box(0.12, 0.05, 1.2, METAL, s * 1.6, 0.893, -0.18, 0.01));
  root.add(box(3.2, 0.05, 0.1, METAL, 0, 0.885, -0.2, 0.01));
  for (const [x, z] of [[-1.38, -0.74], [1.02, -0.8]]) {
    const ring = mesh(new THREE.TorusGeometry(0.075, 0.009, 12, 40), paint("#a9a9b2", { roughness: 0.3, metalness: 0.6 }), x, TOP + 0.003, z);
    ring.rotation.x = Math.PI / 2;
    root.add(ring, cyl(0.07, 0.07, 0.006, "#3a3a42", x, TOP + 0.001, z));
  }
  // Desk mat with a stitched edge
  root.add(mesh(slab(-1.35, 1.35, -0.29, 0.56, [0.05, 0.05, 0.05, 0.05], 0.012, 0.004), "#33333d", 0, TOP, 0));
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
  const bar = mesh(new THREE.CapsuleGeometry(0.034, 1.24, 8, 20), BLACK, -0.12, h / 2 + 0.085, 0.035);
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
  const tones = ["#4a4457", "#393445"];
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
    const cap = box(k.w, 0.04, U - gap, color(k), k.x, 0.077, k.z, 0.009);
    const p = cap.geometry.attributes.position;
    for (let i = 0; i < p.count; i++)
      if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) - Math.sign(p.getX(i)) * 0.006, p.getY(i), p.getZ(i) - Math.sign(p.getZ(i)) * 0.006);
    k.cap = cap;
    k.y = cap.position.y;
    k.dip = 0;
    root.add(cap);
  }
  const PX = 1100;
  const legends = canvasTexture(Math.round(w * PX), Math.round(d * PX), (ctx) => {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const k of keys) {
      if (k.label === "_") continue;
      ctx.font = `600 ${k.label.length > 1 ? 15 : 25}px "Onest Variable", sans-serif`;
      ctx.fillStyle = ["Esc", "Del", "⌫", "⏎"].includes(k.label) ? "#fff" : k.w > U || k.r === 0 ? "#6fd3e0" : "#ff8fc0";
      ctx.fillText(k.label, (k.x + w / 2) * PX, (k.z + d / 2) * PX);
    }
  });
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: legends.texture, transparent: true, roughness: 0.6, depthWrite: false }));
  sheet.rotation.x = -Math.PI / 2;
  sheet.position.y = 0.0978;
  root.add(sheet);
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

// MX Master 3: a tall hump leaning away from the thumb, a wing for the thumb to
// rest on, and two steel wheels. Front is -z.
const mouseSdf = (x, y, z) => {
  const slope = y + x * 0.28;
  let d = ellipsoid(x, slope, z, 0.004, 0, 0.03, 0.066, 0.08, 0.108);
  d = smin(d, ellipsoid(x, slope, z, 0.006, 0.0, -0.045, 0.054, 0.056, 0.085), 0.05);
  d = smax(d, -ellipsoid(x, y, z, -0.1, 0.056, 0.0, 0.04, 0.03, 0.09), 0.02); // thumb scoop
  d = smin(d, ellipsoid(x, y, z, -0.05, 0.006, 0.035, 0.052, 0.016, 0.075), 0.024); // wing
  return smax(d, -y, 0.008);
};

function createMouse() {
  const steel = paint("#c9ccd4", { roughness: 0.25, metalness: 0.75 });
  const shell = mesh(sculpt(mouseSdf, [-0.13, -0.015, -0.14], [0.09, 0.115, 0.16], 0.0052), paint("#4a4b52", { roughness: 0.75, vertexColors: true }));
  const wheel = cyl(0.024, 0.024, 0.014, steel, 0.004, 0.044, -0.082);
  wheel.rotation.z = Math.PI / 2;
  const thumbWheel = cyl(0.014, 0.014, 0.016, steel, -0.057, 0.045, -0.012);
  thumbWheel.rotation.x = Math.PI / 2;
  // The split between the two main buttons, following the shell
  const seam = tube([-0.108, -0.09, -0.06, -0.03].map((z) => touch(mouseSdf, new THREE.Vector3(0.004, 0.3, z), new THREE.Vector3(0, -1, 0))), 0.0022, "#1b1b20");
  const root = group(shell, wheel, thumbWheel, seam);
  root.scale.setScalar(1.25);
  root.position.set(0.8, TOP + 0.013, 0.24);
  root.rotation.y = 0.1;
  return root;
}

/* ---------- Under the monitor ---------- */

function createSpeaker(x, z, yaw) {
  const face = group(
    cyl(0.079, 0.085, 0.02, "#121217", 0, 0, 0.133),
    mesh(new THREE.TorusGeometry(0.078, 0.01, 12, 40), paint("#2c2c35"), 0, 0, 0.142));
  face.children[0].rotation.x = Math.PI / 2;
  const cone = ball(0.054, paint("#c98f62", { roughness: 0.35, metalness: 0.45 }), 0, 0, 0.13);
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

function createRubiks() {
  const S = 0.195, c = S / 3;
  const colors = { px: "#ff7a3d", nx: "#e23b3b", py: "#f7f4ec", ny: "#ffd23f", pz: "#2f66d6", nz: "#2fa866" };
  // A few turns away from solved, so there's something left to do.
  const rnd = random(17), names = Object.values(colors);
  const pick = (own) => (rnd() < 0.5 ? own : names[Math.floor(rnd() * 6)]);
  const cube = group(box(S * 0.985, S * 0.985, S * 0.985, "#131317", 0, 0, 0, 0.014));
  const faces = [["px", [0, Math.PI / 2, 0]], ["nx", [0, -Math.PI / 2, 0]], ["py", [-Math.PI / 2, 0, 0]], ["ny", [Math.PI / 2, 0, 0]], ["pz", [0, 0, 0]], ["nz", [0, Math.PI, 0]]];
  for (const [name, rot] of faces) {
    const side = new THREE.Group();
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        side.add(box(c * 0.87, c * 0.87, 0.008, paint(i || j ? pick(colors[name]) : colors[name], { roughness: 0.35 }), i * c, j * c, S / 2, 0.0038));
    side.rotation.set(...rot);
    cube.add(side);
  }
  cube.position.y = 0.2;
  cube.rotation.set(0.62, 0.0, 0.0);
  const root = group(cube, cyl(0.045, 0.1, 0.065, "#17171c", 0, 0.032, 0, 4), box(0.17, 0.012, 0.13, "#17171c", 0, 0.006, 0.01, 0.005));
  root.children[1].rotation.y = Math.PI / 4;
  root.position.set(0.36, TOP, -0.41);
  root.rotation.y = 0.5;
  return root;
}

function createPrint() {
  // White 3D print on a wooden coaster: one unbroken path folded into a cube.
  // Eight corners of a cube joined in a loop, each with a nested, smaller turn.
  const s = 0.075, u = 0.032, loop = [
    [-s, -s, -s], [s, -s, -s], [s, -s, s], [u, -s, s], [u, u, s], [s, u, s], [s, s, s], [s, s, -s], [u, s, -s], [u, -u, -s],
    [-s, -u, -s], [-s, s, -s], [-s, s, s], [-u, s, s], [-u, -u, s], [-s, -u, s], [-s, -s, s], [-s, -s, -s],
  ].map((p) => new THREE.Vector3(...p));
  const pla = paint("#efece4", { roughness: 0.6 }), g = new THREE.Group(), t = 0.026;
  for (let i = 0; i < loop.length - 1; i++) {
    const a = loop[i], b = loop[i + 1], mid = a.clone().add(b).multiplyScalar(0.5);
    const len = a.distanceTo(b);
    const dir = b.clone().sub(a);
    g.add(box(Math.abs(dir.x) > 1e-4 ? len + t : t, Math.abs(dir.y) > 1e-4 ? len + t : t, Math.abs(dir.z) > 1e-4 ? len + t : t, pla, mid.x, mid.y, mid.z, 0.003));
  }
  g.position.y = 0.022 + s + t / 2;
  g.rotation.y = 1.15;
  const root = group(cyl(0.135, 0.135, 0.02, paint("#b87a45", { roughness: 0.8 }), 0, 0.01, 0, 48), g);
  root.position.set(-0.34, TOP, -0.42);
  return root;
}

/* ---------- Ducks ---------- */

const DUCK = paint("#ffc928", { roughness: 0.38 }), BEAK = paint("#ff7f2a", { roughness: 0.4 }), INK = paint("#15131a", { roughness: 0.2 });

function createDuck({ x, y = TOP, z, yaw, size, shades }) {
  const body = mesh(new THREE.SphereGeometry(1, 32, 22), DUCK, 0, 0.066, 0);
  body.scale.set(0.076, 0.064, 0.096);
  const chest = ball(0.05, DUCK, 0, 0.075, 0.042);
  const tail = mesh(new THREE.ConeGeometry(0.034, 0.075, 20), DUCK, 0, 0.108, -0.085);
  tail.rotation.x = -0.75;
  const head = group(ball(0.056, DUCK, 0, 0, 0)), wings = [];
  const beak = mesh(new THREE.SphereGeometry(1, 20, 14), BEAK, 0, -0.01, 0.06);
  beak.scale.set(0.031, 0.0105, 0.03);
  head.add(beak);
  for (const s of [-1, 1]) {
    const wing = mesh(new THREE.SphereGeometry(1, 20, 14), DUCK, s * 0.068, 0.066, -0.015);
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
  for (let i = 0; i < 170; i++) {
    const tall = 0.3 + rnd() * 0.3, g = new THREE.ConeGeometry(0.009 + rnd() * 0.004, tall, 5, 6);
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
    const c = new THREE.Color().setHSL(0.27 + rnd() * 0.04, 0.45 + rnd() * 0.15, 0.24 + rnd() * 0.2);
    g.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: p.count }, () => c.toArray()).flat(), 3));
    g.computeVertexNormals();
    blades.push(g);
  }
  const root = group(
    lathe([[0, 0], [0.105, 0], [0.112, 0.02], [0.145, 0.27], [0.152, 0.275], [0.152, 0.3], [0.138, 0.3], [0.132, 0.26], [0, 0.26]], BLACK),
    mesh(mergeGeometries(blades), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })));
  root.children[1].userData.noEdges = true; // outlines would swallow blades this thin
  root.position.set(-1.82, TOP, -0.52);
  return root;
}

function createTower() {
  const W = 0.92, H = 0.74, D = 0.44, dark = paint("#15151b", { roughness: 0.6 });
  const shell = group(
    box(W, 0.03, D, BLACK, 0, H, 0, 0.012), box(W, 0.03, D, BLACK, 0, 0.05, 0, 0.012),
    box(0.03, H - 0.02, D, BLACK, W / 2 - 0.015, H / 2 + 0.025, 0, 0.012), box(0.03, H - 0.02, D, BLACK, -W / 2 + 0.015, H / 2 + 0.025, 0, 0.012),
    box(W - 0.02, H - 0.03, 0.02, dark, 0, H / 2 + 0.025, -D / 2 + 0.015, 0.005));
  for (const x of [-0.38, 0.38]) for (const z of [-0.15, 0.15]) shell.add(box(0.09, 0.04, 0.06, BLACK, x, 0.02, z, 0.01));
  const glow = (c, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false });
  // Motherboard, memory, graphics card, cooler, drive
  shell.add(box(0.5, 0.52, 0.015, "#22222b", -0.14, 0.44, -D / 2 + 0.035, 0.004));
  for (let i = 0; i < 4; i++) {
    shell.add(box(0.017, 0.22, 0.05, "#33333f", 0.02 + i * 0.03, 0.52, -0.15, 0.003));
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.0125, 0.215, 0.014), glow(["#7f6bff", "#9d7bff", "#6f8bff", "#b58cff"][i]));
    strip.position.set(0.02 + i * 0.03, 0.52, -0.118);
    shell.add(strip);
  }
  shell.add(box(0.56, 0.055, 0.2, "#30303b", -0.13, 0.27, -0.08, 0.01), box(0.5, 0.008, 0.012, glow("#8f7bff"), -0.13, 0.302, 0.02, 0.002));
  const fans = [];
  const fan = (x, y, z, r, turn) => {
    const ring = mesh(new THREE.TorusGeometry(r, 0.009, 10, 40), glow("#6e5cff", 0.9));
    ring.castShadow = false;
    const blades = new THREE.Group();
    for (let i = 0; i < 7; i++) {
      const b = box(r * 0.8, r * 0.36, 0.006, "#3a3a4a", r * 0.48, 0, 0, 0.002);
      b.rotation.x = 0.5;
      const arm = group(b);
      arm.rotation.z = (i / 7) * Math.PI * 2;
      blades.add(arm);
    }
    blades.add(cyl(r * 0.24, r * 0.24, 0.02, "#17171d", 0, 0, 0));
    blades.children.at(-1).rotation.x = Math.PI / 2;
    const g = group(ring, blades);
    g.position.set(x, y, z);
    g.rotation.y = turn;
    shell.add(g);
    fans.push(blades);
  };
  fan(-0.15, 0.53, -0.1, 0.095, 0);
  fan(0.4, 0.55, 0, 0.12, -Math.PI / 2);
  fan(0.4, 0.27, 0, 0.12, -Math.PI / 2);
  shell.add(box(0.2, 0.25, 0.05, "#a8a8b4", 0.24, 0.5, -0.13, 0.008), box(0.14, 0.13, 0.004, "#f2f2f5", 0.24, 0.52, -0.103, 0.001));
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.03, H - 0.05), new THREE.MeshStandardMaterial({ color: "#0d0d18", transparent: true, opacity: 0.3, roughness: 0.08, metalness: 0.2 }));
  glass.position.set(0, H / 2 + 0.025, D / 2 - 0.006);
  shell.add(glass);
  const light = new THREE.PointLight("#7d6bff", 3, 1.5, 1.6);
  light.position.set(0.02, 0.45, 0.06);
  shell.add(light);
  shell.position.set(1.72, TOP, -0.55);
  shell.rotation.y = 0.06;
  return { root: shell, update: (dt) => fans.forEach((f) => (f.rotation.z -= dt * 7)) };
}

function createMic() {
  const root = new THREE.Group();
  const base = [2.2, TOP, 0.12];
  root.add(box(0.1, 0.13, 0.12, BLACK, base[0], TOP - 0.01, base[2], 0.012), cyl(0.022, 0.022, 0.2, BLACK, base[0], TOP + 0.12, base[2]));
  const elbow = [2.42, 1.82, -0.12], tip = [1.86, 1.9, 0.12];
  for (const o of [-0.018, 0.018]) {
    root.add(tube([[base[0], TOP + 0.2, base[2] + o], [elbow[0], elbow[1], elbow[2] + o]], 0.0105, METAL));
    root.add(tube([[elbow[0], elbow[1], elbow[2] + o], [tip[0], tip[1], tip[2] + o]], 0.0105, METAL));
  }
  root.add(ball(0.034, BLACK, ...elbow), ball(0.028, BLACK, ...tip));
  // Microphone in its shock mount, pop filter towards Josh
  const mic = group(
    mesh(new THREE.CapsuleGeometry(0.07, 0.11, 10, 28), paint("#26262e", { roughness: 0.95 }), 0, 0.06, 0),
    cyl(0.05, 0.046, 0.17, paint("#6d6d78", { roughness: 0.3, metalness: 0.5 }), 0, -0.12, 0));
  for (const y of [-0.05, -0.17]) {
    const ring = mesh(new THREE.TorusGeometry(0.092, 0.009, 10, 36), BLACK, 0, y, 0);
    ring.rotation.x = Math.PI / 2;
    mic.add(ring);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, b = a + 0.5;
    mic.add(tube([[Math.cos(a) * 0.09, -0.05, Math.sin(a) * 0.09], [Math.cos(b) * 0.05, -0.11, Math.sin(b) * 0.05], [Math.cos(a) * 0.09, -0.17, Math.sin(a) * 0.09]], 0.0035, "#0f0f13"));
  }
  const filter = group(mesh(new THREE.TorusGeometry(0.125, 0.01, 12, 48), BLACK), mesh(new THREE.CircleGeometry(0.122, 48), new THREE.MeshStandardMaterial({ color: "#2b2b34", transparent: true, opacity: 0.82, side: THREE.DoubleSide, roughness: 1 })));
  filter.position.set(0, 0.06, 0.17);
  mic.add(filter, tube([[0, -0.07, 0.09], [0, -0.1, 0.17], [0, -0.065, 0.17]], 0.007, BLACK), tube([[0, 0.02, -0.09], [0.0, 0.14, -0.13], [0, 0.2, -0.05]], 0.009, METAL));
  mic.position.set(tip[0], tip[1] - 0.23, tip[2] + 0.02);
  mic.rotation.y = -1.0;
  root.add(mic, tube([[1.86, 1.47, 0.14], [1.9, 1.2, 0.16], [2.0, 1.03, 0.1], [2.14, 1.04, -0.05], [2.2, 1.02, -0.2]], 0.009, "#121216"));
  return root;
}

function createCharger() {
  const phone = group(box(0.15, 0.3, 0.018, "#3a3a44", 0, 0.16, 0, 0.008), box(0.136, 0.284, 0.002, paint("#4b4b57", { roughness: 0.25 }), 0, 0.16, 0.0096, 0.0008));
  phone.rotation.x = -0.3;
  phone.position.set(0, 0.025, 0.04);
  const root = group(box(0.17, 0.022, 0.18, BLACK, 0, 0.011, 0, 0.009), box(0.17, 0.02, 0.03, BLACK, 0, 0.03, 0.055, 0.008), phone);
  root.position.set(1.12, TOP, -0.38);
  root.rotation.y = -0.18;
  return root;
}

function createHeadphones() {
  // Hanging from a hook on the left edge of the desk
  const arc = Array.from({ length: 13 }, (_, i) => {
    const a = (i / 12) * Math.PI;
    return [0, Math.sin(a) * 0.23, Math.cos(a) * 0.19];
  });
  const root = group(tube(arc, 0.022, BLACK), box(0.14, 0.02, 0.05, METAL, 0.05, 0.19, 0, 0.006));
  for (const s of [-1, 1]) {
    const cup = cyl(0.09, 0.09, 0.05, BLACK, 0, -0.04, s * 0.19), pad = mesh(new THREE.TorusGeometry(0.062, 0.028, 12, 30), SOFT, 0, -0.04, s * 0.155);
    cup.rotation.x = Math.PI / 2;
    root.add(cup, pad);
  }
  root.position.set(-2.37, TOP - 0.22, 0.05);
  return root;
}

/* ---------- Everything ---------- */

export function createDesk(screenTexture) {
  const keyboard = createKeyboard(), tower = createTower();
  const ducks = [
    { x: -1.15, z: -0.42, yaw: 0.5, size: 1.35 },
    { x: 1.14, z: 0.02, yaw: 0.25, size: 0.8 },
    { x: 0.03, z: -0.42, yaw: 0.3, size: 1, shades: true },
    { x: 1.6, y: TOP + 0.755, z: -0.5, yaw: 0.3, size: 1.1 },
  ].map(createDuck);
  const root = group(
    createTable(), createMonitor(screenTexture), keyboard.root, createMouse(),
    createSpeaker(-0.7, -0.45, 0.3), createSpeaker(0.72, -0.45, -0.3),
    createRubiks(), createPrint(), createGrass(), tower.root, createMic(), createCharger(), createHeadphones(),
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
