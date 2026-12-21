// Every word and every stop on the tour. The page and the 3D scene both read
// from here, so adding, cutting or reordering a stop only happens in this file.
//
//   shot  which camera setup to use (see src/scene/shots.js)
//   hour  time of day in the room when this stop is on screen

export const site = {
  email: "friedman.josh03@gmail.com",
  links: [
    { label: "GitHub", href: "https://github.com/Jwiggiff" },
    { label: "LinkedIn", href: "https://www.linkedin.com/in/joshwfriedman/" },
  ],
  resume: "/assets/JoshFriedman_resume.pdf",
};

export const projects = [
  {
    title: "CashFlow",
    text: "A personal finance tracker you host yourself, so your bank history stays yours.",
    image: "/assets/img/cashflow.webp",
    link: { label: "View on GitHub", href: "https://github.com/Jwiggiff/CashFlow" },
  },
  {
    title: "Infinipedia",
    text: "An encyclopedia with no fixed contents. Type any topic and AI writes the article on the spot.",
    image: "/assets/img/infinipedia.webp",
    link: { label: "View on GitHub", href: "https://github.com/Jwiggiff/infinipedia" },
  },
  {
    title: "Iris",
    text: "Live transcription and translation for lectures, so students can follow along in their own language.",
    image: "/assets/img/iris.webp",
    link: { label: "View on GitHub", href: "https://github.com/Jwiggiff/QHacks22" },
  },
  {
    title: "Playlist.AI",
    text: "Pick a few songs you like and it builds the rest of the playlist.",
    image: "/assets/img/playlistai.webp",
    link: { label: "View on GitHub", href: "https://github.com/ethanwhitcher/playlist.ai" },
  },
  {
    title: "DashTab",
    text: "A new tab page for Chrome with your calendar, to-dos, weather and shortcuts.",
    image: "/assets/img/dashtab.webp",
    link: { label: "Chrome Web Store", href: "https://chrome.google.com/webstore/detail/dashtab/eikheedcbbnljjnifbekbccllgjnggak" },
  },
];

export const jobs = [
  {
    name: "Shopify",
    title: "Full stack engineer",
    when: "Currently",
    text: "What I'm working on these days, from Toronto.",
    color: "#3f9a4a", strap: "#7cc04b", badge: ["Full stack", "engineer"],
  },
  {
    name: "Mave",
    title: "Software engineer intern",
    when: "May 2024 to August 2025",
    text: "Fifth hire at an AI startup for real estate agents. I built the marketing engine that grew into more than 80% of its revenue.",
    icon: "/assets/img/mave.png",
    color: "#cfe0ff", strap: "#4a5ff0", badge: ["Software", "engineer intern"],
  },
  {
    name: "Nutripair",
    title: "Founding tech lead",
    when: "Since January 2023",
    text: "Started as an intern, then led four engineers building the React Native app from an empty repo.",
    icon: "/assets/img/nutripair.png",
    color: "#fff0cc", strap: "#f4583f", badge: ["Founding", "tech lead"],
  },
];

export const skills = [
  "TypeScript", "JavaScript", "Python", "React", "React Native", "Node", "Django", "Flutter",
  "SQL", "Supabase", "AWS", "Firebase", "Linux", "Git", "C", "C++", "Java", "Assembly", "CSS",
];

export const books = [
  { title: "Distributed Systems", color: "#f4583f", ink: "#ffffff" },
  { title: "AI & Machine Learning", color: "#ffc531", ink: "#20224a" },
  { title: "Microprocessors", color: "#20224a", ink: "#ffffff" },
  { title: "Operating Systems", color: "#3fa66b", ink: "#ffffff" },
  { title: "Object-Oriented Design", color: "#ffffff", ink: "#4a5ff0" },
  { title: "Entrepreneurship", color: "#ffb3c7", ink: "#20224a" },
  { title: "Embedded Systems", color: "#4a5ff0", ink: "#ffffff" },
];

export const stops = [
  {
    id: "top", kind: "hero", shot: "wide", hour: 9,
    title: "Josh Friedman",
    text: "I'm a full stack engineer at Shopify, based in Toronto. Scroll to look over my shoulder.",
  },
  {
    id: "now", shot: "shoulder", hour: 9.75,
    title: "Morning. I'm usually right here.",
    text: "Turning ideas into things people can click on. Before Shopify I was an early engineer at two startups.",
  },
  ...projects.map((p, i) => ({
    id: i ? `project-${i + 1}` : "projects", nav: i ? undefined : "Projects",
    shot: "monitor", hour: 10.75 + i * 0.6, slide: i, ...p,
  })),
  ...jobs.map((j, i) => ({
    id: i ? `job-${i + 1}` : "work", nav: i ? undefined : "Work",
    shot: "badges", hour: 14 + i * 0.6, badge: i,
    title: j.name, meta: `${j.title}. ${j.when}.`, text: j.text,
  })),
  {
    id: "tools", shot: "laptop", hour: 16.4,
    title: "The sticker lid",
    text: "The languages and tools I've used enough to earn the sticker.",
  },
  {
    id: "school", shot: "books", hour: 17.75,
    title: "Queen's engineering",
    text: "Computer engineering with an innovation stream: half circuits and operating systems, half learning how companies get started.",
  },
  {
    id: "rover", nav: "Off hours", shot: "rover", hour: 19.1,
    title: "A rover that plays capture the flag",
    text: "Arduino brain, infrared and ultrasonic eyes, and a small arm for stealing flags. It drives itself.",
    action: "rover",
  },
  {
    id: "game", shot: "handheld", hour: 21,
    title: "One more round",
    text: "I once made a platformer with a new level every day. This is a pocket version. Two jumps, don't fall.",
    action: "game",
    link: { label: "The original on GitHub", href: "https://github.com/Jwiggiff/jumperio" },
  },
  {
    id: "contact", nav: "Contact", kind: "end", shot: "night", hour: 23.6,
    title: "Still up. Say hi?",
    text: "Got something you're building, or a rover that needs a rival? I'd like to hear about it.",
  },
];
