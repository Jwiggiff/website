// The Shopify stop. The LEGO bag comes apart and goes back together as a little
// shop run for ducks; ask for something and the shop rebuilds itself.
import * as THREE from "three";
import { bagBricks, GREEN, LIME, WHITE } from "./bag.js";
import { createBricks, P, pile, PLATE, TALL } from "./bricks.js";
import { createDuck } from "./duck.js";
import { box, clamp, damp, fuse, group, lerp } from "./kit.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const W = 21, D = 8, YARD = 13; // the shop's width and depth, and how far out its base goes
const SAND = "#e8d9b8", CREAM = "#f4ecdc", PINK = "#f0568f", RED = "#d9404a", BLUE = "#3f74dc", YELLOW = "#ffd23f", PINE = "#2f7a4a", WOOD = "#9a6240", GLASS = "#8fb4ff";
const FONT = {
  D: ["##.", "#.#", "#.#", "#.#", "##."], U: ["#.#", "#.#", "#.#", "#.#", "###"], C: ["###", "#..", "#..", "#..", "###"],
  K: ["#.#", "#.#", "##.", "#.#", "#.#"], S: ["###", "#..", "###", "..#", "###"], A: ["###", "#.#", "###", "#.#", "#.#"],
  L: ["#..", "#..", "#..", "#..", "###"], E: ["###", "#..", "##.", "#..", "###"],
};

/** `has` says what's been asked for: { sale, floor, festive } */
function build(has) {
  // Heights are in plates here; a brick is three of them
  const { items, brick, stud } = pile(), full = new Set(), tops = [], goods = [];
  const lay = (x, y, z, w, h, d, color) => {
    brick(x, y * PLATE, z, w, +(h * PLATE).toFixed(1), d, color);
    for (let i = 0; i < w; i++) for (let k = 0; k < d; k++) {
      for (let j = 0; j < h; j++) full.add([x + i, y + j, z + k].join());
      tops.push([x + i, y + h, z + k, color]);
    }
  };
  // A slab of bricks, no longer than four, with the joints staggered
  const wall = (x, y, z, w, rows, d, color, h = 3) => {
    const along = w >= d;
    for (let r = 0; r < rows; r++) {
      const end = along ? w : d;
      for (let at = 0, n = r % 2 ? 2 : 4; at < end; at += n, n = 4) {
        const size = Math.min(n, end - at);
        along ? lay(x + at, y + r * h, z, size, h, d, color) : lay(x, y + r * h, z + at, w, h, size, color);
      }
    }
  };
  const duck = (x, y, z, yaw = 0) => goods.push({ at: V(x, y * PLATE + 0.2, z).multiplyScalar(P), yaw });

  // The ground, with a path to each door
  for (let z = 0; z < YARD; z += 2) for (let x = 0; x < W; x += 4) lay(x, 0, z, Math.min(4, W - x), 1, Math.min(2, YARD - z), SAND);

  const awning = has.festive ? RED : has.sale ? PINK : LIME;
  const storey = (y, upstairs) => {
    wall(0, y, 0, W, 5, 1, CREAM);
    for (const x of [0, W - 1]) wall(x, y, 1, 1, 5, D - 2, CREAM);
    if (upstairs) {
      wall(0, y, D - 1, W, 1, 1, CREAM);
      for (const x of [0, 6, 14, W - 1]) wall(x, y + 3, D - 1, 1, 3, 1, CREAM);
      for (const x of [2.5, 4.5, 8.5, 10.5, 12.5, 16.5, 18.5]) duck(x, y + 3, D - 0.6);
    } else {
      for (const x of [0, 5, 15, W - 1]) wall(x, y, D - 1, 1, 4, 1, CREAM);
      wall(6, y, D - 1, 9, 1, 1, WHITE); // the shop window
      for (const x of has.sale ? [7.5, 9.5, 11.5, 13.5] : [10.5]) duck(x, y + 3, D - 0.6);
      wall(3, y, 2, 15, 2, 1, WOOD); // shelves at the back
    }
    wall(0, y + 12, D - 1, W, 1, 1, CREAM);
  };
  storey(1);
  // Striped awning, three plates deep
  for (let i = 0; i < 3; i++) for (let x = 0; x < W; x += 3) lay(x, 14 - i, D + i, 3, 1, 1, (x / 3) % 2 ? WHITE : awning);
  let roof = 16;
  if (has.floor) {
    wall(0, roof, 0, W, 1, D, GLASS, 1);
    storey(roof + 1, true);
    roof += 16;
  }
  const snow = has.festive ? WHITE : GREEN;
  for (let z = 0; z < D; z += 2) wall(0, roof, z, W, 1, 2, snow, 1);
  // The sign
  const word = has.sale ? "SALE" : "DUCKS", wide = word.length * 4 - 1, left = Math.floor((W - wide) / 2);
  const board = has.sale ? PINK : has.festive ? PINE : GREEN;
  wall(left - 1, roof + 1, D - 3, wide + 2, 7, 1, board, 2);
  [...word].forEach((c, i) => FONT[c].forEach((row, r) => [...row].forEach((on, x) => {
    if (on === "#") lay(left + i * 4 + x, roof + 3 + (4 - r) * 2, D - 2, 1, 2, 1, has.sale ? YELLOW : WHITE);
  })));
  if (has.sale) {
    // A stepped table of best sellers out front
    wall(7, 1, 9, 7, 2, 2, WOOD);
    wall(7, 1, 11, 7, 1, 2, WOOD);
    for (const x of [8, 10.5, 13]) duck(x, 7, 10), duck(x, 4, 12);
  }
  if (has.festive) {
    // A tree, and lights along the edge of the roof
    const tx = 17, tz = 10;
    lay(tx + 1, 1, tz + 1, 1, 3, 1, WOOD);
    [[3, 4], [3, 7], [1, 10], [1, 13]].forEach(([w, y], i) => lay(tx + (3 - w) / 2, y, tz + (3 - w) / 2, w, 3, w, i % 2 ? "#3a8f58" : PINE));
    lay(tx + 1, 16, tz + 1, 1, 1, 1, YELLOW);
    for (let x = 0; x < W; x += 2) lay(x, roof + 1, D - 1, 1, 1, 1, [RED, YELLOW, BLUE, LIME][(x / 2) % 4]);
  }
  for (const [x, y, z, color] of tops) if (!full.has([x, y, z].join())) stud(x + 0.5, y * PLATE, z + 0.5, color);
  return { items, goods, crowd: 2 + (has.sale ? 3 : 0) + (has.floor ? 1 : 0) + (has.festive ? 1 : 0) };
}

