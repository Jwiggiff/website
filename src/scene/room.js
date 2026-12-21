// Walls, window, floor and furniture.
import * as THREE from "three";
import { box, canvasTexture, cyl, group, lathe, mesh, paint, random, tube, ball } from "./kit.js";

export const ROOM = { left: -2.8, right: 2.9, back: -0.95, front: 3.1, height: 3.7 };
const WALL = "#8296ff", TRIM = "#ffffff", WOOD = "#f0ae6c";

function skyline() {
  // Toronto, roughly. Night windows are painted on their own layer.
  const rnd = random(11);
  const buildings = Array.from({ length: 17 }, (_, i) => [i * 34 - 20, 60 + rnd() * 130, 30 + rnd() * 22]);
  const shape = (ctx, w, h, color) => {
    ctx.fillStyle = color;
    for (const [x, tall, wide] of buildings) ctx.fillRect(x, h - tall, wide, tall);
    ctx.fillRect(196, h - 330, 10, 330);
    ctx.beginPath();
    ctx.ellipse(201, h - 232, 25, 13, 0, 0, 7);
    ctx.fill();
    ctx.fillRect(199, h - 410, 4, 100);
    ctx.beginPath(); // the dome
    ctx.ellipse(290, h - 60, 62, 52, 0, Math.PI, 0);
    ctx.fill();
  };
  const day = canvasTexture(512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    shape(ctx, w, h, "#fff");
  });
  const night = canvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#ffd98a";
    for (const [x, tall, wide] of buildings)
      for (let yy = h - tall + 8; yy < h; yy += 13)
        for (let xx = x + 5; xx < x + wide - 6; xx += 9) if (rnd() > 0.5) ctx.fillRect(xx, yy, 4, 6);
    ctx.fillStyle = "#ff6a5a";
    ctx.fillRect(178, h - 234, 46, 5);
  });
  return { day: day.texture, night: night.texture };
}

