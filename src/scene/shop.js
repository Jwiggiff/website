// The Shopify stop. The LEGO bag comes apart and goes back together as a little
// shop run by ducks, for ducks. The shopkeeper asks for something, and Sidekick
// strides over and makes it happen.
import * as THREE from "three";
import { bagBricks, GREEN, LIME, WHITE } from "./bag.js";
import { createBricks, P, pile, PLATE, TALL } from "./bricks.js";
import { createDuck } from "./duck.js";
import { box, canvasTexture, clamp, cyl, damp, fuse, group, lerp, mesh, paint } from "./kit.js";
import { createSidekick } from "./sidekick.js";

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
// A speech bubble: a solid shape with its words on the front, so it can sit in
// the scene like everything else.
function bubble(lines, tail) {
  const size = 58, pad = 40, { texture, ctx } = canvasTexture(1024, 512), font = `600 ${size}px "Onest Variable"`;
  ctx.font = font;
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + pad * 2, h = lines.length * size * 1.22 + pad * 1.3, k = 0.00078;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, 1024, 512);
  ctx.fillStyle = "#1c1647";
  ctx.font = font;
  ctx.textBaseline = "middle";
  lines.forEach((l, i) => ctx.fillText(l, pad, h / 2 + (i - (lines.length - 1) / 2) * size * 1.22 + 3));
  texture.needsUpdate = true;
  const W2 = (w * k) / 2, H2 = (h * k) / 2, R = 0.03, s = new THREE.Shape();
  s.moveTo(-W2 + R, -H2);
  s.lineTo(tail - 0.018, -H2).lineTo(tail - 0.004, -H2 - 0.034).lineTo(tail + 0.018, -H2);
  s.lineTo(W2 - R, -H2).quadraticCurveTo(W2, -H2, W2, -H2 + R).lineTo(W2, H2 - R).quadraticCurveTo(W2, H2, W2 - R, H2);
  s.lineTo(-W2 + R, H2).quadraticCurveTo(-W2, H2, -W2, H2 - R).lineTo(-W2, -H2 + R).quadraticCurveTo(-W2, -H2, -W2 + R, -H2);
  const face = new THREE.PlaneGeometry(W2 * 2 - 0.022, H2 * 2 - 0.022), uv = face.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const x = face.attributes.position.getX(i) / k + w / 2, y = h / 2 - face.attributes.position.getY(i) / k;
    uv.setXY(i, x / 1024, 1 - y / 512);
  }
  const white = new THREE.MeshBasicMaterial({ color: "#fff", toneMapped: false }), words = new THREE.Mesh(face, new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
  words.position.z = 0.0125;
  const root = group(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false }), white), words);
  // Scale from the tip of the tail
  root.children.forEach((c) => (c.position.x -= tail, c.position.y += H2 + 0.034));
  const pivot = group(root);
  pivot.visible = false;
  return pivot;
}

// What the shopkeeper asks for, in turn. Nothing asked for starts a new day.
const DAY = [
  { what: "sale", says: ["How do I sell", "more ducks?"] },
  { what: "floor", says: ["We’re running", "out of room!"] },
  { what: "festive", says: ["Can we get ready", "for the holidays?"] },
  { what: null },
];
// Seconds into each request: he's on his way, he's there, he starts, he's finished
const HEARD = 1.5, THERE = 3.1, WORK = 3.5, PROUD = 5.9, NEXT = 10;