// Where the bag stands, and the clear patch of desk where it opens up
const CLOSED = { x: -0.34, z: -0.42, yaw: 0.35 }, OPEN = { x: -0.86, z: 0.02, yaw: -0.12, size: 1.3 };
const MAX = 7; // customers

export function createShop() {
  const middle = V(-W / 2, 0, -YARD / 2 + 1).multiplyScalar(P);
  const bag = bagBricks(W / 2, YARD / 2 - 1), bricks = createBricks(bag);
  // Stops you seeing through the bag
  const lining = box(10 * P, 8 * TALL * P, 4 * P, "#34552a", (W / 2) * P, 4 * TALL * P, (YARD / 2 - 1) * P, 0.002);
  const has = { sale: false, floor: false, festive: false }, plans = new Map();
  const plan = () => {
    const key = Object.keys(has).filter((k) => has[k]).join();
    if (!plans.has(key)) plans.set(key, build(has));
    return plans.get(key);
  };

  /* ---------- Ducks ---------- */
  // Every duck in the shop shares one model: customers first, then the stock
  const flock = fuse(createDuck({ y: 0 }).root).children.map((m) => {
    const all = new THREE.InstancedMesh(m.geometry, m.material, 40);
    all.castShadow = all.receiveShadow = true;
    all.frustumCulled = false;
    all.count = 0;
    return all;
  });
  const purchase = new THREE.InstancedMesh(fuse(group(box(0.05, 0.06, 0.03, LIME, 0, 0.03, 0, 0.006), box(0.03, 0.02, 0.008, GREEN, 0, 0.068, 0, 0.003))).children[0].geometry, box(1, 1, 1, LIME, 0, 0, 0).material, MAX);
  purchase.frustumCulled = false;
  purchase.count = 0;
  // In at one door, past the window, out of the other with a bag, and round again
  const loop = new THREE.CatmullRomCurve3([[3, 6], [4.2, 3.9], [10.5, 3.8], [16.8, 3.9], [18, 6], [18, 9.4], [16.6, 13.6], [10.5, 15.4], [4.4, 13.6], [3, 9.4]].map(([x, z]) => V(x * P, 0, z * P)), true, "centripetal");
  const LEFT = 0.4, CAME = 0.97; // where on the loop they've paid, and are back for more
  const customers = Array.from({ length: MAX }, (_, i) => ({ at: i / MAX, size: 0, hop: 0 }));

  const root = group(group(bricks.root, lining, ...flock, purchase));
  root.children[0].position.copy(middle);

  let open = false, turned = 0, stocked = 0, shown = [], time = 0;
  const pose = new THREE.Object3D(), carry = new THREE.Object3D(), spot = V(0, 0, 0), way = V(0, 0, 0);
  const set = (list, i, o) => { for (const m of list) m.setMatrixAt(i, o.matrix); };
  const smooth = (v) => ((v = clamp(v)), v * v * (3 - 2 * v));

  return {
    root,
    /** Whether it's a shop at the moment, rather than a bag. */
    get isOpen() { return open; },
    get busy() { return bricks.busy; },
    open(yes) { open = yes; },
    /** Ask for "sale", "floor" or "festive"; nothing at all starts over. */
    ask(what) {
      if (what) has[what] = true;
      else for (const k in has) has[k] = false;
    },
    cheer() { for (const c of customers) c.hop ||= 0.001; },
    update(dt) {
      time += dt;
      const { items, goods, crowd } = plan(), wanted = open ? items : bag;
      bricks.become(wanted);
      bricks.update(dt);
      lining.visible = !open && !bricks.busy;
      turned = damp(turned, open ? 1 : 0, 3.2, dt);
      root.scale.setScalar(lerp(1, OPEN.size, turned));
      root.position.set(lerp(CLOSED.x, OPEN.x, turned), 1 + turned * 0.017, lerp(CLOSED.z, OPEN.z, turned));
      root.rotation.y = lerp(CLOSED.yaw, OPEN.yaw, turned);

      // Stock goes on the shelves once they're built, and comes off before they go
      const ready = open && !bricks.busy;
      if (ready) shown = goods;
      stocked = clamp(stocked + (ready ? dt : -dt * 5) / 0.7);
      let n = 0, sold = 0;
      customers.forEach((c, i) => {
        const here = open && i < crowd && (ready || c.size > 0.5);
        c.size = damp(c.size, here ? 1 : 0, here ? 5 : 12, dt);
        c.at = (c.at + dt * 0.055) % 1;
        if (c.hop) c.hop = c.hop + dt * 2.6 > 1 ? 0 : c.hop + dt * 2.6;
        if (c.size < 0.02) return;
        // Space them evenly, however many there are
        const at = (customers[0].at + i / crowd) % 1;
        loop.getPointAt(at, spot);
        loop.getTangentAt(at, way);
        const step = time * 9 + i * 2;
        pose.position.copy(spot);
        pose.position.y = P * PLATE * (1 + 0.2) * (1 - smooth(spot.z / P - YARD + 0.6)) + Math.abs(Math.sin(step)) * 0.003 + Math.sin(c.hop * Math.PI) * 0.05;
        pose.rotation.set(0, Math.atan2(way.x, way.z), Math.sin(step) * 0.13);
        pose.scale.setScalar(0.33 * c.size);
        pose.updateMatrix();
        set(flock, n++, pose);
        if (at > LEFT && at < CAME) {
          carry.position.set(0.1, 0.02, 0.02);
          carry.scale.setScalar(1.25 * smooth((at - LEFT) * 40));
          carry.updateMatrix();
          purchase.setMatrixAt(sold++, carry.matrix.premultiply(pose.matrix));
        }
      });
      if (stocked > 0) shown.forEach((g, i) => {
        const k = clamp(stocked * 2 - i / shown.length);
        if (!k) return;
        pose.position.copy(g.at);
        pose.position.y += Math.sin(k * Math.PI) * 0.03;
        pose.rotation.set(0, g.yaw, 0);
        pose.scale.setScalar(0.2 * smooth(k));
        pose.updateMatrix();
        set(flock, n++, pose);
      });
      for (const m of flock) {
        m.count = n;
        m.instanceMatrix.needsUpdate = true;
        m.boundingSphere = null;
      }
      purchase.count = sold;
      purchase.instanceMatrix.needsUpdate = true;
    },
  };
}
