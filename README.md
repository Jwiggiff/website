# joshfriedman.dev

Me at my desk, floating in a dark blue nowhere, in 3D. Scrolling brings the
camera in over my right shoulder and into my seat, to see it through my eyes.
Drag to look around the desk. Tap the Rubik's cube to have me solve it, or mix it back up. Tap the ducks.

Built with three.js, React and Vite. Everything is modelled in code, so there
are no 3D files to export.

| What | Where |
| --- | --- |
| Camera move, dragging and tapping | `src/scene/index.js` |
| Colours, light and soft shadows | `src/scene/render.js` |
| The matte material and basic shapes | `src/scene/kit.js` |
| Me | `src/scene/josh.js` |
| The desk and everything on it | `src/scene/desk.js` |
| The Rubik's cube and solving it | `src/scene/cube.js` |
| The LEGO Shopify bag | `src/scene/bag.js` |
| What's on the monitor | `src/scene/wallpaper.js` |

The PDF resume is separate: `src/resume.jsx`, with its data in `src/_data`.

```
npm install
npm run dev
npm run build   # builds the site, then prints the resume to PDF
```
