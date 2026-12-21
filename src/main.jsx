import { createRoot } from "react-dom/client";
import "@fontsource/bagel-fat-one/latin.css";
import "@fontsource-variable/onest";
import App from "./App.jsx";
import "./style.scss";

createRoot(document.getElementById("root")).render(<App />);
