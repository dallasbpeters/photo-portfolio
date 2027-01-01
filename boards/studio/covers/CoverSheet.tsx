import { Dialog } from "@base-ui/react/dialog";
import {
  type ReactNode,
  type RefObject,
  useContext,
  useEffect,
  useRef,
} from "react";
import { CoverGround } from "./coverContexts";
import type { OnOpenChange } from "./usePopOpen";

/**
 * Settings on a phone: a sheet up from the foot of the screen, as tall as
 * what is in it. It ends where the keyboard starts, so what is being typed
 * in is never under it.
 */

/**
 * Keeps the sheet inside the part of the screen that shows. A phone's
 * keyboard covers the page without making it any shorter, so the stylesheet
 * alone can't tell.
 */
function AboveKeyboard({ sheet }: { sheet: RefObject<HTMLElement | null> }) {
  useEffect(() => {
    const seen = window.visualViewport;
    if (!seen) {
      return;
    }
    const fit = () => {
      // Zoomed in, what shows is a piece of the page, not the room there is.
      if (seen.scale > 1.01) {
        return;
      }
      sheet.current?.style.setProperty("--seen-height", `${seen.height}px`);
      sheet.current?.style.setProperty("--seen-top", `${seen.offsetTop}px`);
    };
    fit();
    seen.addEventListener("resize", fit);
    seen.addEventListener("scroll", fit);
    return () => {
      seen.removeEventListener("resize", fit);
      seen.removeEventListener("scroll", fit);
    };
  }, [sheet]);
  return null;
}

export function CoverSheet({
  children,
  onOpenChange,
  open,
  title,
}: {
  children: ReactNode;
  onOpenChange: OnOpenChange;
  open: boolean;
  title: string;
}) {
  const sheet = useRef<HTMLDivElement>(null);
  const ground = useContext(CoverGround);
  return (
    <Dialog.Root onOpenChange={onOpenChange} open={open}>
      <Dialog.Portal>
        <Dialog.Backdrop className="cover-window__behind cover-sheet__behind" />
        <Dialog.Popup
          className={`cover-sheet ${ground}`}
          initialFocus={sheet}
          ref={sheet}
        >
          <AboveKeyboard sheet={sheet} />
          <header className="cover-sheet__head">
            <Dialog.Title className="cover-sheet__title">{title}</Dialog.Title>
            <Dialog.Close
              className="studio__button studio__button--primary"
              title="Close"
            >
              Done
            </Dialog.Close>
          </header>
          <div className="cover-sheet__body">{children}</div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
