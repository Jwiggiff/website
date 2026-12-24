// Tap an instrument and he rolls over, picks it up, turns to face you and plays.
// The whole trip is one number, `trip`, that runs forwards on the way out and
// backwards on the way home, so he can be called back at any point.
import * as THREE from "three";
import { ball, clamp, cyl, damp, group, lerp, tube } from "./kit.js";
import { playTune, TUNES } from "./tunes.js";

const UP = new THREE.Vector3(0, 1, 0);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ease = (t) => ((t = clamp(t)), t * t * (3 - 2 * t));
const ROLL = 1.7, REACH = 0.5, LIFT = 1.35; // seconds: to the stand, for it, and round
const NEAR = 0.98; // how far from the stand he parks

export function createBand(josh, instruments, getAudio) {
  const home = josh.root.position.clone(), homeward = josh.root.rotation.y;
  let on = null, trip = 0, out = false, clock = -1, hush, from = 0, next = null, hit = 0, count = 0, fret = 5, facing = 0;
  const hand = () => ({ w: 0, at: V(0, 0, 0), q: new THREE.Quaternion(), pole: null });
  const gig = { away: false, lean: 0, sway: 0, lap: 0, turn: 0, nod: 0, shut: false, left: hand(), right: hand(), follow };
  const path = new THREE.CubicBezierCurve3(home, V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)), stage = V(0, 0, 0);

  /* ---------- Little notes that float off ---------- */
  const puffs = Array.from({ length: 14 }, (_, i) => {
    const color = ["#ffd23f", "#f0568f", "#8fb4ff"][i % 3];
    const head = ball(0.034, color, 0, 0, 0);
    head.scale.set(1.25, 0.9, 0.8);
    const root = group(head, cyl(0.009, 0.009, 0.13, color, 0.034, 0.065, 0, 6), tube([[0.034, 0.128, 0], [0.066, 0.1, 0], [0.072, 0.066, 0]], 0.011, color));
    root.traverse((o) => (o.castShadow = false));
    root.visible = false;
    return { root, age: 9, start: V(0, 0, 0), drift: V(0, 0, 0) };
  });
  const puff = (loud) => {
    const p = puffs[count % puffs.length], sax = on.name === "sax";
    p.age = 0;
    p.size = 0.75 + loud * 0.5;
    on.object.localToWorld(p.start.set(0, sax ? 48 : 28, sax ? 20 : 8));
    // Off to the side of him, not across his face
    const way = -0.62 - (count % 4) * 0.13, up = 0.7 + (count % 3) * 0.17;
    p.drift.set(way, up, 0.1).applyAxisAngle(UP, facing);
  };

  /* ---------- The trip ---------- */
  const go = (instrument) => {
    on = instrument;
    out = true;
    trip = 0;
    clock = -1;
    const { x, z } = on.spot, side = Math.sign(x);
    path.v3.set(x, 0, z + NEAR);
    path.v1.set(side * 0.1, 0, 2.5);
    path.v2.set(x * 0.72, 0, 2.7);
    stage.set(x * 0.9, 0, z + NEAR + 0.4);
    facing = 0.45;
    gig.away = true;
  };
  const start = () => {
    clock = 0;
    count = 0;
    const audio = getAudio();
    if (!audio) return;
    from = audio.currentTime + 0.12;
    hush = playTune(audio, on.name, from);
  };
  const stop = () => {
    if (!on) return;
    out = false;
    hush?.();
    hush = null;
  };

  // Called once his body has moved: put the instrument in his hands (or his
  // hands on the instrument).
  const p = V(0, 0, 0), q = new THREE.Quaternion(), held = new THREE.Quaternion();
  function follow(body) {
    if (!on) return;
    const { object, rest, hold } = on, k = ease((trip - 2) / 0.72);
    body.getWorldQuaternion(q);
    held.copy(q).multiply(hold.turn);
    object.quaternion.slerpQuaternions(rest.q, held, k);
    body.localToWorld(p.copy(hold.p));
    object.position.lerpVectors(rest.p, p, k);
    object.position.y += Math.sin(k * Math.PI) * 0.12;
    object.updateMatrixWorld(true);
    for (const side of ["left", "right"]) {
      const h = gig[side], g = hold[side];
      object.localToWorld(h.at.copy(g.at(fret, side === "right" && count % 2 ? -hit : hit)));
      h.q.copy(object.quaternion).multiply(g.q);
      h.w = ease(trip - 1);
      h.pole = g.pole;
    }
  }

  return {
    gig, puffs: group(...puffs.map((n) => n.root)),
    get busy() { return !!on; },
    /** Whether he should have the camera's attention. */
    get live() { return !!on && out; },
    /** The instrument he's out there with, if any. */
    get playing() { return on && out ? on.name : null; },
    get stage() { return stage; },
    play(name) {
      const wanted = instruments[name];
      if (!on) return go(wanted);
      // Same one again, or him: that's enough. Another one: put this one back first.
      next = wanted && wanted !== on ? wanted : null;
      stop();
    },
    stop() { next = null; stop(); },
    update(dt) {
      for (const n of puffs) {
        n.age += dt;
        const life = n.age / 1.7;
        if ((n.root.visible = life < 1)) {
          n.root.position.copy(n.start).addScaledVector(n.drift, 1 - (1 - life) ** 2);
          n.root.rotation.set(0, 0.6, Math.sin(n.age * 4 + n.drift.x * 9) * 0.3);
          n.root.scale.setScalar(n.size * ease(life / 0.12) * (1 - ease((life - 0.6) / 0.4)));
        }
      }
      if (!on) return;
      const seconds = trip < 1 ? ROLL : trip < 2 ? REACH : LIFT;
      trip = clamp(trip + ((out ? 1 : -1) * dt) / seconds, 0, 3);
      if (!out && trip === 0) {
        on.object.position.copy(on.rest.p);
        on.object.quaternion.copy(on.rest.q);
        on = null;
        Object.assign(gig, { away: false, lean: 0, sway: 0, lap: 0, turn: 0, nod: 0, shut: false });
        josh.root.position.copy(home);
        josh.root.rotation.y = homeward;
        if (next) go(next);
        next = null;
        return;
      }
      // Roll over, then spin round to face front with it
      const roll = ease(trip), spin = ease((trip - 2.3) / 0.7), side = Math.sign(on.spot.x);
      path.getPoint(roll, josh.root.position).lerp(stage, spin);
      const swing = Math.sin(roll * Math.PI) * -side * 0.55;
      josh.root.rotation.y = homeward + swing + spin * (side > 0 ? facing + Math.PI : facing - Math.PI);

      const tune = TUNES[on.name];
      let pulse = 0;
      hit = Math.max(0, hit - dt * 7);
      if (trip === 3 && out) {
        if (clock < 0) start();
        clock += dt;
        const audio = getAudio();
        if (audio) clock = Math.max(clock, audio.currentTime - from); // catch up if frames were slow
        while (count < tune.notes.length && tune.notes[count].at <= clock) {
          const n = tune.notes[count++];
          hit = 1;
          if (n.held > 0.2) puff(n.loud);
        }
        const soon = tune.notes[Math.min(count, tune.notes.length - 1)];
        if (soon.fret) fret = damp(fret, soon.fret, 16, dt);
        if (clock < tune.length - 0.4) pulse = Math.cos((clock / tune.beat) * Math.PI);
        if (clock > tune.length + 0.5) { hush = null; out = false; }
      } else clock = -1;
      const sax = on.name === "sax", ready = ease(trip - 2);
      gig.lap = ease(trip / 0.35);
      gig.lean = damp(gig.lean, 0.34 * Math.sin(clamp(trip - 1, 0, 2) * Math.PI * 0.5) * (1 - spin) + (sax ? -0.05 * pulse - 0.03 * ready : 0.02 * pulse), 9, dt);
      gig.sway = damp(gig.sway, pulse * (sax ? 0.05 : 0.03), 6, dt);
      gig.turn = trip > 2.6 ? (sax ? 0 : 0.2) : 0;
      gig.nod = sax ? 0.02 : lerp(0.05, on.name === "electric" ? 0.14 + pulse * 0.1 : 0.2, ready);
      gig.shut = sax && clock >= 0 && out;
    },
  };
}
