import { Database } from "lucide-react";
import { useContext, useId, useState } from "react";
import type { BrandKitDoc } from "../../../config/brandKit.js";
import {
  CARD_EXPAND_LIMITS,
  CARD_MEDIA_LIMITS,
  CARD_MEDIA_POSITIONS,
  CARD_RING_LIMITS,
  type CardExpand,
  type CardFill,
  type CardLook,
  type CardMedia,
  type CardRing,
  cardMediaKind,
  withCardLook,
} from "../../../config/cardLook.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import {
  ConceptField,
  ConceptGroup,
  ConceptSelect,
  NumberField,
} from "./ConceptControls";
import { CmsWords } from "./elementExtras";
import { ImagePickerDialog } from "./ImagePickerDialog";
import { NinePointPicker } from "./NinePointPicker";
import { ConceptColorField } from "./ReviewConceptBrand";
import "./CardLookFields.css";

/**
 * A card's extra look (config/cardLook.ts): a gradient fill, a gradient ring
 * that can turn, and a picture or video across its top or behind its words.
 */

const NONE = "none";
const SECOND_STOP = "#ffffff";
/** A new gradient's colors: the kit's first two, so it shows at once. */
const STARTER = ["#6366f1", "#ec4899"];
const starter = (brandDoc?: BrandKitDoc | null): string[] => {
  const kit = (brandDoc?.palette ?? []).map((p) => p.value).filter(Boolean);
  return kit.length >= 2 ? kit.slice(0, 2) : STARTER;
};

function Stops({
  brandDoc,
  colors,
  label,
  onChange,
}: {
  brandDoc?: BrandKitDoc | null;
  colors: string[];
  label: string;
  onChange: (colors: string[]) => void;
}) {
  return (
    <>
      {colors.map((color, i) => (
        <ConceptColorField
          ariaLabel={`${label} color ${i + 1}`}
          brandDoc={brandDoc}
          // biome-ignore lint/suspicious/noArrayIndexKey: a stop is its place in the list
          key={i}
          label={`Color ${i + 1}`}
          onChange={(next) =>
            onChange(colors.map((c, j) => (j === i ? next : c)))
          }
          value={color}
        />
      ))}
      <div className="card-look__actions">
        {colors.length < 4 ? (
          <Button
            onClick={() => onChange([...colors, colors.at(-1) ?? SECOND_STOP])}
            size="xs"
            type="button"
            variant="outline"
          >
            Add color
          </Button>
        ) : null}
        {colors.length > 2 ? (
          <Button
            onClick={() => onChange(colors.slice(0, -1))}
            size="xs"
            type="button"
            variant="ghost"
          >
            Remove last color
          </Button>
        ) : null}
      </div>
    </>
  );
}

function FillFields({
  brandDoc,
  fill,
  set,
}: {
  brandDoc?: BrandKitDoc | null;
  fill?: CardFill;
  set: (fill: CardFill | undefined) => void;
}) {
  return (
    <ConceptGroup compact name="Gradient fill">
      <ConceptField label="Fill">
        <ConceptSelect
          label="Card gradient"
          onChange={(kind) =>
            set(
              kind === NONE
                ? undefined
                : {
                    angle: fill?.angle ?? 135,
                    colors: fill?.colors ?? starter(brandDoc),
                    kind: kind as CardFill["kind"],
                  }
            )
          }
          options={[
            { label: "None (its color)", value: NONE },
            { label: "Linear gradient", value: "linear" },
            { label: "Radial gradient", value: "radial" },
          ]}
          value={fill?.kind ?? NONE}
        />
      </ConceptField>
      {fill ? (
        <>
          {fill.kind === "linear" ? (
            <NumberField
              label="Angle"
              max={360}
              onChange={(angle) => set({ ...fill, angle })}
              value={fill.angle}
            />
          ) : null}
          <Stops
            brandDoc={brandDoc}
            colors={fill.colors}
            label="Gradient"
            onChange={(colors) => set({ ...fill, colors })}
          />
        </>
      ) : null}
    </ConceptGroup>
  );
}

