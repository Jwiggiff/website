// The Shopify bag, built from LEGO. The body is a hollow box of stacked bricks
// with the joints staggered; the front is a mosaic of 1x1 plates, studs out,
// with the S picked out in white. Sizes are in studs.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { box, group, matte, random } from "./kit.js";

const P = 0.0215; // one stud
const TALL = 1.2, PLATE = 0.4; // a brick's and a plate's height
const WIDE = 14, DEEP = 6, ROWS = 10;
const LIME = "#9fca4b", GREEN = "#5f9440", WHITE = "#fbfaf5";
const LETTER = [
  "..######",
  ".#######",
  ".###....",
  ".###....",
  ".######.",
  "..######",
  ".....###",
  ".....###",
  "#######.",
  "######..",
];
// The bag narrows by a stud on each side halfway up, like the logo.
const inset = (row) => (row < ROWS / 2 ? 0 : 1);

export function createBag() {
  const rnd = random(21), bricks = {}, studs = [];
  const place = new THREE.Matrix4(), out = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  // Corner position, size in studs
  const brick = (x, y, z, w, h, d, color) => (bricks[[w, h, d]] ??= []).push([x + w / 2, y + h / 2, z + d / 2, color]);
  const stud = (x, y, z, color, front) => studs.push([x, y, z, color, front]);
  // A run of bricks, with every other row starting half a brick along
  const run = (from, to, row, lay) => {
    let at = from, next = row % 2 ? 2 : 4;
    while (at < to) {
      const n = Math.min(next, to - at);
      lay(at, n);
      at += n;
      next = 4;
    }
  };

  for (let r = 0; r < ROWS; r++) {
    const y = r * TALL, a = inset(r), b = WIDE - a;
    run(a, b, r, (x, n) => brick(x, y, 0, n, TALL, 1, GREEN));
    run(a, b, r + 1, (x, n) => brick(x, y, DEEP - 1, n, TALL, 1, LIME));
    for (const x of [a, b - 1]) run(1, DEEP - 1, r, (z, n) => brick(x, y, z, 1, TALL, n, GREEN));
  }
  // Studs wherever a brick's top is showing: the ledges and the rim
  for (let z = 0; z < DEEP; z++) {
    const color = z === DEEP - 1 ? LIME : GREEN;
    for (const x of [0, WIDE - 1]) stud(x + 0.5, (ROWS / 2) * TALL, z + 0.5, color);
    for (let x = 1; x < WIDE - 1; x++)
      if (x === 1 || x === WIDE - 2 || z === 0 || z === DEEP - 1) stud(x + 0.5, ROWS * TALL, z + 0.5, color);
  }
  // Two handles
  for (const [z, color] of [[0, GREEN], [DEEP - 1, LIME]]) {
    const y = ROWS * TALL;
    for (const x of [4, 9]) for (const r of [0, 1]) brick(x, y + r * TALL, z, 1, TALL, 1, color);
    brick(4, y + 2 * TALL, z, 3, TALL, 1, color);
    brick(7, y + 2 * TALL, z, 3, TALL, 1, color);
    for (let x = 4; x < 10; x++) stud(x + 0.5, y + 3 * TALL, z + 0.5, color);
  }
  // The mosaic. Twelve studs are exactly as tall as ten bricks.
  for (let r = 0; r < 12; r++) {
    const a = r < 6 ? 0 : 1;
    for (let x = a; x < WIDE - a; x++) {
      const color = LETTER[10 - r]?.[x - 3] === "#" ? WHITE : LIME;
      brick(x, r, DEEP, 1, 1, PLATE, color);
      stud(x + 0.5, r + 0.5, DEEP + PLATE, color, true);
    }
  }

  const material = matte({}), tint = new THREE.Color();
  const instances = (geometry, list, matrix) => {
    const m = new THREE.InstancedMesh(geometry, material, list.length);
    list.forEach((item, i) => {
      m.setMatrixAt(i, matrix(item));
      m.setColorAt(i, tint.set(item[3]).multiplyScalar(0.94 + rnd() * 0.1)); // no two bricks quite match
    });
    m.castShadow = m.receiveShadow = true;
    return m;
  };
  const bag = group(
    ...Object.entries(bricks).map(([size, list]) => {
      const [w, h, d] = size.split(",").map((n) => n * P - 0.0009);
      return instances(new RoundedBoxGeometry(w, h, d, 1, 0.0016), list, ([x, y, z]) => place.makeTranslation(x * P, y * P, z * P));
    }),
    instances(new THREE.CylinderGeometry(0.3 * P, 0.3 * P, 0.2 * P, 10).translate(0, 0.1 * P, 0), studs,
      ([x, y, z, , front]) => place.makeTranslation(x * P, y * P, z * P).multiply(front ? out : new THREE.Matrix4())),
    box((WIDE - 4) * P, 8 * TALL * P, (DEEP - 2) * P, "#34552a", (WIDE / 2) * P, 4 * TALL * P, (DEEP / 2) * P, 0.002));
  bag.position.set((-WIDE / 2) * P, 0, (-DEEP / 2) * P);
  return group(bag);
}
