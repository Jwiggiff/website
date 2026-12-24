// Josh's instruments, modelled from photos: a red PRS, a small Taylor acoustic
// and a tenor sax, each on its own stand. Measured in centimetres, then scaled.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ball, box, cyl, group, mesh, paint, tube } from "./kit.js";

const CM = 0.0142;
const STAND = "#454e72", STEEL = "#c3c8d6", BLACK = "#2b2f42";
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// A flat piece cut to a smooth outline, `z` to `z + depth`, with rounded edges.
const cut = (outline, z, depth, round, color, sharp) => {
  const s = new THREE.Shape(), points = outline.map(([x, y]) => new THREE.Vector2(x, y));
  if (sharp) s.setFromPoints(points);
  else {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => V(p.x, p.y, 0)), true, "centripetal");
    s.setFromPoints(curve.getPoints(points.length * 5).map((p) => new THREE.Vector2(p.x, p.y)));
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: depth - round * 2, bevelSize: round, bevelThickness: round, bevelOffset: -round, bevelSegments: 3 });
  g.translate(0, 0, z + round);
  return mesh(g, color);
};
const disc = (r, depth, color, x, y, z, seg = 24) => {
  const m = cyl(r, r, depth, color, x, y, z, seg);
  m.rotation.x = Math.PI / 2;
  return m;
};

// A tube with rounded ends
const rod = (points, r, color) => group(tube(points, r, color), ball(r, color, ...points[0]), ball(r, color, ...points.at(-1)));

/* ---------- Guitars ---------- */

// Fretboard, frets, dots, strings and tuners; the same on both guitars.
function neck({ from, nut, bridge, z, wood, board, pegs, lean = 1 }) {
  const long = nut - from, scale = nut - bridge, parts = group();
  parts.add(box(4.6, long, 2.6, wood, 0, from + long / 2, z - 1.5, 1.2), box(5, long, 0.7, board, 0, from + long / 2, z, 0.2));
  const fretAt = (n) => nut - scale * (1 - 2 ** (-n / 12));
  for (let n = 1; fretAt(n) > from + 0.6; n++) {
    parts.add(box(4.9, 0.28, 0.3, STEEL, 0, fretAt(n), z + 0.38, 0.1));
    const y = (fretAt(n) + fretAt(n - 1)) / 2;
    if ([3, 5, 7, 9, 15, 17, 19].includes(n)) parts.add(disc(0.5, 0.2, "#e9e4d8", 0, y, z + 0.36, 12));
    if (n === 12) parts.add(disc(0.5, 0.2, "#e9e4d8", -1.3, y, z + 0.36, 12), disc(0.5, 0.2, "#e9e4d8", 1.3, y, z + 0.36, 12));
  }
  parts.add(box(5, 0.7, 1.1, "#e9e4d8", 0, nut + 0.2, z + 0.1, 0.2));
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.76, [px, py] = pegs[i];
    const wire = tube([[x * 1.3, bridge, z + 1.1], [x, nut, z + 0.85], [px, py, z + 0.4]], 0.11, STEEL);
    parts.add(wire, disc(0.65, 1.6, STEEL, px, py, z + 0.2, 12));
    const side = Math.sign(px), key = box(2.6, 1.5, 0.7, STEEL, px + side * 3.6 * lean, py, z - 1.1, 0.35);
    parts.add(key, box(3, 0.5, 0.5, STEEL, px + side * 1.8 * lean, py, z - 1.1, 0.2));
  }
  return parts;
}

