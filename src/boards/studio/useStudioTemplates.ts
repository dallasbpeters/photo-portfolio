import { useEffect, useState } from "react";
import { componentsApi } from "../creative/components/componentsApi";
import { setTemplates } from "./layouts/templates";

/**
 * The active brand's templates (frames saved with Save to Studio), loaded
 * into My Templates whenever the brand changes, or a template is saved.
 * Returns a count that changes as they land, so the panel redraws.
 */

const SAVED = "studio:templates-saved";

/** Tells an open Studio a template was just saved, to list it. */
export const templatesChanged = () => window.dispatchEvent(new Event(SAVED));

export const useStudioTemplates = (kitId: string | null | undefined) => {
  const [loaded, setLoaded] = useState(0);
  const [asked, setAsked] = useState(0);
  useEffect(() => {
    const again = () => setAsked((n) => n + 1);
    window.addEventListener(SAVED, again);
    return () => window.removeEventListener(SAVED, again);
  }, []);
  // `asked` reloads them after a save, though nothing here reads it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: asked is the reload signal
  useEffect(() => {
    if (!kitId) {
      setTemplates([]);
      setLoaded((n) => n + 1);
      return;
    }
    let live = true;
    componentsApi
      .list(kitId)
      .then((list) => {
        if (live) {
          setTemplates(list);
          setLoaded((n) => n + 1);
        }
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [kitId, asked]);
  return loaded;
};
