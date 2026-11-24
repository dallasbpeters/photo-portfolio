import ArrowRight01Icon from "@hugeicons-pro/core-stroke-sharp/ArrowRight01Icon";
import File01Icon from "@hugeicons-pro/core-stroke-sharp/File01Icon";
import { type ReactNode, useState } from "react";
import { Button } from "../kit/Button";
import { Checkbox } from "../kit/Checkbox";
import { Input } from "../kit/Input";
import { Select } from "../kit/Select";
import { Text } from "../kit/Text";
import { Textarea } from "../kit/Textarea";
import { AccordionStack } from "./AccordionStack";
import type { DraftView } from "./DraftingPanels";
import { Glyph } from "./Glyph";
import { StageTip } from "./StudyTips";
import {
  chapterTypes,
  citationStyles,
  contributionRoleOptions,
  type DraftingSetup,
  spellings,
  voices,
} from "./studyData";
import {
  approvedFindings,
  type StudyState,
  type UpdateStudy,
} from "./useStudy";
import "./DraftingSetup.css";

const DIGITS = /^\d{0,2}$/;

const toggle = (list: string[], id: string, on: boolean) =>
  on ? list.filter((x) => x !== id) : [...new Set([...list, id])];

const labelOf = (
  options: readonly { label: string; value: string }[],
  value: string
) => options.find((o) => o.value === value)?.label ?? value;

function Step({ letter }: { letter: string }) {
  return (
    <span aria-hidden className="drafting-setup__step">
      {letter}
    </span>
  );
}

/** What a closed section holds, beside its title. */
function Summary({ children }: { children: ReactNode }) {
  return (
    <Text as="span" className="drafting-setup__summary" variant="small">
      {children}
    </Text>
  );
}

function TypeAndTarget({
  set,
  setup,
}: {
  set: (change: Partial<DraftingSetup>) => void;
  setup: DraftingSetup;
}) {
  const chapterType =
    chapterTypes.find((c) => c.value === setup.chapterType) ?? chapterTypes[0];
  return (
    <div className="drafting-setup__fields">
      <div className="drafting-setup__record">
        <Glyph icon={File01Icon} />
        <div>
          <Text as="h3" variant="section-heading">
            Thesis Chapter
          </Text>
          <Text variant="small">The manuscript record type is fixed.</Text>
        </div>
      </div>
      <Input
        description="Check your institution's thesis regulations for length and formatting."
        icon={null}
        label="Institution"
        onValueChange={(institution) => set({ institution })}
        placeholder="e.g., University of Glasgow"
        showLabel
        type="text"
        value={setup.institution}
        variant="text-field"
      />
      <div className="drafting-setup__field">
        <Select
          label="Chapter type"
          onValueChange={(value) => set({ chapterType: value })}
          options={chapterTypes.map(({ label, value }) => ({ label, value }))}
          showLabel
          value={chapterType.value}
        />
        <Text className="drafting-setup__hint" variant="small">
          {chapterType.description}
        </Text>
      </div>
      <Input
        className="drafting-setup__number"
        description="Used for table and figure numbering (e.g. Table 4.1) and cross-references."
        icon={null}
        inputMode="numeric"
        label="Chapter number"
        onValueChange={(value) => {
          if (DIGITS.test(value)) {
            set({ chapterNumber: value });
          }
        }}
        showLabel
        type="text"
        value={setup.chapterNumber}
        variant="text-field"
      />
    </div>
  );
}

/**
 * Thesis Context: the questions the chapter answers and the roles that were
 * yours. Nothing is ticked to begin with, and no section can be generated
 * until a role is: the Statement of Contribution is built from these.
 */
function ThesisContext({
  set,
  setup,
}: {
  set: (change: Partial<DraftingSetup>) => void;
  setup: DraftingSetup;
}) {
  return (
    <div className="drafting-setup__fields">
      <Textarea
        description="Start from the objectives in your Study Context; check and edit them."
        label="Research questions"
        onValueChange={(researchQuestions) => set({ researchQuestions })}
        placeholder="What this chapter sets out to answer"
        rows={3}
        showLabel
        value={setup.researchQuestions}
      />
      <div className="drafting-setup__field">
        <Text as="h3" variant="section-heading">
          Your contribution
        </Text>
        <Text className="drafting-setup__hint" variant="small">
          Tick only the roles that were genuinely yours. They build the
          Statement of Contribution.
        </Text>
        <div className="drafting-setup__choices">
          {contributionRoleOptions.map((role) => {
            const on = setup.contributionRoles.includes(role.value);
            return (
              <Checkbox
                checked={on}
                key={role.value}
                onCheckedChange={() =>
                  set({
                    contributionRoles: toggle(
                      setup.contributionRoles,
                      role.value,
                      on
                    ),
                  })
                }
              >
                {role.label}
              </Checkbox>
            );
          })}
        </div>
      </div>
      <Textarea
        label="Contribution note"
        onValueChange={(contributionNote) => set({ contributionNote })}
        placeholder="Optional: anything the roles don't say."
        rows={2}
        showLabel
        value={setup.contributionNote}
      />
    </div>
  );
}

