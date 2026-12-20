import { useState } from "react";
import { toast } from "sonner";
import { pickDriveImages } from "../../boards/io/googleDrive";
import { Button } from "../ui/button";

/**
 * Picking images out of Google Drive.
 *
 * The button is the whole interface: Google's own picker is the browser, which
 * is what lets this ask only for the files you choose rather than for your
 * whole Drive. The files are copied here, so a board keeps working if the
 * original moves.
 */
export function DriveTab({ onAdd }: { onAdd: (files: File[]) => void }) {
  const [isPicking, setIsPicking] = useState(false);

  const pick = async () => {
    setIsPicking(true);
    try {
      const files = await pickDriveImages();
      if (files.length > 0) {
        onAdd(files);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not open Drive");
    } finally {
      setIsPicking(false);
    }
  };

  return (
    <div className="space-y-2">
      <Button
        disabled={isPicking}
        fullWidth
        onClick={() => void pick()}
        type="button"
        variant="ghost"
      >
        {isPicking ? "Waiting for Google…" : "Choose from Drive"}
      </Button>
      <p className="text-board-ink/35 text-micro-xs leading-relaxed">
        Only the files you pick are shared with this site. They are copied here,
        so a board keeps working if the original moves.
      </p>
    </div>
  );
}
