import { ImagePlus, Library, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import type { BrandKitDoc } from "../../../config/brandKit.js";
import type { ConceptImageFit } from "../../../config/conceptKinds.js";
import type { ConceptStyleProp } from "../../../config/conceptStyle.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { portfolioService } from "../../services/portfolioService";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { ConceptAvatarFields } from "./ConceptAvatarFields";
import { ConceptField, ConceptGroup, ConceptSelect } from "./ConceptControls";
import { ConceptVideoFields } from "./ConceptVideoFields";
import { ImagePickerDialog } from "./ImagePickerDialog";
import "./BrandImagesEditor.css";

const FITS: { label: string; value: ConceptImageFit }[] = [
  { label: "Fill, cropped", value: "cover" },
  { label: "Fit inside", value: "contain" },
  { label: "Stretch", value: "fill" },
];

/**
 * An image layer's picture: picked from the brand's library or the photo
 * library, uploaded, or pasted as an address; then how it fits its box and
 * what it says to a screen reader.
 */
const SCHEME = /^[a-z][a-z\d+.-]*:/i;

/** What was typed, read as a browser would: a bare address is https. */
const webAddress = (typed: string) => {
  const address = typed.trim();
  if (!address) {
    return;
  }
  return SCHEME.test(address) ? address : `https://${address}`;
};

export function ConceptImageFields({
  brandDoc,
  element,
  onChange,
}: {
  brandDoc?: BrandKitDoc | null;
  element: ReviewConceptElement;
  onChange: (patch: Partial<ReviewConceptElement>) => void;
}) {
  const [picking, setPicking] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const choose = (imageUrl: string) => {
    onChange({ imageUrl });
    setPicking(false);
  };
  const upload = async (chosen: File | undefined) => {
    if (!chosen) {
      return;
    }
    setUploading(true);
    try {
      const { url } = await portfolioService.uploadImageFile(
        chosen,
        undefined,
        "site-pages/images"
      );
      choose(url);
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : `Couldn't upload ${chosen.name}`
      );
    } finally {
      setUploading(false);
    }
  };
  return (
    <ConceptGroup name="Image">
      <div className="concept-image-fields__actions">
        <Button
          aria-expanded={picking}
          onClick={() => setPicking(true)}
          size="xs"
          type="button"
          variant="outline"
        >
          <Library size={14} />
          {element.imageUrl ? "Replace" : "Choose image"}
        </Button>
        <Button
          disabled={uploading}
          onClick={() => file.current?.click()}
          size="xs"
          type="button"
          variant="outline"
        >
          <ImagePlus size={14} />
          {uploading ? "Uploading…" : "Upload"}
        </Button>
        {element.imageUrl ? (
          <Button
            aria-label="Remove image"
            onClick={() => onChange({ imageUrl: undefined })}
            size="icon-sm"
            type="button"
            variant="ghost"
          >
            <X size={14} />
          </Button>
        ) : null}
        <input
          accept="image/*"
          className="sr-only"
          onChange={(event) => {
            void upload(event.target.files?.[0]);
            event.target.value = "";
          }}
          ref={file}
          tabIndex={-1}
          type="file"
        />
      </div>
      <ImagePickerDialog
        brandDoc={brandDoc}
        current={element.imageUrl}
        onClose={() => setPicking(false)}
        onPick={choose}
        open={picking}
      />
      <ConceptField label="Address" wide>
        <Input
          aria-label="Image address"
          onBlur={(event) => {
            onChange({ imageUrl: webAddress(event.target.value) });
            setDraft(null);
          }}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="https://…"
          size="sm"
          type="url"
          value={draft ?? element.imageUrl ?? ""}
        />
      </ConceptField>
      <ConceptField label="Fit" wide>
        <ConceptSelect
          label="Image fit"
          onChange={(value) => onChange({ imageFit: value as ConceptImageFit })}
          options={FITS}
          value={element.imageFit ?? "cover"}
        />
      </ConceptField>
      <ConceptField label="Alt text" wide>
        <Input
          aria-label="Alt text"
          maxLength={300}
          onChange={(event) => onChange({ imageAlt: event.target.value })}
          placeholder="Blank if it's decorative"
          size="sm"
          value={element.imageAlt ?? ""}
        />
      </ConceptField>
    </ConceptGroup>
  );
}

/** A layer's picture fields, by kind: an avatar's image and initials, or an
 * image layer's picture. Nothing for any other kind. */
export function ConceptMediaFields({
  brandDoc,
  canEditProp,
  element,
  onChange,
}: {
  brandDoc?: BrandKitDoc | null;
  canEditProp: (prop: ConceptStyleProp) => boolean;
  element: ReviewConceptElement;
  onChange: (patch: Partial<ReviewConceptElement>) => void;
}) {
  if (element.kind === "video" && canEditProp("videoUrl")) {
    return (
      <ConceptVideoFields
        brandDoc={brandDoc}
        element={element}
        key={element.id}
        onChange={onChange}
      />
    );
  }
  if (element.kind === "image" && canEditProp("imageUrl")) {
    return (
      <ConceptImageFields
        brandDoc={brandDoc}
        element={element}
        key={element.id}
        onChange={onChange}
      />
    );
  }
  const avatar = canEditProp("avatarUrl") || canEditProp("avatarInitials");
  return element.kind === "avatar" && avatar ? (
    <ConceptAvatarFields
      element={element}
      key={element.id}
      onChange={onChange}
      showImage={canEditProp("avatarUrl")}
      showInitials={canEditProp("avatarInitials")}
    />
  ) : null;
}
