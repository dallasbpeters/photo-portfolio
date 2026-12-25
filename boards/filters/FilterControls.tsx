import { OptionSelect } from "../../components/ui/option-select";
import { ColorWell } from "../ColorWell";
import {
  controlValue,
  type FilterControl,
  type FilterDef,
  groupsOf,
  type ItemFilter,
} from "./filterModel";

/**
 * The chosen filter's controls, in their groups (Color, Shape, Texture…),
 * then its strength over the picture. A change is applied as it is made, so
 * the picture on the board answers at once.
 */

function Control({
  control,
  onChange,
  value,
}: {
  control: FilterControl;
  onChange: (value: unknown) => void;
  value: unknown;
}) {
  if (control.type === "color") {
    return (
      <div className="filter-panel__row">
        <span>{control.label}</span>
        <ColorWell
          label={control.label}
          noVars
          onChange={onChange}
          value={String(value)}
        />
      </div>
    );
  }
  if (control.type === "select") {
    return (
      <div className="filter-panel__row">
        <span>{control.label}</span>
        <OptionSelect
          aria-label={control.label}
          onValueChange={onChange}
          options={(control.options ?? []).map((option) => ({
            label: option.label,
            value: String(option.value),
          }))}
          size="sm"
          tone="inherit"
          value={String(value)}
        />
      </div>
    );
  }
  if (control.type === "toggle") {
    return (
      <label className="filter-panel__row">
        <span>{control.label}</span>
        <input
          checked={Boolean(value)}
          onChange={(e) => onChange(e.target.checked)}
          type="checkbox"
        />
      </label>
    );
  }
  const n = Number(value);
  return (
    <label className="filter-panel__slider">
      <span className="filter-panel__slider-head">
        <span>{control.label}</span>
        <span className="filter-panel__value">
          {Math.round(n * 1000) / 1000}
        </span>
      </span>
      <input
        max={control.max}
        min={control.min}
        onChange={(e) => onChange(Number(e.target.value))}
        step={control.step}
        type="range"
        value={n}
      />
    </label>
  );
}

export function FilterControls({
  def,
  filter,
  onChange,
}: {
  def: FilterDef;
  filter: ItemFilter;
  onChange: (next: ItemFilter) => void;
}) {
  const set = (key: string, value: unknown) =>
    onChange({ ...filter, values: { ...filter.values, [key]: value } });
  return (
    <div className="filter-panel__controls">
      {groupsOf(def).map(([group, controls]) => (
        <section className="filter-panel__group" key={group}>
          <p className="filter-panel__heading">{group}</p>
          {controls.map((control) => (
            <Control
              control={control}
              key={control.key}
              onChange={(value) => set(control.key, value)}
              value={controlValue(control, filter)}
            />
          ))}
        </section>
      ))}
      <section className="filter-panel__group">
        <p className="filter-panel__heading">Mix</p>
        <label className="filter-panel__slider">
          <span className="filter-panel__slider-head">
            <span>Strength</span>
            <span className="filter-panel__value">
              {Math.round((filter.mix ?? 1) * 100)}%
            </span>
          </span>
          <input
            max={1}
            min={0}
            onChange={(e) =>
              onChange({ ...filter, mix: Number(e.target.value) })
            }
            step={0.01}
            type="range"
            value={filter.mix ?? 1}
          />
        </label>
      </section>
    </div>
  );
}
