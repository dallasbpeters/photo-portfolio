import { useEffect, useState } from "react";
import { Button } from "../kit/Button";
import { Divider } from "../kit/Divider";
import { Input } from "../kit/Input";
import { Link } from "../kit/Link";
import { Text } from "../kit/Text";
import { chapters, matchesSearch } from "./manualChapters";
import "./Manual.css";

function sectionId(title: string) {
  return `manual-${title.toLowerCase().replaceAll(" ", "-")}`;
}

/** Sentence ends: a stop, then space, then a capital or an opening quote. */
const SENTENCE_BREAK = /(?<=[.!?])\s+(?=[A-Z"(])/;
/** Entries with at least this many sentences become a summary and a list. */
const LIST_FROM = 4;

/**
 * A manual entry. A long one keeps its first sentence as a one-line summary
 * and lists the rest, one point per sentence, so it can be scanned.
 */
function EntryBody({ body }: { body: string }) {
  const sentences = body.split(SENTENCE_BREAK);
  if (sentences.length < LIST_FROM) {
    return <Text>{body}</Text>;
  }
  const [summary, ...points] = sentences;
  return (
    <>
      <Text>{summary}</Text>
      <ul className="manual__points">
        {points.map((point) => (
          <li key={point}>
            <Text as="span">{point}</Text>
          </li>
        ))}
      </ul>
    </>
  );
}

/** The section heading nearest the top of the window, as the reader scrolls. */
function useCurrentSection(ids: string[]) {
  const [current, setCurrent] = useState(ids[0] ?? "");
  const key = ids.join("|");
  useEffect(() => {
    const headings = key
      .split("|")
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (!headings.length) {
      return;
    }
    const update = () => {
      // The last heading above a line a fifth of the way down the window.
      const line = window.innerHeight / 5;
      const passed = headings.filter(
        (h) => h.getBoundingClientRect().top <= line
      );
      // At the foot of the page the last sections can't reach the line.
      const atEnd =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 2;
      const last = headings.at(-1) ?? headings[0];
      setCurrent((atEnd ? last : (passed.at(-1) ?? headings[0])).id);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [key]);
  return current;
}

/** Who an entry is for, named as such rather than as bare pills. */
function EntryRoles({ roles }: { roles: string[] }) {
  return (
    <Text className="manual__roles" variant="small">
      Applies to: {roles.join(", ")}
    </Text>
  );
}

export function Manual({ chapter: initial = "" }: { chapter?: string }) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(initial || "setup");
  const term = query.trim().toLowerCase();
  const matches = chapters.filter((item) => matchesSearch(item, term));
  const chapter = matches.find((item) => item.id === selected) ?? matches[0];
  const current = useCurrentSection(
    chapter?.sections.map(({ title }) => sectionId(title)) ?? []
  );
  function jump(id: string) {
    const heading = document.getElementById(id);
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: "start" });
  }
  return (
    <main className="manual">
      <nav aria-label="Manual contents" className="manual__nav">
        <Input
          label="Search the manual"
          onValueChange={setQuery}
          placeholder="Search"
          value={query}
        />
        <ul className="manual__chapters">
          {matches.map((item) => (
            <li key={item.id}>
              <Button
                aria-current={chapter?.id === item.id ? "page" : undefined}
                onClick={() => {
                  setSelected(item.id);
                  requestAnimationFrame(() => jump("manual-chapter"));
                }}
                variant="no-border-text"
              >
                {item.title}
              </Button>
              {chapter?.id === item.id && (
                <ul className="manual__topics">
                  {chapter.sections.map(({ title }) => (
                    <li key={title}>
                      <Button
                        aria-current={
                          current === sectionId(title) ? "location" : undefined
                        }
                        onClick={() => jump(sectionId(title))}
                        variant="no-border-text"
                      >
                        {title}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
        {matches.length === 0 && (
          <Button onClick={() => setQuery("")} variant="no-border">
            Clear search
          </Button>
        )}
      </nav>
      <div className="manual__reader">
        <header className="manual__head">
          <Text variant="h1">Pretext User Manual</Text>
          <Text variant="lead">
            How each stage works, with tips and things to watch out for. The
            Instructions strip on each page shows the most useful tips for that
            page.
          </Text>
          <Link href="https://pretext.viask.ai/help" target="_blank">
            Open the published Pretext manual
          </Link>
        </header>
        {chapter ? (
          <article aria-labelledby="manual-chapter" className="manual__article">
            <Text as="h2" id="manual-chapter" tabIndex={-1} variant="h2">
              {chapter.title}
            </Text>
            <Divider />
            <Text>{chapter.intro}</Text>
            {chapter.sections.map(({ title, entries }) => (
              <section key={title}>
                <Text
                  as="h3"
                  className="manual__section-title"
                  id={sectionId(title)}
                  tabIndex={-1}
                  variant="h3"
                >
                  {title}
                </Text>
                {entries.map((entry) => (
                  <div className="manual__entry" key={entry.body}>
                    <Text as="h4" variant="section-heading">
                      {entry.title}
                    </Text>
                    {entry.roles !== undefined && (
                      <EntryRoles roles={entry.roles} />
                    )}
                    <EntryBody body={entry.body} />
                  </div>
                ))}
              </section>
            ))}
          </article>
        ) : (
          <Text role="status">
            No chapters match “{query}”. Try a stage name or a task.
          </Text>
        )}
      </div>
    </main>
  );
}
