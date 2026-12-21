// The window he reads on the monitor. The whole page is painted once, into one
// tall texture, and scrolling only slides that texture, so it stays cheap.
import * as THREE from "three";
import site from "../_data/site.yml";
import skills from "../_data/skills.yml";

const SANS = '"Onest Variable", sans-serif';
const INK = "#eceeff", SOFT = "#a9aedb", PINK = "#ff7dbb", SKY = "#7fd6ff", LINE = "#2b2e5c", PAPER = "#12142e", BAR = "#1f2147";
export const BAR_H = 34;

// Lay the page out at `W` css pixels wide. Returns what to draw and where links are.
function typeset(ctx, W) {
  const wide = W > 640, pad = wide ? 64 : 24, inner = W - pad * 2;
  const ops = [], links = [];
  let y = BAR_H;
  const text = (string, { x = pad, w = inner, size = 17, weight = 400, color = INK, lead = 1.5, url } = {}) => {
    const font = `${weight} ${size}px ${SANS}`;
    ctx.font = font;
    const lines = [];
    let line = "";
    for (const word of string.split(" ")) {
      const longer = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(longer).width > w) { lines.push(line); line = word; } else line = longer;
    }
    lines.push(line);
    const top = y;
    for (const l of lines) {
      const base = y + size * (lead / 2 + 0.35);
      ops.push((c) => { c.font = font; c.fillStyle = color; c.fillText(l, x, base); });
      y += size * lead;
    }
    const width = Math.max(...lines.map((l) => ctx.measureText(l).width));
    if (url) links.push({ url, x: x - 10, y: top - 6, w: width + 34, h: y - top + 12 });
    return { width, base: top + size * (lead / 2 + 0.35) };
  };
  const link = (string, opts) => {
    const { size } = opts, { width, base } = text(string, opts), x = (opts.x ?? pad) + width + size * 0.4;
    ops.push((c) => { // a small arrow pointing out of the page
      const s = size * 0.42;
      c.strokeStyle = PINK; c.lineWidth = size * 0.095; c.lineCap = c.lineJoin = "round";
      c.beginPath();
      c.moveTo(x, base); c.lineTo(x + s, base - s);
      c.moveTo(x + s * 0.2, base - s); c.lineTo(x + s, base - s); c.lineTo(x + s, base - s * 0.2);
      c.stroke();
    });
  };
  const gap = (n) => (y += n);
  const heading = (s) => {
    gap(wide ? 84 : 60);
    const at = y;
    ops.push((c) => { c.fillStyle = LINE; c.fillRect(pad, at, inner, 1.5); });
    gap(wide ? 30 : 24);
    text(s, { size: wide ? 34 : 27, weight: 700, lead: 1.2 });
    gap(wide ? 26 : 18);
  };

  gap(wide ? 92 : 56);
  text(site.hello, { size: wide ? 76 : 45, weight: 800, lead: 1.1 });
  gap(18);
  text(site.intro, { size: wide ? 25 : 19, w: Math.min(inner, 600), color: SOFT, lead: 1.45 });

  heading("Work");
  site.work.forEach((job, i) => {
    if (i) gap(wide ? 46 : 38);
    // Wide: company and dates down the left, the story on the right
    const col = wide ? 230 : 0, top = y;
    link(job.at, { size: wide ? 22 : 21, weight: 700, color: PINK, url: job.url });
    text(job.date, { size: 15, color: SOFT });
    if (wide) y = top; else gap(8);
    const x = pad + col, w = inner - col;
    text(job.title, { x, w, size: wide ? 22 : 18, weight: 600 });
    gap(6);
    for (const p of job.points) { gap(8); text(p, { x, w, size: wide ? 18 : 16.5, color: "#cfd2f3" }); }
  });

  heading("Projects");
  const cols = wide ? 2 : 1, cw = (inner - (cols - 1) * 44) / cols;
  for (let i = 0; i < site.projects.length; i += cols) {
    if (i) gap(wide ? 34 : 26);
    const top = y;
    let low = y;
    site.projects.slice(i, i + cols).forEach((p, j) => {
      y = top;
      const x = pad + j * (cw + 44);
      link(p.title, { x, w: cw, size: wide ? 22 : 19, weight: 700, color: SKY, url: p.url });
      gap(2);
      text(p.text, { x, w: cw, size: wide ? 17 : 16.5, color: "#cfd2f3" });
      low = Math.max(low, y);
    });
    y = low;
  }

  heading("Toolbox");
  Object.entries(skills).forEach(([kind, list], i) => {
    if (i) gap(wide ? 14 : 18);
    const top = y;
    text(kind, { size: wide ? 18 : 16.5, weight: 700, color: SOFT });
    if (wide) y = top;
    text(list.join(", "), { x: pad + (wide ? 230 : 0), w: inner - (wide ? 230 : 0), size: wide ? 18 : 16.5 });
  });

  heading("School");
  text(site.school.title, { size: wide ? 22 : 19, weight: 600 });
  text(`${site.school.at}, ${site.school.date}`, { size: wide ? 18 : 16.5, color: SOFT });
  gap(4);
  text(site.school.text, { size: wide ? 18 : 16.5, color: "#cfd2f3" });

  heading(site.contact.title);
  if (wide) {
    const top = y;
    let x = pad;
    for (const l of site.contact.links) {
      y = top;
      link(l.title, { x, size: 26, weight: 700, color: SKY, url: l.url });
      x += links.at(-1).w + 40;
    }
  } else for (const l of site.contact.links) { link(l.title, { size: 23, weight: 700, color: SKY, url: l.url }); gap(12); }
  gap(wide ? 110 : 70);
  return { ops, links, height: Math.ceil(y) };
}

