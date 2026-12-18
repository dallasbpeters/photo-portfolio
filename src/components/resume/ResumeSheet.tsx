import "./ResumeSheet.css";
import { type CSSProperties, useEffect } from "react";
import { type BackdropArea, hasBackdrop } from "../../../config/resumeBackdrop";
import {
  dateRange,
  linesOf,
  PAGE_SIZES,
  type ResumeData,
  type ResumeDoc,
  type ResumeItem,
  type ResumeSection,
  type ResumeStyle,
  skillsOf,
} from "../../../config/resumePage";
import { resolveResumeStyle } from "../../../config/resumeThemes";
import { findFont } from "../../../config/theme";
import { loadFont } from "../../theme/fonts";
import { ResumeBackdrop } from "./ResumeBackdrop";

const stackOf = (font: string): string =>
  findFont(font)?.stack ?? "ui-sans-serif, system-ui, sans-serif";

/** The theme's settings as the custom properties ResumeSheet.css reads. */
const sheetVars = (style: ResumeStyle, doc: ResumeDoc): CSSProperties => {
  const page = PAGE_SIZES[doc.page];
  return {
    "--cv-accent": style.accent,
    "--cv-band-fill": style.bandFill,
    "--cv-band-ink": style.bandInk,
    "--cv-base": `${style.baseSize}pt`,
    "--cv-body-font": stackOf(style.bodyFont),
    "--cv-heading-font": stackOf(style.headingFont),
    "--cv-heading-weight": style.headingWeight,
    "--cv-ink": style.ink,
    "--cv-leading": style.lineHeight,
    "--cv-margin": `${style.margin}in`,
    "--cv-muted": style.muted,
    "--cv-name": `${style.nameSize}pt`,
    "--cv-page-height": `${page.height}in`,
    "--cv-page-width": `${page.width}in`,
    "--cv-panel": `${style.panelOpacity}%`,
    "--cv-paper": style.paper,
    "--cv-photo": `${style.photoSize}in`,
    "--cv-radius": `${style.radius}pt`,
    "--cv-side": `${style.sideWidth}%`,
    "--cv-side-fill": style.sideFill,
    "--cv-side-ink": style.sideInk,
    "--cv-space": style.spacing,
  } as CSSProperties;
};

const HAS_SCHEME = /^[a-z]+:/i;
const PARAGRAPH_BREAK = /\n\s*\n/;
/** CSS pixels to the inch, as the sheet is drawn. */
const PX_PER_INCH = 96;

const hrefOf = (value: string): string =>
  HAS_SCHEME.test(value) ? value : `https://${value}`;

interface Contact {
  href?: string;
  label: string;
  value: string;
}

const contactsOf = (data: ResumeData): Contact[] =>
  [
    { href: `mailto:${data.email}`, label: "Email", value: data.email },
    { href: `tel:${data.phone}`, label: "Phone", value: data.phone },
    { label: "Location", value: data.location },
    { href: hrefOf(data.website), label: "Website", value: data.website },
    ...data.links.map((link) => ({
      href: hrefOf(link.url),
      label: link.label || "Link",
      value: link.url,
    })),
  ].filter((contact) => contact.value.trim());

function ContactLine({ contact }: { contact: Contact }) {
  return contact.href ? (
    <a className="cv-sheet__contact-value" href={contact.href}>
      {contact.value}
    </a>
  ) : (
    <span className="cv-sheet__contact-value">{contact.value}</span>
  );
}

function Contacts({ data, stacked }: { data: ResumeData; stacked: boolean }) {
  const contacts = contactsOf(data);
  if (contacts.length === 0) {
    return null;
  }
  return (
    <ul
      className={`cv-sheet__contacts ${stacked ? "cv-sheet__contacts--stacked" : ""}`}
    >
      {contacts.map((contact) => (
        <li className="cv-sheet__contact" key={contact.label + contact.value}>
          {stacked ? (
            <span className="cv-sheet__contact-label">{contact.label}</span>
          ) : null}
          <ContactLine contact={contact} />
        </li>
      ))}
    </ul>
  );
}

