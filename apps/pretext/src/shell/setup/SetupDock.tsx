import AiMagicIcon from "@hugeicons-pro/core-stroke-sharp/AiMagicIcon";
import Expand01Icon from "@hugeicons-pro/core-stroke-sharp/ArrowExpand01Icon";
import Cancel01Icon from "@hugeicons-pro/core-stroke-sharp/Cancel01Icon";
import { Button } from "../../kit/Button";
import { go, useRoute } from "../../navigation";
import { AppIcon } from "../AppIcon";
import { SetupChat } from "./SetupChat";
import { SetupSheet } from "./SetupSheet";
import { answered, STEPS } from "./setupScript";
import { useSetup } from "./setupStore";
import "./Setup.css";

/**
 * The setup, wherever you are: a launcher at the page's corner while a setup
 * is under way, opening the same conversation as a panel beside the page.
 * Where it stands is saved as it goes (setupStore), so it picks up at the
 * same question on any page, or after a reload.
 */
export function SetupDock() {
  const { answers, open, setOpen, started } = useSetup();
  // The setup page shows the conversation itself.
  const onSetupPage = useRoute().startsWith("/setup");
  if (!started || onSetupPage) {
    return null;
  }
  const count = STEPS.filter((s) => answered(answers, s)).length;
  if (!open) {
    return (
      <button
        className="setup-dock__launcher"
        onClick={() => setOpen(true)}
        type="button"
      >
        <AppIcon icon={AiMagicIcon} />
        Continue setup
        <span className="setup__count">
          {count} of {STEPS.length}
        </span>
      </button>
    );
  }
  return (
    <aside aria-label="Setup assistant" className="setup-dock">
      <header className="setup-dock__head">
        <span className="setup-dock__title">
          <AppIcon icon={AiMagicIcon} /> Set up a project
        </span>
        <Button
          aria-label="Open the full view"
          leadingIcon={<AppIcon icon={Expand01Icon} />}
          onClick={() => {
            setOpen(false);
            go("/setup");
          }}
          variant="no-border-text"
        />
        <Button
          aria-label="Close; continue later"
          leadingIcon={<AppIcon icon={Cancel01Icon} />}
          onClick={() => setOpen(false)}
          variant="no-border-text"
        />
      </header>
      <SetupChat />
      <SetupSheet compact />
    </aside>
  );
}
