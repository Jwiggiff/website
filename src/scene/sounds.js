// Everything you can hear, apart from the tunes: see tunes.js for those.
import bank from "./sounds/bank.wav?inline";

// Where each take is in the bank: [start, length], in seconds.
// Turns of the cube also have how far in they snap into place
const TAKES = {
  press: [[0, 0.075], [0.085, 0.075], [0.1699, 0.075], [0.2549, 0.075], [0.3398, 0.075], [0.4248, 0.075]],
  release: [[0.5098, 0.06], [0.5797, 0.06], [0.6498, 0.06], [0.7198, 0.06], [0.7897, 0.06], [0.8598, 0.06]],
  turn: [[0.9297, 0.28, 0.1485], [1.2197, 0.19, 0.1019], [1.4198, 0.15, 0.0389], [1.5797, 0.21, 0.0633], [1.7997, 0.23, 0.0873], [2.0398, 0.25, 0.0685], [2.2997, 0.16, 0.0395]],
};
const REMEMBER = "muted";

/** `onChange(on)` is told whenever sound starts or stops being audible. */
export function createSounds(onChange) {
  let audio, out, takes, muted = false, last = {}, quiet = 0;
  try { muted = localStorage.getItem(REMEMBER) === "yes"; } catch { /* private browsing */ }
  const tell = () => onChange?.(!muted && audio?.state === "running");

  // Browsers only allow sound once someone has tapped, clicked or pressed a key
  const wake = () => {
    if (!audio) {
      // Mix with whatever they're already listening to, where that can be asked for
      try { if (navigator.audioSession) navigator.audioSession.type = "ambient"; } catch { /* fine */ }
      audio = new AudioContext();
      out = audio.out = audio.createGain();
      out.gain.value = muted ? 0 : 1;
      out.connect(audio.destination);
      audio.onstatechange = tell;
      const bytes = Uint8Array.from(atob(bank.slice(bank.indexOf(",") + 1)), (c) => c.charCodeAt(0));
      audio.decodeAudioData(bytes.buffer).then((b) => (takes = b)).catch(() => {});
    }
    if (audio.state !== "running") audio.resume().catch(() => {});
  };
  const ready = () => takes && !muted && audio.state === "running";

  // One take of a sound, never the same one twice running
  const take = (name, { at = audio.currentTime, loud, rate = 1, pan = 0, snap }) => {
    const all = TAKES[name];
    let i = Math.floor(Math.random() * all.length);
    if (i === last[name]) i = (i + 1) % all.length;
    last[name] = i;
    const [from, whole, peak] = all[i], s = audio.createBufferSource(), g = audio.createGain(), p = audio.createStereoPanner();
    s.buffer = takes;
    s.playbackRate.value = rate;
    g.gain.value = loud;
    p.pan.value = pan;
    // Line the snap up with `snap`, skipping the very start if there isn't time for it
    const wait = snap === undefined ? 0 : snap - at - peak / rate, skip = Math.max(0, -wait) * rate;
    if (skip) {
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(loud, at + 0.008);
    }
    s.connect(g).connect(p).connect(out);
    s.start(at + Math.max(0, wait), from + skip, whole - skip);
  };
  const vary = (by) => 1 + (Math.random() - 0.5) * by;

  return {
    wake,
    get audio() { return audio; },
    toggle() {
      const on = !muted && audio?.state === "running";
      muted = on;
      wake();
      out.gain.setTargetAtTime(muted ? 0 : 1, audio.currentTime, 0.02);
      try { localStorage.setItem(REMEMBER, muted ? "yes" : "no"); } catch { /* fine */ }
      tell();
    },
    /** A key going down and coming up. `near` is 0 (far away) to 1 (right there). */
    key(near, pan) {
      // His hands blur along faster than anyone could hear apart
      if (!ready() || audio.currentTime < quiet) return;
      quiet = audio.currentTime + 0.085 + Math.random() * 0.06;
      const loud = (0.03 + near * 0.06) * vary(0.6), at = audio.currentTime;
      take("press", { at, loud, rate: vary(0.12), pan });
      take("release", { at: at + 0.06 + Math.random() * 0.04, loud: loud * 0.7, rate: vary(0.12), pan });
    },
    /** One turn of the cube, landing as the turn does. */
    turn(time) {
      if (!ready()) return;
      const at = audio.currentTime;
      take("turn", { at, snap: at + time * 0.92, loud: 0.21 * vary(0.3), rate: vary(0.1) });
    },
    /** A rubber duck. */
    squeak(pitch) {
      wake();
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
      o.type = "triangle";
      [[620, 0], [1250, 0.07], [540, 0.2]].forEach(([f, at], i) => o.frequency[i ? "exponentialRampToValueAtTime" : "setValueAtTime"](f * pitch, t + at));
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + 0.23);
    },
    pause(yes) { audio && (yes ? audio.suspend() : audio.resume()).catch(() => {}); },
    dispose() { audio?.close(); },
  };
}
