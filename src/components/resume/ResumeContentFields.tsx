import { HugeiconsIcon } from "@hugeicons/react";
import ArrowDown01Icon from "@hugeicons-pro/core-stroke-standard/ArrowDown01Icon";
import EyeIcon from "@hugeicons-pro/core-stroke-standard/EyeIcon";
import ViewOffIcon from "@hugeicons-pro/core-stroke-standard/ViewOffIcon";
import { Plus } from "lucide-react";
import { useState } from "react";
import {
  MAX_LINKS,
  MAX_SECTIONS,
  newId,
  type ResumeData,
  type ResumeDoc,
  type ResumeSection,
} from "../../../config/resumePage";
import { SECTION_TEMPLATES, sectionFrom } from "../../../config/resumeSample";
import { resolveResumeStyle, withSetting } from "../../../config/resumeThemes";
import { ImagePickerDialog } from "../admin/ImagePickerDialog";
import { Accordion } from "../ui/accordion";
import { Button } from "../ui/button";
import { OptionSelect } from "../ui/option-select";
import { ResumeChoice, ResumeText } from "./ResumeControls";
import {
  moved,
  ResumeOrderButtons,
  ResumeSectionFields,
} from "./ResumeSectionFields";

const KIND_LABELS: Record<ResumeSection["kind"], string> = {
  entries: "Entries",
  list: "List",
  skills: "Skills",
  text: "Text",
};

const COLUMN_LABELS = { main: "Main", side: "Side" } as const;

const ADD_OPTIONS = SECTION_TEMPLATES.map((t) => ({
  label: t.label,
  value: t.id,
}));

/** The photo: picked from the library or uploaded, or pasted as an address. */
function Photo({
  onChange,
  url,
}: {
  onChange: (url: string) => void;
  url: string;
}) {
  const [picking, setPicking] = useState(false);
  return (
    <div className="cv-field cv-field--wide">
      <span className="cv-field__label">Photo</span>
      <div className="cv-photo">
        {url.trim() ? (
          <img
            alt=""
            className="cv-photo__view"
            height={56}
            src={url}
            width={56}
          />
        ) : null}
        <Button
          onClick={() => setPicking(true)}
          size="xs"
          type="button"
          variant="outline"
        >
          {url.trim() ? "Change photo" : "Choose photo"}
        </Button>
        {url.trim() ? (
          <Button
            onClick={() => onChange("")}
            size="xs"
            type="button"
            variant="ghost"
          >
            Remove
          </Button>
        ) : null}
      </div>
      <ResumeText
        label="Or paste its address"
        onChange={onChange}
        placeholder="https://…"
        value={url}
        wide
      />
      <ImagePickerDialog
        current={url || null}
        onClose={() => setPicking(false)}
        onPick={onChange}
        open={picking}
        title="Choose a photo"
      />
    </div>
  );
}

function Basics({
  data,
  onChange,
  onPhoto,
}: {
  data: ResumeData;
  onChange: (data: ResumeData) => void;
  onPhoto: (url: string) => void;
}) {
  const set = (key: keyof ResumeData) => (value: string) =>
    onChange({ ...data, [key]: value });
  return (
    <section className="cv-group">
      <h3 className="cv-group__title">You</h3>
      <div className="cv-group__pair">
        <ResumeText label="Name" onChange={set("name")} value={data.name} />
        <ResumeText
          label="Headline"
          onChange={set("headline")}
          placeholder="Senior Product Designer"
          value={data.headline}
        />
        <ResumeText label="Email" onChange={set("email")} value={data.email} />
        <ResumeText label="Phone" onChange={set("phone")} value={data.phone} />
        <ResumeText
          label="Location"
          onChange={set("location")}
          value={data.location}
        />
        <ResumeText
          label="Website"
          onChange={set("website")}
          value={data.website}
        />
      </div>
      <Photo onChange={onPhoto} url={data.photoUrl} />
      <div className="cv-items">
        {data.links.map((link, index) => (
          <div className="cv-group__link" key={link.id}>
            <ResumeText
              label="Link name"
              onChange={(label) =>
                onChange({
                  ...data,
                  links: data.links.map((l) =>
                    l.id === link.id ? { ...l, label } : l
                  ),
                })
              }
              placeholder="LinkedIn"
              value={link.label}
            />
            <ResumeText
              label="Address"
              onChange={(url) =>
                onChange({
                  ...data,
                  links: data.links.map((l) =>
                    l.id === link.id ? { ...l, url } : l
                  ),
                })
              }
              value={link.url}
            />
            <ResumeOrderButtons
              index={index}
              label={link.label || "link"}
              length={data.links.length}
              onMove={(by) =>
                onChange({ ...data, links: moved(data.links, index, by) })
              }
              onRemove={() =>
                onChange({
                  ...data,
                  links: data.links.filter((l) => l.id !== link.id),
                })
              }
            />
          </div>
        ))}
        {data.links.length < MAX_LINKS ? (
          <Button
            onClick={() =>
              onChange({
                ...data,
                links: [...data.links, { id: newId(), label: "", url: "" }],
              })
            }
            size="xs"
            type="button"
            variant="ghost"
          >
            <Plus size={14} />
            Add link
          </Button>
        ) : null}
      </div>
    </section>
  );
}

