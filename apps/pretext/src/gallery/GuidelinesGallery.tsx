import StarIcon from "@hugeicons-pro/core-stroke-sharp/StarIcon";
import type { ReactNode } from "react";
import { Badge, type BadgeVariant } from "../kit/Badge";
import { Button } from "../kit/Button";
import { Tag, type TagVariant } from "../kit/Tag";
import { Text } from "../kit/Text";
import "./GuidelinesGallery.css";

/** Badges say what state a stage or item is in. One meaning each. */
const BADGES: [BadgeVariant, ReactNode, string][] = [
  ["active", "In progress", "The stage or item you are working on now."],
  ["success", "Approved", "Approved by you in Results & Findings."],
  [
    "info",
    "Key",
    "A Key finding: Pretext searches the literature for it, for the Discussion. Always with the star.",
  ],
  [
    "optional",
    "Results only",
    "Approved for the Results section only, or an optional input.",
  ],
  ["ai", undefined, "Drafted by AI and not yet edited by you."],
  ["warning", "2 Issues to Resolve", "Needs your attention before you go on."],
  ["error", "1 failed upload", "Something failed and needs redoing."],
  ["provided", "3 passages", "Something you supplied or linked."],
  [
    "current-stage-complete",
    "12 of 12 results reviewed",
    "A finished stage, saying what it produced.",
  ],
  ["ready-to-open", undefined, "A stage you can open now."],
  [
    "not-yet-available",
    undefined,
    "A stage that opens once an earlier one is done.",
  ],
];

/** Tags say where one paper or result stands in its review. */
const TAGS: [TagVariant, string][] = [
  [
    "needs-full-text",
    "The paper has no readable text yet. Add a PDF or paste it.",
  ],
  ["ready-to-review", "Text is in; read it and link passages."],
  ["reviewed", "Read and marked reviewed."],
  ["not-reviewed", "A result nobody has decided on yet."],
  ["shortlisted", "Kept as evidence for a finding or topic."],
  ["excluded", "Left out on purpose. Undo by including it again."],
  ["needs-attention", "Flagged: something changed or is missing."],
];

const BUTTONS: [string, ReactNode, string][] = [
  [
    "primary",
    <Button key="p">Continue to Evidence Screening</Button>,
    "The one step forward on a screen. Never more than one filled button in view.",
  ],
  [
    "ghost",
    <Button key="g" variant="ghost">
      Rework section
    </Button>,
    "Secondary actions that do real work: Rework, View digest, Export.",
  ],
  [
    "no-border-text",
    <Button key="t" variant="no-border-text">
      Back to Full Text Review
    </Button>,
    "Quiet actions and ways back: History, Show all, Back to a stage.",
  ],
];

const TYPE: [Parameters<typeof Text>[0]["variant"], string, string][] = [
  ["h1", "Page title", "One per page: the stage or screen name."],
  ["h3", "Section", "Major divisions inside a page or manual chapter."],
  ["h4", "Subsection", "Groups within a section."],
  [
    "section-heading",
    "Label heading",
    "Card titles, panel groups, entry titles.",
  ],
  ["body", "Body", "Reading text and instructions."],
  ["small", "Caption", "Counts, dates, sources and hints. Never below 12px."],
];

/**
 * The rules behind the kit: what each pill means, the three button styles,
 * the type scale and the one notice. New screens follow these.
 */
export function GuidelinesGallery() {
  return (
    <section aria-labelledby="guidelines-title" className="guidelines">
      <h2 className="status-gallery__title" id="guidelines-title">
        Guidelines
      </h2>

      <Text as="h3" variant="section-heading">
        Badges: the state of a stage or item
      </Text>
      <table className="guidelines__table">
        <tbody>
          {BADGES.map(([variant, text, meaning]) => (
            <tr key={variant}>
              <td>
                <Badge
                  icon={variant === "info" ? StarIcon : undefined}
                  variant={variant}
                >
                  {text}
                </Badge>
              </td>
              <td>{meaning}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <Text as="h3" variant="section-heading">
        Tags: where one paper or result stands
      </Text>
      <table className="guidelines__table">
        <tbody>
          {TAGS.map(([variant, meaning]) => (
            <tr key={variant}>
              <td>
                <Tag variant={variant} />
              </td>
              <td>{meaning}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Text variant="small">
        Every pill pairs its colour with an icon and a word, so none relies on
        colour alone. Pill text is the caption size, and every pill's text meets
        4.5:1 against its fill.
      </Text>

      <Text as="h3" variant="section-heading">
        Buttons: three styles, one radius
      </Text>
      <table className="guidelines__table">
        <tbody>
          {BUTTONS.map(([name, sample, meaning]) => (
            <tr key={name}>
              <td>{sample}</td>
              <td>{meaning}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Text variant="small">
        Destructive actions use the danger versions of ghost or text buttons and
        come with an Undo toast of at least 60 seconds. Buttons, fields and tabs
        are at least 44px tall on touch screens and in forms.
      </Text>

      <Text as="h3" variant="section-heading">
        Type scale
      </Text>
      <table className="guidelines__table">
        <tbody>
          {TYPE.map(([variant, name, use]) => (
            <tr key={name}>
              <td>
                <Text variant={variant}>{name}</Text>
              </td>
              <td>{use}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <Text as="h3" variant="section-heading">
        Notices
      </Text>
      <Text className="notice" variant="small">
        One notice style for every empty state and guidance note: an info mark,
        caption text, left-aligned. A dismissible Start here line opens each
        stage until the person closes it.
      </Text>
    </section>
  );
}
