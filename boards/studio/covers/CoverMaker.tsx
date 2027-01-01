import { useRef, useState } from "react";
import { toast } from "sonner";
import { CoverGround } from "./BarChip";
import { CoverBar } from "./CoverBar";
import { CoverCard, type Keeping } from "./CoverCard";
import { CoverDetails } from "./CoverDetails";
import type { MadeCover } from "./madeCovers";
import { type CoverStudio, useCoverStudio } from "./useCoverStudio";
import "./CoverMaker.css";

/**
 * Story covers: an idea in, a few pictures out, in one style and the brand's
 * colors. The covers have the page; what makes them is one bar at its foot.
 * The same maker on the admin's Covers page and in the Studio; only where a
 * kept cover goes differs.
 */

const IDEAS = [
  "Checking a source before you trust it",
  "Two teams handing work over",
  "A small change with a big effect",
];

/** Before the first cover: a few ideas to start from, each one press. */
function Start({ studio }: { studio: CoverStudio }) {
  if (studio.kind === "pattern") {
    return (
      <div className="cover-start">
        <p className="cover-start__title">Pick a look, then make a few</p>
        <p>Patterns are free, so make as many as it takes.</p>
      </div>
    );
  }
  return (
    <div className="cover-start">
      <p className="cover-start__title">What is the story about?</p>
      <p>Say it in a few words below, or start from one of these.</p>
      <ul className="cover-start__ideas">
        {IDEAS.map((idea) => (
          <li key={idea}>
            <button
              className="studio__button"
              onClick={() => {
                studio.onText(idea);
                studio.setKind("idea");
              }}
              type="button"
            >
              {idea}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CoverMaker({
  ground = "",
  keepLabel,
  onKeep,
  patterns = false,
}: {
  /** The class that sets the maker's colors, for the popups it opens. */
  ground?: string;
  /** "Save to library", "Add to board". */
  keepLabel: string;
  /** Puts a cover where it's kept, and says so. Throws when it couldn't. */
  onKeep: (cover: MadeCover) => Promise<void> | void;
  /** Patterns too. The Studio has them as a tool of their own. */
  patterns?: boolean;
}) {
  const studio = useCoverStudio(patterns);
  const { covers, size, waiting } = studio;
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set());
  const [openUrl, setOpenUrl] = useState<string | null>(null);
  const top = useRef<HTMLDivElement>(null);

  /** Back up to where new covers land, for someone further down the page. */
  const toNewest = () => {
    if ((top.current?.getBoundingClientRect().top ?? 0) < 0) {
      top.current?.scrollIntoView({ block: "start" });
    }
  };

  const keeping: Keeping = {
    keep: async (cover) => {
      try {
        await onKeep(cover);
        setKept((was) => new Set([...was, cover.url]));
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Couldn't save it");
      }
    },
    kept,
    label: keepLabel,
  };

  return (
    <CoverGround.Provider value={ground}>
      <div className="cover-maker-frame" ref={top}>
        <div className="cover-maker">
          <section aria-label="Covers made" className="cover-maker__made">
            {covers.length === 0 && waiting === 0 ? (
              <Start studio={studio} />
            ) : null}
            <ul className="cover-maker__list">
              {Array.from({ length: waiting }, (_, i) => (
                <li
                  className="cover-maker__waiting"
                  // biome-ignore lint/suspicious/noArrayIndexKey: identical empty tiles, told apart only by place
                  key={i}
                  style={{ aspectRatio: `${size.w} / ${size.h}` }}
                >
                  Drawing. It takes a minute or two.
                </li>
              ))}
              {covers.map((cover) => (
                <CoverCard
                  cover={cover}
                  keeping={keeping}
                  key={cover.url}
                  onOpen={() => setOpenUrl(cover.url)}
                  studio={studio}
                />
              ))}
            </ul>
            {covers.length > 0 ? (
              <p className="cover-maker__foot">
                The last 24 stay in this browser, saved or not.
              </p>
            ) : null}
          </section>
          <CoverBar onMade={toNewest} studio={studio} />
        </div>
      </div>
      <CoverDetails
        cover={covers.find((cover) => cover.url === openUrl) ?? null}
        keeping={keeping}
        onClose={() => setOpenUrl(null)}
        studio={studio}
      />
    </CoverGround.Provider>
  );
}
