import "./ResumeSheet.css";
import { type CSSProperties, useEffect } from "react";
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

const stackOf = (font: string): string =>
  findFont(font)?.stack ?? "ui-sans-serif, system-ui, sans-serif";

/** The theme's settings as the custom properties ResumeSheet.css reads. */
const sheetVars = (style: ResumeStyle, doc: ResumeDoc): CSSProperties => {
  const page = PAGE_SIZES[doc.page];
  return {
    "--resume-accent": style.accent,
    "--resume-band-fill": style.bandFill,
    "--resume-band-ink": style.bandInk,
    "--resume-base": `${style.baseSize}pt`,
    "--resume-body-font": stackOf(style.bodyFont),
    "--resume-heading-font": stackOf(style.headingFont),
    "--resume-heading-weight": style.headingWeight,
    "--resume-ink": style.ink,
    "--resume-leading": style.lineHeight,
    "--resume-margin": `${style.margin}in`,
    "--resume-muted": style.muted,
    "--resume-name": `${style.nameSize}pt`,
    "--resume-page-height": `${page.height}in`,
    "--resume-page-width": `${page.width}in`,
    "--resume-paper": style.paper,
    "--resume-side": `${style.sideWidth}%`,
    "--resume-side-fill": style.sideFill,
    "--resume-side-ink": style.sideInk,
    "--resume-space": style.spacing,
  } as CSSProperties;
};

const HAS_SCHEME = /^[a-z]+:/i;
const PARAGRAPH_BREAK = /\n\s*\n/;
/** The printed photo's size in CSS pixels: 0.95in. */
const PHOTO_PX = 91;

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
    <a className="resume-sheet__contact-value" href={contact.href}>
      {contact.value}
    </a>
  ) : (
    <span className="resume-sheet__contact-value">{contact.value}</span>
  );
}

function Contacts({ data, stacked }: { data: ResumeData; stacked: boolean }) {
  const contacts = contactsOf(data);
  if (contacts.length === 0) {
    return null;
  }
  return (
    <ul
      className={`resume-sheet__contacts ${stacked ? "resume-sheet__contacts--stacked" : ""}`}
    >
      {contacts.map((contact) => (
        <li
          className="resume-sheet__contact"
          key={contact.label + contact.value}
        >
          {stacked ? (
            <span className="resume-sheet__contact-label">{contact.label}</span>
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
    <div className="resume-entry">
      <p className="resume-entry__dates">{dates}</p>
      <div className="resume-entry__head">
        <h3 className="resume-entry__title">{item.title}</h3>
        {meta.length > 0 ? (
          <p className="resume-entry__meta">{meta.join(" · ")}</p>
        ) : null}
      </div>
      {bullets.length > 0 ? (
        <ul className="resume-entry__bullets">
          {bullets.map((line, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: lines have no identity of their own
            <li className="resume-entry__bullet" key={index}>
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
    <div className="resume-skills">
      {items.map((item) => (
        <div className="resume-skills__group" key={item.id}>
          {item.title.trim() ? (
            <h3 className="resume-skills__label">{item.title}</h3>
          ) : null}
          <ul className="resume-skills__list">
            {skillsOf(item.detail).map((skill) => (
              <li className="resume-skills__skill" key={skill}>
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
    <ul className="resume-list">
      {items.map((item) => (
        <li className="resume-list__item" key={item.id}>
          <span className="resume-list__title">{item.title}</span>
          {item.org.trim() ? (
            <span className="resume-list__meta">{item.org}</span>
          ) : null}
          {dateRange(item.start, item.end) ? (
            <span className="resume-list__date">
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
    <div className="resume-text">
      {text
        .split(PARAGRAPH_BREAK)
        .map((para) => para.trim())
        .filter(Boolean)
        .map((para) => (
          <p className="resume-text__para" key={para}>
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
    <section className="resume-sheet__section">
      <h2 className="resume-sheet__title">{section.title}</h2>
      <div className="resume-sheet__section-body">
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
}: {
  data: ResumeData;
  photo: boolean;
  showContacts: boolean;
}) {
  return (
    <header className="resume-sheet__header">
      {photo ? (
        <img
          alt=""
          className="resume-sheet__photo"
          height={PHOTO_PX}
          src={data.photoUrl}
          width={PHOTO_PX}
        />
      ) : null}
      <div className="resume-sheet__identity">
        <h1 className="resume-sheet__name">{data.name || "Your name"}</h1>
        {data.headline.trim() ? (
          <p className="resume-sheet__headline">{data.headline}</p>
        ) : null}
        {showContacts ? <Contacts data={data} stacked={false} /> : null}
      </div>
    </header>
  );
}

const modifiers = (style: ResumeStyle): string =>
  [
    `resume-sheet--${style.layout}`,
    `resume-sheet--header-${style.header}`,
    `resume-sheet--titles-${style.titleStyle}`,
    `resume-sheet--dates-${style.dateStyle}`,
    `resume-sheet--skills-${style.skillStyle}`,
    `resume-sheet--bullets-${style.bullet}`,
    `resume-sheet--photo-${style.photo}`,
  ].join(" ");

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

  return (
    <article
      className={`resume-sheet ${modifiers(style)}`}
      style={sheetVars(style, doc)}
    >
      {headerInMain ? null : (
        <Header data={data} photo={photo} showContacts={!contactsInSide} />
      )}
      <div className="resume-sheet__body">
        {hasSide ? (
          <aside className="resume-sheet__side">
            {contactsInSide ? (
              <section className="resume-sheet__section">
                <h2 className="resume-sheet__title">Contact</h2>
                <Contacts data={data} stacked />
              </section>
            ) : null}
            {sideSections.map((section) => (
              <Section key={section.id} section={section} />
            ))}
          </aside>
        ) : null}
        <div className="resume-sheet__main">
          {headerInMain ? (
            <Header data={data} photo={photo} showContacts={!contactsInSide} />
          ) : null}
          {mainSections.map((section) => (
            <Section key={section.id} section={section} />
          ))}
        </div>
      </div>
    </article>
  );
}