function Choices({
  empty,
  excluded,
  items,
  onToggle,
}: {
  empty: string;
  excluded: string[];
  items: { id: string; label: string }[];
  onToggle: (id: string, on: boolean) => void;
}) {
  if (!items.length) {
    return <Text variant="small">{empty}</Text>;
  }
  return (
    <div className="drafting-setup__choices">
      {items.map((item) => (
        <Checkbox
          checked={!excluded.includes(item.id)}
          key={item.id}
          onCheckedChange={(on) => onToggle(item.id, on)}
        >
          {item.label}
        </Checkbox>
      ))}
    </div>
  );
}

/** Manuscript settings chosen before the first section is drafted. */
export function DraftingSetupView({
  onView,
  state,
  update,
}: {
  onView: (view: DraftView) => void;
  state: StudyState;
  update: UpdateStudy;
}) {
  const { setup } = state;
  // Thesis Context opens by itself while no role is ticked. Read once, so
  // ticking the first role doesn't snap it shut.
  const [defaultOpen] = useState(() =>
    setup.contributionRoles.length ? [] : ["thesis"]
  );
  const set = (change: Partial<DraftingSetup>) =>
    update((s) => ({ ...s, setup: { ...s.setup, ...change } }));
  const findings = approvedFindings(state);
  const topics = state.backgroundTopics
    .filter((t) => t.accepted)
    .map((t) => ({ id: t.id, label: t.title }));
  const included = (ids: { id: string }[], excluded: string[]) =>
    ids.filter((x) => !excluded.includes(x.id)).length;
  return (
    <div className="drafting-setup">
      <header className="stage-head">
        <Text variant="h1">Drafting Setup</Text>
        <Text variant="lead">
          Choose the chapter's structure, the findings it covers and how it is
          written.
        </Text>
      </header>
      <StageTip id="drafting-setup">
        Settle these before drafting. You can come back to Drafting Setup at any
        time.
      </StageTip>
      <AccordionStack
        defaultOpen={defaultOpen}
        items={[
          {
            details: <TypeAndTarget set={set} setup={setup} />,
            leadingIcon: <Step letter="A" />,
            summary: (
              <Summary>
                Chapter {setup.chapterNumber || "–"} ·{" "}
                {labelOf(chapterTypes, setup.chapterType).split(" (")[0]}
              </Summary>
            ),
            title: "Manuscript Type and Target",
            value: "type",
          },
          {
            details: <ThesisContext set={set} setup={setup} />,
            leadingIcon: <Step letter="B" />,
            summary: (
              <Summary>
                {setup.contributionRoles.length
                  ? `${setup.contributionRoles.length} contribution role${setup.contributionRoles.length === 1 ? "" : "s"}`
                  : "No contribution role ticked"}
              </Summary>
            ),
            title: "Thesis Context",
            value: "thesis",
          },
          {
            details: (
              <Choices
                empty="No approved findings yet. Approve findings in Results & Findings."
                excluded={setup.excludedFindings}
                items={findings}
                onToggle={(id, on) =>
                  set({
                    excludedFindings: toggle(setup.excludedFindings, id, on),
                  })
                }
              />
            ),
            leadingIcon: <Step letter="C" />,
            summary: (
              <Summary>
                {included(findings, setup.excludedFindings)} of{" "}
                {findings.length} findings
              </Summary>
            ),
            title: "Findings to Include",
            value: "findings",
          },
          {
            details: (
              <Choices
                empty="No accepted background topics. Accept topics in Evidence Screening."
                excluded={setup.excludedTopics}
                items={topics}
                onToggle={(id, on) =>
                  set({ excludedTopics: toggle(setup.excludedTopics, id, on) })
                }
              />
            ),
            leadingIcon: <Step letter="D" />,
            summary: (
              <Summary>
                {included(topics, setup.excludedTopics)} of {topics.length}{" "}
                topics
              </Summary>
            ),
            title: "Background Topics to Include",
            value: "topics",
          },
          {
            details: (
              <div className="drafting-setup__fields">
                <div className="drafting-setup__field">
                  <Select
                    label="Voice"
                    onValueChange={(voice) => set({ voice })}
                    options={voices.map(({ label, value }) => ({
                      label,
                      value,
                    }))}
                    showLabel
                    value={setup.voice}
                  />
                  <Text className="drafting-setup__hint" variant="small">
                    Follow your institution's convention.
                  </Text>
                </div>
                <Select
                  label="Spelling"
                  onValueChange={(spelling) => set({ spelling })}
                  options={spellings.map(({ label, value }) => ({
                    label,
                    value,
                  }))}
                  showLabel
                  value={setup.spelling}
                />
                <Select
                  label="Citation style"
                  onValueChange={(citationStyle) => set({ citationStyle })}
                  options={citationStyles.map(({ label, value }) => ({
                    label,
                    value,
                  }))}
                  showLabel
                  value={setup.citationStyle}
                />
              </div>
            ),
            leadingIcon: <Step letter="E" />,
            summary: (
              <Summary>
                {labelOf(spellings, setup.spelling)} ·{" "}
                {labelOf(citationStyles, setup.citationStyle)}
              </Summary>
            ),
            title: "Writing Preferences",
            value: "writing",
          },
        ]}
      />
      <div className="drafting__actions">
        <Button
          onClick={() => onView("plan")}
          trailingIcon={<Glyph icon={ArrowRight01Icon} />}
        >
          Continue to Manuscript Plan
        </Button>
      </div>
    </div>
  );
}
