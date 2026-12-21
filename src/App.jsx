import { useEffect, useRef, useState } from "react";
import site from "./_data/site.yml";
import skills from "./_data/skills.yml";

const Out = ({ url, children }) => (
  <a href={url} {...(url.startsWith("http") && { target: "_blank", rel: "noopener" })}>{children}</a>
);

// The same words as the monitor, as real text: for screen readers, search
// engines, keyboard users, and browsers that can't draw the scene.
function Words() {
  return (
    <article>
      <h1>{site.name}</h1>
      <p>{site.intro}</p>
      <h2>Work</h2>
      {site.work.map((job) => (
        <section key={job.date}>
          <h3>{job.title}, <Out url={job.url}>{job.at}</Out></h3>
          <p>{job.date}</p>
          <ul>{job.points.map((p) => <li key={p}>{p}</li>)}</ul>
        </section>
      ))}
      <h2>Projects</h2>
      <ul>{site.projects.map((p) => <li key={p.title}><Out url={p.url}>{p.title}</Out>: {p.text}</li>)}</ul>
      <h2>Toolbox</h2>
      {Object.entries(skills).map(([kind, list]) => <p key={kind}>{kind}: {list.join(", ")}</p>)}
      <h2>School</h2>
      <p>{site.school.title}, {site.school.at}, {site.school.date}. {site.school.text}</p>
      <h2>{site.contact.title}</h2>
      <ul>{site.contact.links.map((l) => <li key={l.title}><Out url={l.url}>{l.title}</Out></li>)}</ul>
    </article>
  );
}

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
      <canvas ref={canvas} role="img" aria-label="Josh, as a small cartoon figure, typing at his desk. Scrolling moves into his seat and through the page on his monitor." />
      <Words />
    </main>
  );
}
