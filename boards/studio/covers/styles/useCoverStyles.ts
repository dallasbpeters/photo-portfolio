import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import { coversApi } from "../../../../services/coverService";
import { useActiveBrand } from "../../../brand/ActiveBrand";
import { presetsApi, usePresets } from "../../presets";
import { storeFile } from "../PictureShelves";
import type { CoverStudio } from "../useCoverStudio";
import {
  type CoverStyle,
  STYLE_TOOL_ID,
  styleOf,
  valuesOf,
  withStyle,
} from "./coverStyles";
import { colorsOfPicture } from "./pictureColors";

/**
 * The styles of one's own, and the window one is made in: a picture is
 * picked, Claude reads how it is drawn, and the words are there to change,
 * use and save.
 */

export type StyleStep =
  /** Picking a picture. */
  | { at: "pick" }
  /** One is being read, or couldn't be. */
  | { at: "read"; error: string | null; picture: string }
  /** Its words, to change, use and save. */
  | { at: "words"; style: CoverStyle };

const sayWhy = (e: unknown, otherwise: string): string =>
  e instanceof Error ? e.message : otherwise;

export const useCoverStyles = (studio: CoverStudio) => {
  const client = Boolean(useActiveBrand()?.client);
  // Asked for once the list is first looked at, not as the page opens.
  const [wanted, setWanted] = useState(false);
  const want = useCallback(() => setWanted(true), []);
  const { drop, keep, presets } = usePresets(STYLE_TOOL_ID, wanted && !client);
  const saved = useMemo(() => presets.map(styleOf), [presets]);
  const [step, setStep] = useState<StyleStep | null>(null);
  const [saving, setSaving] = useState(false);
  // The last one put to use, saved or not: its colors leave when it does.
  const used = useRef<CoverStyle | null>(null);
  // Only the latest picture's reading counts, and none once it is closed.
  const turn = useRef(0);

  const go = (next: StyleStep | null) => {
    turn.current += 1;
    setStep(next);
  };

  const use = (style: CoverStyle | null) => {
    const others = used.current ? [...saved, used.current] : saved;
    studio.onValues(withStyle(studio.values, style, others));
    used.current = style;
  };

  const read = async (picture: string) => {
    go({ at: "read", error: null, picture });
    const mine = turn.current;
    try {
      const [{ name, style }, colors] = await Promise.all([
        coversApi.readStyle(picture),
        colorsOfPicture(picture),
      ]);
      if (mine === turn.current) {
        setStep({
          at: "words",
          style: { colors, id: null, name, picture, style, usesColors: false },
        });
      }
    } catch (e) {
      if (mine === turn.current) {
        const error = sayWhy(e, "Couldn't read that picture");
        setStep({ at: "read", error, picture });
      }
    }
  };

  /** One dropped or pasted: stored, so it can be read from its address. */
  const readFile = async (file: File) => {
    go({ at: "read", error: null, picture: "" });
    const mine = turn.current;
    try {
      const picture = await storeFile(file);
      if (mine === turn.current) {
        await read(picture);
      }
    } catch (e) {
      if (mine === turn.current) {
        toast.error(sayWhy(e, "Couldn't upload it"));
        setStep({ at: "pick" });
      }
    }
  };

  const save = async (style: CoverStyle) => {
    setSaving(true);
    try {
      const name = style.name.trim() || "From a picture";
      const kept = await presetsApi.save({
        id: style.id ?? undefined,
        name,
        tool: STYLE_TOOL_ID,
        values: valuesOf(style),
      });
      keep(kept);
      use(styleOf(kept));
      go(null);
      toast.success(`Saved “${kept.name}”. New covers are drawn in it`);
    } catch (e) {
      toast.error(sayWhy(e, "Couldn't save it"));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (style: CoverStyle) => {
    if (!style.id) {
      return;
    }
    try {
      await presetsApi.remove(style.id);
      drop(style.id);
      go(null);
    } catch (e) {
      toast.error(sayWhy(e, "Couldn't delete it"));
    }
  };

  return {
    change: (style: CoverStyle) => go({ at: "words", style }),
    close: () => go(null),
    pick: () => go({ at: "pick" }),
    read,
    readFile,
    remove,
    save,
    saved,
    saving,
    step,
    use,
    want,
  };
};

export type CoverStyles = ReturnType<typeof useCoverStyles>;

/** The styles of the maker this is in; null away from one. */
export const StylesContext = createContext<CoverStyles | null>(null);
export const useStylesHere = (): CoverStyles | null =>
  useContext(StylesContext);
