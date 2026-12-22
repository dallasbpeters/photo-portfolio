import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { renderComponentSvg } from "../components/logoSync";
import { componentsApi } from "../creative/components/componentsApi";
import { kitDrawingSvg } from "../studio/generators/kitDrawingSvg";
import { useActiveBrand } from "./ActiveBrand";

/**
 * Every SVG the active brand kit holds: its logos that are SVGs, its
 * components (marks, icons, lockups), each drawn as an SVG, and its saved
 * drawings (Brand Drawings), drawn from their recipes. For the places that
 * take an SVG: a shader's shape, the Shader Builder's input, the Studio's
 * Brand kit pictures.
 */

export interface KitSvg {
  label: string;
  url: string;
}

const SVG_URL = /\.svg(?:$|[?#])|^data:image\/svg\+xml/i;

export const isSvgUrl = (url: string): boolean => SVG_URL.test(url);

export const useKitSvgs = (): KitSvg[] => {
  const brand = useActiveBrand();
  const kit = brand?.kit ?? null;
  const logos = kit?.resolvedDoc.logos;
  const drawings = kit?.resolvedDoc.drawings;
  // The same key the kit editor loads them under, so it is one request.
  const { data: components } = useSWR(
    kit?.id && !brand?.client ? (["kit-components", kit.id] as const) : null,
    ([, id]) => componentsApi.list(id)
  );
  const [drawn, setDrawn] = useState<KitSvg[]>([]);

  // Each component drawn once into SVG, as a data address: one that lasts,
  // since a shader keeps the address it was given.
  useEffect(() => {
    if (!components?.length) {
      setDrawn([]);
      return;
    }
    let live = true;
    Promise.all(
      components.map(async (component, i) => {
        try {
          const svg = await renderComponentSvg(component);
          return [
            {
              label: component.name || `Component ${i + 1}`,
              url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
            },
          ];
        } catch {
          return [];
        }
      })
    ).then((made) => {
      if (live) {
        setDrawn(made.flat());
      }
    });
    return () => {
      live = false;
    };
  }, [components]);

  return useMemo(
    () => [
      ...(logos ?? [])
        .filter((logo) => isSvgUrl(logo.url))
        .map((logo) => ({ label: logo.label || "Logo", url: logo.url })),
      ...drawn,
      ...(drawings ?? []).map((drawing) => ({
        label: drawing.name,
        url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(kitDrawingSvg(drawing))}`,
      })),
    ],
    [logos, drawn, drawings]
  );
};
