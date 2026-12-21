import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RectAreaLightUniformsLib } from "three/examples/jsm/lights/RectAreaLightUniformsLib.js";
import { createDesk, SCREEN } from "./desk.js";
import { createJosh } from "./josh.js";
import { clamp, damp, lerp } from "./kit.js";
import { createDesktop } from "./wallpaper.js";

const FOV = 30;
const VOID = "#08080e";

// The whole move. The camera orbits `target` from azimuth `az` (0 is straight
// behind him, positive is his right) and elevation `el`, far enough back to fit
// a `size` of [width, height] on any screen shape. `narrow` is a tighter width
// for portrait screens, where the edges of the desk can fall away.
const START = { target: [0, 1.16, 0.08], az: 0.72, el: Math.PI / 4, size: [4.9, 3.75] };
const END = { target: [0.1, 1.46, -0.3], az: 0.46, el: 0.36, size: [2.9, 1.98], narrow: 2.15 };

function light(scene) {
  RectAreaLightUniformsLib.init();
  scene.background = new THREE.Color(VOID);

  // Soft key from high on the right; the only light that has to explain shapes.
  const key = new THREE.SpotLight("#ffe9d6", 150, 14, 0.5, 1, 1.7);
  key.position.set(2.6, 5.8, 3.0);
  key.target.position.set(0.1, 0.9, 0.1);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 2;
  key.shadow.camera.far = 12;
  key.shadow.bias = -0.0003;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 5;

  // Light bar on top of the monitor
  const bar = new THREE.SpotLight("#ffdcae", 7, 3, 1.15, 0.8, 1.5);
  bar.position.set(-0.1, SCREEN.y + SCREEN.h / 2 + 0.06, SCREEN.z + 0.12);
  bar.target.position.set(-0.1, 1, 0.15);

  // The screen itself
  const screen = new THREE.RectAreaLight("#8b90ff", 3.6, SCREEN.w, SCREEN.h);
  screen.position.set(0, SCREEN.y, SCREEN.z + 0.02);
  screen.lookAt(0, SCREEN.y - 0.25, 3);

  // Coloured edges, so dark things separate from the dark
  const violet = new THREE.DirectionalLight("#8a6bff", 1.9);
  violet.position.set(-4, 3, -4);
  const blue = new THREE.DirectionalLight("#4f8dff", 1.0);
  blue.position.set(5, 2, -3);
  scene.add(key, key.target, bar, bar.target, screen, violet, blue, new THREE.HemisphereLight("#8f97d8", "#2a2036", 0.55));

  // No room, just a pool of light that dissolves into nothing.
  const floor = new THREE.Mesh(new THREE.CircleGeometry(5, 96), new THREE.MeshStandardMaterial({ color: "#3a3850", roughness: 0.95, transparent: true, envMapIntensity: 0 }));
  floor.material.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vFloor;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvFloor = position.xy;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vFloor;")
      .replace("#include <opaque_fragment>", "diffuseColor.a = pow(1.0 - smoothstep(0.6, 3.6, length(vFloor)), 1.6);\n#include <opaque_fragment>");
  };
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = 0.3;
  floor.receiveShadow = true;
  scene.add(floor);
}

export async function createScene(canvas) {
  // Canvas textures need the font before they're painted.
  await Promise.all(["300", "600", "italic 800"].map((w) => document.fonts.load(`${w} 20px "Onest Variable"`))).catch(() => {});
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  let ratio = Math.min(devicePixelRatio, 2);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.16;
  pmrem.dispose();
  light(scene);

  const desktop = createDesktop();
  const desk = createDesk(desktop.texture);
  const josh = createJosh();
  josh.root.position.z = 1.03;
  josh.root.rotation.y = Math.PI;
  scene.add(desk.root, josh.root);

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
    const duck = duckAt(e);
    if (!duck) return;
    duck.hop();
    squeak(1.15 / duck.root.scale.x);
  };
  const onMove = (e) => {
    if (e.pointerType !== "touch") document.body.style.cursor = duckAt(e) ? "pointer" : "";
  };

  /* ---------- Loop ---------- */
  let time = 0, previous = performance.now(), raf = 0, slow = 0, u = readScroll();
  const step = (dt) => {
    // Reduced motion keeps the scroll-driven camera but stills everything else.
    if (!calm) time += dt;
    u = calm ? readScroll() : damp(u, readScroll(), 7, dt);
    place(u);
    desk.update(time, dt, josh.update(time, dt));
    desktop.update(time);
    renderer.render(scene, camera);
  };
  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    const raw = (now - previous) / 1000;
    previous = now;
    if (raw > 0.5) return;
    // If the device can't keep up, trade sharpness for smoothness.
    slow = damp(slow, raw > 0.026 ? 1 : 0, 1, raw);
    if (slow > 0.75 && ratio > 0.8) {
      ratio = Math.max(0.8, ratio * 0.8);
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
  if (import.meta.env.DEV) window.desk = { THREE, scene, camera, renderer, stop: () => cancelAnimationFrame(raf) };

  return () => {
    cancelAnimationFrame(raf);
    removeEventListener("resize", resize);
    removeEventListener("click", onClick);
    removeEventListener("pointermove", onMove);
    renderer.dispose();
  };
}
