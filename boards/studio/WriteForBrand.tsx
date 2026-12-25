import { PenLine } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { brandKitsApi } from "../../services/brandKitService";
import { useActiveBrand } from "../brand/ActiveBrand";
import { useBrandCopy } from "./layouts/brandCopy";
import type { ImageTool, StudioValues } from "./types";

/**
 * "Write for my brand": the layout's lines written by Claude in the chosen
 * kit's voice, from what the kit knows (its name, tagline, site and voice
 * notes), shaped to the layout (a date line, a stat, a review). Three takes
 * come back, each a different angle; the first goes in, the others are a
 * click away. Every text field is filled, the handle from the kit's site.
 */

interface Take {
  angle: string;
  body: string;
  cta: string;
  headline: string;
  kicker?: string;
}

/** What the kit knows about itself, as lines for the brief. */
const factsOf = (brand: ReturnType<typeof useBrandCopy>): string =>
  brand
    ? [
        `Brand: ${brand.name}`,
        brand.tagline ? `Tagline: ${brand.tagline}` : "",
        brand.site ? `Site: ${brand.site}` : "",
        ...brand.sentences.slice(0, 4).map((s) => `About: ${s}`),
      ]
        .filter(Boolean)
        .join("\n")
    : "";

export function WriteForBrand({
  onValues,
  size,
  tool,
  values,
}: {
  onValues: (values: StudioValues) => void;
  size: { h: number; w: number };
  tool: ImageTool;
  values: StudioValues;
}) {
  const kit = useActiveBrand()?.kit ?? null;
  const brand = useBrandCopy();
  const [takes, setTakes] = useState<Take[]>([]);
  const [shown, setShown] = useState(-1);
  const [busy, setBusy] = useState(false);
  // Once words have been written here, a layout switched to with none of
  // its own gets its own written too: words for one layout's job (a quote,
  // a date) don't suit another's.
  const [writing, setWriting] = useState(false);
  const asked = useRef(new Set<string>());
  const layout = String(values.layout ?? "");
  const empty = !(values.headline || values.body);
  // A layout that would show no words for this brand (its own lines are
  // another business's, so they're left out): written for the brand.
  const showing = tool.shownWords?.(values, brand) ?? null;
  const blank = Boolean(showing && !(showing.headline || showing.body));
  const writeRef = useRef<() => Promise<void>>(async () => undefined);
  // Only a change of layout starts this; the rest is read as it is then.
  // biome-ignore lint/correctness/useExhaustiveDependencies: on layout change only
  useEffect(() => {
    setTakes([]);
    setShown(-1);
    if (
      kit &&
      (writing || blank) &&
      empty &&
      layout &&
      !asked.current.has(layout)
    ) {
      asked.current.add(layout);
      void writeRef.current();
    }
  }, [layout]);
  if (!(tool.writeBrief && kit)) {
    return null;
  }

  // Every text field is filled: the words from the take, the handle from
  // the kit's own website (never one Claude makes up). A field the take
  // leaves empty keeps what was there.
  const use = (take: Take, i: number) => {
    setShown(i);
    const kept = (key: string) =>
      typeof values[key] === "string" ? String(values[key]) : "";
    onValues({
      ...values,
      body: take.body || kept("body"),
      cta: take.cta || kept("cta"),
      handle: kept("handle") || brand?.site || "",
      headline: take.headline || kept("headline"),
      kicker: take.kicker || kept("kicker"),
    });
  };

  const write = async () => {
    setBusy(true);
    setWriting(true);
    asked.current.add(layout);
    try {
      const said = (key: string) =>
        typeof values[key] === "string" ? String(values[key]) : "";
      const got = await brandKitsApi.writeCopy(kit.id, {
        brief: [factsOf(brand), tool.writeBrief?.(values) ?? ""]
          .filter(Boolean)
          .join("\n\n"),
        current: {
          body: said("body"),
          cta: said("cta"),
          headline: said("headline"),
        },
        language: "",
        size: `${size.w}×${size.h}`,
      });
      setTakes(got);
      const [first] = got;
      if (first) {
        use(first, 0);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't write it");
    } finally {
      setBusy(false);
    }
  };

  writeRef.current = write;

  return (
    <div className="studio__field studio-write">
      <span>Words</span>
      <div className="studio-write__row">
        <Button
          disabled={busy}
          onClick={() => void write()}
          size="xs"
          variant="outline"
        >
          <PenLine aria-hidden size={14} />
          {busy ? "Writing…" : `Write for ${kit.name}`}
        </Button>
        {takes.map((take, i) => (
          <Button
            aria-pressed={shown === i}
            key={`${take.angle}-${take.headline}`}
            onClick={() => use(take, i)}
            size="xs"
            title={take.headline}
            variant="header"
          >
            {take.angle || `Take ${i + 1}`}
          </Button>
        ))}
      </div>
    </div>
  );
}