function RingFields({
  brandDoc,
  ring,
  set,
}: {
  brandDoc?: BrandKitDoc | null;
  ring?: CardRing;
  set: (ring: CardRing | undefined) => void;
}) {
  return (
    <ConceptGroup compact name="Gradient ring">
      <ConceptField label="Ring">
        <ConceptSelect
          label="Card ring"
          onChange={(show) =>
            set(
              show === NONE
                ? undefined
                : {
                    colors: ring?.colors ?? [...starter(brandDoc), "#f59e0b"],
                    show: show as CardRing["show"],
                    spin: ring?.spin ?? 4,
                    width: ring?.width ?? 2,
                  }
            )
          }
          options={[
            { label: "None", value: NONE },
            { label: "Always", value: "always" },
            { label: "On hover", value: "hover" },
          ]}
          value={ring?.show ?? NONE}
        />
      </ConceptField>
      {ring ? (
        <>
          <NumberField
            label="Width"
            max={CARD_RING_LIMITS.width[1]}
            min={CARD_RING_LIMITS.width[0]}
            onChange={(width) => set({ ...ring, width })}
            value={ring.width}
          />
          <NumberField
            label="Turn (s, 0 still)"
            max={CARD_RING_LIMITS.spin[1]}
            min={CARD_RING_LIMITS.spin[0]}
            onChange={(spin) => set({ ...ring, spin })}
            step={0.5}
            value={ring.spin}
          />
          <Stops
            brandDoc={brandDoc}
            colors={ring.colors}
            label="Ring"
            onChange={(colors) => set({ ...ring, colors })}
          />
        </>
      ) : null}
    </ConceptGroup>
  );
}

function MediaFields({
  brandDoc,
  media,
  set,
}: {
  brandDoc?: BrandKitDoc | null;
  media?: CardMedia;
  set: (media: CardMedia | undefined) => void;
}) {
  const [picking, setPicking] = useState(false);
  const pick = (url: string) =>
    set({
      dim: media?.dim ?? 35,
      fit: media?.fit ?? "cover",
      height: media?.height ?? 180,
      kind: cardMediaKind(url),
      placement: media?.placement ?? "top",
      position: media?.position ?? "center",
      url,
    });
  return (
    <ConceptGroup compact name="Media">
      <div className="card-look__actions">
        <Button
          onClick={() => setPicking(true)}
          size="xs"
          type="button"
          variant="outline"
        >
          {media ? "Change picture" : "Add picture or video"}
        </Button>
        {media ? (
          <Button
            onClick={() => set(undefined)}
            size="xs"
            type="button"
            variant="ghost"
          >
            Remove
          </Button>
        ) : null}
      </div>
      {media ? (
        <>
          <ConceptField label="Place">
            <ConceptSelect
              label="Media place"
              onChange={(placement) =>
                set({
                  ...media,
                  placement: placement as CardMedia["placement"],
                })
              }
              options={[
                { label: "Across the top", value: "top" },
                { label: "Behind the words", value: "background" },
              ]}
              value={media.placement}
            />
          </ConceptField>
          {media.placement === "top" ? (
            <NumberField
              label="Height"
              max={CARD_MEDIA_LIMITS.height[1]}
              min={CARD_MEDIA_LIMITS.height[0]}
              onChange={(height) => set({ ...media, height })}
              value={media.height}
            />
          ) : (
            <NumberField
              label="Darken %"
              max={CARD_MEDIA_LIMITS.dim[1]}
              min={CARD_MEDIA_LIMITS.dim[0]}
              onChange={(dim) => set({ ...media, dim })}
              value={media.dim}
            />
          )}
          <ConceptField label="Fit">
            <ConceptSelect
              label="Media fit"
              onChange={(fit) =>
                set({ ...media, fit: fit as CardMedia["fit"] })
              }
              options={[
                { label: "Fill", value: "cover" },
                { label: "Whole picture", value: "contain" },
              ]}
              value={media.fit}
            />
          </ConceptField>
          <NinePointPicker
            label="Picture position"
            onChange={(position) => set({ ...media, position })}
            points={CARD_MEDIA_POSITIONS}
            value={media.position}
          />
        </>
      ) : null}
      <ImagePickerDialog
        brandDoc={brandDoc}
        current={media?.url}
        onClose={() => setPicking(false)}
        onPick={pick}
        open={picking}
        title="Choose the card's picture"
      />
    </ConceptGroup>
  );
}

