import { Dialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";

/**
 * A window nearly the size of the screen, for looking at a cover or picking
 * from many pictures. Its own rather than the admin's dialog, which opens
 * under the Studio's panel on a canvas.
 */
export function CoverWindow({
  children,
  onOpenChange,
  open,
  title,
}: {
  children: ReactNode;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  title: string;
}) {
  return (
    <Dialog.Root onOpenChange={onOpenChange} open={open}>
      <Dialog.Portal>
        <Dialog.Backdrop className="cover-window__behind" />
        <Dialog.Popup className="board-fixed covers-ground cover-window">
          <header className="cover-window__head">
            <Dialog.Title className="cover-window__title">{title}</Dialog.Title>
            <Dialog.Close
              aria-label="Close"
              className="studio__icon"
              title="Close"
            >
              <X aria-hidden size={18} />
            </Dialog.Close>
          </header>
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
