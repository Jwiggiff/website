// What's on the monitor: a night drive past a wind farm, with today's date and
// the visitor's time spelled out, and an editor window he's typing into.
import { canvasTexture, clamp, random } from "./kit.js";

const W = 1680, H = 720, HORIZON = 500;
const SANS = '"Onest Variable"', MONO = "ui-monospace, Menlo, Consolas, monospace";

const TURBINES = [
  // x, base y, tower height, speed, phase
  [700, 500, 88, 0.9, 0.4], [612, 500, 70, 1.1, 1.3], [505, 498, 110, 0.8, 0.2], [418, 500, 74, 1, 2],
  [288, 500, 96, 0.9, 1], [200, 500, 66, 1.2, 0.7], [780, 502, 130, 0.7, 1.7], [350, 505, 190, 0.6, 0.5],
  [120, 510, 400, 0.42, 0.9], [670, 512, 330, 0.48, 0.1],
];

const words = ["Twelve", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven",
  "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty"];
const spell = (n) => (n < 20 ? words[n] : tens[Math.floor(n / 10)] + (n % 10 ? words[n % 10] : ""));
const timeInWords = (d) => {
  const m = d.getMinutes();
  return [words[d.getHours() % 12], m === 0 ? "O'Clock" : m < 10 ? "Oh" + words[m] : spell(m)];
};

function paintBackdrop(ctx) {
  const rnd = random(8);
  let g = ctx.createLinearGradient(0, 0, 0, HORIZON);
  [[0, "#071a5c"], [0.35, "#1640b4"], [0.65, "#4a4fd0"], [0.86, "#d764bd"], [1, "#ffc08a"]].forEach((s) => g.addColorStop(...s));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const blob = (x, y, rx, ry, color, tilt = 0) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(rx, ry);
    const b = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    b.addColorStop(0, color);
    b.addColorStop(1, color.replace(/[\d.]+\)$/, "0)"));
    ctx.fillStyle = b;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  };
  // A magenta plume rising from the horizon, broken up by dark cloud.
  for (let i = 0; i < 46; i++) {
    const t = i / 46;
    blob(550 - t * 300 + (rnd() - 0.5) * 170, 470 - t * 470, 130 - t * 50, 46, "rgba(255,72,176,0.2)", 0.75);
  }
  for (let i = 0; i < 90; i++) {
    const y = 60 + rnd() * 400;
    blob(rnd() * W, y, 90 + rnd() * 190, 9 + rnd() * 24, rnd() > 0.45 ? "rgba(10,28,104,0.4)" : "rgba(92,150,255,0.2)", -0.12 - rnd() * 0.2);
  }
  for (let i = 0; i < 260; i++) {
    const y = rnd() ** 1.6 * 380;
    ctx.fillStyle = `rgba(255,255,255,${(0.3 + rnd() * 0.7) * (1 - y / 460)})`;
    const r = rnd() > 0.93 ? 2.6 : 1.4;
    ctx.fillRect(rnd() * W, y, r, r);
  }

  const ridge = (base, tall, color, step) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W + step; x += step) ctx.lineTo(x, base - (0.5 + 0.5 * Math.sin(x * 0.006 + tall)) * tall - rnd() * 5);
    ctx.lineTo(W, H);
    ctx.fill();
  };
  ridge(HORIZON + 4, 30, "#4b3f9e", 30);
  ridge(HORIZON + 20, 14, "#17164a", 40);
  g = ctx.createLinearGradient(0, HORIZON, 0, H);
  g.addColorStop(0, "#15143f");
  g.addColorStop(1, "#0a0a22");
  ctx.fillStyle = g;
  ctx.fillRect(0, HORIZON + 18, W, H);
  // Road
  ctx.fillStyle = "#24265e";
  ctx.beginPath();
  ctx.moveTo(0, 660); ctx.lineTo(W, 600); ctx.lineTo(W, H); ctx.lineTo(0, H);
  ctx.fill();
  ctx.strokeStyle = "#8f93e8";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 664); ctx.lineTo(W, 604);
  ctx.stroke();
}

