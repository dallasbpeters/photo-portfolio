import { Button } from "@/components/kit/Button";
import type { Story } from "@/stories/model";
import { TRUST_NOTE, TrustStamp } from "./TrustStamp";

/**
 * The story a post comes from, in one band above the writing: its picture,
 * who is making the claim, the summary and links, and beside them a bias
 * check read from what the story itself says, not guessed.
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
    <section aria-label="Source" className="source">
      {story.image ? (
        <img
          alt=""
          className="source__image"
          height={180}
          src={story.image}
          width={320}
        />
      ) : null}
      <div className="source__body">
        <div className="source__meta">
          <TrustStamp trust={story.trust} />
          <span className="hint">{story.publishedAt}</span>
        </div>
        <h2 className="source__title">{story.title}</h2>
        <p className="source__summary">{story.summary}</p>
        {story.commentary ? (
          <section aria-label="Commentary" className="source__commentary">
            <h3 className="source__commentary-title">Commentary</h3>
            {story.commentary.split("\n\n").map((para) => (
              <p className="source__commentary-text" key={para}>
                {para}
              </p>
            ))}
          </section>
        ) : null}
        <div className="source__links">
          {story.url ? (
            <Button
              href={story.url}
              rel="noopener"
              size="small"
              target="_blank"
              variant="teritiary"
            >
              Read the full text ↗
            </Button>
          ) : null}
          {story.sources.map((s) =>
            s.url ? (
              <a
                className="source__link"
                href={s.url}
                key={`${s.name}-${s.url}`}
                rel="noopener"
                target="_blank"
              >
                {s.name}
              </a>
            ) : (
              <span className="hint" key={s.name}>
                {s.name}
              </span>
            )
          )}
        </div>
      </div>
      <aside aria-label="Bias check" className="bias" id="bias">
        <h3 className="bias__title">Bias check</h3>
        <ul className="bias__list">
          {biasChecks(story).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </aside>
    </section>
  );
}
