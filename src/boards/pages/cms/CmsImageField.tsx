import { ImagePlus, Library, Sparkles, X } from "lucide-react";
import { type DragEvent, useRef, useState } from "react";
import { toast } from "sonner";
import type { BrandKitDoc } from "../../../../config/brandKit.js";
import {
  cleanStudio,
  type SectionStudio,
} from "../../../../config/pageSectionStyle.js";
import { ImagePickerDialog } from "../../../components/admin/ImagePickerDialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "../../../components/ui/dialog";
import { portfolioService } from "../../../services/portfolioService";
import { StudioImagePick } from "../../studio/StudioImagePick";
import { IMAGE_TOOLS } from "../../studio/tools";

/**
 * A CMS image field: the picture, chosen from the brand's images (and the
 * photos, this board, collections and the rest of the picker), made in the
 * Studio, uploaded from a file or dropped onto it, or typed in as an
 * address. A picture made in the Studio keeps how it was made
 * (cmsModel.ts imageStudioKey), so "Edit in Studio" opens it again.
 */

/** The stored recipe, read back; none when there isn't one. */
const recipeOf = (json: string | undefined): SectionStudio | undefined => {
  if (!json) {
    return;
  }
  try {
    return cleanStudio(JSON.parse(json));
  } catch {
    // Not JSON: the picture is kept, its recipe isn't.
  }
};

const IMAGE_FILE = /^image\//;

export function CmsImageField({
  brandDoc,
  label,
  onChange,
  onStudio,
  studio: studioJson,
  value,
}: {
  brandDoc?: BrandKitDoc | null;
  label: string;
  onChange: (url: string | null) => void;
  /** How a Studio picture was made, as JSON; null once it is replaced. */
  onStudio?: (json: string | null) => void;
  studio?: string;
  value: string;
}) {
  const [picking, setPicking] = useState(false);
  const [making, setMaking] = useState(false);
  const studio = value ? recipeOf(studioJson) : undefined;
  const toolName = IMAGE_TOOLS.find((t) => t.id === studio?.tool)?.name;
  // Any other picture is no longer the one the Studio made.
  const change = (url: string | null) => {
    onChange(url);
    onStudio?.(null);
  };
  const [uploading, setUploading] = useState(false);
  const [over, setOver] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const upload = async (chosen: File | undefined) => {
    if (!chosen) {
      return;
    }
    if (!IMAGE_FILE.test(chosen.type)) {
      toast.error(`${chosen.name} isn't an image`);
      return;
    }
    setUploading(true);
    try {
      const { url } = await portfolioService.uploadImageFile(
        chosen,
        undefined,
        "site-cms/images"
      );
      change(url);
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : `Couldn't upload ${chosen.name}`
      );
    } finally {
      setUploading(false);
    }
  };
  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    void upload(e.dataTransfer.files[0]);
  };
  return (
    <div className="cms-image">
      <button
        aria-label={value ? `Replace ${label}` : `Choose ${label}`}
        className="cms-image__frame"
        data-over={over || undefined}
        onClick={() => setPicking(true)}
        onDragLeave={() => setOver(false)}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDrop={drop}
        type="button"
      >
        {value ? (
          <img alt="" height={150} src={value} width={240} />
        ) : (
          <span className="cms-image__empty">
            {uploading ? "Uploading…" : "Choose, or drop an image here"}
          </span>
        )}
      </button>
      <div className="cms-image__side">
        <div className="cms-image__actions">
          <button
            className="cms-button"
            onClick={() => setPicking(true)}
            type="button"
          >
            <Library aria-hidden size={14} />
            {value ? "Replace" : "Choose"}
          </button>
          {onStudio ? (
            <button
              className="cms-button"
              onClick={() => setMaking(true)}
              type="button"
            >
              <Sparkles aria-hidden size={14} />
              {studio
                ? `Edit in Studio (${toolName ?? studio.tool})`
                : "Make in Studio"}
            </button>
          ) : null}
          <button
            className="cms-button"
            disabled={uploading}
            onClick={() => file.current?.click()}
            type="button"
          >
            <ImagePlus aria-hidden size={14} />
            {uploading ? "Uploading…" : "Upload"}
          </button>
          {value ? (
            <button
              aria-label={`Remove ${label}`}
              className="cms-button cms-button--icon"
              onClick={() => change(null)}
              type="button"
            >
              <X aria-hidden size={14} />
            </button>
          ) : null}
        </div>
        <input
          aria-label={label}
          className="cms-item__input"
          onChange={(e) => change(e.target.value || null)}
          placeholder="https://"
          value={value}
        />
        <input
          accept="image/*"
          aria-label={`Upload ${label}`}
          className="cms-image__file"
          onChange={(e) => {
            void upload(e.target.files?.[0]);
            e.target.value = "";
          }}
          ref={file}
          tabIndex={-1}
          type="file"
        />
      </div>
      <ImagePickerDialog
        brandDoc={brandDoc}
        current={value || null}
        onClose={() => setPicking(false)}
        onPick={change}
        open={picking}
        title={`Choose ${label}`}
      />
      <Dialog onOpenChange={setMaking} open={making}>
        <DialogContent size="full">
          <DialogHeader>
            <DialogTitle>{label}: make it in the Studio</DialogTitle>
          </DialogHeader>
          {making ? (
            <StudioImagePick
              onPick={(url, recipe) => {
                onChange(url);
                onStudio?.(
                  JSON.stringify({ tool: recipe.tool, values: recipe.values })
                );
                setMaking(false);
              }}
              start={studio}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
