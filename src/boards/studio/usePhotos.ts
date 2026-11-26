import { useEffect, useMemo, useState } from "react";

/**
 * The "photos" setting's pictures, decoded for drawing, in its order. Each
 * is fetched to a local copy first (as ImagePick does), so the canvas can
 * read it; one still loading, or that couldn't load, is null in its place.
 */
export const usePhotos = (urls: string[]): (HTMLImageElement | null)[] => {
  const key = urls.join(",");
  const [loaded, setLoaded] = useState<Map<string, HTMLImageElement>>(
    () => new Map()
  );

  useEffect(() => {
    const wanted = key ? key.split(",") : [];
    let alive = true;
    for (const url of wanted) {
      if (loaded.has(url)) {
        continue;
      }
      fetch(url, { mode: "cors" })
        .then((res) => res.blob())
        .then((blob) => {
          const img = new Image();
          img.src = URL.createObjectURL(blob);
          return img.decode().then(() => img);
        })
        .then((img) => {
          if (alive) {
            setLoaded((was) => new Map(was).set(url, img));
          }
        })
        .catch(() => {
          // Left as a tinted place; the rest still draw.
        });
    }
    return () => {
      alive = false;
    };
  }, [key, loaded]);

  // The same list until a picture arrives, so drawings don't redo for nothing.
  return useMemo(
    () => (key ? key.split(",") : []).map((url) => loaded.get(url) ?? null),
    [key, loaded]
  );
};
