import { useEffect, useRef, useState } from "react";
import { site, stops } from "./content.js";
import shots from "./scene/shots.js";

const clockText = (hour) => {
  const m = Math.floor(hour * 60);
  const h = Math.floor(m / 60) % 24;
  return `${h % 12 || 12}:${String(m % 60).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
};

function GameControls({ scene }) {
  const [state, setState] = useState({ mode: "idle", score: 0, best: 0 });
  useEffect(() => scene?.game.subscribe(setState), [scene]);
  const playing = state.mode === "play";
  return (
    <div className="actions">
      <button
        type="button"
        className="button jump"
        // Act on press, not release: jumps need to feel instant.
        onPointerDown={(e) => e.button === 0 && scene?.game.press()}
        onKeyDown={(e) => {
          if (e.key !== " " && e.key !== "Enter") return;
          e.preventDefault();
          if (!e.repeat) scene?.game.press();
        }}
      >
        {playing ? "Jump" : state.mode === "over" ? "Play again" : "Play"}
      </button>
      <span className="note" aria-live="polite">
        {playing ? "Tap or press space" : state.mode === "over" ? `Score ${state.score}, best ${state.best}` : ""}
      </span>
    </div>
  );
}

function Stop({ stop, scene, register }) {
  const Title = stop.kind === "hero" ? "h1" : "h2";
  return (
    <section id={stop.id} ref={register} className={`stop ${stop.kind ?? ""} ${shots[stop.shot].card}`}>
      <div className={stop.kind ? "open" : "card"}>
        <Title>{stop.title}</Title>
        {stop.meta && <p className="meta">{stop.meta}</p>}
        <p>{stop.text}</p>
        {stop.image && <img className="fallback" src={stop.image} alt="" loading="lazy" />}
        {stop.action === "game" && <GameControls scene={scene} />}
        {stop.action === "rover" && scene && (
          <div className="actions">
            <button type="button" className="button" onClick={() => scene.rover.hop()}>Wave the flag</button>
          </div>
        )}
        {stop.link && (
          <a className="link" href={stop.link.href} target="_blank" rel="noreferrer">{stop.link.label}</a>
        )}
        {stop.kind === "end" && (
          <>
            <a className="button" href={`mailto:${site.email}`}>{site.email}</a>
            <p className="links">
              {site.links.map((l) => (
                <a key={l.href} href={l.href} target="_blank" rel="noreferrer">{l.label}</a>
              ))}
              <a href={site.resume} target="_blank" rel="noreferrer">Résumé</a>
            </p>
          </>
        )}
      </div>
    </section>
  );
}

export default function App() {
  const canvas = useRef(null), clock = useRef(null), sections = useRef([]);
  const [scene, setScene] = useState(null);
  const [status, setStatus] = useState("loading");
  const [active, setActive] = useState(0);

  useEffect(() => {
    let live = true, made;
    import("./scene/index.js")
      .then(({ createScene }) => createScene(canvas.current, sections.current))
      .then((s) => {
        if (!live) return s.dispose();
        made = s;
        const root = document.documentElement;
        let lastClock = "", lastNight = null;
        s.onChange(({ active, hour, dark, bg }) => {
          setActive(active);
          const text = clockText(hour);
          if (text !== lastClock) {
            clock.current.textContent = lastClock = text;
            root.style.setProperty("--page", `#${bg.getHexString()}`);
          }
          const night = dark > 0.7;
          if (night !== lastNight) root.classList.toggle("night", (lastNight = night));
        });
        setScene(s);
        setStatus("ready");
      })
      .catch((err) => {
        // No WebGL: the page still reads top to bottom, with screenshots inline.
        console.warn("3D scene unavailable:", err);
        if (live) setStatus("flat");
      });
    return () => {
      live = false;
      made?.dispose();
    };
  }, []);

  const nav = stops.map((s, i) => ({ ...s, i })).filter((s) => s.nav);
  const here = nav.filter((s) => s.i <= active).at(-1)?.id;

  return (
    <div className={`app ${status}`}>
      <canvas ref={canvas} aria-hidden="true" />
      <header>
        <a href="#top" className="home">
          <span className="who">Josh</span>
          <span className="clock" ref={clock} aria-hidden="true">9:00 am</span>
        </a>
        <nav aria-label="Main">
          {nav.map((s) => (
            <a key={s.id} href={`#${s.id}`} aria-current={here === s.id ? "true" : undefined}>{s.nav}</a>
          ))}
        </nav>
      </header>
      <main>
        {stops.map((s, i) => (
          <Stop key={s.id} stop={s} scene={scene} register={(el) => { sections.current[i] = el; }} />
        ))}
      </main>
    </div>
  );
}
