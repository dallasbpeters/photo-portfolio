import { ImageIcon, X } from "lucide-react";
import { useState } from "react";
import type { BrandKitDoc } from "../../../../config/brandKit.js";
import type { PostShot } from "../../../../config/postShots.js";
import type { BoardItem } from "../../../types";
import { ImagePickerDialog } from "../../admin/ImagePickerDialog";
import { Button } from "../../ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/select";

/**
 * What a shot starts from: a frame on the post's board, or a brand kit
 * image (its images, library, logos), picked in the kit's own picker. The
 * frame's words still go over the clip either way.
 */
export function ShotStart({
  brandDoc,
  frames,
  onChange,
  shot,
}: {
  brandDoc: BrandKitDoc | null;
  frames: BoardItem[];
  onChange: (next: Partial<PostShot>) => void;
  shot: PostShot;
}) {
  const [picking, setPicking] = useState(false);
  const frameItems = frames.map((f) => ({
    label: f.body?.trim() || "Untitled frame",
    value: f.id,
  }));
  return (
    <div className="social-row__field">
      <span className="social-row__label">Starts from</span>
      {shot.imageUrl ? (
        <div className="post-shot__start">
          <img
            alt="Brand kit pick for this shot"
            className="post-shot__thumb"
            height={48}
            src={shot.imageUrl}
            width={48}
          />
          <Button
            onClick={() => onChange({ imageUrl: undefined })}
            size="sm"
            variant="ghost"
          >
            <X aria-hidden size={14} /> Use the frame
          </Button>
        </div>
      ) : (
        <Select
          items={frameItems}
          onValueChange={(id) => id && onChange({ frameId: id })}
          value={shot.frameId}
        >
          <SelectTrigger aria-label="Starts from" tone="board">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {frameItems.map((f) => (
              <SelectItem key={f.value} value={f.value}>
                {f.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      <div>
        <Button onClick={() => setPicking(true)} size="sm" variant="outline">
          <ImageIcon aria-hidden size={14} />
          {shot.imageUrl ? "Another brand image" : "Use a brand image"}
        </Button>
      </div>
      <ImagePickerDialog
        brandDoc={brandDoc}
        current={shot.imageUrl ?? null}
        onClose={() => setPicking(false)}
        onPick={(url) => {
          setPicking(false);
          onChange({ imageUrl: url });
        }}
        open={picking}
        title="Start the shot from a brand image"
      />
    </div>
  );
}
