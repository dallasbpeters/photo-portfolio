import HelpCircleIcon from "@hugeicons-pro/core-stroke-sharp/HelpCircleIcon";
import { useState } from "react";
import { Button } from "../kit/Button";
import { Dialog } from "../kit/Dialog";
import { Divider } from "../kit/Divider";
import { Input } from "../kit/Input";
import { Link } from "../kit/Link";
import { Text } from "../kit/Text";
import { AppIcon } from "./AppIcon";
import { chapters, type ManualChapter, topics } from "./manualChapters";
import "./Manual.css";

function matchesSearch(chapter: ManualChapter, query: string) {
  return [
    chapter.title,
    chapter.intro,
    chapter.ideas,
    ...chapter.how,
    chapter.tips,
    chapter.watch,
  ]
    .join(" ")
    .toLowerCase()
    .includes(query.trim().toLowerCase());
}

export function Manual() {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState("setup");
  const matches = chapters.filter((item) => matchesSearch(item, query));
  const chapter = matches.find((item) => item.id === selected) ?? matches[0];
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
                variant={chapter?.id === item.id ? "primary" : "no-border-text"}
              >
                {item.title}
              </Button>
              {chapter?.id === item.id && (
                <ul className="manual__topics">
                  {topics.map(([id, label]) => (
                    <li key={id}>
                      <Button
                        onClick={() => jump(`manual-${id}`)}
                        variant="no-border-text"
                      >
                        {label}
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
          <Dialog
            showActions={false}
            showCloseButton
            title="Pretext Help"
            trigger={
              <Button
                leadingIcon={<AppIcon icon={HelpCircleIcon} />}
                variant="no-border"
              >
                Can’t find it? Pretext Help
              </Button>
            }
          >
            <Text>
              Search the manual for a task, such as “shortlist” or “upload”. For
              help identifying a control,{" "}
              <Link href="#/kit">open the component kit</Link>.
            </Text>
          </Dialog>
        </header>
        {chapter ? (
          <article aria-labelledby="manual-chapter" className="manual__article">
            <Text as="h2" id="manual-chapter" tabIndex={-1} variant="h3">
              {chapter.title}
            </Text>
            <Divider />
            <Text>{chapter.intro}</Text>
            {topics.map(([id, label]) => (
              <section key={id}>
                <Text
                  as="h3"
                  id={`manual-${id}`}
                  tabIndex={-1}
                  variant="section-heading"
                >
                  {label}
                </Text>
                {id === "how" ? (
                  <ol className="manual__steps">
                    {chapter.how.map((step) => (
                      <li key={step}>
                        <Text>{step}</Text>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <Text>{chapter[id]}</Text>
                )}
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
