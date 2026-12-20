import { FileText } from "lucide-react";
import type { BrandKitDoc } from "../../../config/brandKit.js";
import { GUIDE_SLOTS } from "../../../config/guideSlots.js";
import { LOOKS } from "../../editor/presets";
import { useCollectionImages } from "../../hooks/useCollectionImages";
import type { BrandKit } from "../../services/brandKitService";
import { GuideCardList, type GuideCards, hasGuideCards } from "./GuideCards";
import { PaletteFiles } from "./GuideColor";
import {
  GuideSlotView,
  HubBlock,
  hasSlot,
  SlotCaption,
  sectionHasSlots,
  useSlotRatios,
} from "./GuideHub";
import { GuideReel } from "./GuideReel";
import { GuideSectionHead } from "./GuideShell";
import { LogoDownloads } from "./LogoDownloads";

/**
 * The Imagery, In use and Downloads sections of the brand guide, as a brand
 * hub: the photography as placed examples and what to avoid; the brand at
 * work; and every file in one place.
 */

const PHOTO_SLOTS = [
  "imagery-1",
  "imagery-2",
  "imagery-3",
  "imagery-4",
] as const;

/** A 4:3 size hint for each photo; the inline style keeps its natural size. */
const PHOTO_WIDTH = 400;
const PHOTO_HEIGHT = 300;

function Photos({ urls, alts }: { alts?: string[]; urls: string[] }) {
  return (
    <div className="hub-photos">
      {urls.map((url, i) => (
        <img
          alt={alts?.[i] ?? ""}
          height={PHOTO_HEIGHT}
          key={url}
          loading="lazy"
          src={url}
          style={{ height: "auto", width: "auto" }}
          width={PHOTO_WIDTH}
        />
      ))}
    </div>
  );
}

