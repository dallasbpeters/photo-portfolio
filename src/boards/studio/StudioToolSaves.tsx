import { BrandDrawingSaves } from "./BrandDrawingSaves";
import { LogoTypeSaves } from "./KitLogoButton";
import type { RenderContext, StudioValues } from "./types";

/**
 * The save buttons a tool adds beside the usual ones: the animated logo for
 * Logo Type, and the brand kit save for Brand Drawings. Other tools add none.
 */
export function StudioToolSaves({
  ctx,
  toolId,
  values,
}: {
  ctx: RenderContext;
  toolId: string;
  values: StudioValues;
}) {
  if (toolId === "brand-drawings") {
    return <BrandDrawingSaves ctx={ctx} values={values} />;
  }
  if (toolId === "logo-type") {
    return <LogoTypeSaves ctx={ctx} values={values} />;
  }
  return null;
}
