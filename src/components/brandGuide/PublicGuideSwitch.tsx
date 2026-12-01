import { Globe, Lock } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { brandGuidePath } from "../../../config/kitSlug";
import { type BrandKit, brandKitsApi } from "../../services/brandKitService";

/**
 * The admin's switch for a guide anyone can read at /brand/<slug>, no sign-in.
 * It's the kit's own setting (doc.publicGuide), saved as a new version so
 * the history shows when a guide was opened up or closed again.
 */
export function PublicGuideSwitch({
  kit,
  onSaved,
  slug,
}: {
  kit: BrandKit;
  onSaved: () => Promise<unknown>;
  slug: string;
}) {
  const on = kit.doc.publicGuide === true;
  const [saving, setSaving] = useState(false);
  const url = `${window.location.origin}${brandGuidePath(slug)}`;

  const toggle = async () => {
    setSaving(true);
    try {
      await brandKitsApi.save(kit.id, { ...kit.doc, publicGuide: !on });
      await onSaved();
      if (on) {
        toast.success("The guide is private again. Only you can open it.");
        return;
      }
      await navigator.clipboard.writeText(url).catch(() => undefined);
      toast.success(`Anyone with the link can view it: ${url} (copied)`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't change sharing");
    } finally {
      setSaving(false);
    }
  };

  return (
    <button
      aria-pressed={on}
      className={on ? "guide-btn guide-btn--fill" : "guide-btn"}
      disabled={saving}
      onClick={() => void toggle()}
      title={
        on
          ? "Anyone with the link can view this guide, read-only. Click to make it private."
          : "Only you can open this guide. Click to let anyone with the link view it, read-only."
      }
      type="button"
    >
      {on ? <Globe aria-hidden size={14} /> : <Lock aria-hidden size={14} />}
      {on ? "Public" : "Private"}
    </button>
  );
}
