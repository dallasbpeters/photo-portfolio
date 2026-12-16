import type { SideValues } from "../../../config/clientBrand";
import type { BrandCopy } from "../../boards/studio/layouts/brandCopy";
import type { StudioParam } from "../../boards/studio/types";
import { Checkbox } from "../ui/checkbox";
import { Input } from "../ui/input";
import { OptionSelect } from "../ui/option-select";
import {
  type Field,
  linesFor,
  maxLengthOf,
  optionsFor,
  settingOf,
} from "./stationeryModel";

type Change = (key: string, value: boolean | number | string) => void;

/** One side's form: its words, its contact lines, then how it is arranged. */
export function StationeryFields({
  brand,
  onChange,
  side,
  values,
}: {
  brand: BrandCopy;
  onChange: Change;
  side: string;
  values: SideValues;
}) {
  const options = optionsFor(side, values);
  const contact = options.filter((p) => p.type === "text");
  const shows = options.filter((p) => p.type === "checkbox");
  const arrange = options.filter(
    (p) => p.type === "select" || p.type === "range"
  );
  return (
    <div className="stationery-form">
      {linesFor(side, brand).map((line) => (
        <WordsField
          key={line.key}
          line={line}
          onChange={onChange}
          value={String(values[line.key] ?? "")}
        />
      ))}
      {contact.map((param) => (
        <WordsField
          key={param.key}
          line={{
            key: param.key,
            label: param.label,
            placeholder:
              param.type === "text"
                ? (param.placeholder?.(values, brand) ?? "")
                : "",
          }}
          onChange={onChange}
          value={String(settingOf(values, param) ?? "")}
        />
      ))}
      <fieldset className="stationery-form__group">
        <legend className="stationery-form__legend">What shows</legend>
        {shows.map((param) => (
          <label
            className="stationery-form__check"
            htmlFor={`${side}-${param.key}`}
            key={param.key}
          >
            <Checkbox
              checked={Boolean(settingOf(values, param))}
              id={`${side}-${param.key}`}
              onChange={(e) => onChange(param.key, e.target.checked)}
            />
            {param.label}
          </label>
        ))}
      </fieldset>
      <fieldset className="stationery-form__group">
        <legend className="stationery-form__legend">Arrangement</legend>
        {arrange.map((param) => (
          <ArrangeField
            key={param.key}
            onChange={onChange}
            param={param}
            side={side}
            value={settingOf(values, param)}
          />
        ))}
      </fieldset>
    </div>
  );
}

function WordsField({
  line,
  onChange,
  value,
}: {
  line: Omit<Field, "key"> & { key: string };
  onChange: Change;
  value: string;
}) {
  const id = `stationery-${line.key}`;
  return (
    <div className="stationery-form__field">
      <label htmlFor={id}>{line.label}</label>
      {line.long ? (
        <textarea
          className="client-portal__field"
          id={id}
          maxLength={maxLengthOf(true)}
          onChange={(e) => onChange(line.key, e.target.value)}
          placeholder={line.placeholder}
          rows={10}
          value={value}
        />
      ) : (
        <Input
          id={id}
          maxLength={maxLengthOf()}
          onChange={(e) => onChange(line.key, e.target.value)}
          placeholder={line.placeholder}
          size="lg"
          value={value}
        />
      )}
    </div>
  );
}

function ArrangeField({
  onChange,
  param,
  side,
  value,
}: {
  onChange: Change;
  param: StudioParam;
  side: string;
  value: unknown;
}) {
  const id = `${side}-${param.key}`;
  if (param.type === "select") {
    return (
      <div className="stationery-form__field">
        <label htmlFor={id}>{param.label}</label>
        <OptionSelect
          id={id}
          onValueChange={(next) => onChange(param.key, next)}
          options={param.options}
          value={String(value)}
        />
      </div>
    );
  }
  if (param.type !== "range") {
    return null;
  }
  return (
    <div className="stationery-form__field">
      <label htmlFor={id}>
        {param.label}
        <span className="stationery-form__amount">{Number(value)}</span>
      </label>
      <input
        id={id}
        max={param.max}
        min={param.min}
        onChange={(e) => onChange(param.key, Number(e.target.value))}
        step={param.step ?? 1}
        type="range"
        value={Number(value)}
      />
    </div>
  );
}
