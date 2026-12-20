import { createElement } from "react";
import {
  type KitIcon,
  type KitIconSet,
  kitIconSvg,
} from "../../../config/kitIcons.js";
import { copyText, HubBlock } from "./GuideHub";
import { GuideSectionHead } from "./GuideShell";
import "./GuideIcons.css";

/**
 * The kit's icon set on the guide: its rules, then every icon by group, drawn
 * in the guide's ink with its accent. A click copies the icon as SVG, in
 * currentColor with its accent color, ready for a design file or code.
 */

const LINE_ENDS = { butt: "flat", round: "round", square: "square" } as const;
const CORNERS = { bevel: "bevelled", miter: "sharp", round: "round" } as const;
const PARAGRAPHS = /\n\s*\n/;

function IconDrawing({ icon, set }: { icon: KitIcon; set: KitIconSet }) {
  const accents = new Set(icon.accent);
  const accent = icon.color ?? "var(--guide-accent)";
  return (
    <svg
      aria-hidden="true"
      className="guide-icons__svg"
      fill="none"
      strokeLinecap={set.cap}
      strokeLinejoin={set.join}
      strokeWidth={set.stroke}
      viewBox={`0 0 ${set.grid} ${set.grid}`}
    >
      {icon.parts.map((part, i) => {
        const color = accents.has(i) ? accent : "var(--guide-ink)";
        return createElement(part.tag, {
          ...part.attrs,
          key: i,
          style: { fill: part.filled ? color : "none", stroke: color },
        });
      })}
    </svg>
  );
}

const groupsOf = (icons: KitIcon[]) => {
  const groups = new Map<string, KitIcon[]>();
  for (const icon of icons) {
    groups.set(icon.group, [...(groups.get(icon.group) ?? []), icon]);
  }
  return [...groups];
};

export function IconsSection({ set }: { set?: KitIconSet | null }) {
  if (!set) {
    return null;
  }
  const rules = set.rules.split(PARAGRAPHS).filter((p) => p.trim());
  return (
    <section className="guide-sec" id="icons">
      <GuideSectionHead
        intro={`${set.icons.length} icons${set.label ? `, ${set.label.toLowerCase()}` : ""}. Click one to copy it as SVG.`}
        title="Icons"
      />
      <HubBlock label="How they're drawn">
        <dl className="guide-icons__spec">
          <div>
            <dt>Grid</dt>
            <dd>
              {set.grid} × {set.grid}
            </dd>
          </div>
          <div>
            <dt>Line</dt>
            <dd>{set.stroke}</dd>
          </div>
          <div>
            <dt>Ends</dt>
            <dd>{LINE_ENDS[set.cap]}</dd>
          </div>
          <div>
            <dt>Corners</dt>
            <dd>{CORNERS[set.join]}</dd>
          </div>
        </dl>
        {rules.map((p) => (
          <p className="guide-icons__rule" key={p.slice(0, 40)}>
            {p}
          </p>
        ))}
      </HubBlock>
      {groupsOf(set.icons).map(([group, icons]) => (
        <HubBlock key={group} label={group} wide>
          <ul className="guide-icons__grid">
            {icons.map((icon) => (
              <li key={icon.name}>
                <button
                  className="guide-icons__tile"
                  onClick={() =>
                    copyText(
                      kitIconSvg(
                        set,
                        icon,
                        "currentColor",
                        icon.accent.length > 0
                          ? (icon.color ?? "currentColor")
                          : "currentColor"
                      ),
                      `${icon.name} SVG`
                    )
                  }
                  title={`Copy ${icon.name} as SVG`}
                  type="button"
                >
                  <IconDrawing icon={icon} set={set} />
                  <span className="guide-icons__name">{icon.name}</span>
                  {icon.use ? (
                    <span className="guide-icons__use">{icon.use}</span>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
        </HubBlock>
      ))}
    </section>
  );
}
