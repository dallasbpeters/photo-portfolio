import "./Segmented.css";

/**
 * A choice of a few, as a row of buttons, Framer's segmented control: every
 * option in sight and one press to change, where a dropdown hides them. The
 * field around it (its name) is the caller's.
 */
export function Segmented<T extends string>({
  label,
  onChange,
  options,
  value,
}: {
  label: string;
  onChange: (value: T) => void;
  options: { label: string; title?: string; value: T }[];
  value: T;
}) {
  return (
    <fieldset aria-label={label} className="segmented">
      {options.map((option) => (
        <button
          aria-pressed={option.value === value}
          className="segmented__option"
          key={option.value}
          onClick={() => onChange(option.value)}
          title={option.title ?? option.label}
          type="button"
        >
          {option.label}
        </button>
      ))}
    </fieldset>
  );
}
