// His headphones, and the site's mute switch. He rolls over, takes them off their
// hook, puts them on and rolls home. Like the instruments (see band.js) it's all
// one number, `trip`, that runs backwards when he puts them back.
import * as THREE from "three";
import { BLACK, METAL, SOFT, TOP } from "./desk.js";
import { box, clamp, cyl, group, lerp, mesh, tube } from "./kit.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const Q = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, "YXZ"));
const ease = (t) => ((t = clamp(t)), t * t * (3 - 2 * t));
const HOOK = V(2.37, TOP - 0.22, 0.12); // under the right edge of the desk
const PARK = V(2.5, 0, 0.98); // where he stops to reach it
// Seconds to: roll over, reach, lift them onto his head, let go, and roll home
const TIMES = [1.25, 0.45, 1, 0.35, 1.25], HOME = TIMES.length;

export function createHeadphones(josh, on) {
  const arc = Array.from({ length: 17 }, (_, i) => {
    const a = (i / 16) * Math.PI;
    return [0, Math.sin(a) * 0.23, Math.cos(a) * 0.19];
  });
  const band = group(tube(arc, 0.022, BLACK));
  const cups = [-1, 1].map((s) => {
    const cup = cyl(0.09, 0.09, 0.05, BLACK, 0, 0, s * 0.035), pad = mesh(new THREE.TorusGeometry(0.062, 0.028, 8, 20), SOFT);
    cup.rotation.x = Math.PI / 2;
    return group(cup, pad);
  });
  const root = group(band, ...cups), stand = box(0.14, 0.02, 0.05, METAL, 0, 0, 0, 0.006);
  stand.position.copy(HOOK).add(V(-0.05, 0.19, 0));


  /* ---------- On the hook, on his head, or in between ---------- */
  const up = new THREE.CubicBezierCurve3(HOOK, HOOK.clone().add(V(0.04, 0.55, 0.12)), V(0, 0, 0), V(0, 0, 0));
  const hung = Q(0, Math.PI, 0), across = Q(0, Math.PI / 2, 0), worn = new THREE.Quaternion(), size = V(1, 1, 1);
  const { head } = josh;
  const sit = () => {
    const k = clamp(trip - 2), fit = ease((k - 0.25) / 0.55);
    head.updateWorldMatrix(true, false);
    head.localToWorld(up.v3.set(0, 0.005, -0.01));
    up.v2.copy(up.v3).add(V(0, 0.62, -0.12)); // down onto his head from above
    up.getPoint(ease(k), root.position);
    head.getWorldQuaternion(worn).multiply(across);
    root.quaternion.slerpQuaternions(hung, worn, ease(k * 1.3));
    root.scale.setScalar(lerp(1, head.getWorldScale(size).x, fit));
    // They open up to go round all that hair, then close on his ears
    const wide = lerp(0.19, 0.415, fit) + Math.sin(clamp((k - 0.3) / 0.7) * Math.PI) * 0.09;
    band.scale.set(lerp(1, 1.7, fit), lerp(1, 2.62, fit), wide / 0.19);
    cups.forEach((c, i) => {
      c.position.set(0, lerp(-0.04, -0.035, fit), (i ? 1 : -1) * (wide - lerp(0.035, 0.02, fit)));
      c.scale.setScalar(lerp(1, 1.45, fit));
    });
    root.updateMatrixWorld(true);
  };

  /* ---------- Going to get them ---------- */
  let trip = on ? HOME : 0;
  const home = josh.root.position.clone(), homeward = josh.root.rotation.y;
  const way = new THREE.CubicBezierCurve3(home, V(0.5, 0, 1.85), V(2, 0, 1.75), PARK);
  const hand = () => ({ w: 0, at: V(0, 0, 0), q: new THREE.Quaternion(), pole: V(0, 0, 0) });
  const gig = { away: false, lean: 0, sway: 0, lap: 0, turn: 0, nod: 0, shut: false, left: hand(), right: hand(), follow };
  const q = new THREE.Quaternion(), ear = new THREE.Quaternion(), off = V(0, 0, 0);
  // Called once his body has moved: put his hands on the headphones
  function follow(body) {
    sit();
    const k = ease(trip - 2), letGo = 1 - ease(trip - 3);
    body.getWorldQuaternion(q);
    // His right hand takes the near side; the left joins in by his head
    [["right", -1, cups[0], ease(trip - 1)], ["left", 1, cups[1], ease((trip - 2.35) / 0.45)]].forEach(([name, s, cup, w]) => {
      const h = gig[name];
      h.w = w * letGo;
      cup.getWorldPosition(h.at).add(off.set(s * lerp(-0.02, 0.1, k), lerp(0.05, -0.055, k), lerp(-0.12, 0.02, k)).applyQuaternion(q));
      h.q.copy(q).multiply(ear.slerpQuaternions(Q(0.55, 0, -s * 1.2), Q(-1.25, 0, -s * 1.5), k));
      h.pole.set(s * 0.9, -0.5, lerp(-0.4, 0.25, k));
    });
  }

  return {
    root: group(root, stand), object: root, gig, sit,
    get on() { return on; },
    /** Whether he's off fetching them, or putting them back. */
    get busy() { return trip > 0 && trip < HOME; },
    wear(yes, now) {
      on = yes;
      if (now) trip = on ? HOME : 0;
    },
    /** `free` is whether he has nothing else in his hands. */
    update(dt, free) {
      const goal = on ? HOME : 0;
      if (trip === goal || (!this.busy && !free)) return;
      const leg = Math.min(HOME - 1, on ? Math.floor(trip) : Math.ceil(trip) - 1);
      trip = clamp(trip + ((on ? 1 : -1) * dt) / TIMES[leg], 0, HOME);
      if (!this.busy) {
        Object.assign(gig, { away: false, lean: 0, sway: 0, lap: 0, turn: 0, nod: 0 });
        josh.root.position.copy(home);
        josh.root.rotation.y = homeward;
        return;
      }
      const out = trip < 2.5, roll = Math.min(ease(trip), ease(HOME - trip)), there = Math.min(ease(trip - 1), 1 - ease((trip - 2) / 0.8));
      way.getPoint(roll, josh.root.position);
      // Leans into the turn, one way going and the other coming back
      const swing = Math.sin(roll * Math.PI) * 0.45 * (out === on ? -1 : 1);
      josh.root.rotation.y = homeward + swing + 0.12 * roll;
      gig.away = true;
      gig.lap = roll < 1 ? ease(roll / 0.12) : 1;
      gig.lean = 0.5 * there;
      gig.nod = 0.3 * there + 0.1 * Math.sin(clamp(trip - 2.5) * Math.PI);
      gig.turn = -swing * 0.5;
    },
  };
}
