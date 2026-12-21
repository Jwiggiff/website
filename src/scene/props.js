// The things on (and above) the desk. Each factory returns { root, update? }.
import * as THREE from "three";
import { ball, box, canvasTexture, cyl, damp, group, lathe, mesh, paint, tube, clamp } from "./kit.js";
import { badgeTexture, pennantTexture, spineTexture, stickerTexture } from "./screens.js";

export const DESK_Y = 1.0;
const INK = "#2b2d55", WHITE = "#ffffff", RED = "#f4583f", YELLOW = "#ffc531";

const decal = (w, h, map, opts = {}) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: 0.6, ...opts }));
  m.receiveShadow = true;
  return m;
};
const glowing = (w, h, map) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, toneMapped: false }));

export function createMonitor(texture) {
  const root = group(
    box(1.74, 1.03, 0.09, INK, 0, 0.77, 0, 0.045),
    box(0.16, 0.42, 0.07, "#d9dcf0", 0, 0.22, -0.08),
    box(0.62, 0.035, 0.34, "#d9dcf0", 0, 0.018, -0.04, 0.015));
  const screen = glowing(1.62, 0.911, texture);
  screen.position.set(0, 0.77, 0.0465);
  root.add(screen);
  root.position.set(0, DESK_Y, -0.45);
  return { root };
}

export function createKeyboard() {
  const root = group(box(0.86, 0.045, 0.31, WHITE, 0, 0.022, 0, 0.02));
  const accents = { "0-0": RED, "2-11": YELLOW, "3-3": "#c9d2ff" };
  for (let r = 0; r < 4; r++) {
    let x = -0.395;
    for (let c = 0; c < 12; c++) {
      const space = r === 3 && c === 3;
      const w = space ? 0.32 : 0.06;
      root.add(box(w, 0.035, 0.058, accents[`${r}-${c}`] ?? (c === 0 || c === 11 ? "#aab6f5" : "#e4e8fb"), x + w / 2, 0.055, -0.105 + r * 0.068, 0.012));
      x += w + 0.0065;
      if (r === 3 && x > 0.34) break;
    }
  }
  root.position.set(0, DESK_Y + 0.012, 0.36);
  const mouse = mesh(new THREE.SphereGeometry(1, 28, 20), WHITE, 0.66, DESK_Y + 0.02, 0.36);
  mouse.scale.set(0.058, 0.042, 0.09);
  return { root: group(root, mouse) };
}

export function createLaptop(skills) {
  const lid = group(box(1.0, 0.03, 0.7, "#c3c9de", 0, 0.052, 0, 0.014), box(0.99, 0.034, 0.69, "#9aa2c0", 0, 0.018, 0, 0.014));
  const top = decal(0.965, 0.67, stickerTexture(skills));
  top.rotation.x = -Math.PI / 2;
  top.position.y = 0.0676;
  lid.add(top);
  const root = group(lid);
  root.position.set(-1.5, DESK_Y, 0.17);
  root.rotation.y = 0.12;
  return { root };
}

export function createBadges(jobs) {
  const root = group(box(1.75, 0.09, 0.05, "#f0ae6c", 0, 0, 0.02));
  root.position.set(1.78, 2.95, -0.93);
  const items = jobs.map((job, i) => {
    const hang = new THREE.Group();
    const peg = cyl(0.022, 0.022, 0.12, WHITE, 0, 0, 0.08);
    peg.rotation.x = Math.PI / 2;
    const strap = paint(job.strap);
    for (const s of [-1, 1]) {
      const ribbon = box(0.036, 0.36, 0.008, strap, s * 0.035, -0.16, 0.09, 0.003);
      ribbon.rotation.z = -s * 0.2;
      hang.add(ribbon);
    }
    hang.add(box(0.05, 0.05, 0.02, "#d9dcf0", 0, -0.335, 0.09, 0.008));
    const card = group(box(0.46, 0.65, 0.022, WHITE, 0, 0, 0, 0.01));
    const face = decal(0.44, 0.63, badgeTexture(job));
    face.position.z = 0.0118;
    card.add(face);
    card.position.set(0, -0.68, 0.09);
    hang.add(card);
    hang.position.set((i - 1) * 0.57, 0, 0.0);
    root.add(peg.translateX(0), hang);
    peg.position.x = hang.position.x;
    return { hang, v: 0, a: 0 };
  });
  return {
    root,
    /** @param focus  index of the badge being talked about, or -1 */
    update(t, dt, focus, calm) {
      items.forEach((b, i) => {
        const on = i === focus;
        b.a = damp(b.a, on ? 1 : 0, 6, dt);
        b.hang.position.z = b.a * 0.16;
        b.hang.scale.setScalar(1 + b.a * 0.1);
        b.hang.rotation.z = calm ? 0 : Math.sin(t * 1.6 + i * 1.3) * (0.012 + b.a * 0.035);
        b.hang.rotation.y = calm ? 0 : Math.sin(t * 1.1 + i) * b.a * 0.12;
      });
    },
  };
}