function electric() {
  const RED = "#b3213f", GUARD = "#23273a";
  const body = [[0, 0], [-9, 1.1], [-14.8, 5.5], [-16.5, 11.5], [-15, 17.5], [-12.1, 22.5], [-11.4, 27], [-12.6, 32], [-13.4, 36], [-12.2, 39], [-9.6, 39.4], [-7.4, 36.4], [-5.4, 32.8], [-2.8, 31], [0, 30.6], [3.2, 30], [6, 29.4], [8.4, 30.6], [10.6, 32.8], [13, 32.8], [13.9, 30], [12.6, 26], [12, 21.8], [14.2, 17], [16.2, 11.5], [14.5, 5], [8.5, 1]];
  const guard = [[-8.2, 29.8], [-4.2, 28.8], [0, 28.8], [4, 28.8], [6, 27], [9, 27.4], [9.8, 24.4], [8.9, 20.5], [9.6, 16], [11.4, 11], [10.4, 6.2], [6, 3.2], [0.6, 4.2], [3, 7.6], [3.8, 11.4], [2.2, 14.6], [-2.6, 15], [-7.6, 15.6], [-9.3, 18.6], [-8.4, 22.4], [-7.4, 26]];
  const root = group(
    cut(body, -2.2, 4.4, 1.1, RED),
    cut(guard.map(([x, y]) => [(x - 0.6) * 1.035 + 0.6, (y - 16.5) * 1.03 + 16.5]), 2.1, 0.3, 0.08, "#dcd9d6"),
    cut(guard, 2.2, 0.45, 0.1, GUARD),
    // Angular top with a dip in the middle
    cut([[-2.6, 76], [-3.4, 78.6], [-5, 80.6], [-3.6, 85], [-2.9, 92], [-3.2, 94.6], [0, 92.6], [3.6, 93.4], [3.4, 86], [4.6, 80.4], [3.2, 78.4], [2.6, 76]], 0.6, 1.8, 0.4, RED, true),
    neck({ from: 29.4, nut: 76, bridge: 13, z: 2.9, wood: RED, board: "#6b4238", pegs: [[-2.7, 81.6], [-1.9, 85.6], [-1.3, 89.6], [1.5, 89.8], [2.1, 85.8], [2.8, 81.8]] }));
  for (const y of [26.2, 18]) {
    root.add(box(8.6, 4, 1, "#161926", 0, y, 2.9, 0.4));
    for (let i = 0; i < 6; i++) for (const o of [-0.9, 0.9]) root.add(disc(0.32, 0.3, STEEL, (i - 2.5) * 1.1, y + o, 3.45, 8));
  }
  root.add(box(8.2, 4.4, 1.2, STEEL, 0, 12.2, 2.7, 0.3));
  for (let i = 0; i < 6; i++) root.add(box(0.95, 2.4, 0.7, "#e6e8ee", (i - 2.5) * 1.15, 12.7, 3.5, 0.2));
  for (const [x, y] of [[7, 15.4], [6.2, 6.2]]) root.add(disc(1.35, 1.2, "#4a5068", x, y, 3.1, 16), disc(0.9, 1.7, "#5d647f", x, y, 3.2, 16));
  root.add(tube([[7, 10.6, 2.6], [6.7, 11.6, 4.4]], 0.25, STEEL), ball(0.42, "#e9e4d8", 6.7, 11.7, 4.6));
  return { root, hold: 71, depth: 4.4, nut: 76, bridge: 13, face: 3.3 };
}

