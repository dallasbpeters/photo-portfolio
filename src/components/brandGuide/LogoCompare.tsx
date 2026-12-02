import { type KeyboardEvent, type PointerEvent, useRef, useState } from "react";
import type { LogoEntry } from "../../../config/brandKit.js";
import { OptionSelect } from "../ui/option-select";
import { useLogoTone } from "./logoTone";
import "./LogoCompare.css";

/**
 * Two versions of the mark in one frame, a line between them dragged
 * across to show more of one or the other, as Perplexity's brand hub shows
 * its logo before and after. Which logo is on each side is picked under
 * it. Each side keeps the ground its logo is drawn for. From the keyboard
 * the handle is a slider: the arrows move it, Home and End go to the ends.
 */

const STEP = 5;
const ON_DARK = /\bdark\b/i;
const ANIMATED = /\banimat/i;

/**
 * The logo to start on the right: one made for the other ground when there
 * is one (on light, then on dark), else the next still logo, else the next.
 */
export const secondLogo = (logos: LogoEntry[]): LogoEntry | undefined => {
  const [first, ...rest] = logos;
  if (!first) {
    return undefined;
  }
  const dark = ON_DARK.test(first.label);
  return (
    rest.find(
      (l) => ON_DARK.test(l.label) !== dark && !ANIMATED.test(l.label)
    ) ??
    rest.find((l) => !ANIMATED.test(l.label)) ??
    rest[0]
  );
};
const BIG_STEP = 25;

/** Where the line goes after a key, in percent, or null for other keys. */
export const splitAfterKey = (key: string, at: number): number | null => {
  const moves: Record<string, number> = {
    ArrowDown: at - STEP,
    ArrowLeft: at - STEP,
    ArrowRight: at + STEP,
    ArrowUp: at + STEP,
    End: 100,
    Home: 0,
    PageDown: at - BIG_STEP,
    PageUp: at + BIG_STEP,
  };
  const to = moves[key];
  return to === undefined ? null : Math.min(100, Math.max(0, to));
};

function Side({
  grounds,
  logo,
}: {
  grounds: { dark: string; light: string };
  logo: LogoEntry;
}) {
  const tone = useLogoTone(logo.label, logo.url);
  return (
    <div
      className="logo-compare__side"
      style={{ background: tone === "light" ? grounds.dark : grounds.light }}
    >
      <img
        alt=""
        className="logo-compare__logo"
        height={120}
        src={logo.url}
        style={{ height: "auto", width: "auto" }}
        width={240}
      />
    </div>
  );
}

function Pick({
  label,
  logos,
  onPick,
  value,
}: {
  label: string;
  logos: LogoEntry[];
  onPick: (url: string) => void;
  value: string;
}) {
  return (
    <div className="logo-compare__pick">
      <span>{label}</span>
      <OptionSelect
        aria-label={label}
        onValueChange={onPick}
        options={logos.map((l) => ({ label: l.label || "Logo", value: l.url }))}
        tone="inherit"
        value={value}
      />
    </div>
  );
}

export function LogoCompare({
  grounds,
  logos,
}: {
  grounds: { dark: string; light: string };
  logos: LogoEntry[];
}) {
  const [left, setLeft] = useState(logos[0]?.url ?? "");
  const [right, setRight] = useState(secondLogo(logos)?.url ?? "");
  const [split, setSplit] = useState(50);
  const frame = useRef<HTMLDivElement>(null);
  const dragging = useRef<boolean>(false);
  const before = logos.find((l) => l.url === left) ?? logos[0];
  const after = logos.find((l) => l.url === right) ?? logos[1];
  if (!(before && after)) {
    return null;
  }

  const moveTo = (clientX: number) => {
    const box = frame.current?.getBoundingClientRect();
    if (box && box.width > 0) {
      setSplit(
        Math.min(100, Math.max(0, ((clientX - box.left) / box.width) * 100))
      );
    }
  };
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    dragging.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    moveTo(e.clientX);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (dragging.current) {
      moveTo(e.clientX);
    }
  };
  const stop = () => {
    dragging.current = false;
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const next = splitAfterKey(e.key, split);
    if (next !== null) {
      e.preventDefault();
      setSplit(next);
    }
  };

  return (
    <figure className="logo-compare">
      <div
        className="logo-compare__frame"
        onPointerCancel={stop}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={stop}
        ref={frame}
        style={{ "--split": `${split}%` } as React.CSSProperties}
      >
        <Side grounds={grounds} logo={after} />
        <div className="logo-compare__before">
          <Side grounds={grounds} logo={before} />
        </div>
        <span className="logo-compare__tag logo-compare__tag--before">
          {before.label || "Before"}
        </span>
        <span className="logo-compare__tag logo-compare__tag--after">
          {after.label || "After"}
        </span>
        <div
          aria-label={`Compare ${before.label || "the first logo"}, left, with ${after.label || "the second logo"}, right`}
          aria-valuemax={100}
          aria-valuemin={0}
          aria-valuenow={Math.round(split)}
          className="logo-compare__handle"
          onKeyDown={onKeyDown}
          role="slider"
          tabIndex={0}
        >
          <span aria-hidden="true" className="logo-compare__knob">
            <i />
            <i />
          </span>
        </div>
      </div>
      <figcaption className="logo-compare__picks">
        <Pick label="Left" logos={logos} onPick={setLeft} value={before.url} />
        <Pick label="Right" logos={logos} onPick={setRight} value={after.url} />
      </figcaption>
    </figure>
  );
}
