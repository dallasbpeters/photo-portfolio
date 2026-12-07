"use client";
import { Select as BaseSelect } from "@base-ui/react/select";

/**
 * The kit's select, the one every choice in the app is: the same markup the
 * brand kit exports for its select (Base UI's accessible dropdown), styled
 * by the kit's .select-primary classes from /api/brand-kit, so a change in
 * the kit is a change here. With `name` it posts its value in a form, as a
 * native select would.
 */

export interface SelectOption<V extends string = string> {
  label: string;
  value: V;
}

const Chevron = () => (
  <svg
    aria-hidden="true"
    className="select-primary__chevron"
    fill="none"
    height="1em"
    viewBox="0 0 18 178"
    width="1.2em"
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

export function Select<V extends string = string>({
  className,
  defaultValue,
  disabled,
  id,
  label,
  name,
  onChange,
  options,
  placeholder,
  value,
}: {
  className?: string;
  defaultValue?: V;
  disabled?: boolean;
  id?: string;
  /** Read out by a screen reader when there is no visible label. */
  label?: string;
  name?: string;
  onChange?: (value: V) => void;
  options: SelectOption<V>[];
  placeholder?: string;
  value?: V;
}) {
  return (
    <BaseSelect.Root<V>
      defaultValue={defaultValue}
      disabled={disabled}
      id={id}
      items={options}
      name={name}
      onValueChange={(next) => {
        if (next !== null) {
          onChange?.(next);
        }
      }}
      value={value}
    >
      <div
        className={className ? `select-primary ${className}` : "select-primary"}
      >
        <BaseSelect.Trigger
          aria-label={label}
          className="select-primary__trigger"
        >
          <BaseSelect.Value placeholder={placeholder} />
          <BaseSelect.Icon>
            <Chevron />
          </BaseSelect.Icon>
        </BaseSelect.Trigger>
      </div>
      <BaseSelect.Portal>
        <BaseSelect.Positioner
          align="start"
          alignItemWithTrigger={false}
          className="select-primary__positioner"
          sideOffset={4}
        >
          <BaseSelect.Popup className="select-primary__list">
            <BaseSelect.List>
              {options.map((option) => (
                <BaseSelect.Item
                  className="select-primary__item"
                  key={option.value}
                  value={option.value}
                >
                  <BaseSelect.ItemText>{option.label}</BaseSelect.ItemText>
                </BaseSelect.Item>
              ))}
            </BaseSelect.List>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  );
}
