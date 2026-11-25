import useSWR from "swr";
import {
  type BrandCopy,
  brandCopyOf,
} from "../../boards/studio/layouts/brandCopy";
import {
  GUIDE_LAYOUTS,
  guideLayoutsTool,
} from "../../boards/studio/layouts/guideLayouts";
import { contrast } from "../../boards/studio/layouts/layoutKit";
import { layoutFontsReady } from "../../boards/studio/layouts/layoutTool";
import type { StudioValues } from "../../boards/studio/types";
import type { BrandKit } from "../../services/brandKitService";
import "./GuideGuidelines.css";

/**
 * The brand's guideline pages, drawn by the Studio's Brand Guidelines layouts
 * from this kit, so the guide shows the same pages a board gets from Add as
 * frame. Landscape, in the kit's dark or light, as its background says.
 */

const W = 1600;
const H = 900;
const HEX6 = /^#[\da-f]{6}$/i;
const BACKGROUND = /background|ground|canvas/i;

/** Each setting at its default, as the Studio starts a tool. */
const DEFAULTS: StudioValues = Object.fromEntries(
  guideLayoutsTool.params.map((p) => [p.key, "default" in p ? p.default : null])
);

/** Dark when the kit's background colour is darker than mid. */
export const themeFor = (kit: BrandKit): "dark" | "light" => {
  const ground = kit.resolvedDoc.palette.find((p) =>
    BACKGROUND.test(`${p.role} ${p.name}`)
  )?.value;
  if (!(ground && HEX6.test(ground))) {
    return "light";
  }
  return contrast(ground, "#ffffff") > contrast(ground, "#000000")
    ? "dark"
    : "light";
};

const pictures = new Map<string, Promise<HTMLImageElement | null>>();

/** A picture decoded for drawing; null if it can't be read (CORS, gone). */
const picture = (url: string | null) => {
  if (!url) {
    return Promise.resolve(null);
  }
  const had = pictures.get(url);
  if (had) {
    return had;
  }
  const loading = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
  pictures.set(url, loading);
  return loading;
};

interface Page {
  id: string;
  label: string;
  url: string;
}

const drawPages = async (kit: BrandKit): Promise<Page[]> => {
  const brand: BrandCopy = brandCopyOf(kit);
  const theme = themeFor(kit);
  const palette = kit.resolvedDoc.palette
    .map((p) => p.value)
    .filter((v) => HEX6.test(v));
  const base = { ...DEFAULTS, theme };
  await layoutFontsReady(base, brand);
  return Promise.all(
    GUIDE_LAYOUTS.map(async (layout) => {
      const values = { ...base, layout: layout.id };
      const image = await picture(
        guideLayoutsTool.brandImage?.(values, brand) ?? null
      );
      const svg = guideLayoutsTool.render(values, {
        brand,
        height: H,
        image,
        palette,
        width: W,
      });
      return {
        id: layout.id,
        label: layout.label,
        url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
      };
    })
  );
};

export function GuideGuidelines({ kit }: { kit: BrandKit }) {
  const { data: pages, error } = useSWR(
    ["guide-guidelines", kit.id, kit.version, kit.updatedAt],
    () => drawPages(kit),
    { revalidateOnFocus: false, revalidateOnReconnect: false }
  );
  if (error) {
    return <p role="status">Couldn’t draw the guideline pages.</p>;
  }
  if (!pages) {
    return <p role="status">Drawing the guideline pages…</p>;
  }
  return (
    <div className="guide-guidelines">
      {pages.map((page, i) => (
        <figure className="guide-guidelines__page" key={page.id}>
          <img
            alt={`${page.label}, page ${i + 1}`}
            height={H}
            src={page.url}
            width={W}
          />
          <figcaption className="guide-guidelines__caption">
            <span>{page.label}</span>
            <a download={`${kit.name}-${page.id}.svg`} href={page.url}>
              SVG
            </a>
          </figcaption>
        </figure>
      ))}
      <p className="guide-guidelines__note">
        Made in the Studio: Layouts › Brand Guidelines. Add as frame puts any
        page on a board as editable layers.
      </p>
    </div>
  );
}
