import { Trash2 } from "lucide-react";
import { useId } from "react";
import {
  GENERIC_FONTS,
  RESUME_PROPERTIES,
  RESUME_PROPERTY_NAMES,
  type ResumeProperty,
  type ResumeRule,
  type ResumeToken,
  startingToken,
} from "../../../config/resumeTheme";
import { FONT_CHOICES } from "../../../config/theme";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { OptionSelect } from "../ui/option-select";

/**
 * One rule of the theme: a row for each property it holds, and a menu to add
 * another. The control comes from the property's kind (resumeTheme.ts): a
 * number box, a color, a choice or a typeface. A rule is shared: every node
 * that names it changes with it.
 */

const SPLIT = /(?=[A-Z])/;

/** "borderBottomWidth" as "Border bottom width". */
const labelOf = (name: string): string => {
  const words = name.split(SPLIT).join(" ").toLowerCase();
  return `${words.charAt(0).toUpperCase()}${words.slice(1)}`;
};

const FONT_OPTIONS = [
  ...Object.keys(GENERIC_FONTS).map((id) => ({
    label: `Plain ${id}`,
    value: id,
  })),
  ...FONT_CHOICES.map((font) => ({ label: font.label, value: font.id })),
];

function NumberControl({
  id,
  onChange,
  property,
  value,
}: {
  id: string;
  onChange: (value: ResumeToken) => void;
  property: ResumeProperty;
  value: number;
}) {
  const [min, max, step] = property.range ?? [0, 1000, 1];
  return (
    <span className="resume-rule__number">
      <Input
        face="numeric"
        id={id}
        max={max}
        min={min}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (event.target.value !== "" && Number.isFinite(next)) {
            onChange(next);
          }
        }}
        size="sm"
        step={step}
        type="number"
        value={value}
      />
      {property.kind === "length" ? (
        <span className="resume-rule__unit">pt</span>
      ) : null}
    </span>
  );
}

function Control({
  id,
  name,
  onChange,
  value,
}: {
  id: string;
  name: string;
  onChange: (value: ResumeToken) => void;
  value: ResumeToken;
}) {
  const property = RESUME_PROPERTIES[name];
  if (!property) {
    return null;
  }
  if (property.kind === "color") {
    return (
      <span className="resume-rule__color">
        <input
          aria-label={`${labelOf(name)}, picker`}
          className="resume-rule__swatch"
          onChange={(event) => onChange(event.target.value)}
          type="color"
          value={String(value).slice(0, 7)}
        />
        <Input
          face="mono"
          id={id}
          onChange={(event) => onChange(event.target.value)}
          size="sm"
          value={String(value)}
        />
      </span>
    );
  }
  if (property.kind === "choice" || property.kind === "font") {
    return (
      <OptionSelect
        id={id}
        onValueChange={onChange}
        options={
          property.kind === "font"
            ? FONT_OPTIONS
            : (property.choices ?? []).map((c) => ({ label: c, value: c }))
        }
        size="sm"
        tone="inherit"
        value={String(value)}
        width="full"
      />
    );
  }
  return (
    <NumberControl
      id={id}
      onChange={onChange}
      property={property}
      value={Number(value)}
    />
  );
}

export function ResumeRuleEditor({
  name,
  onChange,
  rule,
}: {
  name: string;
  onChange: (rule: ResumeRule) => void;
  rule: ResumeRule;
}) {
  const base = useId();
  const held = Object.keys(rule).sort();
  const addable = RESUME_PROPERTY_NAMES.filter((p) => !(p in rule)).map(
    (p) => ({ label: labelOf(p), value: p })
  );
  return (
    <div className="resume-rule">
      {held.length === 0 ? (
        <p className="resume-field__hint">
          “{name}” has no properties yet. Add one below.
        </p>
      ) : null}
      {held.map((property) => (
        <div className="resume-rule__row" key={property}>
          <label className="resume-rule__label" htmlFor={`${base}-${property}`}>
            {labelOf(property)}
          </label>
          <Control
            id={`${base}-${property}`}
            name={property}
            onChange={(value) => onChange({ ...rule, [property]: value })}
            value={rule[property] ?? ""}
          />
          <Button
            aria-label={`Remove ${labelOf(property)}`}
            onClick={() => {
              const { [property]: _gone, ...rest } = rule;
              onChange(rest);
            }}
            size="icon-xs"
            tone="danger"
            type="button"
            variant="ghost"
          >
            <Trash2 aria-hidden />
          </Button>
        </div>
      ))}
      <OptionSelect
        aria-label="Add a property"
        onValueChange={(property) =>
          onChange({ ...rule, [property]: startingToken(property) })
        }
        options={addable}
        placeholder="Add a property"
        size="sm"
        tone="inherit"
        value=""
        width="full"
      />
    </div>
  );
}
