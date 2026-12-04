import { useContext } from "react";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { PageSectionShader } from "../../boards/pages/PageSectionShader";
import { fontStyle } from "../../boards/pages/sectionFontStyle";
import { ShaderView } from "../../boards/shaders/ShaderView";
import { SiteMarkupContext } from "./siteStates";

export function ShaderLayerView({
  element,
}: {
  element: ReviewConceptElement;
}) {
  const publishing = useContext(SiteMarkupContext);
  const { shader } = element;
  if (!shader) {
    return null;
  }
  const style = fontStyle(element.sectionFont);
  const href = element.sectionFont?.fontStylesheet;
  return (
    <div
      className="site-shader-layer"
      style={{
        height: element.canvasSize?.height ?? 240,
        width: element.canvasSize?.width ?? 360,
      }}
    >
      {publishing ? (
        <PageSectionShader shader={shader} />
      ) : (
        <ShaderView config={shader} />
      )}
      {typeof href === "string" ? <link href={href} rel="stylesheet" /> : null}
      {element.sectionText ? (
        <p
          className="site-shader-layer__copy"
          style={{ color: element.color, ...style }}
        >
          {element.sectionText}
        </p>
      ) : null}
    </div>
  );
}
