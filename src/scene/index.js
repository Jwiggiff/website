import * as THREE from "three";
import { createCube } from "./cube.js";
import { createDesk, SCREEN } from "./desk.js";
import { createJosh } from "./josh.js";
import { clamp, damp, lerp } from "./kit.js";
import { createPage } from "./page.js";
import { dress } from "./render.js";
import { createDesktop } from "./wallpaper.js";

const FOV = 30;

// The whole move, as you scroll: orbit in over his shoulder, slip past the right
// side of his head into his seat, lean in to the monitor, then read.
const FLIGHT = 3.6; // screens of scrolling before the reading starts
const SHOULDER = 0.46, SEATED = 0.84; // how far through the flight each part ends
const EYE = [0, 1.79, 0.64], PAST = [0.85, 2.0, 0.95], DESKWARD = [0, 1.5, -0.6];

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
  const page = createPage(renderer.capabilities.maxTextureSize);
  page.mesh.position.set(0, SCREEN.y, SCREEN.z + 0.006);
  scene.add(desk.root, josh.root, cube.root, page.mesh);
  const paintFrame = dress(renderer, scene);

  /* ---------- Camera ---------- */
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
  const target = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  const fit = ({ size, narrow = size[0] }) => {
    const tan = Math.tan((FOV * Math.PI) / 360);
    return Math.max(size[1], (camera.aspect < 1 ? narrow : size[0]) / camera.aspect) / (2 * tan);
  };
  const eye = new THREE.Vector3(), past = new THREE.Vector3(...PAST), ahead = new THREE.Vector3(), seat = new THREE.Vector3(...EYE);
  const smooth = (v) => ((v = clamp(v)), v * v * (3 - 2 * v));
  const back = new THREE.Vector3(0.06, 0.1, 0.2); // sits up to see the cube
  const middle = new THREE.Vector3(0, SCREEN.y, SCREEN.z);
  let view = { fov: 50, w: 1.5, h: 0.88 }, open = 0;
  const place = (t) => {
    orbit(clamp(t / SHOULDER));
    const s = smooth((t - SHOULDER) / (SEATED - SHOULDER)), lean = smooth((t - SEATED) / (1 - SEATED));
    open = lean;
    josh.head.visible = s < 0.985; // looking out of it from here on
    let fov = FOV;
    if (s > 0) {
      // From here on he carries the camera with him
      josh.ride(eye.copy(seat)).lerp(seat, 0.6);
      camera.position.multiplyScalar((1 - s) ** 2).addScaledVector(past, 2 * s * (1 - s)).addScaledVector(eye, s * s);
      ahead.fromArray(DESKWARD).lerp(middle, lean);
      target.lerp(ahead, s);
      fov = lerp(FOV, lerp(Math.min(76, view.fov * 1.18), view.fov, lean), s);
      // He looks at the cube while he's playing with it
      const look = smooth(cube.act.look) * s;
      target.lerp(cube.cube.position, look * 0.88);
      camera.position.addScaledVector(back, look);
      fov = lerp(fov, camera.aspect < 1 ? 74 : 58, look);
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
  let flight = 1, scale = 1;
  const main = canvas.parentElement;
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    // The window fills a phone's width; on a wide screen it leaves the desk in view.
    view.w = clamp(1.334 * camera.aspect, 0.58, 1.5);
    const tall = Math.max(1.12, view.w / 0.94 / camera.aspect); // world height in view at the monitor
    view.fov = (Math.atan(tall / 2 / (seat.z - SCREEN.z)) * 360) / Math.PI;
    page.layout(view.w, view.h, Math.min(2.5, Math.max(1.5, devicePixelRatio)));
    // One pixel of scrolling moves the page one pixel
    flight = h * FLIGHT;
    scale = ((h / tall) * view.h) / page.view;
    main.style.height = `${Math.round(flight + (page.height - page.view) * scale + innerHeight)}px`;
  };

  /* ---------- Things to tap ---------- */
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), spot = new THREE.Vector3();
  const toys = [...desk.ducks.map((d) => ({ object: d.root, duck: d })), { object: cube.cube }];
  const under = (e) => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    mouse.set((e.clientX / w) * 2 - 1, 1 - (e.clientY / h) * 2);
    ray.setFromCamera(mouse, camera);
    const hit = ray.intersectObjects([desk.root, josh.root, cube.root, page.mesh], true).find((i) => i.object.isMesh && i.object.visible);
    if (hit?.object === page.mesh) return { link: page.linkAt(hit.uv) };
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
    if (e.target.closest?.("a")) return;
    const { link, duck, object } = under(e);
    if (link) {
      if (link.url.startsWith("mailto:")) location.href = link.url;
      else window.open(link.url, "_blank", "noopener");
    } else if (duck) {
      duck.hop();
      squeak(1.15 / duck.root.scale.x);
    } else if (object) {
      audio ??= new AudioContext();
      cube.play();
    }
  };
  const onMove = (e) => {
    if (e.pointerType === "touch") return;
    const { link, object } = under(e);
    document.body.style.cursor = link || object ? "pointer" : "";
  };
  // Tabbing through the page's real links brings each one up on the monitor
  const onFocus = (e) => {
    const spot = page.links.find((l) => l.url === e.target.getAttribute?.("href"));
    if (spot) scrollTo({ top: flight + clamp(spot.y - page.view / 2, 0, page.height - page.view) * scale });
  };

  /* ---------- Loop ---------- */
  const started = performance.now();
  let time = 0, previous = started, raf = 0, slow = 0, u = scrollY;
  const step = (dt) => {
    // Reduced motion keeps the scroll-driven camera but stills everything else.
    if (!calm) time += dt;
    u = calm ? scrollY : damp(u, scrollY, u > flight ? 14 : 7, dt);
    cube.update(dt);
    desk.update(time, dt, josh.update(time, dt, cube.act));
    place(clamp(u / flight));
    desk.dim(1 - open * 0.62);
    page.update(open, clamp((u - flight) / scale, 0, page.height - page.view));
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
  addEventListener("focusin", onFocus);
  addEventListener("pointermove", onMove, { passive: true });
  resize();
  step(0);
  raf = requestAnimationFrame(loop);
  // For poking at the scene from the console while developing
  if (import.meta.env.DEV) window.desk = { cube, page, get flight() { return flight; }, get time() { return time; }, step, scene, camera, renderer, draw: () => paintFrame(camera, ratio), stop: () => cancelAnimationFrame(raf) };

  return () => {
    cancelAnimationFrame(raf);
    removeEventListener("resize", resize);
    removeEventListener("click", onClick);
    removeEventListener("focusin", onFocus);
    removeEventListener("pointermove", onMove);
    renderer.dispose();
  };
}
