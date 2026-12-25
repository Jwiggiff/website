// His headphones, and the site's mute switch: they hop off their hook and onto
// his head, and it all goes quiet.
import * as THREE from "three";
import { box, clamp, cyl, group, lerp, mesh, tube } from "./kit.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ease = (t) => ((t = clamp(t)), t * t * (3 - 2 * t));
const TIME = 1.5; // seconds, all in
const LAND = 0.68; // how far through that they're on

export function createHeadphones(hook, { band: color, pads, metal }, on) {
  const arc = Array.from({ length: 17 }, (_, i) => {
    const a = (i / 16) * Math.PI;
    return [0, Math.sin(a) * 0.23, Math.cos(a) * 0.19];
  });
  const band = group(tube(arc, 0.022, color));
  const cups = [-1, 1].map((s) => {
    const cup = cyl(0.09, 0.09, 0.05, color, 0, 0, s * 0.035), pad = mesh(new THREE.TorusGeometry(0.062, 0.028, 8, 20), pads);
    cup.rotation.x = Math.PI / 2;
    return group(cup, pad);
  });
  const root = group(band, ...cups), stand = box(0.14, 0.02, 0.05, metal, 0, 0, 0, 0.006);
  stand.position.copy(hook).add(V(-0.05, 0.19, 0));

  const path = new THREE.CubicBezierCurve3(hook, hook.clone().add(V(0.55, 0.7, 1)), V(0, 0, 0), V(0, 0, 0));
  const hung = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI), worn = new THREE.Quaternion();
  const across = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI / 2), size = V(1, 1, 1);
  let at = on ? 1 : 0;
  return {
    root: group(root, stand), object: root,
    /** How much his hands are on them, from 0 to 1. */
    get hands() { return ease((at - 0.3) / 0.3) * (1 - ease((at - 0.78) / 0.22)); },
    get on() { return on; },
    wear(yes, now) {
      on = yes;
      if (now) at = on ? 1 : 0;
    },
    update(dt, head) {
      at = clamp(at + (on ? dt : -dt) / TIME);
      const k = clamp(at / LAND), fit = ease((k - 0.45) / 0.45);
      // Down onto his head from above, wherever that is just now
      head.updateWorldMatrix(true, false);
      head.localToWorld(path.v3.set(0, 0.005, -0.01));
      path.v2.copy(path.v3).add(V(0.25, 1.25, 0));
      path.getPoint(ease(k), root.position);
      head.getWorldQuaternion(worn).multiply(across);
      root.quaternion.slerpQuaternions(hung, worn, ease(k));
      root.scale.setScalar(lerp(1, head.getWorldScale(size).x, fit));
      // They open up to go round all that hair, then close on his ears
      const wide = lerp(0.19, 0.415, fit) + Math.sin(clamp((k - 0.5) / 0.5) * Math.PI) * 0.09;
      band.scale.set(lerp(1, 1.7, fit), lerp(1, 2.62, fit), wide / 0.19);
      cups.forEach((c, i) => {
        c.position.set(0, lerp(-0.04, -0.035, fit), (i ? 1 : -1) * (wide - lerp(0.035, 0.02, fit)));
        c.scale.setScalar(lerp(1, 1.45, fit));
      });
    },
  };
}
