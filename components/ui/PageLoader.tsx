"use client";

import { type CSSProperties, useEffect, useState } from "react";
import "./PageLoader.css";

/**
 * A loading ring in place of "Loading…" text. Screen readers still hear
 * what is loading; the ring itself is decorative. It waits a moment before
 * it appears, so a fast load doesn't flash a spinner.
 */
export function PageLoader({
  className,
  delay = 150,
  label = "Loading",
  size = 28,
}: {
  className?: string;
  /** Milliseconds before the ring shows. */
  delay?: number;
  label?: string;
  size?: number;
}) {
  const [shown, setShown] = useState(delay === 0);
  useEffect(() => {
    if (delay === 0) {
      return;
    }
    const t = window.setTimeout(() => setShown(true), delay);
    return () => window.clearTimeout(t);
  }, [delay]);
  return (
    <span
      className={["page-loader", className].filter(Boolean).join(" ")}
      role="status"
      style={{ "--page-loader-size": `${size}px` } as CSSProperties}
    >
      <span
        aria-hidden="true"
        className="page-loader__ring"
        data-shown={shown || undefined}
      />
      <span className="page-loader__label">{label}</span>
    </span>
  );
}
