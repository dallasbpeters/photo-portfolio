import { useRef, useState } from "react";
import { toast } from "sonner";
import {
  coverCost,
  coverModel,
  MAX_COVER_REFERENCES,
  referencesFor,
} from "../../../config/coverModels";
import type { CoverColors } from "../../../config/coverScene";
import type { CoverAsk } from "../../../services/coverService";
import { useActiveBrand } from "../../brand/ActiveBrand";
import { coverPatternTool } from "../generators/coverPattern";
import { DEFAULT_PALETTE, defaultsOf } from "../tools";
import type { StudioValues } from "../types";
import { type BarMemory, readBar, rememberBar } from "./barMemory";
import { sizeOfCover } from "./coverFiles";
import {
  brandColorsIn,
  COVER_COLORS,
  COVER_DEFAULTS,
  COVER_TOOL_ID,
  colorsIn,
  countIn,
  modelIn,
  sizeIn,
  styleIn,
} from "./coverSettings";
import { addCover, type MadeCover, useMadeCovers } from "./madeCovers";
import {
  isNamedIn,
  type NamedReference,
  withoutName,
  wordsToSend,
} from "./mentions";
import { newPattern } from "./patternCovers";
import { startFlat } from "./startFlat";
import { useBrandValues } from "./useBrandValues";
import { useCoverMaker } from "./useCoverMaker";

/** The scenes already drawn for an idea, so another try is a new picture. */
const scenesFor = (covers: readonly MadeCover[], idea: string): string[] => [
  ...new Set(
    covers.filter((c) => c.asked === idea && c.scene).map((c) => c.scene)
  ),
];

export const PATTERN_DEFAULTS = defaultsOf(coverPatternTool.params);

const PATTERN_COLORS = coverPatternTool.params
  .filter((param) => param.type === "color")
  .map((param) => param.key);

/** A pattern's size: one typed or picked for patterns, or the covers' own. */
export const patternSizeIn = (
  pattern: StudioValues,
  values: StudioValues
): { h: number; id?: string; w: number } => {
  const [h, w] = [Number(pattern.h), Number(pattern.w)];
  return h > 0 && w > 0 ? { h, w } : sizeIn(values);
};

/**
 * Everything the maker knows and does: what the bar is set to, what was
 * made, and what each button starts. The prompt (CoverPrompt.tsx) and the covers
 * (CoverWall.tsx) only show it.
 */
