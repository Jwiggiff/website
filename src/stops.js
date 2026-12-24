// The tour, in order. Everything is measured in screens of scrolling: `travel`
// is the way there from the stop before, `hold` how long it stays put.
const STOPS = [
  { id: "hello", travel: 0, hold: 0.35 },
  { id: "shopify", travel: 1.3, hold: 1.1 },
  { id: "music", travel: 1.3, hold: 0.9 },
  { id: "shoulder", travel: 1.2, hold: 0 }, // just passing through
  { id: "contact", travel: 1.7, hold: 0.6 },
];

let at = 0;
for (const s of STOPS) {
  s.from = at += s.travel;
  s.to = at += s.hold;
}
export const TOTAL = at;
export const stop = Object.fromEntries(STOPS.map((s) => [s.id, s]));
/** The stop whose caption belongs on screen at `u`, if any. */
export const stopAt = (u) => STOPS.find((s) => s.hold && u > s.from - 0.4 && u < s.to + 0.35)?.id ?? null;
