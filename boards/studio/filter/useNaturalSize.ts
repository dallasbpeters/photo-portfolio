import { useEffect, useState } from "react";

/** A picture's pixel size, read once it loads. */
export const useNaturalSize = (url: string | null) => {
  const [size, setSize] = useState<{ h: number; w: number } | null>(null);
  useEffect(() => {
    if (!url) {
      setSize(null);
      return;
    }
    const img = new Image();
    img.onload = () => setSize({ h: img.naturalHeight, w: img.naturalWidth });
    img.src = url;
  }, [url]);
  return size;
};
