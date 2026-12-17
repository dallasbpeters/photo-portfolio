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
  line: Omit<Field, "key"> & { key: string };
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
