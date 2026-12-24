// LEGO that can rebuild itself: hand it one pile of bricks after another and it
// flies each piece from where it was to where it's needed.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { clamp, group, matte, random } from "./kit.js";

export const P = 0.0215; // one stud
export const PLATE = 0.4, TALL = 1.2; // a plate's and a brick's height, in studs

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ease = (t) => t * t * (3 - 2 * t);
const FLIGHT = 0.75, SPREAD = 0.85; // seconds: one brick's trip, and between the first and the last
const FRONT = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2), FLAT = new THREE.Quaternion();

/** A pile of bricks. Positions and sizes are in studs, from a corner. */
export function pile() {
  const items = [], rnd = random(21);
  const add = (kind, x, y, z, color, q = FLAT) => {
    const tone = 0.94 + rnd() * 0.1; // no two bricks quite match
    items.push({ kind, at: V(x, y, z).multiplyScalar(P), q, color: new THREE.Color(color).multiplyScalar(tone), id: [kind, x.toFixed(2), y.toFixed(2), z.toFixed(2), color].join() });
  };
  return {
    items,
    brick: (x, y, z, w, h, d, color) => add([w, h, d].join(), x + w / 2, y + h / 2, z + d / 2, color),
    stud: (x, y, z, color, front) => add("stud", x, y, z, color, front ? FRONT : FLAT),
  };
}

export function createBricks(first) {
  const root = group(), meshes = new Map(), material = matte({});
  const meshFor = (kind, room) => {
    let m = meshes.get(kind);
    if (m && m.instanceMatrix.count >= room) return m;
    if (m) (root.remove(m), m.dispose());
    const size = kind === "stud" ? null : kind.split(",").map((n) => n * P - 0.0009);
    const geometry = m?.geometry ?? (size ? new RoundedBoxGeometry(...size, 1, 0.0016) : new THREE.CylinderGeometry(0.3 * P, 0.3 * P, 0.2 * P, 10).translate(0, 0.1 * P, 0));
    m = new THREE.InstancedMesh(geometry, material, Math.ceil(room * 1.3));
    m.setColorAt(0, new THREE.Color()); // so the shader knows there are colours
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    meshes.set(kind, m);
    root.add(m);
    return m;
  };

  let now = first, next = null, flights = [], still = [], clock = 0;
  const matrix = new THREE.Matrix4(), p = V(0, 0, 0), q = new THREE.Quaternion(), turn = new THREE.Quaternion(), size = V(1, 1, 1);
  const count = (lists) => {
    const n = new Map();
    for (const list of lists) for (const { kind } of list) n.set(kind, (n.get(kind) ?? 0) + 1);
    for (const [kind, room] of n) meshFor(kind, room);
    for (const m of meshes.values()) m.count = 0;
  };
  const put = ({ kind, color }, at, spin, scale) => {
    if (scale < 0.02) return;
    const m = meshes.get(kind);
    m.setMatrixAt(m.count, matrix.compose(at, spin, size.setScalar(scale)));
    m.setColorAt(m.count++, color);
  };
  const done = () => {
    for (const m of meshes.values()) {
      m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
      m.boundingSphere = null; // or taps would be tested against the last shape
    }
  };
  const settle = () => {
    count([now]);
    for (const b of now) put(b, b.at, b.q, 1);
    done();
  };
  settle();

  return {
    root,
    get busy() { return !!next; },
    /** Start turning into another pile. Ignored while it's still at the last one. */
    become(items) {
      if (next || items === now) return;
      next = items;
      clock = 0;
      const rnd = random(items.length), had = new Map(now.map((b) => [b.id, b])), wanted = new Set(items.map((b) => b.id));
      // What's in both stays put. The rest leaves from the top down and arrives
      // from the bottom up.
      still = items.filter((b) => had.has(b.id));
      const from = now.filter((b) => !wanted.has(b.id)).sort((a, b) => b.at.y - a.at.y);
      const to = items.filter((b) => !had.has(b.id)).sort((a, b) => a.at.y - b.at.y);
      const n = Math.max(from.length, to.length), used = new Set();
      flights = Array.from({ length: n }, (_, i) => {
        const pick = (list) => (list.length ? list[n === list.length ? i : Math.floor((i / n) * list.length)] : null);
        let a = pick(from), b = pick(to);
        // With more of one than the other, some have to come from or go to nothing
        const lone = { a: a && used.has(a), b: b && used.has(b) };
        used.add(a).add(b);
        return {
          a, b, lone, wait: (i / n) * SPREAD + rnd() * 0.12,
          lift: 0.05 + rnd() * 0.12, out: V(rnd() - 0.5, 0, rnd() * 0.9).multiplyScalar(0.16),
          axis: V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), spin: Math.PI * 2 * (rnd() < 0.5 ? -1 : 1),
        };
      });
    },
    update(dt) {
      if (!next) return;
      clock += dt;
      if (clock > SPREAD + FLIGHT + 0.12) {
        now = next;
        next = null;
        return settle();
      }
      count([now, next]);
      for (const b of still) put(b, b.at, b.q, 1);
      for (const f of flights) {
        const k = ease(clamp((clock - f.wait) / FLIGHT)), start = f.a ?? f.b, end = f.b ?? f.a, arc = Math.sin(k * Math.PI);
        p.lerpVectors(start.at, end.at, k).addScaledVector(f.out, arc);
        p.y += arc * f.lift;
        turn.setFromAxisAngle(f.axis, f.spin * k);
        const swap = f.a && f.b && !f.lone.a && !f.lone.b;
        // Halfway there, spinning and at its smallest, one brick becomes the other
        if (f.a && !f.lone.a && (!swap || k < 0.5)) put(f.a, p, q.copy(turn).multiply(f.a.q), swap ? 1 - k * 0.7 : 1 - k);
        if (f.b && !f.lone.b && (!swap || k >= 0.5)) put(f.b, p, q.copy(turn).multiply(f.b.q), swap ? 0.3 + k * 0.7 : k);
      }
      done();
    },
  };
}
