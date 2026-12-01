import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ToastProvider } from "./kit/Toast";
import { TooltipProvider } from "./kit/Tooltip";
import { Workspace } from "./Workspace";
import "./workspace.css";
import "./contrast.css";
import "./shell/AppShell.css";
import "./shell/theme-dark.css";
import { Agentation } from "agentation";
import { applyTheme } from "./shell/theme";
import "./posthog";

applyTheme();

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <TooltipProvider>
        <ToastProvider>
          <Workspace />
          {process.env.NODE_ENV === "development" && <Agentation />}
        </ToastProvider>
      </TooltipProvider>
    </StrictMode>
  );
}
