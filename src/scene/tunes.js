// What he plays: three short, original tunes, synthesised on the spot so there
// is nothing to download. To use a real recording instead, give a tune a
// `file` and set `length` to match; `notes` then only drives his hands.

// [beat, midi note, beats held, loudness, fret his hand is at]
const FMAJ7 = [53, 57, 60, 64], C_E = [52, 55, 60, 64], AM7 = [45, 55, 60, 64], G6 = [43, 55, 59, 64];
const pick = (chord, bar, fret, top) => [0, 1, 2, 3, 2, 1].map((i, n) => [bar * 3 + n / 2, n === 3 ? top : chord[i], 2.6 - n * 0.2, n ? 0.6 : 0.85, fret]);
const power = (at, note, held, fret) => [[at, note, held, 0.8, fret], [at + 0.02, note + 7, held, 0.6, fret]];

export const TUNES = {
  acoustic: {
    bpm: 124,
    notes: [
      ...pick(FMAJ7, 0, 2, 67), ...pick(C_E, 1, 1.5, 64), ...pick(AM7, 2, 1.5, 69), ...pick(G6, 3, 2.5, 67),
      ...pick(FMAJ7, 4, 2, 65), ...[43, 50, 55, 59].map((n, i) => [15 + i / 2, n, 2, 0.65, 2.5]),
      ...[48, 52, 55, 59, 64].map((n, i) => [17.2 + i * 0.07, n, 5, 0.75, 1.5]),
    ],
  },
  electric: {
    bpm: 112,
    notes: [
      ...power(0, 45, 0.6, 5), ...power(0.75, 45, 0.2, 5), [1, 48, 0.4, 0.8, 5], [1.5, 50, 0.9, 0.9, 5], ...power(2.5, 43, 0.45, 3), ...power(3, 45, 0.9, 5),
      ...power(4, 45, 0.6, 5), ...power(4.75, 45, 0.2, 5), [5, 48, 0.4, 0.8, 5], [5.5, 51, 0.2, 0.9, 6], [5.75, 50, 0.6, 0.9, 5], [6.5, 48, 0.4, 0.8, 5], ...power(7, 45, 0.9, 5),
      [8, 57, 0.3, 0.8, 7], [8.33, 60, 0.3, 0.8, 8], [8.67, 62, 0.4, 0.85, 8], [9, 64, 0.6, 0.9, 9], [9.67, 62, 0.3, 0.8, 9], [10, 67, 0.7, 0.9, 12], [10.75, 64, 0.25, 0.8, 12],
      [11, 69, 1.6, 1, 13], [12.67, 67, 0.3, 0.8, 12], [13, 64, 0.5, 0.85, 12], ...power(13.67, 43, 0.3, 3), ...power(14, 45, 3, 5),
    ],
  },
  sax: {
    bpm: 104,
    notes: [
      [0, 57, 0.62, 0.7], [0.67, 62, 0.3, 0.75], [1, 65, 0.62, 0.85], [1.67, 67, 0.3, 0.8], [2, 68, 0.6, 0.95], [2.67, 67, 0.3, 0.8], [3, 65, 0.62, 0.8], [3.67, 62, 1.1, 0.8],
      [5.67, 60, 0.3, 0.7], [6, 62, 0.62, 0.8], [6.67, 65, 0.3, 0.8], [7, 69, 1.5, 1], [8.67, 67, 0.3, 0.8], [9, 65, 0.6, 0.85], [9.67, 64, 0.3, 0.75], [10, 60, 0.6, 0.8], [10.67, 62, 3.2, 0.9],
    ],
  },
};
for (const t of Object.values(TUNES)) {
  const beat = 60 / t.bpm;
  t.notes = t.notes.map(([at, note, held, loud, fret]) => ({ at: at * beat, note, held: held * beat, loud, fret })).sort((a, b) => a.at - b.at);
  t.beat = beat;
  t.length = Math.max(...t.notes.map((n) => n.at + n.held)) + 0.25;
}

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

// A plucked string (Karplus-Strong): a burst of noise going round a loop that
// wears it down into a note.
function pluck(audio, { note, held, loud }, bright, ring) {
  const rate = audio.sampleRate, period = rate / hz(note) - 0.5, size = Math.floor(period), part = period - size;
  const length = Math.floor(rate * (held + 0.12)), buffer = audio.createBuffer(1, length, rate), out = buffer.getChannelData(0);
  const loop = new Float32Array(size + 1), keep = ring ** (1 / hz(note));
  let low = 0, sum = 0;
  for (let i = 0; i <= size; i++) sum += loop[i] = low += (Math.random() * 2 - 1 - low) * bright;
  for (let i = 0; i <= size; i++) loop[i] -= sum / (size + 1);
  const spot = Math.floor(size * 0.18); // where along the string it's picked
  const picked = loop.map((v, i) => v - loop[(i + spot) % (size + 1)]);
  const peak = picked.reduce((m, v) => Math.max(m, Math.abs(v)), 0.001);
  loop.set(picked.map((v) => (v / peak) * loud));
  let at = 0, last = 0;
  for (let i = 0; i < length; i++) {
    const next = (at + 1) % (size + 1), v = loop[next] * (1 - part) + loop[at] * part;
    out[i] = v * Math.min(1, (length - i) / (rate * 0.1));
    loop[at] = (v + last) * 0.5 * keep;
    last = v;
    at = next;
  }
  const source = audio.createBufferSource();
  source.buffer = buffer;
  return source;
}

const filter = (audio, type, frequency, Q = 0.7, gain = 0) => {
  const f = audio.createBiquadFilter();
  f.type = type;
  f.frequency.value = frequency;
  f.Q.value = Q;
  f.gain.value = gain;
  return f;
};
const chain = (...nodes) => (nodes.reduce((a, b) => a.connect(b)), nodes[0]);

