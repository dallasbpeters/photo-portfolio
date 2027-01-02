import {
  createContext,
  useContext,
  useDeferredValue,
  useMemo,
  useState,
} from "react";
import { toast } from "sonner";
import { coverCost, referencesFor } from "../../../../config/coverModels";
import {
  COVER_SIZES,
  COVER_STYLE,
  coverSize,
} from "../../../../config/coverScene";
import { bandWords, nearestShape } from "../../../../config/coverShapes";
import { coversApi } from "../../../../services/coverService";
import type { BoardItem } from "../../../../types";
import { useActiveBrand } from "../../../brand/ActiveBrand";
import { rememberMade } from "../../imageShelf";
import { coverBlob } from "../coverFiles";
import { brandColorsIn, colorsIn, styleIn } from "../coverSettings";
import { addCover, type MadeCover, replaceCover } from "../madeCovers";
import { isNamedIn, withoutName, wordsToSend } from "../mentions";
import type { CoverStudio } from "../useCoverStudio";
import {
  type CoverDesign,
  frameFor,
  layersFor,
  layoutIn,
  lookOf,
  pictureBox,
  pictureOf,
  shapeOf,
  slotsIn,
  storePicture,
  themeById,
} from "./coverDesign";
import { type CoverTheme, PLACE, type ThemeLayout } from "./coverTheme";
import { layoutFor } from "./coverThemes";
import { cutOut } from "./cutOut";
import {
  SLOTS,
  slotNamesIn,
  type WordSlot,
  writeOut,
  writtenIn,
} from "./slotWords";
import { useThemeBrand } from "./themeBrand";
import { pictureColors } from "./themeColors";

/**
 * Covers set in a theme: which one is picked, what is written for it, and
 * the picture in it. Each theme draws in a way of its own, and a picture is
 * drawn once for each. While its description stays the same it is used again,
 * so words and layouts can be tried for nothing, and so can going back.
 */

interface Choice {
  drawing: number;
  layout: string;
  /** Pictures in the style written under Look, and not in the theme's own. */
  own: boolean;
  theme: string | null;
  tone: number;
}

const KEY = "studio:cover-theme";
/** The one that is used when words are written before a theme is picked. */
const FIRST_FOR_WORDS = "plain";
const NO_THEME: Choice = {
  drawing: 0,
  layout: "",
  own: false,
  theme: null,
  tone: 0,
};

const readChoice = (): Choice => {
  try {
    const raw = JSON.parse(
      localStorage.getItem(KEY) ?? "{}"
    ) as Partial<Choice>;
    return themeById(raw.theme ?? null)
      ? {
          drawing: Number(raw.drawing) || 0,
          layout: String(raw.layout ?? ""),
          own: raw.own === true,
          theme: raw.theme ?? null,
          tone: Number(raw.tone) || 0,
        }
      : NO_THEME;
  } catch {
    return NO_THEME;
  }
};

/** A picture at hand, and what it was drawn from. */
interface AtHand {
  asked: string;
  url: string;
  /** The style it was drawn in; null for one that goes in any theme. */
  way: string | null;
}

/** How many are kept to go back to. */
const KEEP = 32;

/** Where a cover's picture will come from. */
export type PicturePlan =
  /** Drawn here with the theme, or left out. */
  { from: "theme" } | { from: "hand"; url: string } | { from: "model" };

const TITLE_LENGTH = 120;

/** How a layout's picture is drawn: the look, and what its place asks of it. */
const styleFor = (way: string, own: ThemeLayout, band: string): string => {
  const use = own.picture === "none" ? "photo" : own.picture;
  return [
    way,
    PLACE[use],
    own.clear
      ? `Keep the ${own.clear} plain and empty: it will be covered.`
      : "",
    use === "photo" ? band : "",
  ]
    .filter(Boolean)
    .join(" ");
};