export function createShelf(books) {
  const root = group(box(1.75, 0.07, 0.36, WHITE, 0, -0.035, 0.18, 0.02));
  for (const x of [-0.65, 0.65]) root.add(box(0.05, 0.16, 0.24, "#d9dcf0", x, -0.14, 0.13));
  let x = -0.72;
  const items = books.map((book, i) => {
    const thick = 0.135 + (i % 3) * 0.012, tall = 0.6 + ((i * 5) % 3) * 0.035;
    const body = group(
      box(thick - 0.003, tall, 0.28, book.color, 0, tall / 2, 0, 0.012),
      box(thick - 0.03, tall - 0.03, 0.27, "#fff6e4", 0, tall / 2 + 0.018, -0.012, 0.004));
    const spine = decal(thick - 0.022, tall - 0.03, spineTexture(book, thick, tall));
    spine.position.set(0, tall / 2, 0.1408);
    body.add(spine);
    body.position.set(x + thick / 2, 0, 0.18);
    x += thick + 0.008;
    root.add(body);
    return { body, a: 0 };
  });
  const flag = decal(0.94, 0.4, pennantTexture(), { transparent: true, side: THREE.DoubleSide });
  flag.position.set(0.05, 0.98, 0.03);
  flag.rotation.z = 0.05;
  const pot = group(
    lathe([[0, 0], [0.09, 0], [0.12, 0.17], [0.1, 0.17], [0.095, 0.14], [0, 0.14]], YELLOW),
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => {
      const leaf = mesh(new THREE.SphereGeometry(1, 16, 12), i % 2 ? "#46b877" : "#2f9e63", Math.cos(i * 0.9) * 0.07, 0.24 + (i % 3) * 0.035, Math.sin(i * 0.9) * 0.07);
      leaf.scale.set(0.045, 0.12, 0.03);
      leaf.rotation.set(Math.sin(i * 0.9) * 0.6, -i * 0.9, -Math.cos(i * 0.9) * 0.6);
      return leaf;
    }));
  pot.position.set(0.62, 0, 0.18);
  root.add(flag, pot);
  root.position.set(-1.6, 2.1, -0.95);
  return {
    root,
    update(t, dt, active, calm) {
      items.forEach((b, i) => {
        const wave = calm ? 0.5 : 0.5 + 0.5 * Math.sin(t * 1.5 - i * 0.8);
        b.a = damp(b.a, active ? wave : 0, 5, dt);
        b.body.position.z = 0.18 + b.a * 0.07;
      });
    },
  };
}

