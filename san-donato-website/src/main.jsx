import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import "./index.css";

// Dove la pagina rimbalza a fine corsa: vedi "con-rimbalzo" in index.css
if (/Mac|iPhone|iPad/.test(navigator.platform)) {
  document.documentElement.classList.add("con-rimbalzo");
}

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);