export function createRoom() {
  const root = new THREE.Group();
  const { left, right, back, front, height } = ROOM;
  const w = right - left, d = front - back, cx = (left + right) / 2, cz = (front + back) / 2;

  // Floorboards on a chunky slab.
  root.add(box(w + 0.32, 0.3, d + 0.32, "#5a68d8", cx, -0.17, cz, 0.06));
  root.add(box(w, 0.04, d, "#d9a56f", cx, -0.032, cz));
  const rnd = random(3);
  const tones = ["#f6cfa2", "#f2c595", "#f8d6ad", "#efbf8d"];
  const plank = 0.41;
  for (let i = 0; i < Math.floor(d / plank); i++) {
    let x = left;
    while (x < right - 0.01) {
      const len = Math.min(right - x, 1.1 + rnd() * 1.5);
      root.add(box(len - 0.012, 0.05, plank - 0.012, tones[Math.floor(rnd() * 4)], x + len / 2, -0.024, back + plank * (i + 0.5), 0.008));
      x += len;
    }
  }

  // Back wall
  root.add(box(w + 0.16, height + 0.3, 0.16, WALL, cx - 0.08, height / 2 - 0.15, back - 0.08, 0.03));
  root.add(box(w, 0.16, 0.05, TRIM, cx, 0.08, back + 0.02));

  // Left wall with a window cut out
  const win = { z0: 0.1, z1: 1.95, y0: 1.35, y1: 2.95 };
  const outline = new THREE.Shape([[back, -0.3], [front, -0.3], [front, height], [back, height]].map((p) => new THREE.Vector2(...p)));
  outline.holes.push(new THREE.Path([[win.z0, win.y0], [win.z0, win.y1], [win.z1, win.y1], [win.z1, win.y0]].map((p) => new THREE.Vector2(...p))));
  const leftWall = mesh(new THREE.ExtrudeGeometry(outline, { depth: 0.16, bevelEnabled: false }), WALL, left, 0, 0);
  leftWall.rotation.y = -Math.PI / 2;
  root.add(leftWall, box(0.05, 0.16, d, TRIM, left + 0.02, 0.08, cz));

  const zc = (win.z0 + win.z1) / 2, yc = (win.y0 + win.y1) / 2, ww = win.z1 - win.z0, wh = win.y1 - win.y0;
  root.add(
    box(0.24, 0.09, ww + 0.14, TRIM, left - 0.06, win.y1 + 0.02, zc),
    box(0.24, wh, 0.09, TRIM, left - 0.06, yc, win.z0 - 0.02),
    box(0.24, wh, 0.09, TRIM, left - 0.06, yc, win.z1 + 0.02),
    box(0.06, wh, 0.05, TRIM, left - 0.08, yc, zc),
    box(0.06, 0.05, ww, TRIM, left - 0.08, yc + 0.15, zc),
    box(0.42, 0.08, ww + 0.3, TRIM, left + 0.04, win.y0 - 0.02, zc, 0.03));

  const sky = new THREE.MeshBasicMaterial({ color: "#bfe6ff", toneMapped: false });
  const { day, night } = skyline();
  const city = new THREE.MeshBasicMaterial({ map: day, transparent: true, color: "#8fb4e8", toneMapped: false });
  const lights = new THREE.MeshBasicMaterial({ map: night, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  [sky, city, lights].forEach((m, i) => {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(ww + 0.1, wh + 0.1), m);
    pane.rotation.y = Math.PI / 2;
    pane.position.set(left - 0.155 + i * 0.004, yc, zc);
    pane.renderOrder = i;
    root.add(pane);
  });

  // Window-sill cactus
  const cactus = group(
    lathe([[0, 0], [0.085, 0], [0.11, 0.15], [0.09, 0.15], [0.085, 0.12], [0, 0.12]], "#f4583f"),
    mesh(new THREE.CapsuleGeometry(0.06, 0.15, 8, 20), "#3fa66b", 0, 0.24, 0),
    tube([[0.05, 0.2, 0], [0.12, 0.21, 0], [0.13, 0.3, 0]], 0.028, "#3fa66b"),
    ball(0.028, "#ff8fb0", 0, 0.385, 0));
  cactus.position.set(left + 0.12, win.y0 + 0.02, win.z0 + 0.3);
  cactus.rotation.y = 0.8;
  root.add(cactus);

  // Rug
  root.add(cyl(1.42, 1.42, 0.03, "#ffc531", 0.05, 0.016, 1.5, 72), cyl(1.18, 1.18, 0.03, "#fff3d6", 0.05, 0.02, 1.5, 72), cyl(1.06, 1.06, 0.03, "#ffc531", 0.05, 0.024, 1.5, 72));

  // Desk
  root.add(box(4.3, 0.09, 1.45, WOOD, 0, 0.955, -0.12, 0.035));
  for (const x of [-1.95, 1.95])
    for (const z of [-0.7, 0.45]) {
      const leg = cyl(0.055, 0.04, 0.92, TRIM, x, 0.46, z);
      root.add(leg);
    }
  root.add(box(0.72, 0.68, 1.0, TRIM, 1.45, 0.565, -0.15, 0.04));
  for (const y of [0.4, 0.73]) root.add(box(0.62, 0.27, 0.03, "#c9d2ff", 1.45, y, 0.36, 0.02), box(0.2, 0.035, 0.05, "#f4583f", 1.45, y + 0.05, 0.39, 0.015));

  // Desk mat
  root.add(box(1.75, 0.014, 0.62, "#3b47a8", 0.08, 1.006, 0.24, 0.006));

  // Big plant in the corner by the window
  const plant = group(lathe([[0, 0], [0.2, 0], [0.27, 0.42], [0.23, 0.42], [0.22, 0.36], [0, 0.36]], "#ffffff"));
  const leafShape = new THREE.SphereGeometry(1, 20, 14);
  const greens = ["#2f9e63", "#46b877", "#268553"];
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4, lean = 0.12 + (i % 4) * 0.12, tall = 1.45 - (i % 5) * 0.2;
    const tip = new THREE.Vector3(Math.cos(a) * lean * 1.4, tall, Math.sin(a) * lean * 1.4);
    plant.add(tube([[0, 0.34, 0], [tip.x * 0.35, tall * 0.65, tip.z * 0.35], tip], 0.013, "#268553"));
    const leaf = mesh(leafShape, greens[i % 3], tip.x * 1.25, tip.y - 0.02, tip.z * 1.25);
    leaf.scale.set(0.14, 0.022, 0.21);
    leaf.rotation.set(0.5, Math.PI / 2 - a, 0, "YXZ");
    plant.add(leaf);
  }
  plant.position.set(-2.35, 0, 2.55);
  root.add(plant);

  // Shopping bag. He works in commerce, after all.
  const bag = group(
    box(0.42, 0.5, 0.2, "#7cc04b", 0, 0.25, 0, 0.025),
    tube([[-0.1, 0.48, 0.08], [-0.09, 0.66, 0.08], [0.09, 0.66, 0.08], [0.1, 0.48, 0.08]], 0.014, "#4f8f2a"),
    tube([[-0.1, 0.48, -0.08], [-0.09, 0.62, -0.08], [0.09, 0.62, -0.08], [0.1, 0.48, -0.08]], 0.014, "#4f8f2a"));
  bag.position.set(2.35, 0, 1.25);
  bag.rotation.y = 0.5;
  root.add(bag);

  return {
    root,
    setTime({ skyColor, cityColor, glow }) {
      sky.color.copy(skyColor);
      city.color.copy(cityColor);
      lights.opacity = glow;
    },
  };
}
