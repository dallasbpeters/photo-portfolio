import { useEffect } from "react";
import { toast } from "sonner";
import { saveBeforeSiteReload } from "./beforeSiteReload";

/**
 * Says so when a newer build of the site has been deployed than the one this
 * tab is running, with a button to reload. A tab left open across a deploy
 * otherwise keeps showing the old app, and new features look missing.
 *
 * Checked when the tab comes back into focus and every few minutes, by asking
 * for the home page's HTML and comparing the build id app/layout.tsx stamps
 * into it with the one this tab was built with.
 */

const EVERY_MS = 5 * 60 * 1000;
const BUILD_META =
  /<meta\b(?=[^>]*\bname="build-id")[^>]*\bcontent="([^"]+)"[^>]*>/;

/** The build a page's HTML was made by, or null when it carries none. */
export const builtVersion = (html: string): string | null =>
  BUILD_META.exec(html)?.[1] ?? null;

export const useNewVersion = () => {
  useEffect(() => {
    const running = process.env.NEXT_PUBLIC_BUILD_ID;
    // Development has no build to compare.
    if (!running) {
      return;
    }
    let told = false;
    const check = async () => {
      if (told || document.visibilityState !== "visible") {
        return;
      }
      try {
        const res = await fetch("/", { cache: "no-store" });
        const live = builtVersion(await res.text());
        if (live && live !== running) {
          told = true;
          toast("A new version of the site is out", {
            action: {
              label: "Reload",
              onClick: async () => {
                if (await saveBeforeSiteReload()) {
                  location.reload();
                } else {
                  told = false;
                  toast.error(
                    "Couldn’t save all changes. The editor is still open."
                  );
                }
              },
            },
            duration: Number.POSITIVE_INFINITY,
          });
        }
      } catch {
        // Offline or mid-deploy: the next check will catch it.
      }
    };
    const timer = setInterval(() => void check(), EVERY_MS);
    const onFocus = () => void check();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, []);
};
