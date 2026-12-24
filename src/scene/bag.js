// The Shopify bag, built from LEGO. The body is a hollow box of stacked bricks
// with the joints staggered; the front is a mosaic of 1x1 plates, studs out,
// with the S picked out in white. Sizes are in studs.
import { PLATE, pile, TALL } from "./bricks.js";

export const WIDE = 14, DEEP = 6;
const ROWS = 10;
export const LIME = "#9fca4b", GREEN = "#5f9440", WHITE = "#fbfaf5";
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

/** The bag's bricks, centred on (cx, cz). */
export function bagBricks(cx, cz) {
  const { items, brick: lay, stud: top } = pile(), ox = cx - WIDE / 2, oz = cz - DEEP / 2;
  const brick = (x, y, z, ...rest) => lay(x + ox, y, z + oz, ...rest), stud = (x, y, z, ...rest) => top(x + ox, y, z + oz, ...rest);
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
  return items;
}
