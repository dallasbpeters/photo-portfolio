import { useState } from "react";
import {
  ALL_SHADERS,
  SHADER_CATEGORIES,
} from "../../boards/shaders/shaderConfig";

/**
 * The shader picker.
 *
 * Built entirely from the installed package's registry — 189 effects across ten
 * categories, none of them listed here. A package update changes what this
 * offers without a line of code changing, which is the whole reason the
 * registry is worth leaning on.
 */
export function ShaderTab({ onAdd }: { onAdd: (name: string) => void }) {
  const [category, setCategory] = useState<string>(SHADER_CATEGORIES[0] ?? "");
  const shown = ALL_SHADERS.filter((shader) => shader.category === category);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1">
        {SHADER_CATEGORIES.map((name) => (
          <button
            className={`min-h-7 rounded px-2 text-micro-xs tracking-micro-tight transition-colors ${
              category === name
                ? "bg-board-ink/10 text-board-ink"
                : "text-board-ink/40 hover:text-board-ink/80"
            }`}
            key={name}
            onClick={() => setCategory(name)}
            type="button"
          >
            {name}
          </button>
        ))}
      </div>

      <div className="space-y-1">
        {shown.map((shader) => (
          <button
            className="block w-full rounded-control border border-board-ink/10 px-2 py-2 text-left transition-colors hover:border-board-ink/40"
            key={shader.name}
            onClick={() => onAdd(shader.name)}
            type="button"
          >
            <span className="flex items-center justify-between gap-2">
              <span className="truncate text-board-ink/85 text-micro-md">
                {shader.name}
              </span>
              {/* Half the library transforms whatever sits inside it rather
                  than drawing alone, and that changes how it is used. */}
              {shader.requiresChild ? (
                <span className="shrink-0 text-micro-2xs text-sky-300/60 uppercase tracking-widest">
                  wraps
                </span>
              ) : null}
            </span>
            {shader.description ? (
              <span className="mt-0.5 block truncate text-board-ink/35 text-micro-xs">
                {shader.description}
              </span>
            ) : null}
          </button>
        ))}
      </div>
    </div>
  );
}