const CORNERS: { label: string; value: CardExpand["corner"] }[] = [
  { label: "Top right", value: "top-right" },
  { label: "Top left", value: "top-left" },
  { label: "Bottom right", value: "bottom-right" },
  { label: "Bottom left", value: "bottom-left" },
];

/** The corner circle that fills the card under the pointer. */
function ExpandFields({
  brandDoc,
  elementId,
  expand,
  set,
}: {
  brandDoc?: BrandKitDoc | null;
  elementId: string;
  expand?: CardExpand;
  set: (expand: CardExpand | undefined) => void;
}) {
  const id = useId();
  // On or off from a CMS Toggle field, item by item (cmsCardSettings.ts):
  // then the switch is the item's, and here the circle is only designed.
  const fromCms = useContext(CmsWords)?.(elementId)?.expand;
  const made = (corner: CardExpand["corner"]): CardExpand => ({
    color: expand?.color ?? starter(brandDoc)[0] ?? "#c7f19d",
    corner,
    icon: expand?.icon ?? "#111111",
    ...(expand?.ink ? { ink: expand.ink } : {}),
    size: expand?.size ?? 52,
  });
  return (
    <ConceptGroup compact name="Corner circle">
      {fromCms ? (
        <p className="stage-cms__value">
          <Database aria-hidden size={13} />
          <span>On or off from the CMS · {fromCms}</span>
        </p>
      ) : (
        <label className="review-concepts__check" htmlFor={id}>
          <Checkbox
            checked={Boolean(expand)}
            id={id}
            onChange={(event) =>
              set(event.target.checked ? made("top-right") : undefined)
            }
          />
          Corner circle
        </label>
      )}
      {expand || fromCms ? (
        <ConceptField label="Corner">
          <ConceptSelect
            label="Card corner circle"
            onChange={(corner) => set(made(corner as CardExpand["corner"]))}
            options={CORNERS}
            value={expand?.corner ?? "top-right"}
          />
        </ConceptField>
      ) : null}
      {expand ? (
        <>
          <ConceptColorField
            ariaLabel="Corner circle color"
            brandDoc={brandDoc}
            label="Fill"
            onChange={(color) => set({ ...expand, color })}
            value={expand.color}
          />
          <ConceptColorField
            ariaLabel="Corner circle arrow color"
            brandDoc={brandDoc}
            label="Arrow"
            onChange={(icon) => set({ ...expand, icon })}
            value={expand.icon}
          />
          <ConceptColorField
            allowNone
            ariaLabel="Words color when filled"
            brandDoc={brandDoc}
            label="Words when filled"
            onChange={(ink) =>
              set(
                ink && ink !== "transparent"
                  ? { ...expand, ink }
                  : { ...expand, ink: undefined }
              )
            }
            value={expand.ink ?? "transparent"}
          />
          <NumberField
            label="Size"
            max={CARD_EXPAND_LIMITS.size[1]}
            min={CARD_EXPAND_LIMITS.size[0]}
            onChange={(size) => set({ ...expand, size })}
            value={expand.size}
          />
        </>
      ) : null}
    </ConceptGroup>
  );
}

export function CardLookFields({
  brandDoc,
  element,
  onChange,
}: {
  brandDoc?: BrandKitDoc | null;
  element: ReviewConceptElement;
  onChange: (patch: Partial<ReviewConceptElement>) => void;
}) {
  const look = element.cardLook;
  const set =
    <K extends keyof CardLook>(key: K) =>
    (value: CardLook[K] | undefined) =>
      onChange({ cardLook: withCardLook(look, key, value) });
  return (
    <>
      <MediaFields brandDoc={brandDoc} media={look?.media} set={set("media")} />
      <FillFields brandDoc={brandDoc} fill={look?.fill} set={set("fill")} />
      <RingFields brandDoc={brandDoc} ring={look?.ring} set={set("ring")} />
      <ExpandFields
        brandDoc={brandDoc}
        elementId={element.id}
        expand={look?.expand}
        set={set("expand")}
      />
    </>
  );
}
