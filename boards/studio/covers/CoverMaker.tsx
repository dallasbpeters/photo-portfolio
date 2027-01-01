import { useState } from "react";
import { toast } from "sonner";
import {
  type CoverReference,
  coverCost,
  coverModel,
  MAX_COVER_REFERENCES,
  referencesFor,
} from "../../../config/coverModels";
import { COVER_SIZES, type CoverSize } from "../../../config/coverScene";
import type { CoverAsk } from "../../../services/coverService";
import { useActiveBrand } from "../../brand/ActiveBrand";
import { lastValues, rememberValues } from "../presets";
import { saveBlob, svgToPngBlob } from "../render";
import type { StudioValues } from "../types";
import { CoverCard } from "./CoverCard";
import { type CoverDraft, CoverForm } from "./CoverForm";
import {
  brandColorsIn,
  COVER_DEFAULTS,
  COVER_TOOL_ID,
  colorsIn,
  countIn,
  modelIn,
  sizeIn,
  styleIn,
} from "./coverSettings";
import {
  dropCover,
  isSvgCover,
  type MadeCover,
  useMadeCovers,
} from "./madeCovers";
import { useCoverMaker } from "./useCoverMaker";
import "./CoverMaker.css";

/**
 * Story covers: an idea in, a few pictures out, in one style and the brand's
 * colors. The same maker on the admin's Covers page and in the Studio; only
 * where a kept cover goes differs.
 */

const FILE_NAME = /[^a-z0-9]+/g;

/** "checking-a-source", for the downloaded file. */
const fileNameOf = (cover: MadeCover): string =>
  cover.asked
    .toLowerCase()
    .replace(FILE_NAME, "-")
    .split("-")
    .filter(Boolean)
    .slice(0, 6)
    .join("-") || "cover";

/** The size nearest a cover's shape, so a change to it comes out the same. */
const sizeOf = (cover: MadeCover): CoverSize => {
  const shape = cover.width / cover.height;
  const off = (s: CoverSize) => Math.abs(s.w / s.h - shape);
  return COVER_SIZES.reduce((best, s) => (off(s) < off(best) ? s : best));
};

/** The scenes already drawn for an idea, so another try is a new picture. */
const scenesFor = (covers: readonly MadeCover[], idea: string): string[] => [
  ...new Set(
    covers.filter((c) => c.asked === idea && c.scene).map((c) => c.scene)
  ),
];

export const coverBlob = async (url: string): Promise<Blob> => {
  const res = await fetch(url, { mode: "cors" });
  if (!res.ok) {
    throw new Error("That cover couldn't be loaded");
  }
  return await res.blob();
};

/** The cover's own file, or an SVG drawn as a PNG for where SVG won't do. */
const download = async (cover: MadeCover, asPng = false) => {
  try {
    const blob = await coverBlob(cover.url);
    const name = fileNameOf(cover);
    if (asPng) {
      saveBlob(
        await svgToPngBlob(await blob.text(), cover.width, cover.height),
        `${name}.png`
      );
      return;
    }
    saveBlob(blob, `${name}.${isSvgCover(cover) ? "svg" : "png"}`);
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "Couldn't download it");
  }
};

