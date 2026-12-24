import { useEffect, useRef, useState } from "react";
import contact from "./_data/contact.yml";
import { stop, TOTAL } from "./stops.js";

// Things to ask of the shop, and what comes back
const ASKS = [
  { id: "sale", ask: "How do I sell more ducks?", reply: "I put your best sellers out front and started a sale." },
  { id: "floor", ask: "I’m running out of room", reply: "I added a second floor and stocked the shelves." },
  { id: "festive", ask: "Get us ready for the holidays", reply: "Lights are up, the tree’s out, and there’s snow on the roof." },
];

function Shopify({ scene, tap }) {
  const [asked, setAsked] = useState([]), [ready, setReady] = useState(true), run = useRef(0);
  const last = ASKS.find((a) => a.id === asked.at(-1)), left = ASKS.filter((a) => !asked.includes(a.id));
  const ask = (id) => {
    if (!ready || !scene.current) return;
    const mine = ++run.current;
    setAsked(id ? [...asked, id] : []);
    setReady(false);
    scene.current.ask(id, () => mine === run.current && setReady(true));
  };
  tap.current = () => ask(left[0]?.id);
  return (
    <div className="chat">
      <p className="reply" aria-live="polite">
        {last ? <><q>{last.ask}</q> <span key={last.id + ready}>{ready ? last.reply : "On it…"}</span></> : <span>Ask for something, and watch the shop.</span>}
      </p>
      <div className="chips">
        {left.map((a) => <button key={a.id} aria-disabled={!ready} onClick={() => ask(a.id)}>{a.ask}</button>)}
        {!left.length && <button aria-disabled={!ready} onClick={() => ask()}>Start over</button>}
      </div>
    </div>
  );
}

export default function App() {
  const canvas = useRef(null), scene = useRef(null), tap = useRef(null);
  const [status, setStatus] = useState("loading"), [at, setAt] = useState("hello"), [playing, setPlaying] = useState(false);

  useEffect(() => {
    let live = true;
    import("./scene/index.js")
      .then(({ createScene }) => createScene(canvas.current, { stop: setAt, show: setPlaying, shop: () => tap.current?.(), height: (id) => document.getElementById(id)?.offsetHeight }))
      .then((made) => {
        if (!live) return made.dispose();
        scene.current = made;
        setStatus("ready");
      })
      .catch((err) => {
        console.warn("3D scene unavailable:", err);
        if (live) setStatus("flat");
      });
    return () => {
      live = false;
      scene.current?.dispose();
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
        <p>Software engineer at Shopify. <span className="live">Scroll to look around, and tap anything that looks fun.</span></p>
      </>)}
      {caption("shopify", <>
        <p className="when">July 2026 to now</p>
        <h2>Shopify</h2>
        <p>I build Sidekick, the AI assistant that turns merchants’ questions into real actions in their store.</p>
        <Shopify scene={scene} tap={tap} />
      </>)}
      {caption("music", <>
        <h2>Off the clock</h2>
        <p>I play guitar and tenor sax. <span className="live">Pick one and I’ll play you something.</span></p>
        <div className="chips">
          {[["acoustic", "Acoustic"], ["electric", "Electric"], ["sax", "Tenor sax"]].map(([id, name]) => (
            <button key={id} onClick={() => scene.current?.play(id)}>{name}</button>
          ))}
        </div>
      </>)}
      {caption("contact", <>
        <h2>Say hi</h2>
        <p className="links">
          <a href={`mailto:${contact.email}`}>Email</a>
          <a href={contact.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>
          <a href={contact.github} target="_blank" rel="noreferrer">GitHub</a>
          <a href={`${import.meta.env.BASE_URL}assets/JoshFriedman_resume.pdf`} target="_blank" rel="noreferrer">Résumé</a>
        </p>
      </>)}
    </main>
  );
}
