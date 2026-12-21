# joshfriedman.dev

A day at my desk, in 3D. You start by looking into the room, then scroll to fly
over my shoulder and around the desk while the clock runs from 9am to midnight.

Built with three.js, React and Vite. Everything in the room is modelled in code,
so there are no 3D files to export.

## Changing things

| What | Where |
| --- | --- |
| Words, projects, jobs, order of stops | `src/content.js` |
| What I look like | `src/josh.config.js` |
| Camera framing, and where I sit in each shot | `src/scene/shots.js` |
| Desk objects | `src/scene/props.js` |
| Light through the day | `src/scene/daylight.js` |

The PDF resume is separate: `src/resume.jsx`, with its data in `src/_data`.

## Running it

```
npm install
npm run dev
npm run build   # builds the site, then prints the resume to PDF
```