export function createPage(maxTexture) {
  const uniforms = {
    map: { value: null }, open: { value: 0 }, scroll: { value: 0 },
    size: { value: new THREE.Vector2(1, 1) }, tall: { value: 1 }, thumb: { value: new THREE.Color("#7f84cf") },
  };
  const window_ = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, uniforms,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec2 vUv; uniform sampler2D map; uniform float open, scroll, tall; uniform vec2 size; uniform vec3 thumb;
      void main() {
        vec2 p = vec2(vUv.x, 1.0 - vUv.y) * size; // css pixels from the top left
        vec2 at = vec2(p.x / size.x, 1.0 - p.y / tall), dx = dFdx(at), dy = dFdy(at);
        if (p.y > ${BAR_H.toFixed(1)}) at.y -= scroll / tall; // the title bar stays put
        vec3 c = textureGrad(map, at, dx, dy).rgb;
        // Scroll bar
        float view = size.y - ${BAR_H.toFixed(1)}, len = view * size.y / tall, run = view - len - 12.0;
        float mid = ${BAR_H.toFixed(1)} + 6.0 + len / 2.0 + run * scroll / max(1.0, tall - size.y);
        float bar = length(vec2(p.x - size.x + 8.0, max(0.0, abs(p.y - mid) - len / 2.0 + 3.0))) - 2.5;
        c = mix(c, thumb, (1.0 - smoothstep(-0.7, 0.7, bar)) * 0.8);
        vec2 q = abs(p - size / 2.0) - size / 2.0 + 12.0;
        float edge = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 12.0;
        gl_FragColor = vec4(c, (1.0 - smoothstep(-1.0, 0.0, edge)) * open);
      }`,
  }));
  window_.visible = false;
  let links = [], shape = "";

  return {
    mesh: window_,
    get height() { return uniforms.tall.value; }, get view() { return uniforms.size.value.y; },
    get links() { return links; },
    /** Repaint for a window `w` by `h` world units, `sharp` texels per css pixel. */
    layout(w, h, sharp) {
      const W = w < 1.05 ? Math.round(360 * Math.max(1, w / 0.62)) : 940;
      if (shape === (shape = `${w.toFixed(3)} ${sharp}`)) return;
      const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
      const page = typeset(ctx, W);
      const k = Math.min(sharp, Math.min(maxTexture, 8192) / page.height);
      canvas.width = Math.round(W * k);
      canvas.height = Math.round(page.height * k);
      ctx.scale(k, k);
      ctx.fillStyle = PAPER;
      ctx.fillRect(0, 0, W, page.height);
      ctx.fillStyle = BAR;
      ctx.fillRect(0, 0, W, BAR_H);
      ["#ff6a5a", "#ffc531", "#58cf87"].forEach((c, i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(20 + i * 19, BAR_H / 2, 5.5, 0, 7); ctx.fill(); });
      ctx.font = `500 14px ${SANS}`;
      ctx.fillStyle = SOFT;
      ctx.textAlign = "center";
      ctx.fillText(site.name, W / 2, BAR_H / 2 + 5);
      ctx.textAlign = "left";
      page.ops.forEach((op) => op(ctx));
      uniforms.map.value?.dispose();
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 8;
      uniforms.map.value = map;
      uniforms.size.value.set(W, (W * h) / w);
      uniforms.tall.value = page.height;
      links = page.links;
      window_.userData.size = [w, h];
    },
    /** `open` 0-1 brings the window up; `scroll` is in css pixels. */
    update(open, scroll) {
      uniforms.open.value = Math.min(1, open * 1.6);
      uniforms.scroll.value = scroll;
      window_.visible = open > 0.001;
      const [w, h] = window_.userData.size, s = 0.86 + 0.14 * open;
      window_.scale.set(w * s, h * s, 1);
    },
    linkAt(uv) {
      const x = uv.x * uniforms.size.value.x, top = (1 - uv.y) * uniforms.size.value.y;
      if (top < BAR_H) return;
      const y = top + uniforms.scroll.value;
      return links.find((l) => x > l.x && x < l.x + l.w && y > l.y && y < l.y + l.h);
    },
  };
}
