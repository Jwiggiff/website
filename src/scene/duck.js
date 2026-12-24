import * as THREE from "three";
import { ball, box, clamp, group, mesh, paint, tube } from "./kit.js";

const DUCK = paint("#ffc928"), BEAK = paint("#ff7f2a"), INK = paint("#39415d");

export function createDuck({ x = 0, y = 1, z = 0, yaw = 0, size = 1, shades }) {
  const body = mesh(new THREE.SphereGeometry(1, 26, 18), DUCK, 0, 0.066, 0);
  body.scale.set(0.076, 0.064, 0.096);
  const chest = ball(0.05, DUCK, 0, 0.075, 0.042);
  const tail = mesh(new THREE.ConeGeometry(0.034, 0.075, 20), DUCK, 0, 0.108, -0.085);
  tail.rotation.x = -0.75;
  const head = group(ball(0.056, DUCK, 0, 0, 0)), wings = [];
  const beak = mesh(new THREE.SphereGeometry(1, 10, 7), BEAK, 0, -0.01, 0.06);
  beak.scale.set(0.031, 0.0105, 0.03);
  head.add(beak);
  for (const s of [-1, 1]) {
    const wing = mesh(new THREE.SphereGeometry(1, 18, 12), DUCK, s * 0.068, 0.066, -0.015);
    wing.scale.set(0.016, 0.027, 0.054);
    wing.rotation.x = 0.2;
    wings.push(wing);
    if (shades) {
      const lens = box(0.04, 0.027, 0.01, INK, s * 0.0235, 0.012, 0.052, 0.0048);
      lens.rotation.y = s * 0.28;
      head.add(lens, tube([[s * 0.042, 0.016, 0.044], [s * 0.057, 0.014, 0.0]], 0.0032, INK));
    } else head.add(ball(0.0088, INK, s * 0.027, 0.014, 0.0465));
  }
  if (shades) head.add(box(0.016, 0.006, 0.008, INK, 0, 0.017, 0.056, 0.002));
  head.position.set(0, 0.156, 0.03);
  const duck = group(body, chest, tail, head, ...wings);
  const root = group(duck);
  root.position.set(x, y, z);
  root.rotation.y = yaw;
  root.scale.setScalar(size);
  let v = 0, h = 0, spin = 0;
  return {
    root,
    hop() { if (!h) { v = 1.9; spin = Math.PI * 2; } },
    update(dt) {
      if (!h && !v) return;
      v -= 9 * dt;
      h = Math.max(0, h + v * dt);
      if (!h) v = spin = 0;
      spin = Math.max(0, spin - dt * 15);
      duck.position.y = h;
      duck.rotation.y = -spin;
      duck.scale.y = 1 + clamp(v * 0.09, -0.16, 0.16);
    },
  };
}
