import { ImagePlus, Library, X } from "lucide-react";
import { type DragEvent, useRef, useState } from "react";
import { toast } from "sonner";
import type { BrandKitDoc } from "../../../../config/brandKit.js";
import { ImagePickerDialog } from "../../../components/admin/ImagePickerDialog";
import { portfolioService } from "../../../services/portfolioService";

/**
 * A CMS image field: the picture, chosen from the brand's images (and the
 * photos, this board, collections and the rest of the picker), uploaded from
 * a file or dropped onto it, or typed in as an address.
 */

const IMAGE_FILE = /^image\//;

export function CmsImageField({
  brandDoc,
  label,
  onChange,
  value,
}: {
  brandDoc?: BrandKitDoc | null;
  label: string;
  onChange: (url: string | null) => void;
  value: string;
}) {
  const [picking, setPicking] = useState(false);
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
      onChange(url);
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
              onClick={() => onChange(null)}
              type="button"
            >
              <X aria-hidden size={14} />
            </button>
          ) : null}
        </div>
        <input
          aria-label={label}
          className="cms-item__input"
          onChange={(e) => onChange(e.target.value || null)}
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
        onPick={(url) => onChange(url)}
        open={picking}
        title={`Choose ${label}`}
      />
    </div>
  );
}