const CLOSED = { x: -0.34, z: -0.42, yaw: 0.35 }, OPEN = { x: -0.86, z: 0.02, yaw: -0.12, size: 1.3 };
const LOOK = { yaw: -0.3, pitch: -0.3 }; // roughly where the camera is, for bubbles to face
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

  /* ---------- The shopkeeper and Sidekick ---------- */
  const keeper = createDuck({ x: -2.8 * P, y: 0, z: 11 * P, yaw: 0.5, size: 0.5 });
  const visor = group(cyl(0.05, 0.056, 0.024, GREEN, 0, 0.202, 0.026, 20), cyl(0.05, 0.05, 0.006, GREEN, 0, 0.192, 0.068, 20));
  keeper.root.children[0].add(visor);
  const hero = createSidekick(), SMALL = 0.128;
  const asks = DAY.map((d) => d.says && bubble(d.says, -0.13)), onIt = bubble(["On it!"], 0.02);
  const talk = [...asks.filter(Boolean), onIt];
  // Where he waits, where he works from, and where he shows off
  const spots = [V(23.6, 0, 11), V(3.5, 0, 22), V(18, 0, 19)].map((v) => v.multiplyScalar(P));

  const root = group(group(bricks.root, lining, ...flock, purchase, keeper.root, hero.root, ...talk));
  root.children[0].position.copy(middle);

  let day = 0, beat = 0, here = 0, heading = 0, cast = 0, asked = false;
  const from = V(0, 0, 0), to = V(0, 0, 0), was = V(0, 0, 0);
  let open = false, turned = 0, stocked = 0, shown = [], time = 0;
  const pose = new THREE.Object3D(), carry = new THREE.Object3D(), spot = V(0, 0, 0), way = V(0, 0, 0);
  const set = (list, i, o) => { for (const m of list) m.setMatrixAt(i, o.matrix); };
  const smooth = (v) => ((v = clamp(v)), v * v * (3 - 2 * v));

  const cheer = () => { for (const c of customers) c.hop ||= 0.001; };
  // Walk from one spot to the next, bowing out towards the camera on the way
  const walk = (a, b, k) => {
    hero.root.position.lerpVectors(from.copy(spots[a]), to.copy(spots[b]), smooth(k));
    hero.root.position.z += Math.sin(smooth(k) * Math.PI) * 1.5 * P;
  };
  const show = (b, on, dt) => {
    const k = (b.userData.k = damp(b.userData.k ?? 0, on ? 1 : 0, on ? 11 : 16, dt));
    b.visible = k > 0.02;
    b.scale.setScalar(k / OPEN.size + Math.sin(k * Math.PI) * 0.12);
    b.rotation.set(LOOK.pitch, LOOK.yaw - OPEN.yaw, 0, "YXZ");
  };
  // One request, start to finish. `beat` is how many seconds in we are.
  const act = (dt) => {
    const ready = open && turned > 0.9;
    here = damp(here, ready ? 1 : 0, ready ? 7 : 14, dt);
    keeper.root.scale.setScalar(0.5 * here + 1e-4);
    hero.root.scale.setScalar(SMALL * here + 1e-4);
    keeper.root.visible = hero.root.visible = here > 0.02;
    if (!open) {
      // Packed up. Next time starts from the same shop, with the next request
      beat = Math.min(beat, asked ? NEXT : 0);
      for (const b of talk) show(b, false, dt);
      return;
    }
    if (ready && !(bricks.busy && !asked)) beat += dt;
    if (beat >= NEXT) {
      beat = 0;
      asked = false;
      day = (day + 1) % DAY.length;
    }
    const { what } = DAY[day];
    if (!asked && beat > WORK) {
      asked = true;
      if (what) has[what] = true;
      else for (const k in has) has[k] = false;
      cheer();
    }
    was.copy(hero.root.position);
    const first = day ? 2 : 0; // he's still out front from the last one
    if (beat < THERE) walk(first, 1, (beat - HEARD) / (THERE - HEARD));
    else walk(1, 2, (beat - PROUD) / 1.7);
    const dx = hero.root.position.x - was.x, dz = hero.root.position.z - was.z, speed = dt ? Math.hypot(dx, dz) / dt : 0;
    const going = clamp(speed / 0.12), working = beat > THERE && beat < PROUD;
    // Face where he's going; otherwise the shop while he works, and us when he's done
    const aim = going > 0.15 ? Math.atan2(dx, dz) : working ? 2.15 : beat < HEARD && beat > 0.3 ? -0.75 : -0.1;
    let off = aim - heading;
    off -= Math.round(off / (Math.PI * 2)) * Math.PI * 2;
    heading += off * (1 - Math.exp(-10 * dt));
    hero.root.rotation.y = heading;
    cast = damp(cast, working ? 1 : 0, 9, dt);
    hero.update(time, dt, going, cast);
    if (what && beat > 0.15 && beat - dt <= 0.15) keeper.hop();
    if (what && beat > PROUD - 0.2 && beat - dt <= PROUD - 0.2) keeper.hop();
    keeper.update(dt);
    asks.forEach((b, i) => {
      if (!b) return;
      b.position.copy(keeper.root.position).y += 0.13;
      show(b, i === day && beat > 0.25 && beat < THERE + 0.1, dt);
    });
    onIt.position.copy(hero.root.position).y += 0.245;
    show(onIt, !!what && beat > HEARD - 0.1 && beat < THERE, dt);
  };

  return {
    root,
    /** Whether it's a shop at the moment, rather than a bag. */
    get isOpen() { return open; },
    get beat() { return [day, beat]; },
    hero: hero.root,
    open(yes) { open = yes; },
    /** Someone tapped it. */
    cheer() {
      cheer();
      hero.hop();
    },
    update(dt) {
      time += dt;
      act(dt);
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
        const about = open && i < crowd && (ready || c.size > 0.5);
        c.size = damp(c.size, about ? 1 : 0, about ? 5 : 12, dt);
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
