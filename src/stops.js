// The tour, in order, measured in screens of scrolling. Nothing ever holds still:
// `travel` is the way there from the stop before, and `linger` a slower stretch
// where the camera drifts around it.
const STOPS = [
  { id: "hello", travel: 0, linger: 0 },
  { id: "shopify", travel: 1.25, linger: 0.8 },
  { id: "shoulder", travel: 1.2, linger: 0, quiet: true }, // just passing through
  { id: "contact", travel: 1.6, linger: 0 },
];

let at = 0;
for (const s of STOPS) {
  s.from = at += s.travel;
  s.to = at += s.linger;
}
export const TOTAL = at;
export const stop = Object.fromEntries(STOPS.map((s) => [s.id, s]));
/** The stop whose caption belongs on screen at `u`, if any. */
export const stopAt = (u) => STOPS.find((s) => !s.quiet && u > s.from - 0.4 && u < s.to + 0.35)?.id ?? null;
