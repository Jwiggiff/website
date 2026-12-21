import * as THREE from "three";
import { createDesk } from "./desk.js";
import { createJosh } from "./josh.js";
import { clamp, damp, lerp } from "./kit.js";
import { dress } from "./render.js";
import { createDesktop } from "./wallpaper.js";

const FOV = 30;

// The whole move. The camera orbits `target` from azimuth `az` (0 is straight
// behind him, positive is his right) and elevation `el`, far enough back to fit
// a `size` of [width, height] on any screen shape. `narrow` is a tighter width
// for portrait screens, where the edges of the desk can fall away.
const START = { target: [0, 1.16, 0.08], az: 0.72, el: 0.56, size: [6.9, 5.2], narrow: 5.5 };
const END = { target: [0.1, 1.46, -0.3], az: 0.46, el: 0.36, size: [2.9, 1.98], narrow: 2.15 };

export async function createScene(canvas) {
  // Canvas textures need the font before they're painted.
  await Promise.all(["300", "600", "italic 800"].map((w) => document.fonts.load(`${w} 20px "Onest Variable"`))).catch(() => {});
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: "high-performance" });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  let ratio = Math.min(devicePixelRatio, 2.5);
  const softest = Math.min(devicePixelRatio, 1.5);

  const scene = new THREE.Scene();

  const desktop = createDesktop();
  const desk = createDesk(desktop.texture);
  const josh = createJosh();
  josh.root.position.z = 1.03;
  josh.root.rotation.y = Math.PI;
  scene.add(desk.root, josh.root);
  const paintFrame = dress(renderer, scene);

  /* ---------- Camera ---------- */
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
  const target = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  const fit = ({ size, narrow = size[0] }) => {
    const tan = Math.tan((FOV * Math.PI) / 360);
    return Math.max(size[1], (camera.aspect < 1 ? narrow : size[0]) / camera.aspect) / (2 * tan);
  };
  const place = (t) => {
    // Swing round first, then settle in: rotation leads, distance follows.
    const turn = t * t * (3 - 2 * t), near = turn * lerp(0.75, 1, t);
    target.lerpVectors(a.fromArray(START.target), b.fromArray(END.target), turn);
    const dist = Math.exp(lerp(Math.log(fit(START)), Math.log(fit(END)), near));
    const az = lerp(START.az, END.az, turn), el = lerp(START.el, END.el, turn);
    camera.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist).add(target);
    camera.lookAt(target);
  };
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const readScroll = () => clamp(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight));

  /* ---------- Ducks squeak ---------- */
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
  const duckAt = (e) => {
    mouse.set((e.clientX / canvas.clientWidth) * 2 - 1, 1 - (e.clientY / canvas.clientHeight) * 2);
    ray.setFromCamera(mouse, camera);
    const hit = ray.intersectObjects([desk.root, josh.root], true).find((h) => h.object.isMesh)?.object;
    return desk.ducks.find((d) => { let o = hit; while (o && o !== d.root) o = o.parent; return o; });
  };
  let audio;
  const squeak = (pitch) => {
    audio ??= new AudioContext();
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
    o.type = "triangle";
    [[620, 0], [1250, 0.07], [540, 0.2]].forEach(([f, at], i) => o.frequency[i ? "exponentialRampToValueAtTime" : "setValueAtTime"](f * pitch, t + at));
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    o.connect(g).connect(audio.destination);
    o.start(t);
    o.stop(t + 0.23);
  };
  const onClick = (e) => {
    if (e.target.closest?.("button")) return;
    const duck = duckAt(e);
    if (!duck) return;
    duck.hop();
    squeak(1.15 / duck.root.scale.x);
  };
  const onMove = (e) => {
    if (e.pointerType !== "touch") document.body.style.cursor = duckAt(e) ? "pointer" : "";
  };

  /* ---------- Loop ---------- */
  const started = performance.now();
  let time = 0, previous = started, raf = 0, slow = 0, u = readScroll();
  const step = (dt) => {
    // Reduced motion keeps the scroll-driven camera but stills everything else.
    if (!calm) time += dt;
    u = calm ? readScroll() : damp(u, readScroll(), 7, dt);
    place(u);
    desk.update(time, dt, josh.update(time, dt));
    desktop.update(time);
    paintFrame(camera, ratio);
  };
  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    const raw = (now - previous) / 1000;
    previous = now;
    if (raw > 0.5) return;
    // If the device really can't keep up, trade a little sharpness for smoothness.
    // 30fps doesn't count: phones cap themselves there to save power. Nor do the
    // first few seconds, while everything is still loading.
    slow = now - started < 3000 ? 0 : damp(slow, raw > 0.042 ? 1 : 0, 1, raw);
    if (slow > 0.75 && ratio > softest) {
      ratio = Math.max(softest, ratio * 0.85);
      slow = 0;
      resize();
    }
    step(Math.min(raw, 0.05));
  };

  addEventListener("resize", resize);
  addEventListener("click", onClick);
  addEventListener("pointermove", onMove, { passive: true });
  resize();
  step(0);
  raf = requestAnimationFrame(loop);
  // For poking at the scene from the console while developing
  if (import.meta.env.DEV) window.desk = { scene, camera, renderer, draw: () => paintFrame(camera, ratio), stop: () => cancelAnimationFrame(raf) };

  return () => {
    cancelAnimationFrame(raf);
    removeEventListener("resize", resize);
    removeEventListener("click", onClick);
    removeEventListener("pointermove", onMove);
    renderer.dispose();
  };
}
