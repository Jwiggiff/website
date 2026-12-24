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

export default function App() {
  const canvas = useRef(null), links = useRef(null);
  const [status, setStatus] = useState("loading"), [at, setAt] = useState("hello"), [playing, setPlaying] = useState(false);

  useEffect(() => {
    let live = true, scene;
    const on = {
      stop: setAt, show: setPlaying,
      height: (id) => document.getElementById(id)?.offsetHeight,
      links: () => links.current.querySelectorAll("a"),
    };
    import("./scene/index.js")
      .then(({ createScene }) => createScene(canvas.current, on))
      .then((made) => {
        if (!live) return made.dispose();
        scene = made;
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
      {/* Drawn on the monitor; these sit invisibly on top. See contact.js */}
      <nav ref={links} aria-label="Contact">
        {LINKS.map(({ name, note, href }) => (
          <a key={name} href={href} data-note={note} {...(name !== "Email" && { target: "_blank", rel: "noreferrer" })}>{name}</a>
        ))}
      </nav>
    </main>
  );
}
