import AiMagicIcon from "@hugeicons-pro/core-stroke-sharp/AiMagicIcon";
import Cancel01Icon from "@hugeicons-pro/core-stroke-sharp/Cancel01Icon";
import File01Icon from "@hugeicons-pro/core-stroke-sharp/File01Icon";
import { useState } from "react";
import { Accordion } from "../kit/Accordion";
import { Button } from "../kit/Button";
import { Input } from "../kit/Input";
import { Select } from "../kit/Select";
import { Text } from "../kit/Text";
import { Glyph } from "./Glyph";
import { chapterTypes, type DraftingSetup, voices } from "./studyData";
import type { StudyState, UpdateStudy } from "./useStudy";
import "./DraftingSetup.css";

const DIGITS = /^\d{0,2}$/;

/** Manuscript settings chosen before the first section is drafted. */
export function DraftingSetupView({
  state,
  update,
}: {
  state: StudyState;
  update: UpdateStudy;
}) {
  const [notice, setNotice] = useState(true);
  const { setup } = state;
  const set = (change: Partial<DraftingSetup>) =>
    update((s) => ({ ...s, setup: { ...s.setup, ...change } }));
  const chapterType =
    chapterTypes.find((c) => c.value === setup.chapterType) ?? chapterTypes[0];
  return (
    <div className="drafting-setup">
      {notice ? (
        <div className="drafting-setup__notice" role="status">
          <Glyph icon={AiMagicIcon} />
          <Text as="span">
            Configure your manuscript settings before drafting. You can return
            to this setup at any time.
          </Text>
          <Button
            aria-label="Dismiss"
            leadingIcon={<Glyph icon={Cancel01Icon} />}
            onClick={() => setNotice(false)}
            variant="no-border-text"
          />
        </div>
      ) : null}
      <header className="stage-head">
        <Text variant="h1">Drafting Setup</Text>
        <Text variant="lead">
          Choose the Thesis Chapter structure, project Findings and drafting
          preferences.
        </Text>
      </header>
      <Accordion
        defaultValue={["type"]}
        items={[
          {
            details: (
              <div className="drafting-setup__fields">
                <div className="drafting-setup__record">
                  <Glyph icon={File01Icon} />
                  <div>
                    <Text as="h3" variant="section-heading">
                      Thesis Chapter
                    </Text>
                    <Text variant="small">
                      The manuscript record type is fixed.
                    </Text>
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
                    options={chapterTypes.map(({ label, value }) => ({
                      label,
                      value,
                    }))}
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
                    Follow your institution's convention. "I" is used only for
                    the work you tick in Thesis Context.
                  </Text>
                </div>
              </div>
            ),
            leadingIcon: (
              <span aria-hidden className="drafting-setup__step">
                A
              </span>
            ),
            title: "Manuscript Type and Target",
            value: "type",
          },
        ]}
      />
    </div>
  );
}
