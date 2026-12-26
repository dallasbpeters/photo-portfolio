import { HugeiconsIcon } from "@hugeicons/react";
import Delete02Icon from "@hugeicons-pro/core-stroke-standard/Delete02Icon";
import Link04Icon from "@hugeicons-pro/core-stroke-standard/Link04Icon";
import { GripVertical } from "lucide-react";
import { toast } from "sonner";
import type { LogoEntry } from "../../config/brandKit";
import type { Ground } from "../../config/logoSet";
import { Button } from "../ui/button";
import { Card, CardContent, CardFooter } from "../ui/card";
import { Input } from "../ui/input";
import { ChooseGround } from "./BrandKitChosenLogo";
import "./BrandKitLogoCard.css";

/**
 * One logo of the kit, as a card: the picture, its name and the two sizes
 * the guide measures it against, and a footer with everything done to it.
 * The footer's left side picks where the brand uses it (light or dark
 * ground); its right side copies, edits, proofs or removes this logo.
 */
interface LogoCardProps {
  idBase: string;
  index: number;
  logo: LogoEntry;
  /** Absent for a logo that can't be edited as an SVG file. */
  onEdit?: () => void;
  onMove: (from: number, to: number) => void;
  /** Absent before the kit is first saved. */
  onProof?: () => void;
  onRemove: () => void;
  onToggle: (ground: Ground) => void;
  onUpdate: (patch: Partial<LogoEntry>) => void;
}

const copyLink = async (url: string) => {
  try {
    await navigator.clipboard.writeText(url);
    toast.success("Logo link copied");
  } catch {
    toast.error("Couldn't copy the link");
  }
};

export function LogoCard({
  idBase,
  index,
  logo,
  onEdit,
  onMove,
  onProof,
  onRemove,
  onToggle,
  onUpdate,
}: LogoCardProps) {
  const name = logo.label || "logo";
  return (
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: the card is a drop target; the handle inside it is the keyboard route
    <li
      className="logo-card"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        onMove(Number(e.dataTransfer.getData("text/x-logo-index")), index);
      }}
    >
      <Card flush>
        <CardContent className="logo-card__body">
          <div className="logo-card__head">
            <button
              aria-label={`Move ${name}: drag, or use the arrow keys`}
              className="brand-kit__handle"
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData("text/x-logo-index", String(index));
                e.dataTransfer.effectAllowed = "move";
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                  e.preventDefault();
                  onMove(index, index + (e.key === "ArrowUp" ? -1 : 1));
                }
              }}
              title="Drag to reorder"
              type="button"
            >
              <GripVertical aria-hidden size={14} />
            </button>
            <Input
              aria-label="Logo label"
              onChange={(e) => onUpdate({ label: e.target.value })}
              placeholder="Primary mark"
              value={logo.label}
            />
          </div>
          <img
            alt={logo.label}
            className="brand-kit__logo-image logo-card__image"
            height={160}
            src={logo.url}
            width={320}
          />
          {/* The two numbers the guide, the logo stamp and the brand check
              measure the mark against. */}
          <div className="logo-card__sizes">
            <label htmlFor={`${idBase}-clear-${index}`}>
              <span>Clear space (% of width)</span>
              <Input
                id={`${idBase}-clear-${index}`}
                max={400}
                min={0}
                onChange={(e) =>
                  onUpdate({
                    clearSpace: Math.max(0, Number(e.target.value) || 0) / 100,
                  })
                }
                size="sm"
                step={5}
                type="number"
                value={Math.round(logo.clearSpace * 100)}
              />
            </label>
            <label htmlFor={`${idBase}-min-${index}`}>
              <span>Min width (px)</span>
              <Input
                id={`${idBase}-min-${index}`}
                min={0}
                onChange={(e) =>
                  onUpdate({
                    minWidth: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                size="sm"
                type="number"
                value={logo.minWidth}
              />
            </label>
          </div>
        </CardContent>
        <CardFooter className="logo-card__footer">
          {/* biome-ignore lint/a11y/useSemanticElements: a short label for two toggle buttons; a fieldset's border and legend would fight the footer */}
          <div
            aria-label="Brand logo on"
            className="logo-card__use"
            role="group"
          >
            <span className="logo-card__use-label">Brand logo on</span>
            <ChooseGround logo={logo} onToggle={onToggle} />
          </div>
          <div className="logo-card__actions">
            <Button
              aria-label={`Copy the link to ${name}`}
              onClick={() => void copyLink(logo.url)}
              size="sm"
              title="Copy this logo's file address"
              type="button"
              variant="ghost"
            >
              <HugeiconsIcon icon={Link04Icon} size={14} />
              Copy link
            </Button>
            {/* Opens the mark in the SVG editor; saving replaces this file. */}
            {onEdit ? (
              <Button
                aria-label={`Edit ${name}`}
                onClick={onEdit}
                size="sm"
                title="Edit this logo; every place that uses it changes"
                type="button"
                variant="ghost"
              >
                Edit
              </Button>
            ) : null}
            {onProof ? (
              <Button
                aria-label={`Proof ${name}`}
                onClick={onProof}
                size="sm"
                title="Draw a proof sheet on a new board"
                type="button"
                variant="ghost"
              >
                Proof
              </Button>
            ) : null}
            <Button
              aria-label={`Remove ${name}`}
              onClick={onRemove}
              size="icon-sm"
              title="Remove this logo"
              tone="danger"
              type="button"
              variant="ghost"
            >
              <HugeiconsIcon icon={Delete02Icon} size={14} />
            </Button>
          </div>
        </CardFooter>
      </Card>
    </li>
  );
}
