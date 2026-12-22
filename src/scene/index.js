import * as THREE from "three";
import { createCube } from "./cube.js";
import { createDesk } from "./desk.js";
import { createJosh } from "./josh.js";
import { clamp, damp, lerp } from "./kit.js";
import { dress } from "./render.js";
import { createDesktop } from "./wallpaper.js";

const FOV = 30;

// The whole move, as you scroll: orbit in over his shoulder, slip past the right
// side of his head with room to spare, to just in front of his eyes. Only
// then, with his head behind the camera and hidden, settle back into them.
const SHOULDER = 0.46, SEATED = 0.88; // how far through each part ends
const EYE = [0, 1.8, 0.56], WIDE = [1.5, 2.3, 1.5], ROUND = [0.95, 1.86, 0.26], SETTLE = [0, 0.02, 0.38], AHEAD = [0, 1.52, -0.6];
const HEAD = [0, 1.75, 1], CLEAR = 0.52; // how far the camera keeps from his head while it's there

// First part: the camera orbits `target` from azimuth `az` (0 is straight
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
  const cube = createCube(() => click());
  scene.add(desk.root, josh.root, cube.root);
  const paintFrame = dress(renderer, scene);

  /* ---------- Camera ---------- */
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
  const target = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  const fit = ({ size, narrow = size[0] }) => {
    const tan = Math.tan((FOV * Math.PI) / 360);
    return Math.max(size[1], (camera.aspect < 1 ? narrow : size[0]) / camera.aspect) / (2 * tan);
  };
  const eye = new THREE.Vector3(), skull = new THREE.Vector3(), wide = new THREE.Vector3(...WIDE), round = new THREE.Vector3(...ROUND), ahead = new THREE.Vector3(...AHEAD), settle = new THREE.Vector3(...SETTLE), seat = new THREE.Vector3(...EYE);
  const smooth = (v) => ((v = clamp(v)), v * v * (3 - 2 * v));
  const back = new THREE.Vector3(0.06, 0.08, -0.08); // shifts to see the cube
  const place = (t) => {
    orbit(clamp(t / SHOULDER));
    const s = smooth((t - SHOULDER) / (SEATED - SHOULDER)), settled = smooth((t - SEATED) / (1 - SEATED));
    josh.head.visible = s < 0.985; // looking out of it from here on
    let fov = FOV;
    if (s > 0) {
      // From here on he carries the camera with him
      josh.ride(eye.copy(seat)).lerp(seat, 0.6);
      const r = 1 - s;
      camera.position.multiplyScalar(r ** 3).addScaledVector(wide, 3 * r * r * s).addScaledVector(round, 3 * r * s * s).addScaledVector(eye, s ** 3);
      target.lerp(ahead, s);
      camera.position.addScaledVector(settle, settled);
      const tall = camera.aspect < 1;
      fov = lerp(FOV, tall ? 74 : 54, s);
      // He looks at the cube while he's playing with it
      const look = smooth(cube.act.look) * s;
      target.lerp(cube.cube.position, look * 0.88);
      camera.position.addScaledVector(back, look);
      // Wherever he leans, stay out of his head
      josh.ride(skull.fromArray(HEAD));
      const gap = camera.position.distanceTo(skull), clear = CLEAR * (1 - settled);
      if (gap < clear) camera.position.sub(skull).multiplyScalar(clear / gap).add(skull);
      fov = lerp(fov, tall ? 74 : 54, look);
      camera.lookAt(target);
    }
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  };
  const orbit = (t) => {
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

  /* ---------- Things to tap ---------- */
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), spot = new THREE.Vector3();
  const toys = [...desk.ducks.map((d) => ({ object: d.root, duck: d })), { object: cube.cube }];
  // His head is hidden while we look out of it, but would still catch clicks
  const shown = (o) => !o || (o.visible && shown(o.parent));
  const under = (e) => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    mouse.set((e.clientX / w) * 2 - 1, 1 - (e.clientY / h) * 2);
    ray.setFromCamera(mouse, camera);
    const hit = ray.intersectObjects([desk.root, josh.root, cube.root], true).find((i) => i.object.isMesh && shown(i.object));
    const toy = toys.find((d) => { let o = hit?.object; while (o && o !== d.object) o = o.parent; return o; });
    if (toy || e.pointerType === "mouse") return toy ?? {};
    // Fingers are blunt: take the nearest toy within reach
    let best = {}, near = 24;
    for (const d of toys) {
      d.object.getWorldPosition(spot).project(camera);
      const far = Math.hypot(((spot.x + 1) / 2) * w - e.clientX, ((1 - spot.y) / 2) * h - e.clientY);
      if (spot.z < 1 && far < near) [best, near] = [d, far];
    }
    return best;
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
  const click = () => {
    if (!audio) return;
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
    o.type = "square";
    o.frequency.setValueAtTime(1500 + Math.random() * 500, t);
    o.frequency.exponentialRampToValueAtTime(260, t + 0.022);
    g.gain.setValueAtTime(0.022, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.03);
    o.connect(g).connect(audio.destination);
    o.start(t);
    o.stop(t + 0.035);
  };
  const onClick = (e) => {
    const { duck, object } = under(e);
    if (duck) {
      duck.hop();
      squeak(1.15 / duck.root.scale.x);
    } else if (object) {
      audio ??= new AudioContext();
      cube.play();
    }
  };
  const onMove = (e) => {
    if (e.pointerType === "touch") return;
    document.body.style.cursor = under(e).object ? "pointer" : "";
  };

  /* ---------- Loop ---------- */
  const started = performance.now();
  let time = 0, previous = started, raf = 0, slow = 0, u = readScroll();
  const step = (dt) => {
    // Reduced motion keeps the scroll-driven camera but stills everything else.
    if (!calm) time += dt;
    u = calm ? readScroll() : damp(u, readScroll(), 7, dt);
    cube.update(dt);
    desk.update(time, dt, josh.update(time, dt, cube.act));
    place(u);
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
  if (import.meta.env.DEV) window.desk = { cube, step, scene, camera, renderer, draw: () => paintFrame(camera, ratio), stop: () => cancelAnimationFrame(raf) };

  return () => {
    cancelAnimationFrame(raf);
    removeEventListener("resize", resize);
    removeEventListener("click", onClick);
    removeEventListener("pointermove", onMove);
    renderer.dispose();
  };
}
