import type * as React from "react";
import { createElement } from "react";
import "./Text.css";

export const TEXT_VARIANTS = [
  "h1",
  "h2",
  "h3",
  "h4",
  "lead",
  "section-heading",
  "body",
  "body-serif",
  "small",
  "label",
] as const;

export type TextVariant = (typeof TEXT_VARIANTS)[number];

export type TextElement =
  | "h1"
  | "h2"
  | "h3"
  | "h4"
  | "h5"
  | "h6"
  | "p"
  | "span"
  | "div"
  | "label"
  | "legend"
  | "strong"
  | "em"
  | "small"
  | "figcaption"
  | "dt"
  | "dd"
  | "li"
  | "caption";

export interface TextProps extends React.HTMLAttributes<HTMLElement> {
  /** The element to render. Defaults from the variant (h1–h4 for headings, span for label, p otherwise). */
  as?: TextElement;
  children?: React.ReactNode;
  /** Only meaningful with `as="label"`. */
  htmlFor?: string;
  variant?: TextVariant;
}

const DEFAULT_ELEMENT: Record<TextVariant, TextElement> = {
  body: "p",
  "body-serif": "p",
  h1: "h1",
  h2: "h2",
  h3: "h3",
  h4: "h4",
  label: "span",
  lead: "p",
  "section-heading": "p",
  small: "p",
};

/** Text, from the brand kit. One component for every Text variant. */
export function Text({ as, className, variant = "body", ...rest }: TextProps) {
  const element = as ?? DEFAULT_ELEMENT[variant];
  const classes = ["text", `text--${variant}`, className]
    .filter(Boolean)
    .join(" ");
  return createElement(element, { ...rest, className: classes });
}