function acoustic() {
  const half = [[8.5, 0.7], [15.2, 4.8], [18, 11.5], [16.9, 18], [13.4, 24], [12.4, 28], [13.4, 33.5], [12.7, 38.6], [9, 42.4], [4, 43.8]];
  const body = [[0, 0], ...half, [0, 44], ...half.map(([x, y]) => [-x, y]).reverse()];
  const shrink = (k) => body.map(([x, y]) => [x * k, (y - 21) * k + 21]);
  const root = group(
    cut(body, -5, 9.6, 0.7, "#7d4630"),
    cut(shrink(0.985), 4.4, 0.5, 0.15, "#3a2420"),
    cut(shrink(0.965), 4.5, 0.6, 0.15, "#e0a463"),
    disc(5.7, 0.2, "#2f2524", 0, 29.4, 5.1, 32), disc(5.35, 0.2, "#efe3cf", 0, 29.4, 5.17, 32), disc(4.95, 0.2, "#2f2524", 0, 29.4, 5.24, 32), disc(4.5, 0.2, "#17131a", 0, 29.4, 5.31, 32),
    cut([[4.7, 31.5], [5.6, 27.2], [3.4, 24.6], [5.2, 21.6], [9.6, 19.8], [10.4, 22.4], [8.2, 26], [8, 31]], 5.05, 0.3, 0.08, "#6d2c27"),
    // Bridge with swept wings, and its saddle
    cut([[-8, 14.6], [-7, 17.4], [-3, 17], [3, 17], [7, 17.4], [8, 14.6], [3.4, 14.8], [0, 13.6], [-3.4, 14.8]], 5, 1, 0.25, BLACK),
    box(6, 0.4, 0.7, "#efe6d6", 0, 16.2, 6.1, 0.1),
    cut([[-2.6, 75], [-4.3, 78.4], [-4, 89], [-2.6, 91], [-1.4, 91.6], [0, 92.6], [1.4, 91.6], [2.6, 91], [4, 89], [4.3, 78.4], [2.6, 75]], 3.4, 1.7, 0.3, BLACK, true),
    neck({ from: 34, nut: 75, bridge: 16, z: 5.6, wood: "#7d4630", board: "#39334a", pegs: [[-2.8, 79.6], [-2.8, 83.6], [-2.8, 87.6], [2.8, 87.6], [2.8, 83.6], [2.8, 79.6]] }));
  return { root, hold: 69, depth: 9.6, nut: 75, bridge: 16, face: 6 };
}

// Tripod, post, two padded arms for the body and a yoke for the neck.
function guitarStand({ hold, depth }) {
  const root = group(rod([[0, 7, -13], [0, 40, -13.5], [0, hold + 10, -11], [0, hold + 11.5, -6], [0, hold + 11.5, -4]], 1.05, STAND));
  for (const a of [0, 2.3, -2.3]) root.add(rod([[0, 14, -13], [Math.sin(a) * 9, 6, -13 + Math.cos(a) * 9], [Math.sin(a) * 23, 1, -13 + Math.cos(a) * 23]], 0.95, STAND));
  root.add(cyl(1.7, 1.7, 5, BLACK, 0, 13, -13));
  for (const s of [-1, 1])
    root.add(
      rod([[0, 11, -13], [s * 8, 9.4, -11], [s * 9, 9, -5], [s * 9, 9, depth - 1], [s * 9, 11, depth + 1.4]], 1.15, BLACK),
      rod([[0, hold + 11.5, -4], [s * 3.6, hold + 11.5, -3.4], [s * 4.4, hold + 11.5, 3]], 1.1, BLACK));
  return root;
}

/* ---------- Sax ---------- */

// A tube whose radius follows `radii`, spread evenly along the points.
function horn(points, radii, color, extra) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => V(...p))), rings = points.length * 6, seg = 18;
  const g = new THREE.TubeGeometry(curve, rings, 1, seg, false), at = g.attributes.position, centre = V(), p = V();
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, k = t * (radii.length - 1), lo = Math.min(Math.floor(k), radii.length - 2), f = k - lo;
    const r = radii[lo] + (radii[lo + 1] - radii[lo]) * f * f * (3 - 2 * f);
    curve.getPointAt(t, centre);
    for (let j = 0; j <= seg; j++) {
      const n = i * (seg + 1) + j;
      p.fromBufferAttribute(at, n).sub(centre).multiplyScalar(r).add(centre);
      at.setXYZ(n, p.x, p.y, p.z);
    }
  }
  g.computeVertexNormals();
  return mesh(g, paint(color, extra));
}

