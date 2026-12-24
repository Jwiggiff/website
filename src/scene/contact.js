// The last stop: a window on his monitor with the ways to get in touch. It's
// painted once, sharply, on its own little screen in front of the wallpaper; real
// links are laid over it, so they behave like links.
import * as THREE from "three";
import { SCREEN } from "./desk.js";
import { canvasTexture, clamp, damp, group } from "./kit.js";

const W = 700, H = 610, SHARP = 2; // the same pixels as the wallpaper, painted finer
const BAR = 48, LEFT = 52, FIRST = 212, ROW = 90;
const UNIT = SCREEN.w / 1680;

export function createContact(links) {
  const rows = [...links].map((a) => ({ a, name: a.textContent, note: a.dataset.note }));
  const { texture } = canvasTexture(W * SHARP, H * SHARP, (ctx) => {
    ctx.scale(SHARP, SHARP);
    ctx.fillStyle = "#1c1f4a";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#30347a";
    ctx.fillRect(0, 0, W, BAR);
    ["#ff6a5a", "#ffc531", "#58cf87"].forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(28 + i * 26, BAR / 2, 8, 0, 7); ctx.fill();
    });
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#fff";
    ctx.font = '800 76px "Onest Variable"';
    ctx.letterSpacing = "-2px";
    ctx.fillText("Say hi", LEFT - 4, 158);
    ctx.letterSpacing = "0px";
    rows.forEach(({ name, note }, i) => {
      const y = FIRST + i * ROW;
      ctx.fillStyle = "#3a3e80";
      ctx.fillRect(LEFT, y, W - LEFT * 2, 2);
      ctx.fillStyle = "#ffd23f";
      ctx.font = '600 38px "Onest Variable"';
      ctx.textAlign = "left";
      ctx.fillText(name, LEFT, y + 58);
      ctx.fillStyle = "#a5abdf";
      ctx.font = '400 25px "Onest Variable"';
      ctx.textAlign = "right";
      ctx.fillText(note, W - LEFT, y + 56);
      ctx.textAlign = "left";
    });
  });
  // Rounded corners, cut into the shape itself
  const w = W * UNIT, h = H * UNIT, r = 18 * UNIT, s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2).lineTo(w / 2 - r, -h / 2).quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r).lineTo(w / 2, h / 2 - r).quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2)
    .lineTo(-w / 2 + r, h / 2).quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r).lineTo(-w / 2, -h / 2 + r).quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  const shape = new THREE.ShapeGeometry(s, 6), uv = shape.attributes.uv, at = shape.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, at.getX(i) / w + 0.5, at.getY(i) / h + 0.5);
  const panel = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
  const root = group(panel);
  root.position.set(0, 0.012, 0.003);
  root.visible = false;

  let open = 0, shown = false;
  const p = new THREE.Vector3();
  // Where a point on the window is on the page
  const onPage = (x, y, camera, canvas) => {
    panel.localToWorld(p.set((x - W / 2) * UNIT, (H / 2 - y) * UNIT, 0)).project(camera);
    return [((p.x + 1) / 2) * canvas.clientWidth, ((1 - p.y) / 2) * canvas.clientHeight];
  };
  return {
    root,
    update(dt, wanted, camera, canvas) {
      open = damp(open, wanted ? 1 : 0, wanted ? 9 : 14, dt);
      root.visible = open > 0.02;
      root.scale.setScalar(clamp(open, 0.001, 1));
      const live = wanted && open > 0.97;
      if (live) {
        root.updateWorldMatrix(true, false);
        camera.updateMatrixWorld();
        panel.updateMatrixWorld();
        rows.forEach(({ a }, i) => {
          const y = FIRST + i * ROW, corners = [[LEFT - 20, y + 5], [W - LEFT + 20, y + 5], [LEFT - 20, y + ROW - 3], [W - LEFT + 20, y + ROW - 3]].map(([x, yy]) => onPage(x, yy, camera, canvas));
          const xs = corners.map((c) => c[0]), ys = corners.map((c) => c[1]), left = Math.min(...xs), top = Math.min(...ys);
          Object.assign(a.style, { translate: `${left.toFixed(1)}px ${top.toFixed(1)}px`, width: `${(Math.max(...xs) - left).toFixed(1)}px`, height: `${(Math.max(...ys) - top).toFixed(1)}px` });
        });
      }
      if (live !== shown) {
        shown = live;
        for (const { a } of rows) a.classList.toggle("live", live);
      }
    },
  };
}
