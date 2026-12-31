import { useState } from "react";
import { toast } from "sonner";
import {
  COVER_SIZES,
  type CoverSize,
  coverCost,
} from "../../../config/coverScene";
import type { CoverAsk } from "../../../services/coverService";
import { useActiveBrand } from "../../brand/ActiveBrand";
import { lastValues, rememberValues } from "../presets";
import { saveBlob } from "../render";
import type { StudioValues } from "../types";
import { CoverCard } from "./CoverCard";
import { type CoverDraft, CoverForm } from "./CoverForm";
import {
  COVER_DEFAULTS,
  COVER_TOOL_ID,
  colorsIn,
  countIn,
  sizeIn,
  styleIn,
} from "./coverSettings";
import { dropCover, type MadeCover, useMadeCovers } from "./madeCovers";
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

/** The size a cover was made at, so a change to it comes out the same. */
const sizeOf = (cover: MadeCover, fallback: CoverSize): CoverSize =>
  COVER_SIZES.find((s) => s.w === cover.width && s.h === cover.height) ??
  fallback;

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

const download = async (cover: MadeCover) => {
  try {
    saveBlob(await coverBlob(cover.url), `${fileNameOf(cover)}.png`);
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
  const palette = (kit?.resolvedDoc.palette ?? []).map((p) => p.value);
  const [values, setValues] = useState<StudioValues>(() => ({
    ...COVER_DEFAULTS,
    ...lastValues(COVER_TOOL_ID),
  }));
  const [draft, setDraft] = useState<CoverDraft>({ kind: "idea", text: "" });
  const [matchUrl, setMatchUrl] = useState<string | null>(null);
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set());
  const covers = useMadeCovers();
  const { make, waiting } = useCoverMaker();
  const size = sizeIn(values);

  const onValues = (next: StudioValues) => {
    setValues(next);
    rememberValues(COVER_TOOL_ID, next);
  };

  const ask = (what: Pick<CoverAsk, "exact" | "idea">): CoverAsk => ({
    ...what,
    colors: colorsIn(values, palette),
    kitId: kit?.id ?? null,
    matchUrl: matchUrl ?? undefined,
    size: size.id,
    style: styleIn(values),
  });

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
          matchUrl={matchUrl}
          onDraft={setDraft}
          onMatch={setMatchUrl}
          onSubmit={submit}
          onValues={onValues}
          palette={palette}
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
                changeCost={coverCost(sizeOf(cover, size), 1, true)}
                cover={cover}
                keepLabel={keepLabel}
                kept={kept.has(cover.url)}
                key={cover.url}
                matching={matchUrl === cover.url}
                onAgain={() =>
                  void make(ask({ exact: true, idea: cover.scene }), {
                    from: cover,
                  })
                }
                onChange={(idea) =>
                  void make(
                    {
                      ...ask({ idea }),
                      changeUrl: cover.url,
                      size: sizeOf(cover, size).id,
                    },
                    { from: cover }
                  )
                }
                onDownload={() => void download(cover)}
                onDrop={() => dropCover(cover.url)}
                onEditScene={() =>
                  setDraft({ kind: "scene", text: cover.scene })
                }
                onKeep={() => keep(cover)}
                onMatch={() =>
                  setMatchUrl((was) => (was === cover.url ? null : cover.url))
                }
              />
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