function sax() {
  const GOLD = "#dc9a2c", KEYS = "#f0bd55", DARK = "#8a5518";
  const root = group();
  // Seen from the side: the body runs down the back, the bell comes up the front
  root.add(
    horn([[0, 76, 0], [0, 56, 0], [0, 34, 0], [0, 17, 0]], [1.7, 2.4, 3.2, 3.9], GOLD),
    horn([[0, 17.4, 0], [0, 10, 0.8], [0, 5.4, 6.4], [0, 10, 12.2], [0, 17.4, 13]], [3.9, 4.1, 4.3, 4.6, 4.9], GOLD),
    horn([[0, 17, 13], [0, 27, 13.2], [0, 36, 14.2], [0, 42, 16.4], [0, 44.6, 18]], [4.9, 5.3, 5.9, 7.1, 9.2, 11.4], GOLD),
    horn([[0, 44.7, 18.05], [0, 42, 16.4], [0, 36, 14.2], [0, 27, 13.2]], [11.4, 9, 6.9, 5.7, 5], DARK, { side: THREE.DoubleSide }),
    horn([[0, 75, 0], [0, 80, 0], [0, 84.6, -2], [0, 86.4, -7], [0, 85.4, -12], [0, 84, -15.4]], [1.75, 1.6, 1.4, 1.2, 1], GOLD),
    horn([[0, 84.6, -14], [0, 83.2, -17.5], [0, 81.8, -21.5]], [1.5, 1.4, 0.6], BLACK));
  const rim = mesh(new THREE.TorusGeometry(11.3, 0.45, 8, 32), KEYS, 0, 44.6, 18);
  rim.rotation.x = -Math.PI / 2 + 0.56;
  root.add(rim);
  for (const [y, r] of [[75.5, 2.3], [17.2, 4.4]]) root.add(cyl(r, r, 1.3, KEYS, 0, y, 0, 20));
  root.add(cyl(5.3, 5.3, 1.3, KEYS, 0, 17.2, 13, 20));
  // A brace between body and bell
  root.add(tube([[0, 33, 2.6], [0, 33, 8.6]], 0.55, KEYS));

  // Key cups along the body, the rods that work them, and the big bell keys
  const pad = (r, x, y, z, turn, tilt = 0) => {
    const k = group(cyl(r, r, 0.7, KEYS, 0, 0, 0, 18), cyl(r * 0.55, r * 0.55, 0.5, "#fbe3a6", 0, 0.45, 0, 14));
    k.position.set(x, y, z);
    k.rotation.set(Math.PI / 2 + tilt, 0, 0);
    return group(k).rotateY(turn);
  };
  [71, 67.4, 63.4, 59, 53, 48.4, 43.4, 38].forEach((y, i) => root.add(pad(1.45 + i * 0.16, 0, y, 2.7 + i * 0.2, i % 2 ? 0.55 : -0.1)));
  [29.5, 23].forEach((y) => root.add(pad(2.9, 0, y, 4.6, 0.75)));
  for (const [y, x] of [[22.5, 1], [30.5, 1]]) {
    const k = pad(3.3, 0, y, 5.7, 1.25);
    k.position.z = 13.2;
    root.add(k);
  }
  for (const [turn, from, to] of [[1.35, 73, 40], [-0.45, 70, 22], [1.75, 58, 20]]) {
    const x = Math.sin(turn), z = Math.cos(turn), reach = (y) => 2.2 + (76 - y) * 0.038 + 1.1;
    root.add(tube([[x * reach(from), from, z * reach(from)], [x * reach(to), to, z * reach(to)]], 0.36, KEYS));
    for (let y = from - 1; y > to; y -= 8) root.add(ball(0.62, KEYS, x * reach(y), y, z * reach(y)));
  }
  // Palm keys near the top, and the side keys
  for (const [y, turn] of [[69, 2.2], [65, 2.5], [61.5, 2.1]]) {
    const k = box(1.3, 4.2, 0.9, KEYS, 0, y, 4, 0.4);
    root.add(group(k).rotateY(turn));
  }
  root.add(box(0.8, 1.4, 5, KEYS, 0, 78.6, -2.4, 0.35), tube([[0, 79, 2.2], [0, 83, 2.4], [0, 87.6, -1.4], [0, 88.6, -5.4]], 0.42, KEYS));

  // Stand: a tripod with a cradle under the bow and a fork behind the body
  const stand = group(rod([[0, 6, -8], [0, 30, -8.6], [0, 47, -6.4]], 1, STAND));
  for (const a of [0.45, 2.5, -2.05]) stand.add(rod([[0, 8, -8], [Math.sin(a) * 9, 4.6, -6 + Math.cos(a) * 9], [Math.sin(a) * 23, 1, -4 + Math.cos(a) * 23]], 0.9, STAND));
  for (const s of [-1, 1]) stand.add(
    rod([[0, 47, -6.4], [s * 4.4, 47.4, -5], [s * 4.8, 48, 0.6]], 0.95, BLACK),
    rod([[0, 9, -8], [s * 5, 6.4, -3], [s * 5.6, 5.6, 4], [s * 5.4, 7.6, 9]], 1, BLACK));
  return { root, stand };
}