export const useThemes = (studio: CoverStudio) => {
  const kit = useActiveBrand()?.kit ?? null;
  const [picked, setChoice] = useState<Choice>(readChoice);
  const [before, setBefore] = useState<AtHand[]>([]);
  const [waiting, setWaiting] = useState(0);
  const [editing, setEditing] = useState<MadeCover | null>(null);
  const { changing, kind, model, palette, references, size, text, values } =
    studio;
  const colors = colorsIn(values, brandColorsIn(values, palette));
  const shown = useDeferredValue(text);
  const canWrite = !changing && kind !== "pattern";
  // Words need somewhere to go, and are never sent to be drawn in the picture.
  const choice =
    picked.theme === null && canWrite && slotNamesIn(shown).length > 0
      ? { ...picked, theme: FIRST_FOR_WORDS }
      : picked;
  // Also while one is edited by hand, which needs its layers.
  // One being edited keeps the colors it was made in.
  const brand = useThemeBrand(
    kit,
    editing?.design?.colors ?? colors,
    choice.theme !== null || editing !== null
  );
  const theme = themeById(choice.theme);
  const typed = styleIn(values);
  /** The style written under Look, where there is one to choose. */
  const ownStyle = typed === COVER_STYLE ? null : typed;
  const wayOf = (one: CoverTheme | null): string =>
    (choice.own ? ownStyle : null) ?? one?.look ?? typed;
  const keep = (one: AtHand) =>
    setBefore((all) => [one, ...all.filter((k) => k !== one)].slice(0, KEEP));
  const on = theme !== null && canWrite;

  const pick = (next: Partial<Choice>) => {
    const now = { ...choice, ...next };
    setChoice(now);
    try {
      localStorage.setItem(KEY, JSON.stringify(now));
    } catch {
      // It starts with no theme next time.
    }
  };

  const written = useMemo(() => {
    const { picture, words } = writtenIn(shown);
    const plain = (own: string) => references.reduce(withoutName, own).trim();
    return {
      picture,
      words: {
        body: plain(words.body),
        headline: plain(words.headline),
        label: plain(words.label),
      },
    };
  }, [references, shown]);

  const way = wayOf(theme);
  const fits = (one: AtHand): boolean =>
    one.asked === written.picture && (one.way === null || one.way === way);
  const atHand = before.find(fits) ?? null;
  /** The one picture named, when nothing else is said about it. */
  const named = references.find(
    (r) => isNamedIn(shown, r) && withoutName(written.picture, r).trim() === ""
  );
  const pictured = Boolean(named || atHand || written.picture);

  const layout = useMemo(() => {
    if (!theme) {
      return null;
    }
    return choice.layout || !brand
      ? layoutIn(theme, choice.layout)
      : layoutFor(theme, {
          ...brand,
          drawing: 0,
          ...shapeOf(size),
          image: pictured ? "probe" : null,
          tone: 0,
          words: written.words,
        });
  }, [brand, choice.layout, pictured, size, theme, written]);

  const planFor = (own: ThemeLayout | null): PicturePlan => {
    if (!own || own.picture === "none") {
      return { from: "theme" };
    }
    if (named) {
      return { from: "hand", url: named.url };
    }
    if (atHand) {
      return { from: "hand", url: atHand.url };
    }
    return { from: written.picture ? "model" : "theme" };
  };
  const plan = planFor(layout);

  const recipe = (own: ThemeLayout, held: string | null, step = 0) => ({
    drawing: choice.drawing + step,
    image: own.picture === "none" ? null : held,
    layout: own.id,
    theme: theme?.id ?? "",
    tone: choice.tone + step,
    words: written.words,
  });
  const image = plan.from === "hand" ? plan.url : null;

  /** Every layout of the theme, as it would come out now. */
  // biome-ignore lint/correctness/useExhaustiveDependencies: recipe reads only what is listed here
  const layouts = useMemo(() => {
    if (!(theme && brand && on)) {
      return [];
    }
    const all = theme.layouts.map((own) => ({
      frame: frameFor(size),
      layers: layersFor(recipe(own, image), brand, size),
      layout: own,
    }));
    // With no words some layouts come out the same: each is shown once, as
    // the one that is picked where that is among them.
    const first = all.filter((one) => one.layout === layout);
    const kept = new Map<string, string>();
    for (const { layers, layout: own } of [...first, ...all]) {
      const look = lookOf(layers);
      kept.set(look, kept.get(look) ?? own.id);
    }
    const ids = [...kept.values()];
    return all.filter((one) => ids.includes(one.layout.id));
  }, [
    brand,
    choice.drawing,
    choice.tone,
    image,
    layout,
    on,
    size,
    theme,
    written,
  ]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a layout's slots don't turn on its words or its colors
  const slots = useMemo((): WordSlot[] => {
    if (!(theme && brand && layout)) {
      return SLOTS.map(({ id }) => id);
    }
    const has = slotsIn(recipe(layout, null), brand, size);
    return SLOTS.map(({ id }) => id).filter((id) => has.includes(id));
  }, [brand, layout, size, theme]);

  /** What was typed for a part this layout doesn't have. */
  const unused = SLOTS.map(({ id }) => id).filter(
    (id) => written.words[id] && !slots.includes(id)
  );

  const boxFor = (own: ThemeLayout) =>
    (brand && pictureBox(recipe(own, null), brand, size)) ?? size;
  const sizeFor = (own: ThemeLayout) => nearestShape(COVER_SIZES, boxFor(own));

  /** Draws the picture described, in the shape and look this layout needs. */
  const drawPicture = async (own: ThemeLayout): Promise<string> => {
    const use = own.picture === "none" ? "photo" : own.picture;
    const sending = referencesFor(model, references).sort(
      (a, b) => Number(b.use === "subject") - Number(a.use === "subject")
    );
    const inks = way === theme?.look ? theme.inks : undefined;
    const using = brand
      ? pictureColors(brand, choice.tone, {
          alone: use !== "photo",
          inks,
        })
      : colors;
    const drawn = await coversApi.make({
      // The brand's paper as well, for the lights in a picture of many colors.
      brandColors: [
        ...new Set([
          ...Object.values(using),
          ...(brand && new Set(Object.values(using)).size > 3
            ? [brand.paper]
            : []),
        ]),
      ],
      colors: using,
      exact: kind === "scene",
      idea: wordsToSend(written.picture, references, sending),
      kitId: kit?.id ?? null,
      model: model.id,
      references: sending.map((sent) => ({ url: sent.url, use: sent.use })),
      size: sizeFor(own).id,
      style: styleFor(
        way,
        own,
        // The covers' own sizes lose little. A banner can lose most of it.
        COVER_SIZES.includes(size) ? "" : bandWords(sizeFor(own), boxFor(own))
      ),
      take: 1,
    });
    let { url } = drawn;
    if (use !== "photo") {
      // Without its ground it stands on the cover's own. Where that can't be
      // done the picture is paid for all the same, and used as it came.
      try {
        const alone = await cutOut(
          await coverBlob({ ...drawn, asked: "" }),
          inks === 1
        );
        url = alone ? await storePicture(alone, "cover-cutout.png") : url;
      } catch (e) {
        console.warn("[covers] kept the picture's ground", e);
      }
    }
    keep({ asked: written.picture, url, way });
    rememberMade(url);
    return url;
  };

  const save = async (
    design: CoverDesign,
    layers: BoardItem[],
    frame: BoardItem,
    madeFor: string | undefined
  ) => {
    const { body, headline, label } = design.words;
    const url = await storePicture(await pictureOf(frame, layers), "cover.png");
    return {
      asked: (
        headline ||
        body ||
        label ||
        `${theme?.name ?? "Theme"} cover`
      ).slice(0, TITLE_LENGTH),
      design,
      height: frame.height,
      prompt: "",
      scene: "",
      size: madeFor,
      url,
      width: frame.width,
    } satisfies MadeCover;
  };

  const make = async (wanted: readonly ThemeLayout[]) => {
    if (!(brand && theme)) {
      return;
    }
    setWaiting((n) => n + wanted.length);
    let left = wanted.length;
    try {
      const first = wanted.find((own) => planFor(own).from !== "theme");
      const found = first ? planFor(first) : null;
      let picture: string | null = null;
      if (first && found) {
        picture = found.from === "hand" ? found.url : await drawPicture(first);
      }
      for (const [i, own] of wanted.entries()) {
        const made = recipe(own, picture, i);
        const frame = frameFor(size);
        const layers = layersFor(made, brand, size);
        // biome-ignore lint/performance/noAwaitInLoops: one at a time, so they land in the theme's order
        addCover(await save({ ...made, colors, text }, layers, frame, size.id));
        left -= 1;
        setWaiting((n) => n - 1);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't make the cover");
    } finally {
      setWaiting((n) => n - left);
    }
  };

  /** Any picture as the one in a theme, with room to write on it. */
  const addWords = (url: string) => {
    studio.startChange(null);
    if (kind === "pattern") {
      studio.setKind("idea");
    }
    keep({ asked: "", url, way: null });
    const own = theme ?? themeById("panel");
    const takes = own?.layouts.find((one) => one.picture !== "none");
    pick({
      layout:
        layout && layout.picture !== "none" ? layout.id : (takes?.id ?? ""),
      theme: takes ? (own?.id ?? null) : "panel",
    });
    studio.onText(
      writeOut({ picture: "", words: written.words }) || "@headline "
    );
  };

  /** A cover's words, picture and theme, back in the prompt. */
  const reuse = ({ design }: MadeCover) => {
    if (!design) {
      return;
    }
    const { drawing, image: had, layout: own, text: words, tone } = design;
    studio.startChange(null);
    if (kind === "pattern") {
      studio.setKind("idea");
    }
    pick({ drawing, layout: own, theme: design.theme, tone });
    if (had) {
      const { picture: asked } = writtenIn(words);
      // One put in by hand, and not drawn from words, goes in any theme.
      keep({
        asked,
        url: had,
        way: asked ? wayOf(themeById(design.theme)) : null,
      });
    }
    studio.onText(words);
  };

  /** What the editor opens: the layers as they were left, or as they're made. */
  const layersOf = ({
    design,
    height,
    size: own,
    width,
  }: MadeCover): BoardItem[] => {
    if (design?.edited) {
      return design.edited;
    }
    const at = own
      ? { ...coverSize(own), h: height, w: width }
      : { h: height, w: width };
    const frame = frameFor(at);
    return design && brand ? [frame, ...layersFor(design, brand, at)] : [frame];
  };

  /** Draws an edited cover again and puts it where the old one was. */
  const keepEdit = async (
    cover: MadeCover,
    items: BoardItem[],
    frameId: string
  ) => {
    const frame = items.find((item) => item.id === frameId);
    if (!(frame && cover.design)) {
      return;
    }
    const layers = items.filter((item) => item.id !== frameId);
    const next = await save(
      { ...cover.design, edited: items },
      layers,
      frame,
      cover.size
    );
    replaceCover(cover.url, { ...next, asked: cover.asked });
  };

  const pictures = theme?.layouts.some((own) => own.picture !== "none");
  const cost =
    plan.from === "model" && layout
      ? coverCost(
          model,
          sizeFor(layout),
          1,
          referencesFor(model, references).length
        )
      : null;

  return {
    addWords,
    atHand,
    brand,
    canWrite,
    choice,
    cost,
    dropPicture: () => setBefore((all) => all.filter((one) => !fits(one))),
    editing,
    keepEdit,
    layersOf,
    layout,
    layouts,
    make,
    on,
    ownStyle,
    pick,
    pictures,
    plan,
    ready: on && brand !== null && waiting === 0,
    reuse,
    setEditing,
    size,
    slots,
    theme,
    /** The parts nothing is written for yet. */
    toWrite: slots.filter((id) => !written.words[id]),
    unused,
    waiting,
    written,
  };
};

export type Themes = ReturnType<typeof useThemes>;

/** The themes of the maker this is in; null away from one. */
export const ThemesContext = createContext<Themes | null>(null);
export const useThemesHere = (): Themes | null => useContext(ThemesContext);
