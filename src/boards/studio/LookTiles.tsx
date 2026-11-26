import { useEffect, useRef, useState } from "react";
import { REDRAW_EVENT } from "./generators/glKeeper";
import type {
  ImageTool,
  RenderContext,
  StudioLook,
  StudioValues,
} from "./types";

/**
 * A tool's ready-made looks as small pictures under their group's heading,
 * as Pryzm's Effects list shows them: each drawn live in the brand's colors,
 * a click loads it. Only looks with a group are shown here; the rest stay in
 * the presets list.
 */

const TILE = 64;

function LookTile({
  ctx,
  look,
  onPick,
  picked,
  tool,
  values,
}: {
  ctx: RenderContext;
  look: StudioLook;
  onPick: () => void;
  picked: boolean;
  tool: ImageTool;
  values: StudioValues;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  // Drawn again when a GPU context the browser took back is ready (glKeeper).
  const [gpu, setGpu] = useState(0);
  useEffect(() => {
    const again = () => setGpu((n) => n + 1);
    window.addEventListener(REDRAW_EVENT, again);
    return () => window.removeEventListener(REDRAW_EVENT, again);
  }, []);
  const key = JSON.stringify([values, ctx.palette, gpu]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: redrawn when what it shows changes, which `key` stands for
  useEffect(() => {
    const canvas = ref.current;
    const g = canvas?.getContext("2d");
    if (!(canvas && g && tool.draw)) {
      return;
    }
    const size = TILE * Math.min(2, window.devicePixelRatio || 1);
    canvas.width = size;
    canvas.height = size;
    tool.draw(g, values, { ...ctx, height: size, width: size });
  }, [key, tool]);
  return (
    <button
      aria-label={look.name}
      aria-pressed={picked}
      className="studio-looks__tile"
      onClick={onPick}
      title={look.name}
      type="button"
    >
      <canvas height={TILE} ref={ref} width={TILE} />
    </button>
  );
}

/** What a look leaves as it was: the colors and the seed. */
const KEPT = new Set(["colors", "seed"]);

/** Whether these settings are the look's, laid over the defaults. */
const isLook = (
  look: StudioValues,
  values: StudioValues,
  defaults: StudioValues
) =>
  Object.keys({ ...defaults, ...look }).every(
    (k) =>
      KEPT.has(k) || (values[k] ?? defaults[k]) === (look[k] ?? defaults[k])
  );

export function LookTiles({
  ctx,
  defaults,
  onLoad,
  tool,
  values,
}: {
  ctx: RenderContext;
  defaults: StudioValues;
  onLoad: (values: StudioValues) => void;
  tool: ImageTool;
  values: StudioValues;
}) {
  const grouped = (tool.looks ?? []).filter((l) => l.group);
  if (!tool.draw || grouped.length === 0) {
    return null;
  }
  const groups = [...new Set(grouped.map((l) => l.group))];
  return (
    <div className="studio-looks">
      {groups.map((name) => (
        <section className="studio-looks__group" key={name}>
          <h4 className="studio-looks__title">{name}</h4>
          <div className="studio-looks__grid">
            {grouped
              .filter((l) => l.group === name)
              .map((l) => {
                // A look keeps the colors and seed already chosen.
                const shown = {
                  ...defaults,
                  ...l.values,
                  colors: values.colors ?? null,
                  seed: values.seed ?? null,
                };
                return (
                  <LookTile
                    ctx={ctx}
                    key={l.name}
                    look={l}
                    onPick={() => onLoad(shown)}
                    picked={isLook(l.values, values, defaults)}
                    tool={tool}
                    values={shown}
                  />
                );
              })}
          </div>
        </section>
      ))}
    </div>
  );
}
