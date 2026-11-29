import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import type { BrandKitDoc } from "../../../config/brandKit.js";
import {
  isMotionUrl,
  type KitMotion,
  MAX_MOTION,
  MOTION_HEIGHT,
  newMotionId,
} from "../../../config/kitMotion.js";
import { Button } from "../ui/button";

/**
 * The kit's motion: links to pages that play the brand's animations. A new
 * one is added whole (a link is needed first), because the kit drops any
 * entry without a working link when it saves.
 */
export function BrandKitMotion({
  doc,
  onChange,
}: {
  doc: BrandKitDoc;
  onChange: (next: BrandKitDoc) => void;
}) {
  const [url, setUrl] = useState("");
  const [label, setLabel] = useState("");
  const canAdd = isMotionUrl(url.trim()) && doc.motion.length < MAX_MOTION;

  const set = (id: string, patch: Partial<KitMotion>) =>
    onChange({
      ...doc,
      motion: doc.motion.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    });
  const remove = (id: string) =>
    onChange({ ...doc, motion: doc.motion.filter((m) => m.id !== id) });
  const add = () => {
    if (!canAdd) {
      return;
    }
    onChange({
      ...doc,
      motion: [
        ...doc.motion,
        {
          height: MOTION_HEIGHT.default,
          id: newMotionId(),
          label: label.trim(),
          note: "",
          url: url.trim(),
        },
      ],
    });
    setUrl("");
    setLabel("");
  };

  return (
    <div className="stack stack--tight">
      <p className="brand-kit__hint">
        Animations that belong to the brand. Each one is a link to a page that
        plays it. The brand guide shows them playing.
      </p>
      {doc.motion.map((m) => (
        <div className="brand-kit__reference stack stack--snug" key={m.id}>
          <div className="row row--snug">
            <input
              aria-label="Motion name"
              className="admin-control brand-kit__reference-title"
              maxLength={80}
              onChange={(e) => set(m.id, { label: e.target.value })}
              placeholder="Name"
              value={m.label}
            />
            <input
              aria-label="Motion height in pixels"
              className="admin-control brand-kit__reference-date"
              max={MOTION_HEIGHT.max}
              min={MOTION_HEIGHT.min}
              onChange={(e) => set(m.id, { height: Number(e.target.value) })}
              title="Height in pixels"
              type="number"
              value={m.height}
            />
            <Button
              aria-label={`Remove ${m.label || "motion"}`}
              onClick={() => remove(m.id)}
              type="button"
              variant="ghost"
            >
              <Trash2 size={14} />
            </Button>
          </div>
          <input
            aria-label="Motion link"
            className="admin-control"
            onChange={(e) => set(m.id, { url: e.target.value })}
            value={m.url}
          />
          <textarea
            aria-label="Motion note"
            className="admin-control brand-kit__voice"
            maxLength={400}
            onChange={(e) => set(m.id, { note: e.target.value })}
            placeholder="What it shows, and where it is used."
            value={m.note}
          />
        </div>
      ))}
      <div className="stack stack--snug">
        <input
          aria-label="New motion link"
          className="admin-control"
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://… a page that plays it"
          value={url}
        />
        <div className="row row--snug">
          <input
            aria-label="New motion name"
            className="admin-control brand-kit__reference-title"
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Name"
            value={label}
          />
          <Button
            disabled={!canAdd}
            onClick={add}
            type="button"
            variant="ghost"
          >
            <Plus size={14} /> Add
          </Button>
        </div>
      </div>
    </div>
  );
}