const files = new Map();
const load = (audio, url) => {
  if (!files.has(url)) files.set(url, fetch(url).then((r) => r.arrayBuffer()).then((b) => audio.decodeAudioData(b)));
  return files.get(url);
};

/** Starts a tune at `from` (audio time) and returns a function that fades it out. */
export function playTune(audio, name, from) {
  const tune = TUNES[name], master = audio.createGain(), sources = [];
  master.gain.value = 1;
  master.connect(audio.out ?? audio.destination);
  const start = (node, at, until) => {
    node.start(at);
    if (until) node.stop(until);
    sources.push(node);
  };

  // A small room
  const room = audio.createConvolver(), wet = audio.createGain(), rate = audio.sampleRate;
  const echo = audio.createBuffer(2, rate * 1.3, rate);
  for (const c of [0, 1]) {
    const d = echo.getChannelData(c);
    for (let i = 0, low = 0; i < d.length; i++) d[i] = (low += (Math.random() * 2 - 1 - low) * 0.35) * Math.exp((-4.5 * i) / d.length);
  }
  room.buffer = echo;
  wet.gain.value = 0.22;
  room.connect(wet).connect(master);
  const out = audio.createGain();
  out.connect(master);
  out.connect(room);

  if (tune.file) {
    load(audio, tune.file).then((buffer) => {
      const s = audio.createBufferSource(), late = Math.max(0, audio.currentTime - from);
      s.buffer = buffer;
      s.connect(master);
      s.start(Math.max(from, audio.currentTime), late);
      sources.push(s);
    }).catch(() => {});
  } else if (name === "sax") {
    out.gain.value = 0.15;
    const reed = audio.createOscillator(), body = audio.createOscillator(), breath = audio.createBufferSource();
    const sing = audio.createGain(), air = audio.createGain(), under = audio.createGain(), tone = filter(audio, "lowpass", 900, 1.1);
    const wobble = audio.createOscillator(), depth = audio.createGain();
    reed.type = "sawtooth";
    body.type = "square";
    under.gain.value = 0.28;
    sing.gain.value = 0;
    air.gain.value = 0.05;
    const noise = audio.createBuffer(1, rate, rate), d = noise.getChannelData(0);
    for (let i = 0; i < rate; i++) d[i] = Math.random() * 2 - 1;
    breath.buffer = noise;
    breath.loop = true;
    chain(reed, tone);
    chain(body, under, tone);
    chain(tone, filter(audio, "peaking", 520, 1.4, 7), filter(audio, "peaking", 1350, 2, 6), filter(audio, "peaking", 2700, 2, 3), filter(audio, "highpass", 110), sing, out);
    chain(breath, filter(audio, "bandpass", 1900, 0.8), air, sing);
    wobble.frequency.value = 5.2;
    depth.gain.value = 0;
    wobble.connect(depth);
    for (const o of [reed, body]) depth.connect(o.detune);
    for (const { at, note, held, loud } of tune.notes) {
      const t = from + at, f = hz(note);
      for (const o of [reed, body]) {
        o.frequency.setValueAtTime(f * 0.965, t); // scoop up into it
        o.frequency.exponentialRampToValueAtTime(f, t + 0.06);
      }
      sing.gain.setTargetAtTime(loud, t, 0.018);
      sing.gain.setTargetAtTime(loud * 0.78, t + 0.12, 0.12);
      sing.gain.setTargetAtTime(0.0001, t + held, 0.03);
      tone.frequency.setTargetAtTime(900 + loud * 2300, t, 0.025);
      tone.frequency.setTargetAtTime(700 + loud * 1100, t + 0.15, 0.2);
      depth.gain.setValueAtTime(0, t);
      if (held > 0.6) depth.gain.linearRampToValueAtTime(24, t + Math.min(held, 0.9));
    }
    for (const s of [reed, body, breath, wobble]) start(s, from, from + tune.length + 0.3);
  } else {
    const loudly = name === "electric";
    let into;
    if (loudly) {
      // Pushed a little, then through a speaker cabinet
      const push = audio.createGain(), amp = audio.createWaveShaper();
      push.gain.value = 1.9;
      amp.curve = Float32Array.from({ length: 1024 }, (_, i) => Math.tanh((i / 511.5 - 1) * 2.4) * 0.8);
      amp.oversample = "2x";
      out.gain.value = 0.3;
      into = chain(push, filter(audio, "highpass", 90), amp, filter(audio, "peaking", 900, 0.8, 4), filter(audio, "lowpass", 3600), out);
    } else {
      out.gain.value = 0.68;
      into = chain(filter(audio, "peaking", 110, 1.2, 4), filter(audio, "peaking", 230, 1.5, 3), filter(audio, "highshelf", 5000, 0.7, -5), out);
    }
    for (const n of tune.notes) {
      const s = pluck(audio, n, loudly ? 0.55 : 0.45, loudly ? 0.32 : 0.2);
      s.connect(into);
      if (n.held > 0.8 && loudly) {
        // Shake the long ones
        const wobble = audio.createOscillator(), depth = audio.createGain();
        wobble.frequency.value = 5.5;
        depth.gain.setValueAtTime(0, from + n.at + 0.15);
        depth.gain.linearRampToValueAtTime(18, from + n.at + 0.5);
        wobble.connect(depth).connect(s.detune);
        start(wobble, from + n.at, from + n.at + n.held);
      }
      start(s, from + n.at);
    }
  }
  return () => {
    master.gain.setTargetAtTime(0, audio.currentTime, 0.06);
    setTimeout(() => {
      for (const s of sources) try { s.stop(); } catch { /* not started yet */ }
      master.disconnect();
    }, 450);
  };
}
