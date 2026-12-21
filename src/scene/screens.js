// Everything that is painted onto a canvas: monitor, badges, stickers, spines.
import { canvasTexture, clamp, DISPLAY, loadImage, random, TEXT } from "./kit.js";

/* ---------- Monitor ---------- */

const P = { bg: "#1c1e3f", dim: "#6f76b8", key: "#ff8f70", str: "#8fe3a8", fn: "#ffd25e", txt: "#eceeff" };
const CODE = [
  [["const ", P.key], ["josh", P.fn], [" = {", P.txt]],
  [["  role: ", P.txt], ['"full stack engineer"', P.str], [",", P.txt]],
  [["  at: ", P.txt], ['"Shopify"', P.str], [",", P.txt]],
  [["  city: ", P.txt], ['"Toronto"', P.str], [",", P.txt]],
  [["};", P.txt]],
  [],
  [["while ", P.key], ["(josh.awake) {", P.txt]],
  [["  const ", P.key], ["idea = ", P.txt], ["think", P.fn], ["();", P.txt]],
  [["  await ", P.key], ["build", P.fn], ["(idea);", P.txt]],
  [["  await ", P.key], ["ship", P.fn], ["(idea);", P.txt]],
  [["}", P.txt]],
];
const CODE_LENGTH = CODE.flat().reduce((n, [s]) => n + s.length, 0);

export function createMonitorScreen(projects) {
  const images = projects.map(() => null);
  const screen = canvasTexture(1280, 720);
  let last = "";

  Promise.all(projects.map(async (p, i) => { images[i] = await loadImage(p.image); })).then(() => (last = ""));

  const code = (ctx, w, h, chars) => {
    ctx.fillStyle = P.bg;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#282b57";
    ctx.fillRect(0, 0, w, 62);
    ["#ff6a5a", "#ffc531", "#58cf87"].forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(38 + i * 36, 31, 11, 0, 7);
      ctx.fill();
    });
    ctx.font = `600 38px ui-monospace, Menlo, Consolas, monospace`;
    ctx.textBaseline = "middle";
    let left = chars;
    CODE.forEach((line, i) => {
      const y = 112 + i * 54;
      ctx.fillStyle = P.dim;
      ctx.textAlign = "right";
      ctx.fillText(i + 1, 78, y);
      ctx.textAlign = "left";
      let x = 112;
      for (const [s, color] of line) {
        const part = s.slice(0, Math.max(0, left));
        ctx.fillStyle = color;
        ctx.fillText(part, x, y);
        x += ctx.measureText(part).width;
        if (left > 0 && left <= s.length) {
          ctx.fillStyle = "#fff";
          ctx.fillRect(x + 3, y - 22, 5, 44);
        }
        left -= s.length;
      }
    });
  };

  const shot = (ctx, w, h, i, x) => {
    ctx.fillStyle = "#15162e";
    ctx.fillRect(x, 0, w, h);
    if (images[i]) ctx.drawImage(images[i], x, 0, w, h);
  };

  return {
    texture: screen.texture,
    /** @param slide  -1 shows the editor; 0..n shows a project, fractions slide between them */
    update(t, slide) {
      let key, draw;
      if (slide <= -1) {
        const chars = Math.min(CODE_LENGTH, Math.floor((t * 16) % (CODE_LENGTH + 90)));
        key = "code" + chars;
        draw = (ctx, w, h) => code(ctx, w, h, chars);
      } else {
        const s = Math.round(clamp(slide, -1, projects.length - 1) * 200) / 200;
        const a = Math.floor(s), f = s - a;
        key = "slide" + s;
        draw = (ctx, w, h) => {
          if (a < 0) code(ctx, w, h, CODE_LENGTH);
          else shot(ctx, w, h, a, -f * w * 0.3);
          if (f > 0) shot(ctx, w, h, a + 1, w * (1 - f));
        };
      }
      if (key === last) return;
      last = key;
      screen.repaint(draw);
    },
  };
}

/* ---------- Badges ---------- */

export function badgeTexture(job) {
  const badge = canvasTexture(420, 600);
  const paintBadge = (logo) =>
    badge.repaint((ctx, w, h) => {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = job.color;
      ctx.fillRect(0, 0, w, 330);
      ctx.fillStyle = "#20224a";
      ctx.beginPath();
      ctx.roundRect(w / 2 - 50, 26, 100, 20, 10);
      ctx.fill();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (logo) {
        const s = Math.min(230 / logo.width, 210 / logo.height);
        ctx.drawImage(logo, w / 2 - (logo.width * s) / 2, 192 - (logo.height * s) / 2, logo.width * s, logo.height * s);
      } else {
        ctx.fillStyle = "#fff";
        ctx.font = `78px ${DISPLAY}`;
        ctx.fillText(job.name, w / 2, 192);
      }
      ctx.fillStyle = "#20224a";
      ctx.font = `92px ${DISPLAY}`;
      ctx.fillText("Josh", w / 2, 418);
      ctx.font = `600 34px ${TEXT}`;
      job.badge.forEach((line, i) => ctx.fillText(line, w / 2, 496 + i * 42));
    });
  paintBadge();
  if (job.icon) loadImage(job.icon).then(paintBadge);
  return badge.texture;
}

