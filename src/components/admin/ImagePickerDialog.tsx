import type { BrandKitDoc } from "../../../config/brandKit";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { BrandImagePicker } from "./BrandImagePicker";

/**
 * The image picker in a near full-screen dialog, for the builder's image
 * fields: the brand library, photos, Unsplash, fal.ai and Pinterest, with room
 * to see what each picture is. Choosing one closes it.
 */
export function ImagePickerDialog({
  brandDoc,
  current,
  onClose,
  onPick,
  open,
  title = "Choose an image",
}: {
  brandDoc?: BrandKitDoc | null;
  /** The picture in use now, marked as already chosen. */
  current?: string | null;
  onClose: () => void;
  onPick: (url: string) => void;
  open: boolean;
  title?: string;
}) {
  return (
    <Dialog
      onOpenChange={(next) => {
        if (!next) {
          onClose();
        }
      }}
      open={open}
    >
      <DialogContent size="full">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {open ? (
          <BrandImagePicker
            brandDoc={brandDoc}
            collectionId={brandDoc?.libraryCollectionId ?? null}
            full
            onAdd={(url) => {
              onPick(url);
              onClose();
            }}
            taken={new Set(current ? [current] : [])}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
