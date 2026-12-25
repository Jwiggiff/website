import { useEffect, useRef, useState } from "react";
import contact from "./_data/contact.yml";
import { TOTAL } from "./stops.js";

const handle = (url) => url.replace(/\/$/, "").split("/").at(-1);
const LINKS = [
  { name: "Email", note: contact.email, href: `mailto:${contact.email}` },
  { name: "LinkedIn", note: handle(contact.linkedin), href: contact.linkedin },
  { name: "GitHub", note: handle(contact.github), href: contact.github },
  { name: "Résumé", note: "PDF", href: `${import.meta.env.BASE_URL}assets/JoshFriedman_resume.pdf` },
];

// What it says while he plays
const TUNES = {
  acoustic: { name: "Acoustic guitar", about: "I’ve been playing guitar for over ten years: lots of folk, rock and R&B." },
  electric: { name: "Electric guitar", about: "Over ten years of folk, rock and R&B, now with an amp. Sorry to the neighbours." },
  sax: { name: "Tenor sax", about: "I learned in high school and never quite stopped. Mostly jazz, musical theatre pit bands, and rock with horns, like Chicago." },
};

const LABELS = { waiting: "Tap for sound", on: "Sound on", muted: "Headphones on, sound off" };

export default function App() {
  const canvas = useRef(null), made = useRef(null), links = useRef(null);
  const [status, setStatus] = useState("loading"), [at, setAt] = useState("hello"), [playing, setPlaying] = useState(null), [sound, setSound] = useState({ state: "waiting", at: 0 }), [hint, setHint] = useState(false);

  useEffect(() => {
    let live = true, scene;
    const on = {
      stop: setAt, show: setPlaying, hint: setHint,
      sound: (state) => setSound({ state, at: performance.now() }), // `at` shows the label again
      height: (id) => document.getElementById(id)?.offsetHeight,
      links: () => links.current.querySelectorAll("a"),
    };
    import("./scene/index.js")
      .then(({ createScene }) => createScene(canvas.current, on))
      .then((s) => {
        if (!live) return s.dispose();
        scene = made.current = s;
        setStatus("ready");
      })
      .catch((err) => {
        console.warn("3D scene unavailable:", err);
        if (live) setStatus("flat");
      });
    return () => {
      live = false;
      scene?.dispose();
    };
  }, []);

  const caption = (id, children) => (
    <section id={id} className={at === id && !playing ? "caption on" : "caption"}>{children}</section>
  );
  return (
    <main className={status} style={{ "--screens": TOTAL + 1 }}>
      <canvas ref={canvas} role="img" aria-label="Josh, as a small cartoon figure, working at his desk in an empty void" />
      {caption("hello", <>
        <h1>Josh Friedman</h1>
        <p>Software engineer at Shopify. <span className="scene">Scroll to look around, and tap anything that looks fun.</span></p>
      </>)}
      {caption("shopify", <>
        <p className="when">July 2026 to now</p>
        <h2>Shopify</h2>
        <p>I build Sidekick, the AI assistant that turns merchants’ questions into real actions in their store.</p>
      </>)}
      {Object.entries(TUNES).map(([id, { name, about }]) => (
        <section key={id} className={playing === id ? "caption tune on" : "caption tune"}>
          <h2>{name}</h2>
          <p>{about}</p>
        </section>
      ))}
      <button type="button" className={hint ? "sound hint" : "sound"} onClick={() => made.current?.toggleSound()}>
        <span key={sound.at} aria-live="polite">{hint ? (sound.state === "muted" ? "Headphones off: unmute" : "Headphones on: mute") : LABELS[sound.state]}</span>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          {sound.state === "muted" ? <>
            <path d="M4.5 15v-2.5a7.5 7.5 0 0 1 15 0V15" />
            <path d="M3.5 14h3.5v6H5.5a2 2 0 0 1-2-2zM20.5 14H17v6h1.5a2 2 0 0 0 2-2z" fill="currentColor" />
          </> : <>
            <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
            <path d={sound.state === "on" ? "M15 9.2a4 4 0 0 1 0 5.6M17.6 6.6a7.6 7.6 0 0 1 0 10.8" : "M15.5 9.5l5 5M20.5 9.5l-5 5"} />
          </>}
        </svg>
      </button>
      {/* Drawn on the monitor; these sit invisibly on top. See contact.js */}
      <nav ref={links} aria-label="Contact">
        {LINKS.map(({ name, note, href }) => (
          <a key={name} href={href} data-note={note} {...(name !== "Email" && { target: "_blank", rel: "noreferrer" })}>{name}</a>
        ))}
      </nav>
    </main>
  );
}
