import { X } from "lucide-react";
import { type FormEvent, useState } from "react";
import { coverModel } from "../../../config/coverModels";
import { MAX_COVER_IDEA } from "../../../config/coverScene";
import type { CoverKind } from "./barMemory";
import {
  ColorsChip,
  CountChip,
  KindChip,
  LayoutChip,
  ModelChip,
  ReferencesChip,
  SizeChip,
  StyleChip,
} from "./CoverChips";
import { coverSrc } from "./patternCovers";
import { PatternLooks } from "./PatternLooks";
import { ReferencePicker } from "./ReferencePicker";
import type { CoverStudio } from "./useCoverStudio";

/**
 * The prompt bar: what to make, in words, with every setting on a chip and
 * one button. The same bar starts from an idea, a scene or a pattern, and
 * changes a cover that was made.
 */

const PLACEHOLDER: Record<"change" | CoverKind, string> = {
  change: "What should be different? Make the hand smaller",
  idea: "What is the story about? Checking a source before you trust it",
  pattern: "",
  scene:
    "What does the picture show? A large hand holds a row of glass slides, and a beam of light runs through them",
};

const LABEL: Record<"change" | CoverKind, string> = {
  change: "What to change",
  idea: "What the story is about",
  pattern: "",
  scene: "What the picture shows",
};

const makeLabel = ({ changing, count, kind }: CoverStudio): string => {
  if (changing) {
    return "Make the change";
  }
  const what = kind === "pattern" ? "pattern" : "cover";
  return count === 1 ? `Make a ${what}` : `Make ${count} ${what}s`;
};

const costLine = (studio: CoverStudio): string => {
  const { changing, cost, kind, model, waiting } = studio;
  if (kind === "pattern" && !changing) {
    return "Free";
  }
  if (waiting > 0) {
    return `Drawing ${waiting}. Keep this tab open.`;
  }
  const unlisted = (changing ? coverModel(changing.model) : model).unlisted;
  return `${cost.replace("about", "About")}${unlisted ? " or more" : ""}`;
};

/** The references in use, over the words they go with. */
function PickedReferences({
  onOpen,
  studio,
}: {
  onOpen: () => void;
  studio: CoverStudio;
}) {
  const { model, references, setReferences } = studio;
  if (references.length === 0) {
    return null;
  }
  if (model.references === "none") {
    return (
      <p className="cover-bar__note">
        {model.label} takes no references. Yours are kept for another model.
      </p>
    );
  }
  return (
    <ul className="cover-bar__refs">
      {references.map((reference) => (
        <li className="cover-bar__ref" key={reference.url}>
          <button
            className="cover-bar__ref-open"
            onClick={onOpen}
            title="Change the references"
            type="button"
          >
            <img alt="" height={56} src={reference.url} width={80} />
            <span>
              {reference.use === "subject" && model.references === "any"
                ? "Put it in"
                : "Draw like it"}
            </span>
          </button>
          <button
            aria-label="Take this reference off"
            className="cover-bar__ref-off"
            onClick={() =>
              setReferences(references.filter((r) => r.url !== reference.url))
            }
            type="button"
          >
            <X aria-hidden size={12} />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Which cover the words will change, and the way back to a new one. */
function Changing({ studio }: { studio: CoverStudio }) {
  const { changing, startChange } = studio;
  if (!changing) {
    return null;
  }
  return (
    <div className="cover-bar__changing">
      <img alt="" height={36} src={coverSrc(changing)} width={64} />
      <span>
        Changing this cover with {coverModel(changing.model).label}. It stays,
        and a new one is made.
      </span>
      <button
        className="studio__button"
        onClick={() => startChange(null)}
        type="button"
      >
        Cancel
      </button>
    </div>
  );
}

/** The chips that matter for what is being made. */
function Chips({
  onReferences,
  studio,
}: {
  onReferences: () => void;
  studio: CoverStudio;
}) {
  if (studio.changing) {
    return <ColorsChip studio={studio} />;
  }
  if (studio.kind === "pattern") {
    return (
      <>
        <KindChip studio={studio} />
        <SizeChip studio={studio} />
        <CountChip studio={studio} />
        <ColorsChip studio={studio} />
        <LayoutChip studio={studio} />
      </>
    );
  }
  return (
    <>
      <KindChip studio={studio} />
      <ReferencesChip onOpen={onReferences} studio={studio} />
      <ModelChip studio={studio} />
      <SizeChip studio={studio} />
      <CountChip studio={studio} />
      <ColorsChip studio={studio} />
      <StyleChip studio={studio} />
    </>
  );
}

export function CoverBar({
  onMade,
  studio,
}: {
  /** Making has started: bring the newest covers into view. */
  onMade: () => void;
  studio: CoverStudio;
}) {
  const [choosing, setChoosing] = useState(false);
  const mode = studio.changing ? "change" : studio.kind;
  const send = () => {
    if (studio.ready) {
      studio.submit();
      onMade();
    }
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    send();
  };
  return (
    <form
      aria-label="Make a cover"
      className="cover-bar"
      data-mode={mode}
      onSubmit={submit}
    >
      <Changing studio={studio} />
      {mode === "idea" || mode === "scene" ? (
        <PickedReferences onOpen={() => setChoosing(true)} studio={studio} />
      ) : null}
      {mode === "pattern" ? (
        <PatternLooks studio={studio} />
      ) : (
        <textarea
          aria-label={LABEL[mode]}
          className="cover-bar__words"
          maxLength={mode === "change" ? 400 : MAX_COVER_IDEA}
          onChange={(e) => studio.onText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              send();
            }
          }}
          placeholder={PLACEHOLDER[mode]}
          ref={studio.box}
          rows={2}
          value={studio.text}
        />
      )}
      <div className="cover-bar__foot">
        <div className="cover-bar__chips">
          <Chips onReferences={() => setChoosing(true)} studio={studio} />
        </div>
        <div className="cover-bar__go">
          <span aria-live="polite" className="cover-bar__cost">
            {costLine(studio)}
          </span>
          <button
            className="studio__button studio__button--primary"
            disabled={!studio.ready}
            type="submit"
          >
            {makeLabel(studio)}
          </button>
        </div>
      </div>
      <ReferencePicker
        model={studio.model}
        onChange={studio.setReferences}
        onOpenChange={setChoosing}
        open={choosing}
        references={studio.references}
      />
    </form>
  );
}
