import { useContext, useId, useState } from "react";
import { cleanSlot } from "../../../config/conceptSlots.js";
import type {
  FramerControl,
  FramerValue,
} from "../../../config/framerComponent.js";
import { cleanElement } from "../../../config/reviewConcept.js";
import { Checkbox } from "../../components/ui/checkbox";
import { Input } from "../../components/ui/input";
import { ColorWell } from "../ColorWell";
import { CardShaderField } from "./CardShaderField";
import { CardSlotField } from "./CardSlotField";
import { CardStudioField } from "./CardStudioField";
import { CardTitleWords } from "./CardTitleWords";
import { StageCardCmsField } from "./cms/StageCardCms";
import { FramerFontField } from "./FramerFontField";
import { FramerBrandContext, FramerImageField } from "./FramerImageField";
import { HeadingSlotSwitch } from "./HeadingSlotSwitch";
import { PageField, PageNumber, PageSelect } from "./PageFields";
import { PageSection } from "./PageSection";
import {
  CardWidth,
  cardFieldAt,
  changeCardAt,
  HIDDEN_CARD_KEYS,
} from "./stageCardWidth";

const titleOf = (key: string, control: FramerControl) =>
  control.title || key.replace(/([a-z])([A-Z])/g, "$1 $2");
const asObject = (
  value: FramerValue | undefined
): Record<string, FramerValue> =>
  value && typeof value === "object" && !Array.isArray(value) ? value : {};

function initial(c: FramerControl): FramerValue {
  if (c.defaultValue !== undefined) {
    return structuredClone(c.defaultValue);
  }
  switch (c.type) {
    case "object":
      return Object.fromEntries(
        Object.entries(c.controls ?? {}).map(([k, v]) => [k, initial(v)])
      );
    case "array":
      return [];
    case "number":
      return c.min ?? 0;
    case "boolean":
      return false;
    case "enum":
      return c.options?.[0] ?? "";
    default:
      return "";
  }
}

