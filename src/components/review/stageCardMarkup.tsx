import { renderToStaticMarkup } from "react-dom/server";
import type {
  FramerComponent,
  FramerValue,
} from "../../../config/framerComponent.js";
import { isStageMenu } from "../../../config/framerComponent.js";
import { cleanKitShader } from "../../../config/kitShaders.js";
import { sectionHref } from "../../../config/pageSections.js";
import { cleanSectionFont } from "../../../config/sectionFont.js";
import { PageSectionShader } from "../../boards/pages/PageSectionShader";
import { fontStyle } from "../../boards/pages/PageSectionsView";
export interface StageCards {
  front: string;
  items: string[];
}
function markup(value: FramerValue | undefined, opening = false) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return "";
  }
  const string = (k: string) => (typeof value[k] === "string" ? value[k] : "");
  const title = string("sectionTitle"),
    body = string("sectionText");
  const shader = cleanKitShader(value.sectionShader);
  const img = string("sectionImage");
  const href = sectionHref(string("sectionCtaUrl"));
  if (!(title || body || shader || href || (opening && img))) {
    return "";
  }
  const heading = cleanSectionFont(value.sectionTitleFont),
    bodyFont = cleanSectionFont(value.sectionBodyFont);
  const Heading = opening ? "h1" : "h2";
  const sheets = new Set([heading?.fontStylesheet, bodyFont?.fontStylesheet]);
  return renderToStaticMarkup(
    <article
      className="stage-card-content"
      style={{
        backgroundImage: img ? `url(${JSON.stringify(img)})` : undefined,
        color: string("sectionInk") || "#faf9f6",
      }}
    >
      {[...sheets]
        .filter((url): url is string => typeof url === "string")
        .map((url) => (
          <link href={url} key={url} rel="stylesheet" />
        ))}
      {shader ? (
        <PageSectionShader
          opacity={
            (typeof value.sectionShaderOpacity === "number"
              ? value.sectionShaderOpacity
              : 40) / 100
          }
          shader={shader}
        />
      ) : null}
      <div
        className="stage-card-copy"
        style={{ fontFamily: fontStyle(bodyFont)?.fontFamily }}
      >
        {title ? <Heading style={fontStyle(heading)}>{title}</Heading> : null}
        {body ? <p style={fontStyle(bodyFont)}>{body}</p> : null}
        {href && string("sectionCtaLabel") ? (
          <a href={href}>{string("sectionCtaLabel")}</a>
        ) : null}
      </div>
    </article>
  );
}
export function stageCardMarkup(
  component: FramerComponent
): StageCards | undefined {
  if (!isStageMenu(component.url)) {
    return;
  }
  const front = markup(component.props.frontCard, true);
  const { links } = component.props;
  const items = Array.isArray(links) ? links.map((row) => markup(row)) : [];
  return front || items.some(Boolean) ? { front, items } : undefined;
}
