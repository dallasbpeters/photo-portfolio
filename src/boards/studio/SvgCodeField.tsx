import { ImageUp, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useKitSvgs } from "../brand/kitSvgs";
import { useBoardSvgs } from "./boardSvgs";

/**
 * An SVG for a tool to draw with, kept as its code so the picture stays one
 * SVG and doesn't change when the file does: picked from the SVGs on the
 * board (uploaded or drawn there), the brand kit's, or a file.
 */

const SVG_TEXT = /<svg[\s>]/i;
/** Past this the settings get heavy to save with the board. */
const MAX_CHARS = 400_000;

const readSvg = async (url: string): Promise<string> => {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Couldn't load that SVG (${res.status})`);
  }
  return await res.text();
};

const previewOf = (svg: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

export function SvgCodeField({
  label,
  onChange,
  value,
}: {
  label: string;
  onChange: (svg: string) => void;
  value: unknown;
}) {
  const kit = useKitSvgs();
  const board = useBoardSvgs(kit.map((k) => k.url));
  const [chosen, setChosen] = useState<string | null>(null);
  const svg = typeof value === "string" ? value : "";

  const use = (text: string, from: string | null) => {
    if (!SVG_TEXT.test(text)) {
      toast.error("That file is not an SVG.");
      return;
    }
    if (text.length > MAX_CHARS) {
      toast.error("That SVG is too big. Simplify it, or use a smaller one.");
      return;
    }
    setChosen(from);
    onChange(text);
  };

  const pick = async (url: string) => {
    try {
      use(await readSvg(url), url);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't load that SVG");
    }
  };

  const choices = [
    ...board.map((b) => ({ ...b, from: "Board" })),
    ...kit.map((k) => ({ ...k, from: "Brand kit" })),
  ];

  return (
    <div className="studio__field studio-pick">
      <span>{label}</span>
      <div className="studio-pick__grid">
        <label className="studio-pick__upload" title="Upload an SVG">
          {svg && !chosen ? (
            <img alt="" height={48} src={previewOf(svg)} width={48} />
          ) : (
            <ImageUp aria-hidden size={16} />
          )}
          <input
            accept=".svg,image/svg+xml"
            aria-label="Upload an SVG"
            className="studio__file"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              file
                ?.text()
                .then((text) => use(text, null))
                .catch(() => toast.error("Couldn't read that file"));
            }}
            type="file"
          />
        </label>
        {/* First, where it is seen: the row scrolls past the edge. */}
        {svg ? (
          <button
            aria-label="Take the SVG out"
            className="studio-pick__item"
            onClick={() => {
              setChosen(null);
              onChange("");
            }}
            title="Take the SVG out"
            type="button"
          >
            <X aria-hidden size={16} />
          </button>
        ) : null}
        {choices.map((c) => (
          <button
            aria-label={`Use ${c.label} (${c.from})`}
            aria-pressed={Boolean(svg) && chosen === c.url}
            className="studio-pick__item"
            key={c.url}
            onClick={() => void pick(c.url)}
            title={`${c.label} · ${c.from}`}
            type="button"
          >
            <img alt="" height={48} loading="lazy" src={c.url} width={48} />
          </button>
        ))}
      </div>
      {choices.length === 0 ? (
        <small className="studio-pick__empty">
          SVGs on the board and in the brand kit show up here.
        </small>
      ) : null}
    </div>
  );
}
