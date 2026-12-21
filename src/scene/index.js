import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { books, jobs, projects, skills, stops } from "../content.js";
import { createDaylight } from "./daylight.js";
import { createGame } from "./game.js";
import { createJosh } from "./josh.js";
import { clamp, damp, DISPLAY, lerp, smooth, TEXT } from "./kit.js";
import * as props from "./props.js";
import { createRoom } from "./room.js";
import { createMonitorScreen } from "./screens.js";
import shots from "./shots.js";

const FOV = 28;

/**
 * @param canvas
 * @param sections  the page's stop elements, in the same order as `stops`
 */
export async function createScene(canvas, sections) {
  // Canvas textures need the fonts before they're painted.
  await Promise.all([document.fonts.load(`20px ${DISPLAY}`), document.fonts.load(`600 20px ${TEXT}`)]).catch(() => {});

  const calmQuery = matchMedia("(prefers-reduced-motion: reduce)");
  const calm = calmQuery.matches;
  const small = matchMedia("(max-width: 820px)");

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.86;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  let ratio = Math.min(devicePixelRatio, 2);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  /* ---------- Build the room ---------- */
  const day = createDaylight(scene, small.matches ? 1024 : 2048);
  const room = createRoom();
  const screen = createMonitorScreen(projects);
  const game = createGame();
  const josh = createJosh({ calm });
  const monitor = props.createMonitor(screen.texture);
  const laptop = props.createLaptop(skills);
  const badges = props.createBadges(jobs);
  const shelf = props.createShelf(books);
  const rover = props.createRover();
  const handheld = props.createHandheld(game.texture);
  const duck = props.createDuck();
  const extras = props.createExtras();
  scene.add(room.root, josh.root, props.createKeyboard().root);
  for (const p of [monitor, laptop, badges, shelf, rover, handheld, duck, extras]) scene.add(p.root);

  // Small props give a little hop when the camera arrives.
  const hoppers = [["laptop", laptop], ["handheld", handheld], ["rover", rover]].map(([shot, p]) => ({
    shot, node: p.root, y: p.root.position.y, s: 0, v: 0,
  }));

  /* ---------- Scroll to stop position ---------- */
  let centers = [];
  let width = 1, height = 1;
  const measure = () => {
    width = innerWidth;
    height = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    centers = sections.map((el, i) => {
      const r = el.getBoundingClientRect();
      const top = r.top + scrollY;
      if (i === 0) return innerHeight / 2;
      if (i === sections.length - 1) return document.documentElement.scrollHeight - innerHeight / 2;
      return top + r.height / 2;
    });
  };
  const readScroll = () => {
    const c = scrollY + innerHeight / 2;
    let i = 0;
    while (i < centers.length - 2 && c > centers[i + 1]) i++;
    const f = clamp((c - centers[i]) / (centers[i + 1] - centers[i]));
    return i + f;
  };

  /* ---------- Camera ---------- */
  const resolve = (name) => {
    const s = shots[name];
    const tan = Math.tan((FOV * Math.PI) / 360);
    const stacked = small.matches || width / height < 1.05;
    const top = s === shots.wide || s === shots.night;
    // Free area, as fractions of the screen, and where its middle sits (NDC).
    const freeW = stacked ? 0.94 : 0.56, freeH = stacked ? (top ? 0.58 : 0.5) : 0.84;
    const side = s.card === "left" ? 1 : -1;
    const ox = stacked ? 0 : side * 0.36, oy = stacked ? (top ? -0.24 : 0.36) : 0;
    const dist = Math.max(s.size[1] / (2 * tan * freeH), s.size[0] / (2 * tan * camera.aspect * freeW));
    return { ...s, dist, ox, oy };
  };
  const cam = { t: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3() };
  const placeCamera = (from, to, f, sway) => {
    const A = resolve(from), B = resolve(to);
    cam.t.lerpVectors(cam.a.fromArray(A.target), cam.b.fromArray(B.target), f);
    const far = (n) => n === "wide" || n === "night";
    // Back away a touch mid-flight between two close-ups, so moves read as arcs.
    const lift = from !== to && !far(from) && !far(to) ? Math.sin(f * Math.PI) * 0.35 : 0;
    const dist = Math.exp(lerp(Math.log(A.dist), Math.log(B.dist), f)) + lift;
    const az = lerp(A.az, B.az, f) + sway.x * 0.05;
    const el = lerp(A.el, B.el, f) + sway.y * 0.03 + lift * 0.18;
    camera.position.set(
      cam.t.x + Math.sin(az) * Math.cos(el) * dist,
      cam.t.y + Math.sin(el) * dist,
      cam.t.z + Math.cos(az) * Math.cos(el) * dist);
    camera.lookAt(cam.t);
    camera.setViewOffset(width, height, (-lerp(A.ox, B.ox, f) * width) / 2, (lerp(A.oy, B.oy, f) * height) / 2, width, height);
  };

  /* ---------- Pointer ---------- */
  const pointer = { x: 0, y: 0 }, sway = { x: 0, y: 0 };
  const onMove = (e) => {
    if (e.pointerType === "touch") return;
    pointer.x = (e.clientX / innerWidth) * 2 - 1;
    pointer.y = -((e.clientY / innerHeight) * 2 - 1);
  };
  const ray = new THREE.Raycaster();
  const pick = (e) => {
    if (e.target.closest?.("a, button, .card, header")) return null;
    ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / height) * 2), camera);
    for (const [name, p] of [["duck", duck], ["rover", rover], ["handheld", handheld]])
      if (ray.intersectObject(p.root, true).length) return name;
    return null;
  };
  let audio;
  const squeak = () => {
    audio ??= new AudioContext();
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
    o.type = "triangle";
    o.frequency.setValueAtTime(620, t);
    o.frequency.exponentialRampToValueAtTime(1250, t + 0.07);
    o.frequency.exponentialRampToValueAtTime(540, t + 0.2);
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    o.connect(g).connect(audio.destination);
    o.start(t);
    o.stop(t + 0.23);
  };
  const onClick = (e) => {
    const hit = pick(e);
    if (hit === "duck") { duck.hop(); squeak(); }
    if (hit === "rover") rover.hop();
    if (hit === "handheld" && stops[current].shot === "handheld") game.press();
  };
  const onHover = (e) => {
    if (e.pointerType !== "touch") document.body.style.cursor = pick(e) ? "pointer" : "";
  };

  /* ---------- Frame ---------- */
  let u = null, current = 0, time = 0, previous = 0, raf = 0, slow = 0;
  const onChange = new Set();

  const step = (dt) => {
    time += dt;
    const goal = readScroll();
    u = u === null || calm ? goal : damp(u, goal, 9, dt);
    const i = Math.min(Math.floor(u), stops.length - 2);
    const f = u - i;
    const A = stops[i], B = stops[i + 1];
    // Hold on each stop, then travel. Reduced motion cuts instead of flying.
    const move = calm ? (f < 0.5 ? 0 : 1) : smooth(0.2, 0.8, f);
    const active = move < 0.5 ? i : i + 1;
    if (active !== current) {
      current = active;
      if (stops[active].shot !== "handheld") game.stop();
    }
    const shot = stops[active].shot;

    sway.x = calm ? 0 : damp(sway.x, pointer.x, 3, dt);
    sway.y = calm ? 0 : damp(sway.y, pointer.y, 3, dt);
    placeCamera(A.shot, B.shot, move, sway);

    // Time of day
    const hour = lerp(A.hour, B.hour, move);
    const dark = day.set(hour);
    room.setTime({ skyColor: day.sky, cityColor: day.city, glow: dark });
    extras.setClock(hour);
    extras.bulb.material.color.set(dark > 0.3 ? "#fff1c4" : "#d8d4c8");
    const close = shot !== "wide" && shot !== "night" && shot !== "monitor" && shot !== "shoulder";
    day.focus.target.position.copy(cam.t);
    day.focus.position.set(cam.t.x + 0.3, cam.t.y + 2.6, cam.t.z + 1.9);
    day.focus.intensity = damp(day.focus.intensity, close ? 4 + dark * 22 : shot === "night" ? 40 : 0, 5, dt);

    // Josh. He finishes moving before the camera does.
    const ja = shots[A.shot].josh, jb = shots[B.shot].josh;
    const jm = calm ? move : smooth(0.12, 0.62, f);
    const spin = (jb.yaw - ja.yaw) * jm;
    const here = jm < 0.5 ? ja : jb;
    const watching = here.wave > 0;
    josh.update(time, dt, {
      x: lerp(ja.x, jb.x, jm), z: lerp(ja.z, jb.z, jm), yaw: ja.yaw + spin,
      wave: here.wave && (jm < 0.12 || jm > 0.88) ? 1 : 0,
      type: here.type,
      look: watching
        ? { x: -0.12 + pointer.x * 0.35, y: 0.08 + pointer.y * 0.18 }
        : { x: here.type ? Math.sin(time * 0.5) * 0.1 : -0.35, y: here.type ? -0.05 : 0.05 },
    });

    // Props
    const slideOf = (s) => s.slide ?? (s.shot === "badges" ? projects.length - 1 : -1);
    const sa = slideOf(A), sb = slideOf(B);
    // Neighbouring slides scroll past each other; anything further apart just cuts.
    const slide = Math.abs(sa - sb) <= 1 ? lerp(sa, sb, calm ? move : smooth(0.35, 0.65, f)) : f < 0.3 ? sa : sb;
    screen.update(time, slide);
    badges.update(time, dt, stops[active].badge ?? -1, calm);
    shelf.update(time, dt, shot === "books", calm);
    rover.update(time, dt, shot === "rover", calm);
    duck.update(time, dt);
    game.update(dt);
    for (const h of hoppers) {
      const on = h.shot === shot ? 1 : 0;
      if (on !== h.on) { h.on = on; if (on && !calm) h.v = 1; }
      h.v -= 5.5 * dt;
      h.s = Math.max(0, h.s + h.v * dt);
      if (h.s === 0) h.v = 0;
      h.node.position.y = h.y + h.s;
    }

    onChange.forEach((fn) => fn({ active, hour, dark, bg: day.bg }));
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
      measure();
    }
    step(Math.min(raw, 0.05));
  };

  const resize = new ResizeObserver(measure);
  resize.observe(document.body);
  addEventListener("resize", measure);
  addEventListener("pointermove", onMove, { passive: true });
  addEventListener("pointermove", onHover, { passive: true });
  addEventListener("click", onClick);
  measure();
  previous = performance.now();
  raf = requestAnimationFrame(loop);

  return {
    game,
    rover,
    onChange: (fn) => onChange.add(fn),
    dispose() {
      cancelAnimationFrame(raf);
      resize.disconnect();
      removeEventListener("resize", measure);
      removeEventListener("pointermove", onMove);
      removeEventListener("pointermove", onHover);
      removeEventListener("click", onClick);
      renderer.dispose();
    },
  };
}
