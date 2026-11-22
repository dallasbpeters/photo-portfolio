import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ToastProvider } from "./kit/Toast";
import { TooltipProvider } from "./kit/Tooltip";
import { Workspace } from "./Workspace";
import "./workspace.css";
import "./shell/AppShell.css";
import { Agentation } from "agentation";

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