export function ResumeContentFields({
  doc,
  onChange,
}: {
  doc: ResumeDoc;
  onChange: (doc: ResumeDoc) => void;
}) {
  const { data } = doc;
  const { layout } = resolveResumeStyle(doc);
  const hasSide = layout === "sidebar-left" || layout === "sidebar-right";
  const setData = (next: ResumeData) => onChange({ ...doc, data: next });
  const setSections = (sections: ResumeSection[]) =>
    setData({ ...data, sections });
  const setSection = (next: ResumeSection) =>
    setSections(data.sections.map((s) => (s.id === next.id ? next : s)));

  return (
    <div className="cv-panel">
      <Basics
        data={data}
        onChange={setData}
        onPhoto={(photoUrl) =>
          onChange({
            ...doc,
            data: { ...data, photoUrl },
            // A photo picked while the design hides photos turns them on.
            style:
              photoUrl.trim() && resolveResumeStyle(doc).photo === "none"
                ? withSetting(doc, "photo", "circle")
                : doc.style,
          })
        }
      />

      <section className="cv-group">
        <header className="cv-group__head">
          <h3 className="cv-group__title">Sections</h3>
          {data.sections.length < MAX_SECTIONS ? (
            <span className="cv-group__add">
              <OptionSelect
                aria-label="Add a section"
                onValueChange={(id) => {
                  const template = SECTION_TEMPLATES.find((t) => t.id === id);
                  if (template) {
                    setSections([...data.sections, sectionFrom(template)]);
                  }
                }}
                options={ADD_OPTIONS}
                placeholder="Add a section"
                size="sm"
                value=""
              />
            </span>
          ) : null}
        </header>

        {data.sections.map((section, index) => (
          <Accordion
            defaultOpen={index === 0}
            icon={<HugeiconsIcon icon={ArrowDown01Icon} size={14} />}
            key={section.id}
            summary={
              <span className="cv-order">
                <Button
                  aria-label={section.hidden ? "Show section" : "Hide section"}
                  aria-pressed={section.hidden}
                  onClick={() =>
                    setSection({ ...section, hidden: !section.hidden })
                  }
                  size="icon-xs"
                  title={section.hidden ? "Hidden: show it" : "Hide it"}
                  type="button"
                  variant="ghost"
                >
                  <HugeiconsIcon
                    icon={section.hidden ? ViewOffIcon : EyeIcon}
                    size={14}
                  />
                </Button>
                <ResumeOrderButtons
                  index={index}
                  label={section.title || "section"}
                  length={data.sections.length}
                  onMove={(by) => setSections(moved(data.sections, index, by))}
                  onRemove={() =>
                    setSections(
                      data.sections.filter((s) => s.id !== section.id)
                    )
                  }
                />
              </span>
            }
            title={`${section.title || "Untitled"}${section.hidden ? " (hidden)" : ""}`}
          >
            <div className="cv-panel cv-panel--nested">
              <ResumeText
                label={`Title · ${KIND_LABELS[section.kind]}`}
                onChange={(title) => setSection({ ...section, title })}
                value={section.title}
                wide
              />
              {hasSide ? (
                <ResumeChoice
                  label="Column"
                  labels={COLUMN_LABELS}
                  onChange={(column) => setSection({ ...section, column })}
                  options={["main", "side"]}
                  value={section.column}
                />
              ) : null}
              <ResumeSectionFields onChange={setSection} section={section} />
            </div>
          </Accordion>
        ))}
      </section>
    </div>
  );
}
