import { Play, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import {
  MAX_STATES,
  MAX_VARIANT_INTERACTIONS,
  MOTION_EASING_LABELS,
  MOTION_EASINGS,
  MOTION_TRIGGER_LABELS,
  MOTION_TRIGGERS,
  type MotionEasing,
  type MotionTransition,
  type MotionTrigger,
} from "../../../../config/componentMotion";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select";
import type { BoardItem } from "../../../types";
import { InstanceLayers } from "../../components/InstanceView";
import {
  type BrandComponent,
  draftFrom,
  newInstance,
} from "../../components/model";
import { editLinkOf } from "./useComponents";
import type { MotionStates } from "./useMotionStates";
import "./MotionStatesBar.css";

/**
 * The states bar on a component's own screen: the states (the component as
 * drawn first), the one the layers show, and how the component plays from
 * one to another, with a preview of it playing.
 */

const PREVIEW_WIDTH = 260;
const PREVIEW_HEIGHT = 160;

function Choice<T extends string>({
  label,
  labels,
  onChange,
  options,
  value,
}: {
  label: string;
  labels: Record<T, string> | ((value: T) => string);
  onChange: (value: T) => void;
  options: readonly T[];
  value: T;
}) {
  const name = (v: T) => (typeof labels === "function" ? labels(v) : labels[v]);
  return (
    <Select
      items={options.map((v) => ({ label: name(v), value: v }))}
      onValueChange={(v) => {
        if (typeof v === "string") {
          onChange(v as T);
        }
      }}
      value={value}
    >
      <SelectTrigger
        aria-label={label}
        size="sm"
        title={label}
        tone="board"
        width="fit"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((v) => (
          <SelectItem key={v} value={v}>
            {name(v)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

const Seconds = ({
  label,
  ms,
  onChange,
}: {
  label: string;
  ms: number;
  onChange: (ms: number) => void;
}) => (
  <label className="motion-bar__seconds">
    <span>{label}</span>
    <input
      aria-label={`${label} (seconds)`}
      className="creative__input creative__input--num"
      min={0}
      onChange={(e) => {
        const s = Number.parseFloat(e.target.value);
        onChange(Number.isFinite(s) ? Math.max(0, Math.round(s * 1000)) : 0);
      }}
      step={0.1}
      type="number"
      value={ms / 1000}
    />
    <span>s</span>
  </label>
);

/** The component as it would save now, drawn playing in a small box. */
function Preview({
  component,
  instanceId,
  states,
  index,
}: {
  index?: number;
  component: BrandComponent;
  instanceId: string;
  states: MotionStates;
}) {
  const now = states.settled();
  const open = now.items.filter((i) => editLinkOf(i)?.i === instanceId);
  if (open.length === 0 || !now.motion) {
    return null;
  }
  const draft = draftFrom(
    open,
    { height: 0, width: 0, x: 0, y: 0 },
    component.name,
    [],
    (l) => editLinkOf(l)?.l ?? null
  );
  const state = index === undefined ? undefined : now.motion.states[index];
  const drawn: BrandComponent = {
    ...component,
    height: draft.height,
    layers: state
      ? draft.layers.map((layer) => {
          const pose = state.layers[layer.lid];
          if (!pose) {
            return layer;
          }
          return {
            ...layer,
            config:
              pose.opacity === undefined
                ? layer.config
                : { ...layer.config, opacity: pose.opacity },
            height: Math.max(1, layer.height + (pose.dh ?? 0)),
            rotation: (layer.rotation ?? 0) + (pose.dr ?? 0),
            width: Math.max(1, layer.width + (pose.dw ?? 0)),
            x: layer.x + (pose.dx ?? 0),
            y: layer.y + (pose.dy ?? 0),
          };
        })
      : draft.layers,
    placement: state ? {} : { motion: now.motion },
    props: [],
    width: draft.width,
  };
  const k = Math.min(
    (state ? 96 : PREVIEW_WIDTH) / drawn.width,
    (state ? 56 : PREVIEW_HEIGHT) / drawn.height,
    1
  );
  const item: BoardItem = {
    ...newInstance(drawn, { x: 0, y: 0 }, []),
    height: drawn.height * k,
    width: drawn.width * k,
  };
  return (
    <div
      aria-hidden={state ? true : undefined}
      className={state ? "motion-bar__thumbnail" : "motion-bar__preview"}
      data-surface="board"
      inert={Boolean(state)}
    >
      <div
        style={{ height: item.height, position: "relative", width: item.width }}
      >
        <InstanceLayers component={drawn} item={item} />
      </div>
    </div>
  );
}

function LayerInteraction({
  states,
  source: selected,
  layers,
}: {
  states: MotionStates;
  source?: string;
  layers: { id: string; label: string }[];
}) {
  const [picked, setPicked] = useState(selected ?? "");
  const source = layers.some((l) => l.id === picked) ? picked : undefined;
  const { active, motion } = states;
  const list = motion?.states ?? [];
  if (list.length < 2) {
    return null;
  }
  const ids = list.map((s) => s.id);
  const nameOf = (id: string) => list.find((s) => s.id === id)?.name ?? "";
  const rule = motion?.interactions?.find(
    (r) => r.from === list[active]?.id && r.source === source
  );
  const defaults = motion?.transitions[0];
  return (
    <div className="motion-bar__row">
      <span className="motion-bar__label">On click</span>
      <Choice
        label="Click source"
        labels={(id) =>
          layers.find((l) => l.id === id)?.label ?? "Whole component"
        }
        onChange={setPicked}
        options={["", ...layers.map((l) => l.id)]}
        value={source ?? ""}
      />
      <Choice
        label="On click switch to variant"
        labels={(id) => (id ? nameOf(id) : "No action")}
        onChange={(to) => {
          if (
            rule ||
            !to ||
            (motion?.interactions?.length ?? 0) < MAX_VARIANT_INTERACTIONS
          ) {
            states.setInteraction(source, to || null);
          }
        }}
        options={["", ...ids.filter((id) => id !== list[active]?.id)]}
        value={rule?.to ?? ""}
      />
      {rule && (
        <>
          <Seconds
            label="Over"
            ms={rule.duration ?? defaults?.duration ?? 0}
            onChange={(duration) =>
              states.setInteraction(source, rule.to, { duration })
            }
          />
          <Seconds
            label="After"
            ms={rule.delay ?? defaults?.delay ?? 0}
            onChange={(delay) =>
              states.setInteraction(source, rule.to, { delay })
            }
          />
          <Choice<MotionEasing>
            label="Easing"
            labels={MOTION_EASING_LABELS}
            onChange={(easing) =>
              states.setInteraction(source, rule.to, { easing })
            }
            options={MOTION_EASINGS}
            value={rule.easing ?? defaults?.easing ?? "easeInOut"}
          />
        </>
      )}
    </div>
  );
}

export function MotionStatesBar({
  editing,
  source,
  states,
}: {
  source?: string;
  editing: { component: BrandComponent; instance: BoardItem } | null;
  states: MotionStates;
}) {
  const [previewing, setPreviewing] = useState(false);
  if (!editing) {
    return null;
  }
  const { active, motion } = states;
  const list = motion?.states ?? [];
  const transition = motion?.transitions[0];
  const wired = Boolean(motion?.interactions?.length);
  const ids = list.map((s) => s.id);
  const nameOf = (id: string) => list.find((s) => s.id === id)?.name ?? "";
  const set = (patch: Partial<MotionTransition>) => states.setTransition(patch);
  return (
    <div aria-label="Component states" className="motion-bar" role="toolbar">
      <div className="motion-bar__row">
        <span className="motion-bar__label">States</span>
        {list.length === 0 ? (
          <span className="motion-bar__hint">
            Add a state, then move, size, turn or fade layers in it.
          </span>
        ) : (
          list.map((s, i) => (
            <div className="motion-bar__variant" key={s.id}>
              <Preview
                component={editing.component}
                index={i}
                instanceId={editing.instance.id}
                states={states}
              />
              <button
                aria-label={s.name}
                aria-pressed={i === active}
                className="motion-bar__state"
                onClick={() => states.show(i)}
                type="button"
              >
                {s.name}
              </button>
            </div>
          ))
        )}
        {list.length < MAX_STATES ? (
          <button
            className="creative__button motion-bar__add"
            onClick={states.add}
            title="Add a state, a copy of the one shown"
            type="button"
          >
            <Plus size={14} /> State
          </button>
        ) : null}
        {list[active] ? (
          <>
            <input
              aria-label="State name"
              className="creative__input motion-bar__name"
              onChange={(e) => states.rename(active, e.target.value)}
              value={list[active].name}
            />
            {active > 0 ? (
              <button
                aria-label={`Delete ${list[active].name}`}
                className="creative__button creative__button--icon"
                onClick={() => states.remove(active)}
                title="Delete this state"
                type="button"
              >
                <Trash2 size={14} />
              </button>
            ) : null}
          </>
        ) : null}
      </div>
      <LayerInteraction
        key={source ?? ""}
        layers={states.settled().items.flatMap((item, index) => {
          const link = editLinkOf(item);
          return link?.i === editing.instance.id
            ? [{ id: link.l, label: item.body || `${item.kind} ${index + 1}` }]
            : [];
        })}
        source={source}
        states={states}
      />
      {transition && !wired ? (
        <div className="motion-bar__row">
          <span className="motion-bar__label">Play</span>
          <Choice
            label="From state"
            labels={nameOf}
            onChange={(from) => set({ from })}
            options={ids.filter((id) => id !== transition.to)}
            value={transition.from}
          />
          <span aria-hidden>→</span>
          <Choice
            label="To state"
            labels={nameOf}
            onChange={(to) => set({ to })}
            options={ids.filter((id) => id !== transition.from)}
            value={transition.to}
          />
          <Choice<MotionTrigger>
            label="Trigger"
            labels={MOTION_TRIGGER_LABELS}
            onChange={(trigger) => set({ trigger })}
            options={MOTION_TRIGGERS}
            value={transition.trigger}
          />
          <Seconds
            label="Over"
            ms={transition.duration}
            onChange={(duration) => set({ duration })}
          />
          <Seconds
            label="After"
            ms={transition.delay}
            onChange={(delay) => set({ delay })}
          />
          <Choice<MotionEasing>
            label="Easing"
            labels={MOTION_EASING_LABELS}
            onChange={(easing) => set({ easing })}
            options={MOTION_EASINGS}
            value={transition.easing}
          />
          <button
            aria-pressed={previewing}
            className="creative__button"
            onClick={() => setPreviewing((on) => !on)}
            type="button"
          >
            <Play size={14} /> {previewing ? "Hide preview" : "Preview"}
          </button>
        </div>
      ) : null}
      {wired ? (
        <button
          aria-pressed={previewing}
          className="creative__button"
          onClick={() => setPreviewing(!previewing)}
          type="button"
        >
          {previewing ? "Hide preview" : "Preview"}
        </button>
      ) : null}
      {(transition || wired) && previewing ? (
        <Preview
          component={editing.component}
          instanceId={editing.instance.id}
          key={JSON.stringify(transition)}
          states={states}
        />
      ) : null}
    </div>
  );
}
