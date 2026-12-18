import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import "./index.css";
import { setupPwa } from "./pwa.ts";

const root = document.getElementById("root");
if (!root) throw new Error("Falta el elemento #root");

setupPwa();

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
