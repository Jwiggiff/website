import * as THREE from "three";
import { createBand } from "./band.js";
import { createCube } from "./cube.js";
import { createContact } from "./contact.js";
import { createDesk } from "./desk.js";
import { createHeadphones } from "./headphones.js";
import { createInstruments } from "./instruments.js";
import { createJosh } from "./josh.js";
import { clamp, damp, lerp } from "./kit.js";
import { dress } from "./render.js";
import { createDesktop } from "./wallpaper.js";
import { createSounds } from "./sounds.js";
import { stop as stops, stopAt, TOTAL } from "../stops.js";

const FOV = 30;

// The last part of the tour: from over his shoulder, slip past the right side of
// his head with room to spare, to just in front of his eyes. Only then, with his
// head behind the camera and hidden, settle back into them.
const SEATED = 0.78; // how far through that he's sat down
const EYE = [0, 1.8, 0.56], WIDE = [1.5, 2.3, 1.5], ROUND = [0.95, 1.86, 0.26], SETTLE = [0, 0.02, 0.38], AHEAD = [0, 1.52, -0.6];
const MIDDLE = [0, 1.25, -0.1], WIDEST = 4.4; // what dragging orbits, and from how far to clear the desk
const HEAD = [0, 1.75, 1], CLEAR = 0.52; // how far the camera keeps from his head while it's there

// Up to there it's a string of views. In each the camera orbits `target` from
// azimuth `az` (0 is straight behind him, positive is his right) and elevation
// `el`, far enough back to fit a `size` of [width, height] on any screen shape.
// `narrow` is a tighter width for portrait screens, where the edges can fall away.
// `room` is how much of the screen the caption needs: [left, or bottom if portrait].
// `close` views are orbited in place when dragged, within `reach` radians.
const VIEWS = [
  { at: stops.hello.from, target: [0, 1.02, 0.2], az: 0.72, el: 0.56, size: [7.2, 5.4], narrow: 6.7, room: [0, 0.1] },
  { at: stops.shopify.from, target: [-0.88, 1.19, 0.09], az: -0.52, el: 0.5, size: [1.42, 1.2], narrow: 1.16, room: [0.38, 0.4], close: 1, reach: 0.42 },
  { at: stops.shopify.to, target: [-0.87, 1.19, 0.09], az: -0.02, el: 0.34, size: [1.04, 0.9], narrow: 0.88, room: [0.38, 0.4], close: 1, reach: 0.42 },
  { at: stops.shoulder.from, target: [0.1, 1.46, -0.3], az: 0.46, el: 0.36, size: [2.9, 1.98], narrow: 2.15, room: [0, 0] },
];
const WAKING = ["pointerup", "touchend", "click", "keydown"]; // what browsers accept as permission for sound
const SHOW = { az: 0.72, el: 0.24, size: [3.4, 2.75], narrow: 2.6, room: [0.26, 0.22] }; // round him while he plays

const AT = VIEWS.map((v) => v.at);

// A smooth curve through `ys` at `xs` that never overshoots. It sets off at full
// speed, so the camera answers the first bit of scroll, and eases in at the end.
function through(xs, ys, x) {
  const n = xs.length, run = (i) => (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]);
  const slope = (i) => {
    if (i === 0) return run(0) * 1.2;
    if (i === n - 1) return 0;
    const p = run(i - 1), q = run(i);
    return p * q > 0 ? (2 * p * q) / (p + q) : 0;
  };
  let i = 0;
  while (i < n - 2 && x > xs[i + 1]) i++;
  const h = xs[i + 1] - xs[i], t = clamp((x - xs[i]) / h), r = 1 - t;
  return r * r * (1 + 2 * t) * ys[i] + t * t * (3 - 2 * t) * ys[i + 1] + h * t * r * (r * slope(i) - t * slope(i + 1));
}

/**
 * Draws the scene and runs the tour. `on.stop(id)` is called as each stop comes
 * up and `on.show(name)` when he picks up an instrument, or null when he's done.
 * `on.sound(state)` is "waiting", "on" or "muted";
 * `on.hint(over)` is for when the mouse is over the headphones. `on.height(id)`
 * should say how tall a caption is, and `on.links()` give the links to lay over
 * the ones on the monitor.
 */