function paintCar(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.05);
  let g = ctx.createLinearGradient(-150, 0, -520, 34); // headlight beam
  g.addColorStop(0, "rgba(255,236,196,.6)");
  g.addColorStop(1, "rgba(255,236,196,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-148, -32); ctx.lineTo(-520, 0); ctx.lineTo(-520, 44); ctx.lineTo(-148, 4);
  ctx.fill();
  g = ctx.createRadialGradient(160, 8, 0, 160, 8, 120);
  g.addColorStop(0, "rgba(255,60,60,.45)");
  g.addColorStop(1, "rgba(255,60,60,0)");
  ctx.fillStyle = g;
  ctx.fillRect(40, -90, 260, 140);

  g = ctx.createLinearGradient(0, -90, 0, 6);
  g.addColorStop(0, "#dfe3ff");
  g.addColorStop(0.5, "#8d93d8");
  g.addColorStop(1, "#3b3e88");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-154, -6);
  ctx.lineTo(-156, -36); ctx.quadraticCurveTo(-120, -50, -62, -53);
  ctx.quadraticCurveTo(-28, -88, 6, -91);
  ctx.quadraticCurveTo(58, -92, 92, -58);
  ctx.lineTo(148, -52); ctx.quadraticCurveTo(160, -30, 156, -4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#17184a";
  ctx.beginPath();
  ctx.moveTo(-42, -54); ctx.quadraticCurveTo(-18, -80, 10, -82); ctx.lineTo(14, -55);
  ctx.moveTo(22, -55); ctx.lineTo(19, -82); ctx.quadraticCurveTo(52, -80, 76, -56);
  ctx.fill();
  for (const wx of [-98, 100]) {
    ctx.fillStyle = "#090a20";
    ctx.beginPath(); ctx.arc(wx, -4, 27, 0, 7); ctx.fill();
    ctx.fillStyle = "#a9aee8";
    ctx.beginPath(); ctx.arc(wx, -4, 15, 0, 7); ctx.fill();
  }
  ctx.fillStyle = "#fff3cf"; ctx.fillRect(-156, -36, 15, 11);
  ctx.fillStyle = "#ff4b4b"; ctx.fillRect(143, -44, 13, 14);
  ctx.restore();
}

/* ---------- Editor ---------- */

const C = { key: "#ff6fb5", fn: "#7fd6ff", str: "#ffd08a", txt: "#e4e6ff", dim: "#6a6fae", num: "#b79bff" };
const CODE = [
  [["// ask the duck first", C.dim]],
  [["import ", C.key], ["{ duck } ", C.txt], ["from ", C.key], ['"./desk"', C.str], [";", C.txt]],
  [],
  [["export async function ", C.key], ["solve", C.fn], ["(problem) {", C.txt]],
  [["  let ", C.key], ["attempts = ", C.txt], ["0", C.num], [";", C.txt]],
  [["  while ", C.key], ["(!problem.solved) {", C.txt]],
  [["    const ", C.key], ["idea = ", C.txt], ["await ", C.key], ["duck.", C.txt], ["listen", C.fn], ["(problem);", C.txt]],
  [["    problem = ", C.txt], ["await ", C.key], ["attempt", C.fn], ["(idea);", C.txt]],
  [["    attempts++;", C.txt]],
  [["  }", C.txt]],
  [["  return ", C.key], ["ship", C.fn], ["(problem);", C.txt]],
  [["}", C.txt]],
];
const TOTAL = CODE.flat().reduce((n, [s]) => n + s.length, 0);

