import { useEffect, useRef, useState } from "react";

export default function App() {
  const canvas = useRef(null);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    let live = true, dispose;
    import("./scene/index.js")
      .then(({ createScene }) => createScene(canvas.current))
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
  }, []);

  return (
    <main className={status}>
      <h1>Josh Friedman</h1>
      <canvas ref={canvas} role="img" aria-label="Josh, as a small cartoon figure, typing at his desk in an empty void" />
    </main>
  );
}
