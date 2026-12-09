import "@fontsource-variable/geist";
import "./styles/tokens.css";
import "./styles/motion.css";
import "./styles/app.css";
import "./styles/stage.css";
import "./styles/overlays.css";
import "./styles/settings.css";
import "./styles/inspector.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { MotionConfig } from "motion/react";
import { App } from "./App.js";

const container = document.getElementById("root");
if (!container) {
  throw new Error("Root element #root not found");
}

createRoot(container).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <App />
    </MotionConfig>
  </StrictMode>,
);
