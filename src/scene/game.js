// The little game running on the handheld. Same idea as Jumper: the platforms
// are generated from today's date, so everyone gets the same level each day.
import { canvasTexture, clamp, DISPLAY, random, TEXT } from "./kit.js";

const W = 480, H = 270, HERO_X = 96, SIZE = 26;

export function createGame() {
  const screen = canvasTexture(W, H);
  const listeners = new Set();
  const s = { mode: "idle", score: 0, best: 0 };
  let platforms, rnd, x, y, vy, speed, jumps, stamp = -1;

  const today = () => {
    const d = new Date();
    return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  };
  const reset = () => {
    rnd = random(today());
    platforms = [{ x: -20, y: 196, w: 420 }];
    x = 0; y = 196 - SIZE; vy = 0; speed = 165; jumps = 0;
    s.score = 0;
    grow();
  };
  const grow = () => {
    while (platforms.at(-1).x < x + W * 2) {
      const p = platforms.at(-1);
      platforms.push({ x: p.x + p.w + 55 + rnd() * 65, y: clamp(p.y + (rnd() - 0.5) * 110, 120, 226), w: 95 + rnd() * 130 });
    }
  };
  const emit = () => listeners.forEach((fn) => fn({ ...s }));
  reset();

  const hills = (ctx, shift, base, tall, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let i = -1; i < 7; i++) {
      const px = i * 130 - (shift % 130);
      ctx.lineTo(px, base);
      ctx.lineTo(px + 65, base - tall);
    }
    ctx.lineTo(W + 200, H);
    ctx.fill();
  };
  const draw = (ctx) => {
    ctx.fillStyle = "#17696d";
    ctx.fillRect(0, 0, W, H);
    hills(ctx, x * 0.12, 236, 120, "#7d2b45");
    hills(ctx, x * 0.25 + 50, 262, 90, "#3d1f63");
    ctx.fillStyle = "#3dff5a";
    for (const p of platforms) ctx.fillRect(p.x - x, p.y, p.w, 9);
    ctx.save();
    ctx.translate(HERO_X + SIZE / 2, y + SIZE / 2);
    ctx.rotate(s.mode === "play" && jumps ? clamp(vy / 900, -0.5, 0.5) : 0);
    ctx.fillStyle = "#ffc531";
    ctx.fillRect(-SIZE / 2, -SIZE / 2, SIZE, SIZE);
    ctx.fillStyle = "#20224a";
    ctx.fillRect(1, -6, 4, 7);
    ctx.fillRect(8, -6, 4, 7);
    ctx.restore();
    ctx.fillStyle = "#fff";
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    ctx.font = `26px ${DISPLAY}`;
    ctx.fillText(s.score, 16, 34);
    if (s.mode !== "play") {
      ctx.fillStyle = "rgba(20,18,48,.55)";
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = "center";
      ctx.fillStyle = "#fff";
      ctx.font = `64px ${DISPLAY}`;
      ctx.fillText(s.mode === "over" ? `Score ${s.score}` : "Jumper", W / 2, 140);
      ctx.font = `600 22px ${TEXT}`;
      ctx.fillText(s.mode === "over" ? `Today's best: ${s.best}` : "Today's level", W / 2, 180);
    }
  };
  screen.repaint(draw);

  return {
    texture: screen.texture,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    press() {
      if (s.mode !== "play") {
        // A beat of delay stops a panicked last tap from skipping the score.
        if (s.mode === "over" && performance.now() - stamp < 350) return;
        reset();
        s.mode = "play";
        emit();
      } else if (jumps < 2) {
        vy = -430;
        jumps++;
      }
    },
    stop() {
      if (s.mode !== "play") return;
      s.mode = "idle";
      reset();
      screen.repaint(draw);
      emit();
    },
    update(dt) {
      if (s.mode !== "play") return;
      dt = Math.min(dt, 1 / 30);
      const before = y + SIZE;
      x += speed * dt;
      speed += 4.5 * dt;
      vy += 1250 * dt;
      y += vy * dt;
      for (const p of platforms) {
        const px = p.x - x;
        if (px < HERO_X + SIZE && px + p.w > HERO_X && vy >= 0 && before <= p.y + 6 && y + SIZE >= p.y) {
          y = p.y - SIZE;
          vy = 0;
          jumps = 0;
        }
      }
      const passed = platforms.filter((p) => p.x + p.w - x < HERO_X).length;
      const score = passed + (platforms.gone ?? 0);
      if (score !== s.score) { s.score = score; emit(); }
      const gone = platforms.findIndex((p) => p.x + p.w - x > -50);
      if (gone > 0) {
        const kept = platforms.slice(gone);
        kept.gone = (platforms.gone ?? 0) + gone;
        platforms = kept;
      }
      grow();
      if (y > H + 30) {
        s.mode = "over";
        s.best = Math.max(s.best, s.score);
        stamp = performance.now();
        emit();
      }
      screen.repaint(draw);
    },
  };
}
