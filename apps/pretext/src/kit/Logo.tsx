import type { ImgHTMLAttributes } from "react";
import { useTheme } from "../shell/theme";
import "./Logo.css";

/**
 * The Pretex[t] wordmark, from the brand kit: the kit's own SVG logos,
 * synced into public/brand with the kit's styles (scripts/kitLogos.ts), so
 * changing a logo in the kit changes it here. "auto" shows the logo for the
 * page's theme; `tone` fixes it for a surface that doesn't follow the theme.
 */

export const LOGO_TONES = ["auto", "on-light", "on-dark"] as const;
export type LogoTone = (typeof LOGO_TONES)[number];

/**
 * Where each ground's logo is read. A deployed app reads the kit live
 * (api/brand-logo.ts), as it reads the styles, so a logo changed in the kit
 * shows with no deploy; the dev server keeps the synced files up to date.
 */
export const LOGO_FILES = import.meta.env.DEV
  ? ({
      "on-dark": "/brand/kit-logo-on-dark.svg",
      "on-light": "/brand/kit-logo-on-light.svg",
    } as const)
  : ({
      "on-dark": "/api/brand-logo?tone=on-dark",
      "on-light": "/api/brand-logo?tone=on-light",
    } as const);

/**
 * The wordmark's proportions, for the room an image takes before it loads;
 * CSS sizes it by height after, so a kit logo of another shape still fits.
 */
const ASPECT = 1636 / 423;

export interface LogoProps
  extends Omit<ImgHTMLAttributes<HTMLImageElement>, "alt" | "src"> {
  /** Height in CSS pixels; the width follows the artwork. Defaults to 32. */
  height?: number;
  /** Accessible name. Defaults to "Pretex[t]". */
  title?: string;
  /** "auto" follows the theme; the others fix the logo for one ground. */
  tone?: LogoTone;
}

export function Logo({
  className,
  height = 32,
  title = "Pretex[t]",
  tone = "auto",
  ...rest
}: LogoProps) {
  const theme = useTheme();
  const ground = tone === "auto" ? `on-${theme}` : tone;
  return (
    <img
      {...rest}
      alt={title}
      className={className ? `logo ${className}` : "logo"}
      height={height}
      src={LOGO_FILES[ground as keyof typeof LOGO_FILES]}
      width={Math.round(height * ASPECT)}
    />
  );
}