const SENTENCE = /(?<=[.!?])\s+/;
/** A sentence that says what not to do: it starts so, or it says avoid. */
const NEGATIVE = /^(?:avoid|never|don['’]t|do not|no)\b|\bavoid\b/i;

/** The photography brief split in two: what to show, and what to avoid. */
export const splitBrief = (
  brief: string
): { avoid: string[]; show: string } => {
  const sentences = brief
    .split(SENTENCE)
    .map((s) => s.trim())
    .filter(Boolean);
  return {
    avoid: sentences.filter((s) => NEGATIVE.test(s)),
    show: sentences.filter((s) => !NEGATIVE.test(s)).join(" "),
  };
};

const PARAGRAPHS = /\n\s*\n/;

/** The brand's own artwork rules, one paragraph each. */
export const artworkParagraphs = (artwork: string): string[] =>
  artwork
    .split(PARAGRAPHS)
    .map((p) => p.trim())
    .filter(Boolean);

export function ImageryHub({ doc }: { doc: BrandKitDoc }) {
  const brief = splitBrief(doc.guidelines.imagery);
  const artwork = artworkParagraphs(doc.guidelines.artwork);
  const { images: library } = useCollectionImages(doc.libraryCollectionId);
  const look = doc.look ? LOOKS.find((l) => l.id === doc.look?.id) : null;
  return (
    <section className="guide-sec" id="imagery">
      <GuideSectionHead
        intro={brief.show || "What the brand's pictures show."}
        title="Imagery"
      />
      {hasSlot(doc, ...PHOTO_SLOTS) ? (
        <HubBlock label="Examples">
          <div className="hub-slots-4">
            {PHOTO_SLOTS.map((slot) => (
              <GuideSlotView doc={doc} key={slot} ratio="4 / 3" slot={slot} />
            ))}
          </div>
        </HubBlock>
      ) : null}
      {look ? (
        <HubBlock label="Grade">
          <p className="hub-prose">
            Photography is graded with {look.name} ({look.code}) at{" "}
            {Math.round((doc.look?.strength ?? 1) * 100)}%.
          </p>
        </HubBlock>
      ) : null}
      {doc.onBrand.length > 0 ? (
        <HubBlock label="This">
          <Photos urls={doc.onBrand} />
        </HubBlock>
      ) : null}
      {library.length > 0 ? (
        <HubBlock label="Library">
          <Photos
            alts={library.map((i) => i.alt ?? "")}
            urls={library.map((i) => i.url)}
          />
        </HubBlock>
      ) : null}
      {brief.avoid.length > 0 || doc.offBrand.length > 0 ? (
        <HubBlock label="Avoid">
          {brief.avoid.length > 0 ? (
            <ul className="hub-avoid">
              {brief.avoid.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : null}
          {doc.offBrand.length > 0 ? <Photos urls={doc.offBrand} /> : null}
        </HubBlock>
      ) : null}
      {artwork.length > 0 ? (
        <HubBlock label="Brand art">
          {artwork.map((p) => (
            <p className="hub-prose" key={p.slice(0, 40)}>
              {p}
            </p>
          ))}
        </HubBlock>
      ) : null}
    </section>
  );
}

/**
 * Business cards and stationery. The cards are the ones in the brand's
 * deliverables when it has any, else the front and back placed from a board.
 */
export function StationeryHub({
  cards,
  doc,
  kit,
}: {
  /** The deliverables' cards, with the kit to draw them in. */
  cards?: GuideCards;
  doc: BrandKitDoc;
  kit?: BrandKit;
}) {
  const realCards = Boolean(cards && kit && hasGuideCards(cards));
  if (!(realCards || sectionHasSlots(doc, "Stationery"))) {
    return null;
  }
  return (
    <section className="guide-sec" id="stationery">
      <GuideSectionHead
        intro="The brand on paper: the business card, front and back, the letterhead and the envelope."
        title="Stationery"
      />
      {realCards && cards && kit ? (
        <HubBlock label="Business cards" wide>
          <GuideCardList cards={cards} kit={kit} />
        </HubBlock>
      ) : null}
      {!realCards && hasSlot(doc, "card-front", "card-back") ? (
        <HubBlock label="Business card">
          <div className="hub-in-use__pair">
            <GuideSlotView doc={doc} ratio="7 / 4" slot="card-front" />
            <GuideSlotView doc={doc} ratio="7 / 4" slot="card-back" />
          </div>
        </HubBlock>
      ) : null}
      {hasSlot(doc, "letterhead", "envelope") ? (
        <HubBlock label="Letterhead and envelope">
          <div className="hub-stationery">
            <GuideSlotView doc={doc} ratio="210 / 297" slot="letterhead" />
            <GuideSlotView doc={doc} ratio="22 / 11" slot="envelope" />
          </div>
        </HubBlock>
      ) : null}
    </section>
  );
}

/** The In use slots, in order (config/guideSlots.ts). */
const IN_USE = GUIDE_SLOTS.filter((s) => s.section === "In use").map(
  (s) => s.id
);

export function InUseHub({ doc }: { doc: BrandKitDoc }) {
  const filled = IN_USE.flatMap((id) => {
    const slot = doc.guideSlots.find((s) => s.slot === id);
    return slot ? [slot] : [];
  });
  const ratios = useSlotRatios(filled);
  if (filled.length === 0) {
    return null;
  }
  return (
    <section className="guide-sec" id="in-use">
      <GuideSectionHead
        intro="The foundations working together: the mark, the type, the colour and the pictures, at work."
        title="In use"
      />
      <GuideReel
        items={filled.map((slot, i) => ({
          caption: <SlotCaption slot={slot} />,
          id: slot.slot,
          label: slot.caption ?? `In use ${i + 1}`,
          node: <GuideSlotView doc={doc} ratio="auto" slot={slot.slot} />,
        }))}
        label="The brand in use"
        ratios={ratios}
      />
    </section>
  );
}

export function DownloadsHub({
  brand,
  doc,
  onDesignMd,
}: {
  brand: string;
  doc: BrandKitDoc;
  /** Left out on a public guide: DESIGN.md is made for signed-in admins. */
  onDesignMd?: () => void;
}) {
  return (
    <section className="guide-sec" id="downloads">
      <GuideSectionHead
        intro={
          onDesignMd
            ? "Every logo, the palette and the brand as DESIGN.md, in one place."
            : "Every logo and the palette, in one place."
        }
        title="Downloads"
      />
      {doc.logos.length > 0 ? (
        <HubBlock label="Logos">
          <ul className="hub-list">
            {doc.logos.map((logo) => (
              <li className="hub-list__row" key={logo.url}>
                <span>{logo.label || "Logo"}</span>
                <LogoDownloads copy={false} logo={logo} />
              </li>
            ))}
          </ul>
        </HubBlock>
      ) : null}
      {doc.palette.length > 0 ? (
        <HubBlock label="Palette">
          <PaletteFiles brand={brand} doc={doc} />
        </HubBlock>
      ) : null}
      {onDesignMd ? (
        <HubBlock label="For agents">
          <ul className="hub-list">
            <li className="hub-list__row">
              <span>
                DESIGN.md: the whole brand, for coding and design agents.
              </span>
              <button className="guide-btn" onClick={onDesignMd} type="button">
                <FileText aria-hidden size={14} /> DESIGN.md
              </button>
            </li>
          </ul>
        </HubBlock>
      ) : null}
    </section>
  );
}