function Entry({ item }: { item: ResumeItem }) {
  const dates = dateRange(item.start, item.end);
  const meta = [item.org, item.place].filter((part) => part.trim());
  const bullets = linesOf(item.detail);
  return (
    <div className="cv-entry">
      <p className="cv-entry__dates">{dates}</p>
      <div className="cv-entry__head">
        <h3 className="cv-entry__title">{item.title}</h3>
        {meta.length > 0 ? (
          <p className="cv-entry__meta">{meta.join(" · ")}</p>
        ) : null}
      </div>
      {bullets.length > 0 ? (
        <ul className="cv-entry__bullets">
          {bullets.map((line, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: lines have no identity of their own
            <li className="cv-entry__bullet" key={index}>
              {line}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function Skills({ items }: { items: ResumeItem[] }) {
  return (
    <div className="cv-skills">
      {items.map((item) => (
        <div className="cv-skills__group" key={item.id}>
          {item.title.trim() ? (
            <h3 className="cv-skills__label">{item.title}</h3>
          ) : null}
          <ul className="cv-skills__list">
            {skillsOf(item.detail).map((skill) => (
              <li className="cv-skills__skill" key={skill}>
                {skill}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function List({ items }: { items: ResumeItem[] }) {
  return (
    <ul className="cv-list">
      {items.map((item) => (
        <li className="cv-list__item" key={item.id}>
          <span className="cv-list__title">{item.title}</span>
          {item.org.trim() ? (
            <span className="cv-list__meta">{item.org}</span>
          ) : null}
          {dateRange(item.start, item.end) ? (
            <span className="cv-list__date">
              {dateRange(item.start, item.end)}
            </span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function Paragraphs({ text }: { text: string }) {
  return (
    <div className="cv-text">
      {text
        .split(PARAGRAPH_BREAK)
        .map((para) => para.trim())
        .filter(Boolean)
        .map((para) => (
          <p className="cv-text__para" key={para}>
            {para}
          </p>
        ))}
    </div>
  );
}

function Section({ section }: { section: ResumeSection }) {
  const items = section.items.filter((item) =>
    [item.title, item.org, item.detail].some((v) => v.trim())
  );
  return (
    <section className="cv-sheet__section">
      <h2 className="cv-sheet__title">{section.title}</h2>
      <div className="cv-sheet__section-body">
        {section.kind === "text" ? <Paragraphs text={section.text} /> : null}
        {section.kind === "entries"
          ? items.map((item) => <Entry item={item} key={item.id} />)
          : null}
        {section.kind === "skills" ? <Skills items={items} /> : null}
        {section.kind === "list" ? <List items={items} /> : null}
      </div>
    </section>
  );
}

function Header({
  data,
  showContacts,
  photo,
  style,
}: {
  data: ResumeData;
  photo: boolean;
  showContacts: boolean;
  style: ResumeStyle;
}) {
  const photoPx = Math.round(style.photoSize * PX_PER_INCH);
  return (
    <header className="cv-sheet__header">
      <Backdrop at={["header"]} style={style} />
      {photo ? (
        <img
          alt=""
          className="cv-sheet__photo"
          height={photoPx}
          src={data.photoUrl}
          width={photoPx}
        />
      ) : null}
      <div className="cv-sheet__identity">
        <h1 className="cv-sheet__name">{data.name || "Your name"}</h1>
        {data.headline.trim() ? (
          <p className="cv-sheet__headline">{data.headline}</p>
        ) : null}
        {showContacts ? <Contacts data={data} stacked={false} /> : null}
      </div>
    </header>
  );
}

const modifiers = (style: ResumeStyle): string =>
  [
    `cv-sheet--${style.layout}`,
    `cv-sheet--header-${style.header}`,
    `cv-sheet--titles-${style.titleStyle}`,
    `cv-sheet--dates-${style.dateStyle}`,
    `cv-sheet--skills-${style.skillStyle}`,
    `cv-sheet--bullets-${style.bullet}`,
    `cv-sheet--photo-${style.photo}`,
    `cv-sheet--panel-${style.panel}`,
  ].join(" ");

/** The resume's colors, for a Studio picture that has none of its own. */
const paletteOf = (style: ResumeStyle): string[] => [
  ...new Set([style.accent, style.bandFill, style.sideFill, style.paper]),
];

/** The backdrop, when it belongs in this part of the sheet. */
function Backdrop({ at, style }: { at: BackdropArea[]; style: ResumeStyle }) {
  return at.includes(style.backdrop.area) && hasBackdrop(style.backdrop) ? (
    <ResumeBackdrop backdrop={style.backdrop} palette={paletteOf(style)} />
  ) : null;
}

/** Loads the theme's two faces, so the sheet is not measured in a fallback. */
export const useResumeFonts = (style: ResumeStyle): void => {
  useEffect(() => {
    for (const font of [style.headingFont, style.bodyFont]) {
      const found = findFont(font);
      if (found) {
        void loadFont(found.id);
      }
    }
  }, [style.headingFont, style.bodyFont]);
};

/** One resume, drawn at its printed size: 96 CSS pixels to the inch. */
export function ResumeSheet({ doc }: { doc: ResumeDoc }) {
  const style = resolveResumeStyle(doc);
  useResumeFonts(style);
  const { data } = doc;
  const shown = data.sections.filter((section) => !section.hidden);
  const hasSide =
    style.layout === "sidebar-left" || style.layout === "sidebar-right";
  const contactsInSide = hasSide && style.contactPlace === "side";
  const photo = style.photo !== "none" && Boolean(data.photoUrl.trim());
  const sideSections = hasSide ? shown.filter((s) => s.column === "side") : [];
  const mainSections = hasSide
    ? shown.filter((s) => s.column !== "side")
    : shown;
  const headerInMain = hasSide && style.header !== "band";
  // With no side column, a backdrop meant for it covers the page.
  const pageAreas: BackdropArea[] = hasSide ? ["page"] : ["page", "side"];

  return (
    <article
      className={`cv-sheet ${modifiers(style)}`}
      style={sheetVars(style, doc)}
    >
      <Backdrop at={pageAreas} style={style} />
      {headerInMain ? null : (
        <Header
          data={data}
          photo={photo}
          showContacts={!contactsInSide}
          style={style}
        />
      )}
      <div className="cv-sheet__body">
        {hasSide ? (
          <aside className="cv-sheet__side">
            <Backdrop at={["side"]} style={style} />
            {contactsInSide ? (
              <section className="cv-sheet__section">
                <h2 className="cv-sheet__title">Contact</h2>
                <Contacts data={data} stacked />
              </section>
            ) : null}
            {sideSections.map((section) => (
              <Section key={section.id} section={section} />
            ))}
          </aside>
        ) : null}
        <div className="cv-sheet__main">
          {headerInMain ? (
            <Header
              data={data}
              photo={photo}
              showContacts={!contactsInSide}
              style={style}
            />
          ) : null}
          {mainSections.map((section) => (
            <Section key={section.id} section={section} />
          ))}
        </div>
      </div>
    </article>
  );
}
