import { useEffect, useRef, useState } from "react";
import { LOOKS } from "./looks.js";

const fromHash = () => LOOKS.find(([id]) => `#${id}` === location.hash)?.[0] ?? LOOKS[0][0];

export default function App() {
  const canvas = useRef(null);
  const [status, setStatus] = useState("loading");
  const [look, setLook] = useState(fromHash);

  useEffect(() => {
    let live = true, dispose;
    setStatus("loading");
    import("./scene/index.js")
      .then(({ createScene }) => createScene(canvas.current, look))
      .then((stop) => {
        if (!live) return stop();
        dispose = stop;
        setStatus("ready");
      })
      .catch((err) => {
        console.warn("3D scene unavailable:", err);
        if (live) setStatus("flat");
      });
    return () => {
      live = false;
      dispose?.();
    };
  }, [look]);

  return (
    <main className={`${status} ${look}`}>
      <h1>Josh Friedman</h1>
      <canvas key={look} ref={canvas} role="img" aria-label="Josh, as a small cartoon figure, typing at his desk in an empty void" />
      <div className="picker" role="group" aria-label="Style">
        {LOOKS.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={id === look} onClick={() => setLook(id)}>{label}</button>
        ))}
      </div>
    </main>
  );
}
