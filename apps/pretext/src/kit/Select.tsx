import { Select as BaseSelect } from "@base-ui/react/select";
import "./Text.css";
import "./Select.css";

export const SELECT_VARIANTS = ["primary"] as const;

export type SelectVariant = (typeof SELECT_VARIANTS)[number];

export interface SelectOption {
  disabled?: boolean;
  label: string;
  value: string;
}

export interface SelectProps {
  className?: string;
  defaultValue?: string | null;
  disabled?: boolean;
  /** Id for the trigger button, so an external <label htmlFor> can point at it. */
  id?: string;
  /** Accessible name. Rendered visibly when `showLabel` is set, otherwise as aria-label on the trigger. */
  label: string;
  /** Submits the value with a surrounding form. */
  name?: string;
  onValueChange?: (value: string) => void;
  /** Plain strings, or `{ value, label }` pairs when the shown text differs from the value. */
  options: readonly (string | SelectOption)[];
  placeholder?: string;
  required?: boolean;
  showLabel?: boolean;
  /** Controlled value. Leave undefined for an uncontrolled select. */
  value?: string | null;
  variant?: SelectVariant;
}

function normalize(option: string | SelectOption): SelectOption {
  return typeof option === "string" ? { label: option, value: option } : option;
}

function Chevron() {
  return (
    <svg
      aria-hidden="true"
      className="select__chevron"
      fill="none"
      height={14}
      viewBox="0 0 24 24"
      width={14}
    >
      <path
        d="m6 9 6 6 6-6"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  );
}

/** Select, from the brand kit ("Select · Primary"). Built on @base-ui/react for keyboard, typeahead and focus handling. */
export function Select({
  className,
  defaultValue,
  disabled = false,
  id,
  label,
  name,
  onValueChange,
  options,
  placeholder = "Choose an option",
  required,
  showLabel = false,
  value,
  variant = "primary",
}: SelectProps) {
  const items = options.map(normalize);

  const box = (
    <div
      className={[
        "select",
        `select--${variant}`,
        disabled ? "select--disabled" : null,
        showLabel ? null : className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <BaseSelect.Trigger
        aria-label={showLabel ? undefined : label}
        className="select__trigger"
        id={id}
      >
        <BaseSelect.Value className="select__value" placeholder={placeholder} />
        <BaseSelect.Icon className="select__icon">
          <Chevron />
        </BaseSelect.Icon>
      </BaseSelect.Trigger>
    </div>
  );

  const rootValueProps: { value?: string | null } =
    value === undefined ? {} : { value };

  return (
    <BaseSelect.Root<string>
      {...rootValueProps}
      defaultValue={defaultValue ?? null}
      disabled={disabled}
      items={items}
      name={name}
      onValueChange={(next) => {
        if (next !== null) {
          onValueChange?.(next);
        }
      }}
      required={required}
    >
      {showLabel ? (
        <div className={["select-field", className].filter(Boolean).join(" ")}>
          <BaseSelect.Label className="text text--label">
            {label}
          </BaseSelect.Label>
          {box}
        </div>
      ) : (
        box
      )}
      <BaseSelect.Portal>
        <BaseSelect.Positioner
          alignItemWithTrigger={false}
          className="select__positioner"
          sideOffset={4}
        >
          <BaseSelect.Popup className="select__list">
            <BaseSelect.List>
              {items.map((item) => (
                <BaseSelect.Item
                  className="select__item"
                  disabled={item.disabled}
                  key={item.value}
                  label={item.label}
                  value={item.value}
                >
                  <BaseSelect.ItemText>{item.label}</BaseSelect.ItemText>
                </BaseSelect.Item>
              ))}
            </BaseSelect.List>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  );
}
