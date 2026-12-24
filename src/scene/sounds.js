// Everything you can hear, apart from the tunes: see tunes.js for those.
import bank from "./sounds/bank.wav?inline";

// Where each take is in the bank: [start, length], in seconds
const TAKES = {
  press: [[0, 0.075], [0.085, 0.075], [0.1699, 0.075], [0.2549, 0.075], [0.3398, 0.075], [0.4248, 0.075]],
  release: [[0.5098, 0.06], [0.5797, 0.06], [0.6498, 0.06], [0.7198, 0.06], [0.7897, 0.06], [0.8598, 0.06]],
  slide: [[0.9297, 0.29]],
  snap: [[1.2297, 0.1087], [1.3485, 0.1087], [1.4672, 0.1087], [1.586, 0.1087], [1.7047, 0.1087]],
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
  const take = (name, { at = audio.currentTime, loud, rate = 1, pan = 0, for: length }) => {
    const all = TAKES[name];
    let i = Math.floor(Math.random() * all.length);
    if (i === last[name]) i = (i + 1) % all.length;
    last[name] = i;
    const [from, whole] = all[i], s = audio.createBufferSource(), g = audio.createGain(), p = audio.createStereoPanner();
    s.buffer = takes;
    s.playbackRate.value = rate;
    g.gain.value = loud;
    p.pan.value = pan;
    if (length) {
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(loud, at + length * 0.35);
      g.gain.linearRampToValueAtTime(0, at + length);
    }
    s.connect(g).connect(p).connect(out);
    s.start(at, from, whole);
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
    /** One turn of the cube: plastic sliding for as long as it takes, then a snap. */
    turn(time) {
      if (!ready()) return;
      const at = audio.currentTime, loud = vary(0.3);
      take("slide", { at, loud: 0.05 * loud, rate: vary(0.2), for: time });
      take("snap", { at: at + time * 0.92, loud: 0.24 * loud, rate: vary(0.12) });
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