function paintEditor(ctx, chars, blink) {
  const x0 = 860, y0 = 62, w = 760, h = 560;
  ctx.fillStyle = "#14152f";
  ctx.beginPath(); ctx.roundRect(x0, y0, w, h, 16); ctx.fill();
  ctx.fillStyle = "#1f2147";
  ctx.beginPath(); ctx.roundRect(x0, y0, w, 44, [16, 16, 0, 0]); ctx.fill();
  ["#ff6a5a", "#ffc531", "#58cf87"].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.arc(x0 + 26 + i * 25, y0 + 22, 7.5, 0, 7); ctx.fill();
  });
  ctx.textBaseline = "middle";
  ctx.font = `500 24px ${MONO}`;
  let left = chars;
  CODE.forEach((line, i) => {
    const y = y0 + 80 + i * 40;
    ctx.textAlign = "right";
    ctx.fillStyle = "#474b85";
    ctx.fillText(i + 1, x0 + 46, y);
    ctx.textAlign = "left";
    let x = x0 + 68;
    for (const [s, color] of line) {
      const part = s.slice(0, Math.max(0, left));
      ctx.fillStyle = color;
      ctx.fillText(part, x, y);
      x += ctx.measureText(part).width;
      if (left > 0 && left <= s.length && blink) {
        ctx.fillStyle = "#fff";
        ctx.fillRect(x + 1, y - 15, 3, 30);
      }
      left -= s.length;
    }
  });
}

export function createDesktop() {
  const back = document.createElement("canvas");
  back.width = W;
  back.height = H;
  paintBackdrop(back.getContext("2d"));
  let last = -1;

  const screen = canvasTexture(W, H);
  const draw = (ctx, t) => {
    ctx.drawImage(back, 0, 0);
    for (const [x, y, tall, speed, phase] of TURBINES) {
      ctx.fillStyle = tall > 200 ? "#16184c" : "#2b2d78";
      const r = tall * 0.018 + 1.2;
      ctx.beginPath();
      ctx.moveTo(x - r * 1.3, y + 20); ctx.lineTo(x - r * 0.6, y - tall); ctx.lineTo(x + r * 0.6, y - tall); ctx.lineTo(x + r * 1.3, y + 20);
      ctx.fill();
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.translate(x, y - tall);
        ctx.rotate(phase + t * speed + (i * Math.PI * 2) / 3);
        ctx.beginPath();
        ctx.moveTo(-r * 0.5, 0); ctx.lineTo(-r * 1.1, -tall * 0.13); ctx.lineTo(0, -tall * 0.56); ctx.lineTo(r * 0.6, 0);
        ctx.fill();
        ctx.restore();
      }
      ctx.beginPath(); ctx.arc(x, y - tall, r * 1.2, 0, 7); ctx.fill();
    }
    paintCar(ctx, 470, 676);

    const now = new Date();
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.font = `italic 800 58px ${SANS}`;
    ctx.fillText(now.toLocaleDateString("en-US", { month: "long", day: "numeric" }).toUpperCase(), 420, 318);
    const [hour, minute] = timeInWords(now);
    ctx.font = `300 38px ${SANS}`;
    const a = ctx.measureText(hour).width;
    ctx.font = `600 38px ${SANS}`;
    const b = ctx.measureText(minute).width;
    ctx.textAlign = "left";
    ctx.fillText(minute, 420 - (a + b) / 2 + a, 362);
    ctx.font = `300 38px ${SANS}`;
    ctx.fillText(hour, 420 - (a + b) / 2, 362);

    // Type for a while, then sit and admire it before starting over.
    const chars = clamp(Math.floor((t * 15 + 120) % (TOTAL + 110)), 0, TOTAL);
    paintEditor(ctx, chars, chars < TOTAL || Math.floor(t * 2) % 2);
  };
  return {
    texture: screen.texture,
    update(t) {
      const frame = Math.floor(t * 15);
      if (frame === last) return;
      last = frame;
      screen.repaint((ctx) => draw(ctx, frame / 15));
    },
  };
}
