import { Button } from "@/components/kit/Button";
import type { Story } from "@/stories/model";
import { TRUST_NOTE, TrustStamp } from "./TrustStamp";

/**
 * The story a post comes from, kept beside the draft the whole time: who
 * is making the claim, the summary, the sources, and a bias check read
 * from what the story itself says, not guessed.
 */

const biasChecks = (story: Story): string[] => {
  const checks: string[] = [TRUST_NOTE[story.trust]];
  if (story.sources.length === 0) {
    checks.push(
      "No sources are listed. Open the full text before you quote it."
    );
  } else if (story.sources.length === 1) {
    checks.push("One source only. Nobody else has confirmed it yet.");
  } else {
    checks.push(
      `${story.sources.length} sources. Check they aren't all repeating one release.`
    );
  }
  if (!story.url) {
    checks.push(
      "No full text to link to. Name where it came from in your post."
    );
  }
  return checks;
};

export function SourcePanel({ story }: { story: Story }) {
  return (
    <aside aria-label="Source" className="source">
      <div className="source__meta">
        <TrustStamp trust={story.trust} />
        <span className="hint">{story.publishedAt}</span>
      </div>
      {story.image ? (
        <img
          alt=""
          className="source__image"
          height={180}
          src={story.image}
          width={320}
        />
      ) : null}
      <h2 className="source__title">{story.title}</h2>
      <p className="source__summary">{story.summary}</p>
      {story.sources.length ? (
        <ul className="source__list">
          {story.sources.map((s) => (
            <li key={`${s.name}-${s.url}`}>
              {s.url ? (
                <a href={s.url} rel="noopener" target="_blank">
                  {s.name}
                </a>
              ) : (
                s.name
              )}
            </li>
          ))}
        </ul>
      ) : null}
      {story.url ? (
        <Button
          href={story.url}
          rel="noopener"
          target="_blank"
          variant="teritiary"
        >
          Read the full text
        </Button>
      ) : null}
      <section aria-label="Bias check" className="bias" id="bias">
        <h3 className="bias__title">Bias check</h3>
        <ul className="bias__list">
          {biasChecks(story).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>
    </aside>
  );
}