function StructuredValue({
  label,
  value,
  onChange,
}: {
  label: string;
  value: FramerValue | undefined;
  onChange: (value: FramerValue) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState(false);
  return (
    <PageField label={label}>
      <textarea
        aria-invalid={error}
        aria-label={label}
        onBlur={() => {
          if (draft === null) {
            return;
          }
          try {
            onChange(JSON.parse(draft));
            setDraft(null);
            setError(false);
          } catch {
            setError(true);
          }
        }}
        onChange={(e) => {
          setDraft(e.target.value);
          setError(false);
        }}
        rows={4}
        value={draft ?? JSON.stringify(value ?? {}, null, 2)}
      />
      {error ? (
        <small role="alert">Enter valid JSON to apply this value.</small>
      ) : null}
    </PageField>
  );
}

function ArrayField({
  control,
  label,
  current,
  onChange,
}: {
  control: FramerControl;
  label: string;
  current: FramerValue | undefined;
  onChange: (v: FramerValue) => void;
}) {
  const rows = Array.isArray(current) ? current : [];
  const item = control.control;
  if (!item) {
    return <StructuredValue label={label} onChange={onChange} value={rows} />;
  }
  return (
    <PageSection title={label}>
      {rows.map((row, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: Framer array values are positional and may be identical primitives.
        <div className="page-builder__framer-item" key={index}>
          <ControlField
            control={{
              ...item,
              title: String(
                asObject(row).label || `${item.title || "Item"} ${index + 1}`
              ),
            }}
            name={label}
            onChange={(v) =>
              onChange(rows.map((r, i) => (i === index ? v : r)))
            }
            value={row}
          />
          <button
            aria-label={`Remove ${label} item ${index + 1}`}
            className="page-builder__button"
            onClick={() => onChange(rows.filter((_, i) => i !== index))}
            type="button"
          >
            Remove item
          </button>
        </div>
      ))}
      <button
        className="page-builder__button"
        disabled={rows.length >= Math.min(256, control.maxCount ?? 256)}
        onClick={() => onChange([...rows, initial(item)])}
        type="button"
      >
        Add item
      </button>
    </PageSection>
  );
}

/** One property control as a field. */
export function ControlField({
  control,
  name,
  onChange,
  value,
}: {
  control: FramerControl;
  name: string;
  onChange: (value: FramerValue) => void;
  value: FramerValue | undefined;
}) {
  const id = useId();
  const label = titleOf(name, control);
  const current = value ?? control.defaultValue;
  if (control.type === "cardshader") {
    return <CardShaderField onChange={onChange} value={current} />;
  }
  if (control.type === "cardstudio") {
    return <CardStudioField onChange={onChange} value={current} />;
  }
  if (control.type === "cardslot") {
    return <CardSlotField label={label} onChange={onChange} value={current} />;
  }
  if (control.type === "multilinestring") {
    return (
      <PageField label={label}>
        <textarea
          aria-label={label}
          onChange={(e) => onChange(e.target.value)}
          rows={5}
          value={typeof current === "string" ? current : ""}
        />
      </PageField>
    );
  }
  if (control.type === "boolean") {
    return (
      <label className="review-concepts__check" htmlFor={id}>
        <Checkbox
          checked={current === true}
          id={id}
          onChange={(event) => onChange(event.target.checked)}
        />
        {label}
      </label>
    );
  }
  if (control.type === "number") {
    return (
      <PageNumber
        label={label}
        max={control.max ?? 100_000}
        min={control.min ?? -100_000}
        onChange={onChange}
        value={typeof current === "number" ? current : 0}
      />
    );
  }
  if (control.type === "enum" && control.options?.length) {
    return (
      <PageSelect
        label={label}
        onChange={(picked) =>
          onChange(
            control.options?.find((option) => String(option) === picked) ??
              picked
          )
        }
        options={control.options.map((option, index) => ({
          label: control.optionTitles?.[index] ?? String(option),
          value: String(option),
        }))}
        value={String(current ?? control.options[0])}
      />
    );
  }
  if (control.type === "color") {
    return (
      <PageField label={label}>
        {/* No variables: the component draws in its own frame, where
            the page's variables don't reach. */}
        <ColorWell
          label={label}
          noVars
          onChange={onChange}
          value={typeof current === "string" && current ? current : "#000000"}
        />
      </PageField>
    );
  }
  return (
    <ComplexField
      control={control}
      current={current}
      label={label}
      onChange={onChange}
    />
  );
}

function ComplexField({
  control,
  label,
  current,
  onChange,
}: {
  control: FramerControl;
  label: string;
  current: FramerValue | undefined;
  onChange: (v: FramerValue) => void;
}) {
  if (control.type === "font") {
    return (
      <FramerFontField
        onChange={onChange}
        title={label}
        value={asObject(current)}
      />
    );
  }
  if (control.type === "array") {
    return (
      <ArrayField
        control={control}
        current={current}
        label={label}
        onChange={onChange}
      />
    );
  }
  if (control.type === "object" && control.controls) {
    return (
      <ObjectFields
        control={control}
        current={current}
        label={label}
        onChange={onChange}
      />
    );
  }
  if (control.type === "responsiveimage") {
    const image =
      typeof current === "string" ? { src: current } : asObject(current);
    return (
      <PageSection title={label}>
        <FramerImageField
          label="Image URL"
          onChange={(src) => onChange({ ...image, src })}
          url={typeof image.src === "string" ? image.src : ""}
        />
        {["alt", "srcSet"].map((key) => (
          <ControlField
            control={{
              title: {
                alt: "Alt text",
                src: "Image URL",
                srcSet: "Source set",
              }[key as "src" | "alt" | "srcSet"],
              type: "string",
            }}
            key={key}
            name={key}
            onChange={(v) => onChange({ ...image, [key]: v })}
            value={image[key]}
          />
        ))}
      </PageSection>
    );
  }
  if (control.type === "image") {
    return (
      <FramerImageField
        label={label}
        onChange={onChange}
        url={typeof current === "string" ? current : ""}
      />
    );
  }
  const address = [
    "link",
    "file",
    "componentinstance",
    "eventhandler",
  ].includes(control.type);
  if (
    !(address || ["string", "date"].includes(control.type)) &&
    typeof current !== "string"
  ) {
    return (
      <StructuredValue label={label} onChange={onChange} value={current} />
    );
  }
  const hint = {
    componentinstance: "Framer component URL",
    eventhandler: "URL to open when this event fires",
  }[control.type as "componentinstance" | "eventhandler"];
  return (
    <PageField label={label}>
      <Input
        aria-label={label}
        onChange={(e) => onChange(e.target.value)}
        placeholder={hint}
        size="sm"
        tone="board"
        type={address ? "url" : "text"}
        value={typeof current === "string" ? current : ""}
      />
    </PageField>
  );
}

/**
 * An object's fields. A Stage card's are shown at the width being edited:
 * its font Align in Phone or Tablet view is that width's own (stageCardWidth).
 */
function ObjectFields({
  control,
  label,
  current,
  onChange,
}: {
  control: FramerControl;
  label: string;
  current: FramerValue | undefined;
  onChange: (v: FramerValue) => void;
}) {
  const width = useContext(CardWidth);
  const kit = useContext(FramerBrandContext);
  const controls = control.controls ?? {};
  const card = "sectionAlignPhone" in controls;
  const obj = {
    ...Object.fromEntries(
      Object.entries(controls)
        .filter(([, nested]) => nested.defaultValue !== undefined)
        .map(([key, nested]) => [key, nested.defaultValue as FramerValue])
    ),
    ...asObject(current),
  };
  return (
    <PageSection title={label}>
      {Object.entries(controls)
        // A card's per-width values are edited through its own fields.
        .filter(([k]) => !(card && HIDDEN_CARD_KEYS.has(k)))
        .map(([k, c]) =>
          card && c.type === "cardwords" ? (
            <CardTitleWords
              key={k}
              onChange={(v) => onChange(changeCardAt(obj, k, v, width))}
              title={
                typeof obj.sectionTitle === "string" ? obj.sectionTitle : ""
              }
              value={obj[k]}
            />
          ) : (
            // On the opening card, a field the CMS can fill says so under it.
            <StageCardCmsField key={k} prop={k}>
              <ControlField
                control={c}
                name={k}
                onChange={(v) =>
                  onChange(
                    card ? changeCardAt(obj, k, v, width) : { ...obj, [k]: v }
                  )
                }
                value={card ? cardFieldAt(obj, k, width) : obj[k]}
              />
            </StageCardCmsField>
          )
        )}
      {/* A card's slot can stand where its title is (a logo for the words). */}
      {card && "sectionSlot" in controls ? (
        <HeadingSlotSwitch
          brandDoc={kit}
          onChange={(slot) => {
            const { sectionHeadingSlot: _old, ...rest } = obj;
            onChange(
              slot
                ? {
                    ...rest,
                    sectionHeadingSlot: JSON.parse(
                      JSON.stringify(slot)
                    ) as FramerValue,
                  }
                : rest
            );
          }}
          slot={
            obj.sectionHeadingSlot
              ? cleanSlot(obj.sectionHeadingSlot, -1, cleanElement)
              : undefined
          }
        />
      ) : null}
    </PageSection>
  );
}
