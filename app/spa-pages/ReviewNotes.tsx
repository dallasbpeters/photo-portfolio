import { cn } from "@/lib/utils";
import { PageContent } from "../../cms/PageContent";
import { PinWcagLinks } from "../../components/review/PinWcagLinks";
import { ReviewConceptPreview } from "../../components/review/ReviewConceptPreview";
import {
  isRichTextEmpty,
  type RichText,
  type TextBlock,
  textToBlocks,
} from "../../config/proposal";
import { PIN_LABELS, type ReviewScreen } from "../../config/review";
import { NoteResponse } from "./ReviewNoteResponse";
import { isClickInsideNote } from "./reviewPinFocus";

export const noteId = (id: string): string => `note-${id}`;
export const pinId = (id: string): string => `pin-${id}`;

/**
 * A screen's notes, numbered as its pins are. Beside a picture, a note
 * points at its pin: anywhere on the note with a pointer, its number with a
 * keyboard.
 */
export function Notes({
  firstNumber,
  onPick,
  pins,
  screenId,
  shown,
}: {
  firstNumber: number;
  onPick?: (id: string) => void;
  pins: ReviewScreen["pins"];
  /** The screen the notes are on; given, each note takes the client's answer. */
  screenId?: string;
  shown?: string | null;
}) {
  return (
    <ol className="review-page__notes">
      {pins.map((pin, i) => {
        const n = firstNumber + i;
        const badge = `review-page__note-n review-page__note-n--${pin.kind}`;
        return (
          // biome-ignore lint/a11y/noNoninteractiveElementInteractions: the whole note is the easy target; its number is the button a keyboard reaches
          // biome-ignore lint/a11y/useKeyWithClickEvents: as above
          <li
            className={cn(
              "review-page__note",
              onPick && "review-page__note--pick",
              shown === pin.id && "review-page__note--shown"
            )}
            id={noteId(pin.id)}
            key={pin.id}
            onClick={(event) => {
              if (onPick && !isClickInsideNote(event)) {
                onPick(pin.id);
              }
            }}
          >
            {onPick ? (
              <button
                aria-label={`Show note ${n} on the screenshot`}
                className={badge}
                onClick={() => onPick(pin.id)}
                type="button"
              >
                {n}
              </button>
            ) : (
              <span className={badge}>{n}</span>
            )}
            <div>
              <p className="review-page__note-title">
                {pin.title || "Note"}
                <span className="review-page__note-kind">
                  {kindLabel(pin.kind)}
                </span>
              </p>
              {isRichTextEmpty(pin.body) ? null : (
                <div className="review-page__note-body">
                  <Prose text={pin.body} />
                </div>
              )}
              <PinWcagLinks
                className="review-page__note-wcag"
                wcag={pin.wcag}
              />
              {pin.concepts?.map((concept) => (
                <ReviewConceptPreview concept={concept} key={concept.id} />
              ))}
              {screenId === undefined || pin.kind === "praise" ? null : (
                <NoteResponse pinId={pin.id} screenId={screenId} />
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

const kindLabel = (kind: ReviewScreen["pins"][number]["kind"]): string =>
  PIN_LABELS[kind];

export function Prose({ text }: { text: RichText }) {
  if (typeof text !== "string") {
    return <PageContent doc={text} />;
  }
  return (
    <>
      {textToBlocks(text).map((block, index) => (
        <ProseBlock block={block} key={blockKey(block, index)} />
      ))}
    </>
  );
}

function ProseBlock({ block }: { block: TextBlock }) {
  if (block.kind === "list") {
    return (
      <ul className="review-page__list">
        {block.items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    );
  }
  return <p className="review-page__prose">{block.text}</p>;
}

const blockKey = (block: TextBlock, index: number): string =>
  block.kind === "list"
    ? `list-${index}-${block.items[0] ?? ""}`
    : `p-${index}-${block.text.slice(0, 24)}`;
