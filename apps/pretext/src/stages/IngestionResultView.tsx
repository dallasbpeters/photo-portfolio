import ArrowRight01Icon from "@hugeicons-pro/core-stroke-sharp/ArrowRight01Icon";
import { useEffect, useRef } from "react";
import { Button } from "../kit/Button";
import { Text } from "../kit/Text";
import { go, projectPath } from "../navigation";
import { Glyph } from "./Glyph";
import { ResultPreview } from "./ResultPreview";
import { resultById } from "./studyData";
import type { StudyState } from "./useStudy";
import "./IngestionResultView.css";

/**
 * A table or figure from Extracted Content, opened in the page rather than
 * a dialog: read it where you are, then back to the upload steps, or on to
 * Results & Findings to review it.
 */
export function IngestionResultView({
  id,
  project,
  state,
}: {
  id: string;
  project: string;
  state: StudyState;
}) {
  const head = useRef<HTMLElement>(null);
  // Opening moves focus here, so the keyboard lands where the page changed.
  useEffect(() => {
    if (id) {
      head.current?.focus();
    }
  }, [id]);
  const row = resultById.get(id);
  if (!row) {
    return null;
  }
  const label = state.resultLabels[id] || row.label;
  const source =
    state.files.find((f) => f.category === "results")?.name ??
    "the study results";
  return (
    <article aria-label={label} className="result-view">
      <header className="result-view__head" ref={head} tabIndex={-1}>
        <Text as="h1" variant="h2">
          {label}: {row.title.replaceAll("LMX-318", project)}
        </Text>
        <Text variant="small">Parsed from {source}.</Text>
      </header>
      <ResultPreview row={row} />
      <div className="result-view__actions">
        <Button
          onClick={() => go(projectPath(project, "results"))}
          trailingIcon={<Glyph icon={ArrowRight01Icon} />}
          variant="ghost"
        >
          Review in Results &amp; Findings
        </Button>
      </div>
    </article>
  );
}
