import type { CSSProperties } from "react";
import type { PageContentSection } from "../../../config/pageSections.js";
import type { SectionFont } from "../../../config/sectionFont.js";
import { PageSectionShader } from "./PageSectionShader";
import "./PageSectionsView.css";

export function fontStyle(value?: SectionFont) {
  if (!value) {
    return;
  }
  const { variant: _, fontStylesheet: __, ...style } = value;
  return style as CSSProperties;
}

export function PageSectionsView({
  sections,
  hero = false,
}: {
  sections?: PageContentSection[];
  hero?: boolean;
}) {
  return (
    sections
      ?.filter((s) => (s.placement === "hero") === hero)
      .map((section) => {
        const Heading = hero ? "h1" : "h2";
        const Tag = section.placement === "footer" ? "footer" : "section";
        return (
          <Tag
            className={`site-section site-section--${section.placement}`}
            id={section.anchor}
            key={section.id}
          >
            {[
              ...new Set([
                section.headingFont?.fontStylesheet,
                section.bodyFont?.fontStylesheet,
              ]),
            ]
              .filter((href): href is string => typeof href === "string")
              .map((href) => (
                <link href={href} key={href} rel="stylesheet" />
              ))}
            {section.shader ? (
              <PageSectionShader
                opacity={(section.shaderOpacity ?? 40) / 100}
                shader={section.shader}
              />
            ) : null}
            <div
              className="site-section__copy"
              style={{
                color: section.bodyFont?.color as string | undefined,
                fontFamily: fontStyle(section.bodyFont)?.fontFamily,
              }}
            >
              {section.eyebrow ? (
                <p className="site-section__eyebrow">{section.eyebrow}</p>
              ) : null}
              {section.heading ? (
                <Heading style={fontStyle(section.headingFont)}>
                  {section.heading}
                </Heading>
              ) : null}
              {section.body ? (
                <p
                  className="site-section__body"
                  style={fontStyle(section.bodyFont)}
                >
                  {section.body}
                </p>
              ) : null}
              {section.href && section.linkLabel ? (
                <a href={section.href}>{section.linkLabel}</a>
              ) : null}
            </div>
          </Tag>
        );
      }) ?? null
  );
}