// Hundreds of little parts, so fuse each instrument into one mesh per colour.
function fuse(root) {
  root.updateMatrixWorld(true);
  const parts = new Map();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const name of Object.keys(g.attributes)) if (name !== "position" && name !== "normal") g.deleteAttribute(name);
    parts.set(o.material, [...(parts.get(o.material) ?? []), g.applyMatrix4(o.matrixWorld)]);
  });
  return group(...[...parts].map(([material, all]) => mesh(mergeGeometries(all), material)));
}

// Which way a hand points and faces, from its fingers and the back of it
const aimed = (fingers, back) => {
  const z = V(...fingers).normalize(), x = V(...back).cross(z).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z));
};
const turned = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, "YXZ"));

// How he holds each one, measured from his hips up: `at` is where the point
// `on` of the instrument goes, and `turn` which way it's turned.
const guitarHold = (at, face, nut, bridge) => ({
  on: V(0, 21, 0), at, turn: turned(-0.12, -0.24, 0).multiply(turned(0, 0, 0.42 - Math.PI / 2)),
  left: { q: aimed([-1, 0.12, -0.3], [0, 0, 1]), at: (fret) => V(8.8, nut - (nut - bridge) * (1 - 2 ** (-(fret - 0.4) / 12)), face + 4.2) },
  right: { q: aimed([0.62, 0.78, -0.22], [0, 0, 1]), at: (_, hit) => V(-5.4 + hit * 3.4, 13.5 + hit * 0.6, face + 4.6), pole: V(-1, 0.55, -0.1) },
});

export function createInstruments() {
  const all = {}, stands = group();
  const add = (name, { root: thing, stand }, [x, z, turn], perch, tilt, hold) => {
    const spot = V(x, 0, z), facing = turned(0, turn, 0);
    const base = fuse(stand), object = fuse(thing);
    base.position.copy(spot);
    base.quaternion.copy(facing);
    const rest = { p: V(...perch).multiplyScalar(CM).applyQuaternion(facing).add(spot), q: facing.clone().multiply(turned(tilt, 0, 0)) };
    object.position.copy(rest.p);
    object.quaternion.copy(rest.q);
    base.scale.setScalar(CM);
    object.scale.setScalar(CM);
    stands.add(base);
    hold.p = hold.on.clone().multiplyScalar(-CM).applyQuaternion(hold.turn).add(hold.at);
    all[name] = { name, object, spot, rest, hold };
  };
  const guitar = (name, g, spot, at) =>
    add(name, { root: g.root, stand: guitarStand(g) }, spot, [0, 10.8, -1], -0.1, guitarHold(at, g.face, g.nut, g.bridge));
  guitar("electric", electric(), [-2.0, 1.05, 0.45], V(-0.08, 1.06, 0.34));
  guitar("acoustic", acoustic(), [-2.85, 0.75, 0.6], V(-0.08, 1.08, 0.37));
  add("sax", sax(), [2.95, 0.1, 0.5], [0, 6, 0], 0, {
    on: V(0, 81.8, -21.5), at: V(0, 1.525, 0.245), turn: turned(0.02, 0, -0.16),
    left: { q: aimed([-1, 0.1, -0.12], [0.1, 0, 1]), at: (_, hit) => V(9.6, 62, 4.4 + hit * 0.7) },
    right: { q: aimed([1, 0.1, -0.05], [-0.1, 0, 1]), at: (_, hit) => V(-10, 36, 3.6 + hit * 0.7) },
  });
  return { root: group(stands, ...Object.values(all).map((i) => i.object)), all };
}
