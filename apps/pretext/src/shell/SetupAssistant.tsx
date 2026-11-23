import { useEffect } from "react";
import { Button } from "../kit/Button";
import { Panel } from "../kit/Panel";
import { go } from "../navigation";
import { SetupChat } from "./setup/SetupChat";
import { SetupSheet } from "./setup/SetupSheet";
import { useSetup } from "./setup/setupStore";
import "./setup/Setup.css";

/**
 * The setup assistant at full size (#/setup): the conversation and the
 * project it builds side by side. The same conversation is in the dock on
 * every other page (SetupDock), so it can be left here and continued there.
 */
export function SetupAssistant() {
  const { begin } = useSetup();

  // Arriving here starts a setup, or carries on with the one under way.
  // biome-ignore lint/correctness/useExhaustiveDependencies: once, on arrival
  useEffect(() => begin(), []);

  return (
    <main className="setup">
      <Panel
        className="setup__panel"
        collapsible={false}
        headerAction={
          <Button onClick={() => go("/dashboard")} variant="no-border-text">
            Continue later
          </Button>
        }
        title="Set up a project"
        variant="workspace"
      >
        <SetupChat />
      </Panel>
      <SetupSheet />
    </main>
  );
}
