// The Rubik's cube. It's a working one: 26 pieces and real quarter turns, so
// when he solves it he is undoing the actual scramble. Tap it and he solves it;
// tap it again and he mixes it back up.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { box, clamp, cyl, group, matte, mesh } from "./kit.js";

export const CUBE = 0.195;
const C = CUBE / 3;
const FACES = [
  ["#ff7a3d", [1, 0, 0]], ["#e23b3b", [-1, 0, 0]], ["#f7f4ec", [0, 1, 0]],
  ["#ffd23f", [0, -1, 0]], ["#2f66d6", [0, 0, 1]], ["#2fa866", [0, 0, -1]],
];
const AXES = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];

// Where it lives, and where he holds it (world space)
const REST = new THREE.Vector3(0.35, 1.212, -0.12), HOLD = new THREE.Vector3(0.2, 1.4, 0.35);
const restTilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.62, 0.5, 0, "YXZ"));

const ease = (t) => ((t = clamp(t)), t * t * (3 - 2 * t));

function piece(p, material) {
  const tinted = (m, color) => {
    m.updateMatrix();
    const g = m.geometry.applyMatrix4(m.matrix), c = new THREE.Color(color), n = g.attributes.position.count;
    g.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
    return g;
  };
  const parts = [tinted(box(C * 0.985, C * 0.985, C * 0.985, "#fff", 0, 0, 0, 0.007), "#2b324b")];
  for (const [color, n] of FACES) {
    if (n[0] * p.x + n[1] * p.y + n[2] * p.z !== 1) continue;
    const sticker = box(C * 0.86, C * 0.86, 0.007, "#fff", ...n.map((v) => (v * C) / 2), 0.0034);
    sticker.quaternion.setFromUnitVectors(AXES[2], new THREE.Vector3(...n));
    parts.push(tinted(sticker, color));
  }
  return mesh(mergeGeometries(parts), material);
}

export function createCube(onTurn) {
  const material = matte({ vertexColors: true });
  const pieces = [];
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
    if (!x && !y && !z) continue;
    const p = new THREE.Vector3(x, y, z), m = piece(p, material);
    m.position.copy(p).multiplyScalar(C);
    pieces.push({ m, p, q: new THREE.Quaternion() });
  }
  const cube = group(...pieces.map((c) => c.m));
  const stand = group(cyl(0.045, 0.1, 0.065, "#3b4460", 0, 0.032, 0, 4), box(0.17, 0.012, 0.13, "#3b4460", 0, 0.006, 0.01, 0.005));
  stand.children[0].rotation.y = Math.PI / 4;
  stand.position.set(REST.x, 1.012, REST.z);
  stand.rotation.y = 0.5;

  /* ---------- Turning ---------- */
  const q = new THREE.Quaternion();
  const turn = ([axis, layer, dir], amount) => {
    q.setFromAxisAngle(AXES[axis], (dir * amount * Math.PI) / 2);
    for (const { m, p, q: own } of pieces) {
      if (p.getComponent(axis) !== layer) continue;
      m.position.copy(p).applyQuaternion(q).multiplyScalar(C);
      m.quaternion.copy(q).multiply(own);
      if (amount === 1) {
        p.applyQuaternion(q).round();
        own.copy(m.quaternion).normalize();
        m.position.copy(p).multiplyScalar(C);
      }
    }
  };
  const scramble = (n) => {
    const moves = [];
    while (moves.length < n) {
      const move = [Math.floor(Math.random() * 3), Math.random() < 0.5 ? -1 : 1, Math.random() < 0.5 ? -1 : 1];
      if (move[0] !== moves.at(-1)?.[0]) moves.push(move);
    }
    return moves;
  };
  const undo = (moves) => moves.map(([a, l, d]) => [a, l, -d]).reverse();
  let mixed = scramble(15);
  mixed.forEach((m) => turn(m, 1));

  /* ---------- The routine ---------- */
  const REACH = 0.8, LIFT = 0.85, SHOW = 0.75, RETURN = 0.95, LEAVE = 0.65;
  let clock = -1, queue = [], work = 0, done = 0;
  // What Josh needs to know: how committed each hand is, how far he leans, and
  // how much of his attention the cube has.
  const act = { right: 0, left: 0, lean: 0, look: 0, twist: 0, at: cube.position };
  const settle = () => {
    cube.position.copy(REST);
    cube.quaternion.copy(restTilt);
    Object.assign(act, { right: 0, left: 0, lean: 0, look: 0, twist: 0 });
  };
  settle();
  const held = new THREE.Quaternion(), euler = new THREE.Euler();

  return {
    root: group(cube, stand), cube, act,
    get solved() { return pieces.every((c) => c.q.angleTo(pieces[0].q) < 0.01); },
    get busy() { return clock >= 0; },
    play() {
      if (clock >= 0) return;
      // Solving takes some thought; mixing it up doesn't.
      if (mixed.length) {
        queue = undo(mixed).map((move, i, { length }) => ({ move, time: 0.27 - 0.11 * (i / length), pause: i === 0 ? 0.35 : i % 5 === 4 ? 0.16 : 0.02 }));
        mixed = [];
      } else {
        mixed = scramble(15);
        queue = mixed.map((move) => ({ move, time: 0.13, pause: 0.01 }));
      }
      let at = 0;
      for (const s of queue) at = s.end = (s.start = at + (s.pause ?? 0)) + s.time;
      work = at;
      clock = done = 0;
    },
    update(dt) {
      if (clock < 0) return;
      clock += dt;
      const lift = clock - REACH, solve = lift - LIFT, show = solve - work, back = show - SHOW, leave = back - RETURN;
      if (leave > LEAVE) { clock = -1; return settle(); }

      act.right = Math.min(ease(clock / REACH), 1 - ease(leave / LEAVE));
      act.left = Math.min(ease((lift - 0.3) / (LIFT - 0.3)), 1 - ease(back / 0.45));
      act.lean = Math.max(Math.min(ease(clock / REACH), 1 - ease(lift / LIFT)), Math.min(ease(back / RETURN), 1 - ease(leave / LEAVE)));
      act.look = Math.min(ease(clock / 0.6), 1 - ease((leave + 0.2) / LEAVE));

      const up = Math.min(ease(lift / LIFT), 1 - ease(back / RETURN));
      cube.position.lerpVectors(REST, HOLD, up);
      cube.position.y += Math.sin(up * Math.PI) * 0.09 + Math.sin(clamp(show / SHOW) * Math.PI) * 0.035;
      // Rolls around in his hands as he works, then faces the viewer when it's done
      const fiddle = ease(solve / 0.5) * (1 - ease(show / 0.3));
      held.setFromEuler(euler.set(0.75 + Math.sin(solve * 1.7) * 0.3 * fiddle, 0.6 + Math.sin(solve * 1.15) * 0.65 * fiddle, 0, "XYZ"));
      cube.quaternion.slerpQuaternions(restTilt, held, up);

      act.twist = 0;
      while (done < queue.length && solve >= queue[done].end) { turn(queue[done].move, 1); done++; }
      const now = queue[done];
      if (now && solve > now.start) {
        if (!now.heard) onTurn?.((now.heard = now.time));
        const k = (solve - now.start) / now.time;
        turn(now.move, Math.min(0.999, ease(k)));
        act.twist = Math.sin(k * Math.PI) * now.move[2];
      }
    },
  };
}
