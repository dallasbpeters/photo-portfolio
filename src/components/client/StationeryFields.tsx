import type { SideValues } from "../../../config/clientBrand";
import { RichTextField } from "../../boards/richText/RichTextField";
import type { BrandCopy } from "../../boards/studio/layouts/brandCopy";
import { Input } from "../ui/input";
import {
  contactFor,
  type Field,
  linesFor,
  maxLengthOf,
} from "./stationeryModel";

type Change = (key: string, value: string) => void;

/** Contact lines that run to more than one line, typed as they will print. */
const MANY_LINES = new Set(["address"]);
const MAX_LINES_TEXT = 240;

/** One side's words: its own lines, then its contact lines. */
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
      {contactFor(side, values).map((param) => (
        <WordsField
          key={param.key}
          line={{
            key: param.key,
            label: param.label,
            lines: MANY_LINES.has(param.key),
            placeholder:
              param.type === "text"
                ? (param.placeholder?.(values, brand) ?? "")
                : "",
          }}
          onChange={onChange}
          value={String(values[param.key] ?? "")}
        />
      ))}
    </div>
  );
}

function WordsField({
  line,
  onChange,
  value,
}: {
  line: Omit<Field, "key"> & { key: string; lines?: boolean };
  onChange: Change;
  value: string;
}) {
  const id = `stationery-${line.key}`;
  return (
    <div className="stationery-form__field">
      {line.long ? <span>{line.label}</span> : null}
      {line.long ? null : <label htmlFor={id}>{line.label}</label>}
      {line.long ? (
        <>
          <RichTextField
            className="stationery-form__rich"
            label={line.label}
            onChange={(next) =>
              onChange(line.key, next.slice(0, maxLengthOf(true)))
            }
            value={value}
          />
          <p className="stationery-form__hint">{line.placeholder}</p>
        </>
      ) : null}
      {line.lines ? (
        <textarea
          className="stationery-form__lines"
          id={id}
          maxLength={MAX_LINES_TEXT}
          onChange={(e) => onChange(line.key, e.target.value)}
          placeholder={line.placeholder}
          rows={3}
          value={value}
        />
      ) : null}
      {line.long || line.lines ? null : (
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
