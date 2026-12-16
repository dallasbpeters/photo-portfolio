import type { SideValues } from "../../../config/clientBrand";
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
