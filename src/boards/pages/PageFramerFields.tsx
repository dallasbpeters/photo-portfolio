import { useId, useState } from "react";
import {
  editableControls,
  type FramerComponent,
  type FramerControl,
  type FramerValue,
  framerModuleUrl,
} from "../../../config/framerComponent.js";
import { useFramerStatus } from "../../components/review/FramerFrame";
import { Checkbox } from "../../components/ui/checkbox";
import { Input } from "../../components/ui/input";
import { ColorWell } from "../ColorWell";
import { PageField, PageNumber, PageSelect } from "./PageFields";
import { PageSection } from "./PageSection";
import type { usePageCanvas } from "./usePageCanvas";

type Editor = ReturnType<typeof usePageCanvas>;

const titleOf = (key: string, control: FramerControl) =>
  control.title || key.replace(/([a-z])([A-Z])/g, "$1 $2");

function TextField({
  label,
  onChange,
  type = "text",
  value,
}: {
  label: string;
  onChange: (value: string) => void;
  type?: "text" | "url";
  value: string;
}) {
  return (
    <PageField label={label}>
      <Input
        aria-label={label}
        onChange={(event) => onChange(event.target.value)}
        size="sm"
        tone="board"
        type={type}
        value={value}
      />
    </PageField>
  );
}

/** One property control as a field. */
function ControlField({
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
    <TextField
      label={label}
      onChange={onChange}
      type={control.type === "string" ? "text" : "url"}
      value={typeof current === "string" ? current : ""}
    />
  );
}

/**
 * A Framer layer's settings: the link it loads, and a field for each of the
 * component's property controls once it has loaded on the canvas.
 */
export function PageFramerFields({ editor }: { editor: Editor }) {
  const { element, patchElement } = editor;
  const framer = element?.kind === "framer" ? element.framer : undefined;
  const [link, setLink] = useState(framer?.url ?? "");
  const status = useFramerStatus(element?.id);
  const controls = status?.controls;
  if (!framer) {
    return null;
  }
  const set = (next: Partial<FramerComponent>) =>
    patchElement({ framer: { ...framer, ...next } });
  const fields = controls ? editableControls(controls) : [];
  const typed = framerModuleUrl(link);
  return (
    <PageSection title="Framer component">
      <TextField
        label="Component link"
        onChange={(value) => {
          setLink(value);
          const url = framerModuleUrl(value);
          if (url && url !== framer.url) {
            set({ props: {}, url });
          }
        }}
        type="url"
        value={link}
      />
      {link && !typed ? (
        <p className="page-builder__hint">
          Paste the component's link from Framer: it starts with
          https://framer.com/m/.
        </p>
      ) : null}
      {fields.map(([name, control]) => (
        <ControlField
          control={control}
          key={name}
          name={name}
          onChange={(value) =>
            set({ props: { ...framer.props, [name]: value } })
          }
          value={framer.props[name]}
        />
      ))}
      {controls && fields.length === 0 ? (
        <p className="page-builder__hint">
          This component has no properties to set.
        </p>
      ) : null}
      {status?.error ? (
        <div role="status">
          <p className="page-builder__hint">{status.error}</p>
          <button
            className="page-builder__button"
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent("retry-framer-component", {
                  detail: element?.id,
                })
              )
            }
            type="button"
          >
            Retry loading
          </button>
        </div>
      ) : null}
      {controls || status?.error ? null : (
        <p className="page-builder__hint">
          Its properties show here once it loads on the canvas.
        </p>
      )}
    </PageSection>
  );
}

/** What an insert value holds for a Framer component: its link. */
export const FRAMER_INSERT = "framer:";

/** The Insert tab's Framer section: paste a component's link to add it. */
export function PageFramerInsert({
  disabled,
  onInsert,
}: {
  disabled: boolean;
  onInsert: (value: string) => void;
}) {
  const [link, setLink] = useState("");
  const url = framerModuleUrl(link);
  return (
    <PageSection open={false} title="Framer components">
      <TextField
        label="Component link"
        onChange={setLink}
        type="url"
        value={link}
      />
      <p className="page-builder__hint">
        In Framer, right-click a component and copy its link (framer.com/m/…).
        Its properties appear in the inspector.
      </p>
      <button
        className="page-builder__button"
        disabled={disabled || !url}
        onClick={() => {
          if (url) {
            onInsert(`${FRAMER_INSERT}${url}`);
            setLink("");
          }
        }}
        type="button"
      >
        Add Framer component
      </button>
    </PageSection>
  );
}