export async function createScene(canvas, on = {}) {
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
  const sounds = createSounds(on.sound);
  const desk = createDesk(desktop.texture);
  const josh = createJosh();
  josh.root.position.z = 1.03;
  josh.root.rotation.y = Math.PI;
  const cube = createCube((time) => sounds.turn(time));
  const instruments = createInstruments();
  scene.add(desk.root, josh.root, cube.root, instruments.root);
  const band = createBand(josh, instruments.all, () => sounds.audio);
  const headphones = createHeadphones(josh, sounds.muted);
  scene.add(band.puffs, headphones.root);
  // Whether he's left his desk
  const away = () => band.busy || headphones.busy;
  const links = [...(on.links?.() ?? [])];
  const contact = createContact(links);
  desk.screen.add(contact.root);
  const paintFrame = dress(renderer, scene);

  /* ---------- Camera ---------- */
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
  const target = new THREE.Vector3();
  const fit = ({ size, narrow = size[0] }, room = [0, 0]) => {
    const tan = Math.tan((FOV * Math.PI) / 360), tall = camera.aspect < 1;
    const wide = (tall ? narrow : size[0]) / camera.aspect / (tall ? 1 : 1 - room[0]);
    return Math.max(size[1] / (tall ? 1 - room[1] : 1), wide) / (2 * tan);
  };
  const keyboardAt = new THREE.Vector3(0, 1, 0.27), eye = new THREE.Vector3(), skull = new THREE.Vector3(), wide = new THREE.Vector3(...WIDE), round = new THREE.Vector3(...ROUND), ahead = new THREE.Vector3(...AHEAD), settle = new THREE.Vector3(...SETTLE), seat = new THREE.Vector3(...EYE);
  const smooth = (v) => ((v = clamp(v)), v * v * (3 - 2 * v));
  const back = new THREE.Vector3(0.06, 0.08, -0.08); // shifts to see the cube
  // Wherever he leans, stay out of his head
  const dodge = (clear) => {
    josh.ride(skull.fromArray(HEAD));
    if (away()) josh.head.getWorldPosition(skull);
    const gap = camera.position.distanceTo(skull);
    if (gap < clear) camera.position.sub(skull).multiplyScalar(clear / gap).add(skull);
  };
  const place = (u) => {
    orbit(u);
    // Each move starts before the last one is over, so it never comes to a stop
    const sit = stops.shoulder.to - 0.55, t = clamp((u - sit) / (stops.contact.to - sit));
    const s = smooth(t / SEATED), k = clamp((t - 0.67) / 0.33), settled = k * k * (2 - k);
    josh.head.visible = s < 0.985; // looking out of it from here on
    let fov = FOV;
    if (s > 0) {
      // From here on he carries the camera with him
      josh.ride(eye.copy(seat)).lerp(seat, away() ? 1 : 0.6);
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
      dodge(CLEAR * (1 - settled));
      fov = lerp(fov, tall ? 74 : 54, look);
      camera.lookAt(target);
    }
    if (show > 0.001) {
      // He's playing: go and watch, up and over whatever's in between
      const k = smooth(show), dist = fit(SHOW, SHOW.room);
      spot.set(Math.sin(SHOW.az) * Math.cos(SHOW.el), Math.sin(SHOW.el), Math.cos(SHOW.az) * Math.cos(SHOW.el)).multiplyScalar(dist);
      focus.copy(band.stage).setY(1.04);
      camera.position.lerp(spot.add(focus), k);
      camera.position.y += Math.sin(k * Math.PI) * 0.5 * s;
      target.lerp(focus, k);
      fov = lerp(fov, FOV, k);
      dodge(CLEAR);
      camera.lookAt(target);
    }
    close *= 1 - smooth(show);
    drag.reach = close > 0.5 ? reach : 0;
    pivot.copy(middle).lerp(target, close).lerp(focus, smooth(show));
    wander(smooth((s - 0.45) / 0.4) * (1 - smooth(show)));
    if (away()) josh.head.visible = camera.position.distanceTo(josh.head.getWorldPosition(skull)) > 0.45;
    camera.fov = fov;
    // Slide the picture over to make room for the caption
    const w = canvas.clientWidth, h = canvas.clientHeight, tall = camera.aspect < 1, gone = smooth(show);
    camera.setViewOffset(w, h, tall ? 0 : (-lerp(aside[0], SHOW.room[0], gone) * w) / 2, tall ? (lerp(aside[1], SHOW.room[1], gone) * h) / 2 : 0, w, h);
  };
  // Where the caption leaves the middle of the picture, and how close up we are
  const aside = [0, 0];
  let close = 0, reach = 1;
  const orbit = (u) => {
    // Every number that makes up a view, run smoothly through all of them
    const rows = VIEWS.map((v) => [...v.target, v.az, v.el, Math.log(fit(v, v.room)), ...v.room, v.close ?? 0]);
    const [x, y, z, az, el, far, right, up, near] = rows[0].map((_, i) => through(AT, rows.map((r) => r[i]), u));
    target.set(x, y, z);
    camera.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(Math.exp(far)).add(target);
    aside[0] = right;
    aside[1] = up;
    close = near;
    reach = 0.42;
    dodge(CLEAR);
    camera.lookAt(target);
  };

  /* ---------- Dragging ---------- */
  // How far the camera has been dragged off the scroll path, in radians, and
  // where it's heading. It orbits the desk; from his seat it looks around instead.
  const drag = { yaw: 0, pitch: 0, toYaw: 0, toPitch: 0, seated: 0, el: 0, reach: 0, from: null, moved: false };
  const middle = new THREE.Vector3(...MIDDLE), pivot = middle.clone(), focus = middle.clone(), arm = new THREE.Vector3(), polar = new THREE.Spherical(), UP = new THREE.Vector3(0, 1, 0);
  const wander = (seated) => {
    drag.seated = seated;
    polar.setFromVector3(arm.subVectors(camera.position, pivot));
    drag.el = Math.PI / 2 - polar.phi;
    if (!drag.yaw && !drag.pitch) return;
    const orbiting = 1 - seated, off = smooth(Math.hypot(drag.yaw, drag.pitch) / 0.7) * orbiting;
    if (orbiting) {
      polar.theta += drag.yaw * orbiting;
      polar.phi = Math.min(1.52, Math.max(0.12, polar.phi - drag.pitch * orbiting));
      polar.radius = lerp(polar.radius, Math.max(polar.radius, lerp(lerp(WIDEST, 2.4, smooth(show)), 0, smooth(close * 2 - 1))), off);
      camera.position.setFromSpherical(polar).add(pivot);
      target.sub(pivot).applyAxisAngle(UP, drag.yaw * orbiting).multiplyScalar(1 - off).add(pivot);
      dodge(CLEAR * orbiting);
      camera.lookAt(target);
    }
    camera.rotateOnWorldAxis(UP, -drag.yaw * seated);
    camera.rotateX(drag.pitch * seated);
  };
  const onDown = (e) => {
    drag.moved = false;
    if (e.isPrimary && e.button === 0) drag.from = [e.clientX, e.clientY];
  };
  const onDrag = (e) => {
    if (!drag.from || !e.isPrimary) return;
    const dx = e.clientX - drag.from[0], dy = e.clientY - drag.from[1];
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < 6) return; // still a tap
      drag.moved = true;
      canvas.setPointerCapture(e.pointerId);
      document.body.style.cursor = "grabbing";
    }
    drag.from = [e.clientX, e.clientY];
    const k = 5 / Math.max(canvas.clientWidth, 600), hold = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    drag.toYaw -= dx * k;
    drag.toPitch += dy * k;
    if (drag.seated > 0.5) {
      drag.toYaw = hold(drag.toYaw, -1.7, 1.7);
      drag.toPitch = hold(drag.toPitch, -0.55, 0.5);
    } else if (drag.reach) {
      drag.toYaw = hold(drag.toYaw, -drag.reach, drag.reach);
      drag.toPitch = hold(drag.toPitch, 0.12 - drag.el, 1.1 - drag.el);
    } else drag.toPitch = hold(drag.toPitch, 0.06 - drag.el, 1.44 - drag.el);
  };
  const onUp = () => {
    drag.from = null;
    if (drag.moved) document.body.style.cursor = "";
  };
  // Hand the camera back to the scroll path, the short way round
  const release = () => {
    drag.yaw -= Math.round(drag.yaw / (Math.PI * 2)) * Math.PI * 2;
    drag.toYaw = drag.toPitch = 0;
  };

  let measured = "";
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    // In portrait, leave exactly as much room as the captions take up. Not on
    // every resize, or the view would jump as a phone's address bar comes and goes.
    if (measured !== (measured = `${w},${h}`) && w < h)
      for (const v of VIEWS) if (v.close) v.room[1] = clamp((h - innerHeight + (on.height?.(v.at.id) ?? 0)) / h, 0.25, 0.6);
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  // In screens along the tour: see stops.js
  const readScroll = () => clamp(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)) * TOTAL;

  /* ---------- Things to tap ---------- */
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), spot = new THREE.Vector3();
  const toys = [...desk.ducks.map((d) => ({ object: d.root, duck: d })), { object: cube.cube }, ...Object.values(instruments.all).map((i) => ({ object: i.object, tune: i.name })), { object: desk.shop.root, shop: true }, { object: headphones.object, mute: true }, { object: josh.root, him: true }];
  // His head is hidden while we look out of it, but would still catch clicks
  const shown = (o) => !o || (o.visible && shown(o.parent));
  const under = (e) => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    mouse.set((e.clientX / w) * 2 - 1, 1 - (e.clientY / h) * 2);
    ray.setFromCamera(mouse, camera);
    const hit = ray.intersectObjects([desk.root, josh.root, cube.root, instruments.root, headphones.root], true).find((i) => i.object.isMesh && shown(i.object));
    const toy = toys.find((d) => {
      // Only to tell him to stop, or to take his headphones off
      if (d.him && !band.live && !headphones.busy && !headphones.on) return false;
      let o = hit?.object;
      while (o && o !== d.object) o = o.parent;
      return o;
    });
    if (toy || e.pointerType === "mouse") return toy ?? {};
    // Fingers are blunt: take the nearest toy within reach
    let best = {}, near = 24;
    for (const d of toys) {
      if (d.him) continue;
      d.object.getWorldPosition(spot).project(camera);
      const far = Math.hypot(((spot.x + 1) / 2) * w - e.clientX, ((1 - spot.y) / 2) * h - e.clientY);
      if (spot.z < 1 && far < near) [best, near] = [d, far];
    }
    return best;
  };
  let queued = null, hinting = false;
  const goTo = (id) => {
    const { from, to } = stops[id], top = ((from + Math.min(0.3, (to - from) / 2)) / TOTAL) * (document.documentElement.scrollHeight - innerHeight);
    scrollTo({ top, behavior: calm ? "auto" : "smooth" });
  };
  // The headphones and the button on the page are the same switch
  const mute = (yes) => {
    sounds.mute(yes);
    if (hinting) on.hint?.((hinting = false)); // say what happened instead
    // Through his own eyes there is no trip to see, and it would close the contact window
    headphones.wear(yes, calm || (!away() && !josh.head.visible));
  };
  const play = (tune) => {
    sounds.wake();
    if (sounds.muted) on.sound?.("muted"); // in case they're wondering
    // One thing at a time: whatever he's got in his hands goes back first
    if (cube.busy || headphones.busy) queued = () => band.play(tune);
    else band.play(tune);
  };
  const onClick = (e) => {
    if (drag.moved || e.target !== canvas) return;
    const { duck, object, tune, him, shop, mute: cans } = under(e);
    if (cans) return mute(!sounds.muted);
    if (duck) {
      duck.hop();
      sounds.squeak(1.15 / duck.root.scale.x);
    } else if (shop) {
      if (!desk.shop.isOpen) return goTo("shopify");
      desk.shop.cheer();
      sounds.squeak(1.9);
    } else if (him) {
      if (band.live) band.stop();
      else mute(!sounds.muted);
    }
    else if (tune) play(tune);
    else if (object) {
      sounds.wake();
      if (drag.seated > 0.5) release(); // so he looks at it
      if (band.busy) {
        band.stop();
        queued = () => cube.play();
      } else if (headphones.busy) queued = () => cube.play();
      else cube.play();
    }
  };
  const onMove = (e) => {
    if (e.pointerType === "touch" || drag.from) return;
    const toy = e.target === canvas ? under(e) : {};
    document.body.style.cursor = e.target !== canvas ? "" : toy.object ? "pointer" : "grab";
    if (!!toy.mute !== hinting) on.hint?.((hinting = !!toy.mute));
  };

  /* ---------- Loop ---------- */
  const started = performance.now();
  let show = 0, time = 0, previous = started, raf = 0, slow = 0, u = readScroll(), scrolled = u, caption, playing = null;
  const step = (dt) => {
    // Reduced motion keeps the scroll-driven camera but stills everything else.
    if (!calm) time += dt;
    u = calm ? readScroll() : damp(u, readScroll(), 7, dt);
    if (Math.abs(readScroll() - scrolled) > 0.03) {
      scrolled = readScroll();
      if (drag.toYaw || drag.toPitch) release();
      if (band.live) band.stop(); // moving on
    }
    for (const [is, to] of [["yaw", "toYaw"], ["pitch", "toPitch"]]) {
      drag[is] = damp(drag[is], drag[to], drag.from ? 18 : 6, dt);
      if (Math.abs(drag[is] - drag[to]) < 1e-4) drag[is] = drag[to];
    }
    cube.update(dt);
    if (queued && !cube.busy && !away()) {
      queued();
      queued = null;
    }
    band.update(dt);
    headphones.update(dt, !cube.busy && !band.busy && !queued);
    if (band.playing !== playing) on.show?.((playing = band.playing));
    // The shop's open while we're there, or nearly
    desk.shop.open(u > stops.shopify.from - 0.45 && u < stops.shopify.to + 0.6);
    const id = stopAt(u);
    if (id !== caption) on.stop?.((caption = id));
    show = band.live ? Math.min(1, show + dt / 2.2) : Math.max(0, show - dt / 1.8);
    const struck = desk.update(time, dt, josh.update(time, dt, cube.act, headphones.busy ? headphones.gig : band.gig));
    place(u);
    headphones.sit();
    // Once we're looking out of his head, they'd be in the way
    headphones.object.visible = josh.head.visible || camera.position.distanceTo(headphones.object.position) > 0.6;
    if (struck != null) sounds.key(clamp(1.35 - camera.position.distanceTo(keyboardAt) / 6), struck * 0.8);
    contact.update(dt, u > stops.contact.from - 0.55 && !away(), camera, canvas);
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

  // No playing on with the phone locked or in another tab
  const onHide = () => sounds.pause(document.hidden);
  const onTouch = (e) => !e.target.closest?.(".sound") && sounds.wake();
  for (const kind of WAKING) addEventListener(kind, onTouch, { passive: true });
  document.addEventListener("visibilitychange", onHide);
  addEventListener("resize", resize);
  addEventListener("click", onClick);
  canvas.addEventListener("pointerdown", onDown);
  // A drag can start on a link too, and shouldn't open it
  const onLink = (e) => drag.moved && e.preventDefault();
  for (const a of links) {
    a.draggable = false;
    a.addEventListener("pointerdown", onDown);
    a.addEventListener("click", onLink);
  }
  addEventListener("pointermove", onDrag, { passive: true });
  addEventListener("pointerup", onUp);
  addEventListener("pointercancel", onUp);
  addEventListener("pointermove", onMove, { passive: true });
  resize();
  step(0);
  raf = requestAnimationFrame(loop);
  // For poking at the scene from the console while developing
  if (import.meta.env.DEV) window.desk = { sounds, headphones, josh, desk, stops, TOTAL, cube, band, instruments, drag, step, scene, camera, renderer, draw: () => paintFrame(camera, ratio), stop: () => cancelAnimationFrame(raf) };

  return {
    /** Before there's been any sound, this starts it. */
    toggleSound() {
      if (sounds.state === "waiting") sounds.wake();
      else mute(!sounds.muted);
    },
    dispose() {
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onHide);
      sounds.dispose();
      for (const kind of WAKING) removeEventListener(kind, onTouch);
      removeEventListener("resize", resize);
      removeEventListener("click", onClick);
      canvas.removeEventListener("pointerdown", onDown);
      for (const a of links) {
        a.removeEventListener("pointerdown", onDown);
        a.removeEventListener("click", onLink);
      }
      removeEventListener("pointermove", onDrag);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onUp);
      removeEventListener("pointermove", onMove);
      renderer.dispose();
    },
  };
}