export function CoverMaker({
  keepLabel,
  onKeep,
}: {
  /** "Save to library", "Add to board". */
  keepLabel: string;
  /** Puts a cover where it's kept, and says so. Throws when it couldn't. */
  onKeep: (cover: MadeCover) => Promise<void> | void;
}) {
  const kit = useActiveBrand()?.kit ?? null;
  const palette = kit?.resolvedDoc.palette ?? [];
  const [values, setValues] = useState<StudioValues>(() => ({
    ...COVER_DEFAULTS,
    ...lastValues(COVER_TOOL_ID),
  }));
  const [draft, setDraft] = useState<CoverDraft>({ kind: "idea", text: "" });
  const [references, setReferences] = useState<CoverReference[]>([]);
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set());
  const covers = useMadeCovers();
  const { make, waiting } = useCoverMaker();
  const size = sizeIn(values);
  const model = modelIn(values);

  const onValues = (next: StudioValues) => {
    setValues(next);
    rememberValues(COVER_TOOL_ID, next);
  };

  const ask = (what: Pick<CoverAsk, "exact" | "idea">): CoverAsk => {
    const brandColors = brandColorsIn(values, palette);
    return {
      ...what,
      brandColors,
      colors: colorsIn(values, brandColors),
      kitId: kit?.id ?? null,
      model: model.id,
      references: referencesFor(model, references),
      size: size.id,
      style: styleIn(values),
    };
  };

  /**
   * A change to one cover, by the model that drew it. One that can't be sent
   * a picture draws the scene again with the change in its words.
   */
  const change = (cover: MadeCover, words: string) => {
    const drewIt = coverModel(cover.model);
    const again = {
      ...ask({ idea: words }),
      model: drewIt.id,
      references: [],
      size: sizeOf(cover).id,
      style: styleIn({ ...values, model: drewIt.id }),
    };
    void make(
      drewIt.references === "any"
        ? { ...again, changeUrl: cover.url }
        : {
            ...again,
            exact: true,
            idea: `${cover.scene || cover.asked}\n\nDrawn with this change: ${words}`,
          },
      { from: cover }
    );
  };

  const isReference = (cover: MadeCover): boolean =>
    references.some((r) => r.url === cover.url);

  const toggleReference = (cover: MadeCover) => {
    if (isReference(cover)) {
      setReferences(references.filter((r) => r.url !== cover.url));
    } else if (references.length >= MAX_COVER_REFERENCES) {
      toast.error(`A cover takes up to ${MAX_COVER_REFERENCES} references`);
    } else {
      setReferences([...references, { url: cover.url, use: "style" }]);
    }
  };

  const submit = () => {
    const idea = draft.text.trim();
    if (!idea || waiting > 0) {
      return;
    }
    const exact = draft.kind === "scene";
    void make(
      {
        ...ask({ exact, idea }),
        avoid: exact ? [] : scenesFor(covers, idea),
      },
      { count: countIn(values) }
    );
  };

  const keep = async (cover: MadeCover) => {
    try {
      await onKeep(cover);
      setKept((was) => new Set([...was, cover.url]));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save it");
    }
  };

  return (
    <div className="cover-maker-frame">
      <div className="cover-maker">
        <CoverForm
          draft={draft}
          onDraft={setDraft}
          onReferences={setReferences}
          onSubmit={submit}
          onValues={onValues}
          palette={palette}
          references={references}
          values={values}
          waiting={waiting}
        />
        <section aria-label="Covers made" className="cover-maker__made">
          <p aria-live="polite" className="cover-maker__status">
            {waiting > 0 ? `Drawing ${waiting}…` : ""}
          </p>
          {covers.length === 0 && waiting === 0 ? (
            <p className="cover-maker__empty">
              Covers you make show up here. The last 24 stay in this browser,
              saved or not, until you take them off.
            </p>
          ) : null}
          <ul className="cover-maker__list">
            {Array.from({ length: waiting }, (_, i) => (
              <li
                aria-hidden
                className="cover-maker__waiting"
                // biome-ignore lint/suspicious/noArrayIndexKey: identical empty tiles, told apart only by place
                key={i}
                style={{ aspectRatio: `${size.w} / ${size.h}` }}
              />
            ))}
            {covers.map((cover) => (
              <CoverCard
                busy={waiting > 0}
                changeCost={coverCost(
                  coverModel(cover.model),
                  sizeOf(cover),
                  1,
                  1
                )}
                cover={cover}
                keepLabel={keepLabel}
                kept={kept.has(cover.url)}
                key={cover.url}
                matching={isReference(cover)}
                onAgain={() =>
                  void make(ask({ exact: true, idea: cover.scene }), {
                    from: cover,
                  })
                }
                onChange={(words) => change(cover, words)}
                onDownload={() => void download(cover)}
                onDownloadPng={
                  isSvgCover(cover)
                    ? () => void download(cover, true)
                    : undefined
                }
                onDrop={() => dropCover(cover.url)}
                onEditScene={() =>
                  setDraft({ kind: "scene", text: cover.scene })
                }
                onKeep={() => keep(cover)}
                onMatch={() => toggleReference(cover)}
              />
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
