"use client";

import { Button as ButtonPrimitive } from "@base-ui/react/button";
import "./Button.css";

export type ButtonVariant =
  | "default"
  | "ghost"
  | "header"
  | "link"
  | "noborder"
  | "outline"
  | "selected";

export type ButtonSize =
  | "default"
  | "header"
  | "icon"
  | "icon-lg"
  | "icon-sm"
  | "icon-xs"
  | "lg"
  | "sm"
  | "xs";

export type ButtonTone = "accent" | "danger" | "default" | "live";

export interface ButtonProps extends Omit<ButtonPrimitive.Props, "size"> {
  fullWidth?: boolean;
  fullWidthLeft?: boolean;
  size?: ButtonSize;
  stacked?: boolean;
  tone?: ButtonTone;
  variant?: ButtonVariant;
}

export function Button({
  className,
  variant = "outline",
  size = "default",
  tone = "default",
  stacked = false,
  fullWidth = false,
  fullWidthLeft = false,
  ...props
}: ButtonProps) {
  const combinedClassName =
    size === "default"
      ? ["btn", className].filter(Boolean).join(" ")
      : className;

  return (
    <ButtonPrimitive
      className={combinedClassName}
      data-full-width={fullWidth || undefined}
      data-full-width-left={fullWidthLeft || undefined}
      data-size={size}
      data-slot="button"
      data-stacked={stacked || undefined}
      data-tone={tone === "default" ? undefined : tone}
      data-variant={variant}
      {...props}
    />
  );
}