export function createRover() {
  const root = new THREE.Group();
  const car = group(
    box(0.34, 0.035, 0.46, YELLOW, 0, 0.1, 0, 0.015),
    box(0.34, 0.025, 0.3, INK, 0, 0.19, -0.05, 0.01),
    box(0.2, 0.05, 0.12, "#23244a", 0, 0.145, -0.12, 0.01),
    box(0.17, 0.018, 0.22, "#1e8d94", 0.03, 0.214, -0.07, 0.006), // the Arduino
    box(0.05, 0.035, 0.05, "#d9dcf0", 0.07, 0.232, -0.15, 0.005),
    box(0.035, 0.018, 0.11, "#23244a", 0.0, 0.23, -0.06, 0.004));
  for (const x of [-0.14, 0.14]) for (const z of [-0.17, 0.07]) car.add(cyl(0.01, 0.01, 0.09, "#d9dcf0", x, 0.145, z, 10));
  // Ultrasonic sensor. It already looks like a face, so let it.
  const eyes = group(box(0.23, 0.1, 0.02, "#3f7fe0", 0, 0, 0, 0.006));
  for (const s of [-1, 1]) {
    const can = cyl(0.041, 0.041, 0.05, "#e8ebfa", s * 0.058, 0, 0.03);
    const mesh_ = cyl(0.031, 0.031, 0.054, "#23244a", s * 0.058, 0, 0.0315);
    can.rotation.x = mesh_.rotation.x = Math.PI / 2;
    eyes.add(can, mesh_);
  }
  eyes.position.set(0, 0.19, 0.2);
  car.add(eyes);
  const wires = [[RED, -0.05], ["#58cf87", 0], [WHITE, 0.05]];
  for (const [c, x] of wires) car.add(tube([[x, 0.21, 0.19], [x * 1.3 - 0.02, 0.29, 0.12], [x + 0.03, 0.225, 0.01]], 0.0065, c));
  // Arm holding a captured flag
  const arm = group(cyl(0.045, 0.05, 0.05, RED, 0, 0, 0), box(0.045, 0.24, 0.045, RED, 0, 0.13, 0, 0.015));
  const fore = group(box(0.04, 0.2, 0.04, YELLOW, 0, 0.09, 0, 0.014), box(0.012, 0.07, 0.03, INK, -0.025, 0.215, 0), box(0.012, 0.07, 0.03, INK, 0.025, 0.215, 0), ball(0.032, INK, 0, 0, 0));
  fore.position.y = 0.25;
  fore.rotation.x = 0.9;
  const flag = group(cyl(0.008, 0.008, 0.34, WHITE, 0, 0.1, 0, 10));
  const cloth = mesh(new THREE.ShapeGeometry(new THREE.Shape([[0, 0], [0.16, -0.055], [0, -0.11]].map((p) => new THREE.Vector2(...p)))), paint("#58cf87", { side: THREE.DoubleSide }), 0.006, 0.265, 0);
  flag.add(cloth);
  flag.position.y = 0.22;
  flag.rotation.x = -0.9;
  fore.add(flag);
  arm.add(fore);
  arm.position.set(-0.09, 0.22, -0.13);
  car.add(arm);
  const wheels = [];
  for (const x of [-1, 1]) for (const z of [-0.145, 0.145]) {
    const wheel = group(cyl(0.085, 0.085, 0.06, "#23244a", 0, 0, 0, 24), cyl(0.045, 0.045, 0.064, WHITE, 0, 0, 0, 6));
    wheel.children.forEach((m) => (m.rotation.z = Math.PI / 2));
    wheel.position.set(x * 0.205, 0.085, z);
    car.add(wheel);
    wheels.push(wheel);
  }
  root.add(car);
  root.position.set(1.7, DESK_Y, -0.3);
  let phase = 0, cheer = 0;
  return {
    root,
    hop: () => (cheer = 1),
    update(t, dt, active, calm) {
      const go = active && !calm ? 1 : 0;
      phase += dt * go * 0.8;
      const x = Math.sin(phase) * 0.17;
      const heading = 0.35 + Math.cos(phase) * 0.75;
      car.position.x = x;
      car.rotation.y = damp(car.rotation.y, heading - (go ? 0 : 0.2), 4, dt);
      for (const w of wheels) w.rotation.x += Math.cos(phase) * dt * go * 3;
      cheer = damp(cheer, 0, 1.6, dt);
      arm.rotation.y = Math.sin(t * 0.7) * 0.25 * go;
      fore.rotation.x = 0.75 + Math.sin(t * 1.1) * 0.15 * go - Math.sin(cheer * 14) * cheer * 0.7;
      flag.rotation.x = -fore.rotation.x;
      cloth.rotation.y = Math.sin(t * 4) * 0.35 * (calm ? 0 : 1);
      eyes.rotation.y = Math.sin(t * 1.9) * 0.22 * go;
    },
  };
}

export function createHandheld(texture) {
  const body = group(
    box(0.5, 0.28, 0.035, INK, 0, 0, 0, 0.016),
    box(0.13, 0.285, 0.042, "#4a5ff0", -0.3, 0, 0, 0.02),
    box(0.13, 0.285, 0.042, RED, 0.3, 0, 0, 0.02));
  const screen = glowing(0.452, 0.2543, texture);
  screen.position.z = 0.0182;
  body.add(screen);
  const stick = (x, y) => {
    const base = cyl(0.036, 0.036, 0.012, "#23244a", x, y, 0.024);
    const cap = cyl(0.026, 0.03, 0.02, "#3c3f72", x, y, 0.036);
    base.rotation.x = cap.rotation.x = Math.PI / 2;
    return [base, cap];
  };
  body.add(...stick(-0.3, 0.06), ...stick(0.3, -0.05));
  for (const [dx, dy] of [[0, 0.028], [0, -0.028], [0.028, 0], [-0.028, 0]]) {
    for (const [cx, cy, c] of [[-0.3, -0.055, "#23244a"], [0.3, 0.065, YELLOW]]) {
      const b = cyl(0.0125, 0.0125, 0.014, c, cx + dx, cy + dy, 0.024, 18);
      b.rotation.x = Math.PI / 2;
      body.add(b);
    }
  }
  body.position.set(0, 0.165, 0);
  body.rotation.x = -0.32;
  const root = group(body, box(0.3, 0.03, 0.2, WHITE, 0, 0.014, -0.02, 0.012), box(0.24, 0.14, 0.02, WHITE, 0, 0.09, -0.07, 0.008));
  root.position.set(1.12, DESK_Y, 0.34);
  root.rotation.y = 0.12;
  return { root };
}

