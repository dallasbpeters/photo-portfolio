import AiMagicIcon from "@hugeicons-pro/core-stroke-sharp/AiMagicIcon";
import { useEffect } from "react";
import { Button } from "../kit/Button";
import { Text } from "../kit/Text";
import { go } from "../navigation";
import { AppIcon } from "./AppIcon";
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
      <SetupSheet />
      <section aria-label="Setup assistant" className="setup__main">
        <header className="setup__head">
          <Text as="h1" variant="h4">
            <AppIcon icon={AiMagicIcon} /> Set up a project
          </Text>
          <Button onClick={() => go("/dashboard")} variant="no-border-text">
            Continue later
          </Button>
        </header>
        <SetupChat />
      </section>
    </main>
  );
}
