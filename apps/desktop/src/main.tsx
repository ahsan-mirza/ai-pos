import { applyDocumentLocale, readLocale } from "@ai-pos/ui";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RegisterLayoutProvider } from "./components/RegisterLayout";
import { ScreenModeProvider } from "./components/shell/ScreenToggle";
import { loadTerminal } from "./config/terminal";
import { initPrimaryColor } from "./lib/theme";
import "./index.css";

applyDocumentLocale(readLocale());
initPrimaryColor();

const root = document.getElementById("root");
if (root === null) {
  throw new Error("Root element is missing.");
}

// The activated store must be known before the app's modules compute their store identity.
void loadTerminal()
  .catch(() => null)
  .then(() => import("./App"))
  .then(({ App }) => {
    createRoot(root).render(
      <StrictMode>
        <RegisterLayoutProvider>
          <ScreenModeProvider>
            <App />
          </ScreenModeProvider>
        </RegisterLayoutProvider>
      </StrictMode>,
    );
  });