/* ---------- Laptop stickers ---------- */

export function stickerTexture(skills) {
  const colors = [
    ["#ffc531", "#20224a"], ["#f4583f", "#ffffff"], ["#ffffff", "#20224a"], ["#4a5ff0", "#ffffff"],
    ["#3fa66b", "#ffffff"], ["#ffb3c7", "#20224a"], ["#20224a", "#ffffff"], ["#a9e4ff", "#20224a"],
  ];
  return canvasTexture(1440, 1000, (ctx, w, h) => {
    const rnd = random(21);
    ctx.fillStyle = "#c3c9de";
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    // Pack into rows first, then knock everything slightly off its grid.
    const rows = [[]];
    let x = 0;
    const order = skills.map((s, i) => [s, (i * 7) % skills.length]).sort((a, b) => a[1] - b[1]);
    order.forEach(([label], i) => {
      const size = 62 + rnd() * 20;
      ctx.font = `${size}px ${DISPLAY}`;
      const wide = Math.max(ctx.measureText(label).width + 74, size * 2);
      if (x + wide > w - 90) { rows.push([]); x = 0; }
      rows.at(-1).push({ label, size, wide, i });
      x += wide + 8;
    });
    const gap = (h - 70) / rows.length;
    rows.forEach((row, r) => {
      const total = row.reduce((n, s) => n + s.wide, 0);
      const space = Math.min(60, (w - 70 - total) / row.length);
      let cx = (w - total - space * (row.length - 1)) / 2;
      for (const s of row) {
        const [bg, fg] = colors[(s.i * 3 + r) % colors.length];
        const tall = s.size * 1.75;
        ctx.save();
        ctx.translate(cx + s.wide / 2, 35 + gap * (r + 0.5) + (rnd() - 0.5) * 22);
        ctx.rotate((rnd() - 0.5) * 0.2);
        const round = [tall / 2, 26, 14][s.i % 3];
        ctx.shadowColor = "rgba(32,34,74,.35)";
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 4;
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.roundRect(-s.wide / 2, -tall / 2, s.wide, tall, round);
        ctx.fill();
        ctx.shadowColor = "transparent";
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.roundRect(-s.wide / 2 + 9, -tall / 2 + 9, s.wide - 18, tall - 18, Math.max(6, round - 9));
        ctx.fill();
        ctx.fillStyle = fg;
        ctx.font = `${s.size}px ${DISPLAY}`;
        ctx.fillText(s.label, 0, s.size * 0.04);
        ctx.restore();
        cx += s.wide + space;
      }
    });
  }).texture;
}

/* ---------- Book spines ---------- */

export function spineTexture({ title, color, ink }, thick, tall) {
  const k = 1100;
  return canvasTexture(Math.round(thick * k), Math.round(tall * k), (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = ink;
    ctx.fillRect(0, h * 0.05, w, h * 0.014);
    ctx.fillRect(0, h * 0.935, w, h * 0.014);
    ctx.translate(w / 2, h / 2);
    ctx.rotate(Math.PI / 2);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    let size = w * 0.5;
    do ctx.font = `${size--}px ${DISPLAY}`;
    while (ctx.measureText(title).width > h * 0.82);
    ctx.fillText(title, 0, size * 0.05);
  }).texture;
}

export function pennantTexture() {
  return canvasTexture(1024, 440, (ctx, w, h) => {
    const tri = (inset) => {
      ctx.beginPath();
      ctx.moveTo(inset, inset * 1.4);
      ctx.lineTo(w - inset * 4, h / 2);
      ctx.lineTo(inset, h - inset * 1.4);
      ctx.closePath();
    };
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#ffc531";
    tri(0);
    ctx.fill();
    ctx.fillStyle = "#1c3f94";
    tri(18);
    ctx.fill();
    ctx.fillStyle = "#c8263c";
    ctx.fillRect(18, 26, 56, h - 52);
    ctx.fillStyle = "#fff";
    ctx.font = `150px ${DISPLAY}`;
    ctx.textBaseline = "middle";
    ctx.fillText("Queen's", 104, h / 2 + 6);
  }).texture;
}
