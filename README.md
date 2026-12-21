# joshfriedman.dev

Me at my desk, in the dark, in 3D. It opens looking down from behind my right
shoulder, and scrolling brings the camera in over it. Click the ducks.

A style picker sits at the bottom while the look is being chosen: `src/looks.js`
lists the options and `src/scene/looks.js` defines them.

Built with three.js, React and Vite. Everything is modelled in code, so there
are no 3D files to export.

| What | Where |
| --- | --- |
| Camera move and lighting | `src/scene/index.js` |
| Me | `src/scene/josh.js` |
| The desk and everything on it | `src/scene/desk.js` |
| What's on the monitor | `src/scene/wallpaper.js` |

The PDF resume is separate: `src/resume.jsx`, with its data in `src/_data`.

```
npm install
npm run dev
npm run build   # builds the site, then prints the resume to PDF
```