export const useCoverStudio = (patterns: boolean, phone = false) => {
  const kit = useActiveBrand()?.kit ?? null;
  const palette = kit?.resolvedDoc.palette ?? [];
  const patternPalette =
    palette.length > 0 ? palette.map((p) => p.value) : DEFAULT_PALETTE;
  // Before anything remembered is read, and only as the page opens.
  useState(startFlat);
  const [values, onValues] = useBrandValues({
    brand: kit?.id ?? null,
    colors: COVER_COLORS,
    defaults: COVER_DEFAULTS,
    tool: COVER_TOOL_ID,
  });
  const [pattern, onPattern] = useBrandValues({
    brand: kit?.id ?? null,
    colors: PATTERN_COLORS,
    defaults: PATTERN_DEFAULTS,
    tool: coverPatternTool.id,
  });
  const [bar, setBar] = useState<BarMemory>(readBar);
  const [text, setText] = useState("");
  // The cover the prompt is changing, with its own words: the idea waits.
  const [changing, setChanging] = useState<MadeCover | null>(null);
  const [change, setChange] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  const covers = useMadeCovers();
  const { make, waiting } = useCoverMaker();

  const kind = bar.kind === "pattern" && !patterns ? "idea" : bar.kind;
  const { references } = bar;
  const size = sizeIn(values);
  const model = modelIn(values);
  const count = countIn(values);

  const keepBar = (next: Partial<BarMemory>) => {
    const now = { ...bar, ...next };
    setBar(now);
    rememberBar(now);
  };
  /** One taken off also leaves the words it was named in. */
  const setReferences = (next: NamedReference[]) => {
    const gone = references.filter((r) => !next.some((n) => n.url === r.url));
    if (gone.length > 0) {
      setText((now) =>
        gone.filter((r) => isNamedIn(now, r)).reduce(withoutName, now)
      );
    }
    keepBar({ references: next });
  };
  /** Into the box, once it is there to be typed in, and into view. */
  const focusBox = () =>
    setTimeout(() => {
      box.current?.focus({ preventScroll: true });
      box.current?.scrollIntoView?.({ block: "center" });
    }, 0);

  /**
   * What goes with the words, what is to be put in first: those are also
   * shown to Claude, which then counts them the same way the model does.
   */
  const sending = referencesFor(model, references).sort(
    (a, b) => Number(b.use === "subject") - Number(a.use === "subject")
  );

  const ask = (what: Pick<CoverAsk, "exact" | "idea">): CoverAsk => {
    const colors = colorsIn(values, brandColorsIn(values, palette));
    return {
      ...what,
      // The four shown, and no more: the rest of a brand crowds a picture.
      brandColors: [...new Set(Object.values(colors))],
      colors,
      kitId: kit?.id ?? null,
      model: model.id,
      references: sending.map(({ url, use }) => ({ url, use })),
      size: size.id,
      style: styleIn(values),
    };
  };

  /**
   * A change to one cover, by the model that drew it. One that can't be sent
   * a picture draws the scene again with the change in its words.
   */
  const sendChange = (cover: MadeCover, wanted: string) => {
    const drewIt = coverModel(cover.model);
    const again = {
      ...ask({ idea: wanted }),
      model: drewIt.id,
      references: [],
      size: sizeOfCover(cover).id,
      style: styleIn({ ...values, model: drewIt.id }),
    };
    void make(
      drewIt.references === "any"
        ? { ...again, changeUrl: cover.url }
        : {
            ...again,
            exact: true,
            idea: `${cover.scene || cover.asked}\n\nDrawn with this change: ${wanted}`,
          },
      { from: cover }
    );
  };

  const makePatterns = (from: StudioValues, howMany: number) => {
    const at = patternSizeIn(from, values);
    for (let i = 0; i < howMany; i += 1) {
      addCover(newPattern(from, patternPalette, at));
    }
  };

  const words = changing
    ? change.trim()
    : wordsToSend(text, references, sending);
  const onPatterns = kind === "pattern" && !changing;
  const ready = onPatterns || (waiting === 0 && Boolean(words));

  const submit = () => {
    if (!ready) {
      return;
    }
    if (onPatterns) {
      makePatterns(pattern, count);
      return;
    }
    if (changing) {
      sendChange(changing, words);
      setChanging(null);
      setChange("");
      return;
    }
    const exact = kind === "scene";
    const asked = wordsToSend(text, references, []);
    void make(
      {
        ...ask({ exact, idea: words }),
        avoid: exact ? [] : scenesFor(covers, asked),
      },
      { asked, count }
    );
  };

  /** Draws it once more: its scene, or its pattern in a new arrangement. */
  const again = (cover: MadeCover) => {
    if (cover.pattern) {
      addCover(
        newPattern(cover.pattern.values, cover.pattern.palette, {
          h: cover.height,
          id: cover.size,
          w: cover.width,
        })
      );
      return;
    }
    void make(ask({ exact: true, idea: cover.scene }), { from: cover });
  };

  /** Puts what a cover was made from in the prompt, to be edited. */
  const edit = (cover: MadeCover) => {
    setChanging(null);
    if (cover.pattern) {
      onPattern(cover.pattern.values);
      keepBar({ kind: "pattern" });
      return;
    }
    setText(cover.scene);
    keepBar({ kind: "scene" });
    focusBox();
  };

  /** A scene written elsewhere, with the colors it was written for. */
  const fillScene = (scene: string, colors: Partial<CoverColors>) => {
    setChanging(null);
    setText(scene);
    onValues({
      ...values,
      ...Object.fromEntries(COVER_COLORS.map((key) => [key, ""])),
      ...colors,
    });
    keepBar({ kind: "scene" });
    if (!phone) {
      focusBox();
    }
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

  const cost = changing
    ? coverCost(coverModel(changing.model), sizeOfCover(changing), 1, 1)
    : coverCost(model, size, count, referencesFor(model, references).length);

  return {
    /** After what is written, on a line of its own. */
    addWords: (more: string) =>
      setText((now) => (now.trim() ? `${now.trimEnd()}\n\n${more}` : more)),
    again,
    box,
    changing,
    cost,
    count,
    covers,
    edit,
    fillScene,
    isReference,
    kind,
    model,
    onPattern,
    onText: changing ? setChange : setText,
    onValues,
    palette,
    pattern,
    patternPalette,
    patternSize: patternSizeIn(pattern, values),
    patterns,
    ready,
    references,
    setKind: (next: BarMemory["kind"]) => {
      keepBar({ kind: next });
      // Not on a phone, where that brings the keyboard up over the page.
      if (!phone) {
        focusBox();
      }
    },
    setReferences,
    size,
    /** Points the prompt at one cover, or back at new ones. */
    startChange: (cover: MadeCover | null) => {
      setChanging(cover);
      setChange("");
      focusBox();
    },
    submit,
    text: changing ? change : text,
    toggleReference,
    values,
    waiting,
  };
};

export type CoverStudio = ReturnType<typeof useCoverStudio>;
