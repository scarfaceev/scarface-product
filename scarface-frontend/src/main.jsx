import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles/globals.css";

const navigationType = performance.getEntriesByType("navigation")[0]?.type;
const freshHomeVisit = window.location.pathname === "/" && !window.location.hash && navigationType !== "back_forward";

if (freshHomeVisit && "scrollRestoration" in window.history) {
  const previousScrollRestoration = window.history.scrollRestoration;
  window.history.scrollRestoration = "manual";

  const scrollHomeToTop = () => {
    const root = document.documentElement;
    const previousScrollBehavior = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    window.scrollTo(0, 0);
    root.style.scrollBehavior = previousScrollBehavior;
  };

  scrollHomeToTop();
  window.addEventListener("pageshow", () => {
    requestAnimationFrame(() => {
      scrollHomeToTop();
      window.history.scrollRestoration = previousScrollRestoration;
    });
  }, { once: true });
}

createRoot(document.getElementById("root")).render(<React.StrictMode><App /></React.StrictMode>);
