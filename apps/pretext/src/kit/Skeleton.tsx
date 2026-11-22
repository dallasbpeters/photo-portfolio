import type { ComponentPropsWithoutRef, CSSProperties } from "react";
import "./Skeleton.css";

/** Every skeleton variant the brand-kit doc has. */
export const SKELETON_VARIANTS = ["primary"] as const;
export type SkeletonVariant = (typeof SKELETON_VARIANTS)[number];

export interface SkeletonProps
  extends Omit<ComponentPropsWithoutRef<"div">, "children"> {
  /** Any CSS length; numbers are pixels. Defaults to one line (1em). */
  height?: number | string;
  variant?: SkeletonVariant;
  /** Any CSS length; numbers are pixels. Defaults to the container width. */
  width?: number | string;
}

function length(value: number | string | undefined): string | undefined {
  return typeof value === "number" ? `${value}px` : value;
}

/**
 * Loading placeholder from the brand kit. Hidden from assistive tech: put
 * `aria-busy` on the region that is loading.
 */
export function Skeleton({
  className,
  height,
  style,
  variant = "primary",
  width,
  ...rest
}: SkeletonProps) {
  const size: CSSProperties = {
    blockSize: length(height),
    inlineSize: length(width),
    ...style,
  };
  return (
    <div
      {...rest}
      aria-hidden="true"
      className={["skeleton", `skeleton--${variant}`, className]
        .filter(Boolean)
        .join(" ")}
      style={size}
    />
  );
}
