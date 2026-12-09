import { EFFECTIVE, type LegalSection } from "@/lib/legal";

/** A legal page on the public site: its title, its date, its sections. */
export function LegalPage({
  sections,
  title,
}: {
  sections: LegalSection[];
  title: string;
}) {
  return (
    <main className="site__main">
      <article className="site__band legal">
        <p className="site__eyebrow">Last updated {EFFECTIVE}</p>
        <h1 className="site__title">{title}</h1>
        {sections.map((section) => (
          <section className="legal__section" key={section.heading}>
            <h2 className="legal__heading">{section.heading}</h2>
            {section.paragraphs.map((p) => (
              <p className="legal__text" key={p}>
                {p}
              </p>
            ))}
            {section.points ? (
              <ul className="legal__list">
                {section.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
      </article>
    </main>
  );
}
