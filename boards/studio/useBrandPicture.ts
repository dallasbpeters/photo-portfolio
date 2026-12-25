import { useEffect, useMemo, useState } from "react";
import type { BrandCopy } from "./layouts/brandCopy";
import type { ImageTool, StudioValues } from "./types";

/** A picture fetched to a local copy, so its pixels can be read. */
export const loadPicture = async (url: string): Promise<HTMLImageElement> => {
  const res = await fetch(url, { mode: "cors" });
  if (!res.ok) {
    throw new Error("unavailable");
  }
  const img = new Image();
  img.src = URL.createObjectURL(await res.blob());
  await img.decode();
  return img;
};

/**
 * The picture a tool starts with when none has been chosen: the brand's
 * logo or photograph (ImageTool.brandImage). Fetched to a local copy, as
 * ImagePick does, so its pixels can be read; its own address is kept as
 * where it came from, so a placed layer can be reopened.
 */
export const useBrandPicture = (
  url: string | null
): { image: HTMLImageElement | null; source: string | null } => {
  const [loaded, setLoaded] = useState<{
    image: HTMLImageElement;
    url: string;
  } | null>(null);
  useEffect(() => {
    if (!url) {
      return;
    }
    let alive = true;
    let local: string | null = null;
    fetch(url, { mode: "cors" })
      .then((res) =>
        res.ok ? res.blob() : Promise.reject(new Error("unavailable"))
      )
      .then(
        (blob) =>
          new Promise<HTMLImageElement>((resolve, reject) => {
            local = URL.createObjectURL(blob);
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error("unreadable"));
            img.src = local;
          })
      )
      .then((image) => alive && setLoaded({ image, url }))
      // A brand picture that can't be had just leaves the tool's empty box.
      .catch(() => undefined);
    return () => {
      alive = false;
      if (local) {
        URL.revokeObjectURL(local);
      }
    };
  }, [url]);
  return loaded && loaded.url === url
    ? { image: loaded.image, source: url }
    : { image: null, source: null };
};

/**
 * The brand's logo, for a layout set to show it in a corner (the Layout
 * section's "Logo on the post"). The logo for dark grounds on a dark theme.
 */
export const useBrandLogo = (
  tool: ImageTool,
  values: StudioValues,
  brand: BrandCopy | null
): { image: HTMLImageElement | null; source: string | null } => {
  const wanted =
    values.logoShow && tool.params.some((p) => p.key === "logoShow")
      ? (((values.theme === "dark" && brand?.logoOnDark) || brand?.logoUrl) ??
        null)
      : null;
  const { image, source } = useBrandPicture(wanted);
  return useMemo(() => ({ image, source }), [image, source]);
};