export function createDuck() {
  const beak = mesh(new THREE.SphereGeometry(1, 16, 12), "#ff8a2b", 0, 0.142, 0.075);
  beak.scale.set(0.036, 0.013, 0.036);
  const body = ball(0.078, YELLOW, 0, 0.066, 0);
  body.scale.set(1, 0.85, 1.2);
  const tail = ball(0.032, YELLOW, 0, 0.1, -0.085);
  const eye = (s) => ball(0.0095, "#22182b", s * 0.03, 0.165, 0.046);
  const duck = group(body, tail, ball(0.057, YELLOW, 0, 0.15, 0.02), beak, eye(-1), eye(1));
  const root = group(duck);
  root.position.set(0.66, DESK_Y, -0.16);
  root.rotation.y = -0.25;
  let v = 0;
  return {
    root,
    hop() {
      if (duck.position.y === 0) v = 2.1;
    },
    update(t, dt) {
      v -= 9 * dt;
      duck.position.y = Math.max(0, duck.position.y + v * dt);
      if (duck.position.y === 0) v = 0;
      duck.rotation.y = duck.position.y > 0 ? duck.rotation.y + dt * 13 : damp(duck.rotation.y % (Math.PI * 2), 0, 12, dt);
      duck.scale.y = 1 + clamp(v * 0.08, -0.15, 0.15);
    },
  };
}

export function createExtras() {
  // Mug, lamp, sticky notes, clock
  const mug = group(
    lathe([[0, 0], [0.07, 0], [0.082, 0.02], [0.082, 0.17], [0.07, 0.17], [0.07, 0.03], [0, 0.03]], RED),
    cyl(0.07, 0.07, 0.004, "#5a3320", 0, 0.142, 0),
    tube([[0.075, 0.14, 0], [0.135, 0.13, 0], [0.135, 0.06, 0], [0.075, 0.045, 0]], 0.014, RED));
  mug.position.set(-0.74, DESK_Y, 0.02);
  mug.rotation.y = 2.6;

  const lamp = group(
    cyl(0.13, 0.15, 0.035, WHITE, 0, 0.018, 0),
    tube([[0, 0.02, 0], [-0.02, 0.35, 0], [0.0, 0.62, 0.02], [0.13, 0.78, 0.1], [0.24, 0.74, 0.17]], 0.017, WHITE));
  const shade = lathe([[0.03, 0.09], [0.06, 0.08], [0.15, -0.07], [0.138, -0.07], [0.05, 0.065], [0, 0.065]], paint(YELLOW, { side: THREE.DoubleSide }), 0.27, 0.69, 0.19);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), new THREE.MeshBasicMaterial({ color: "#fff1c4", toneMapped: false }));
  bulb.position.set(0.27, 0.67, 0.19);
  lamp.add(shade, bulb);
  lamp.position.set(-1.25, DESK_Y, -0.6);

  const face = canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = "#20224a";
    for (let i = 0; i < 12; i++) {
      ctx.save();
      ctx.translate(128, 128);
      ctx.rotate((i / 12) * Math.PI * 2);
      ctx.beginPath();
      ctx.roundRect(-5, -110, 10, i % 3 ? 14 : 28, 5);
      ctx.fill();
      ctx.restore();
    }
  });
  const rim = cyl(0.3, 0.3, 0.07, RED, 0, 0, 0, 56);
  const dial = mesh(new THREE.CircleGeometry(0.262, 56), new THREE.MeshStandardMaterial({ map: face.texture, roughness: 0.6 }), 0, 0, 0.037);
  dial.castShadow = false;
  rim.rotation.x = Math.PI / 2;
  const hand = (len, w, z, c) => group(box(w, len, 0.01, c, 0, len / 2 - 0.02, z, 0.004));
  const hour = hand(0.14, 0.026, 0.046, INK), minute = hand(0.21, 0.018, 0.056, INK);
  const clock = group(rim, dial, hour, minute, ball(0.02, RED, 0, 0, 0.06));
  clock.position.set(0.05, 2.95, -0.91);

  return {
    root: group(mug, lamp, clock),
    bulb,
    setClock(h) {
      hour.rotation.z = (-h / 12) * Math.PI * 2;
      minute.rotation.z = -h * Math.PI * 2;
    },
  };
}
