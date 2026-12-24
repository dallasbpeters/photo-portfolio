import type React from "react";
import { forwardRef } from "react";
import { cn } from "../lib/utils";
import { Spacing } from "./Spacing";
import { Spinner } from "./Spinner";

const ButtonForward: React.ForwardRefRenderFunction<
  HTMLButtonElement,
  {
    onClick?: () => void;
    disabled?: boolean;
    children: React.ReactNode;
    loading?: boolean;
    secondary?: boolean;
  }
> = ({ onClick, disabled, children, loading, secondary }, ref) => (
  <button
    className={cn(
      "inline-flex h-10 appearance-none items-center rounded-geist border border-foreground bg-foreground px-geist-half font-geist font-medium text-background text-sm transition-all duration-150 ease-in-out hover:border-focused-border-color hover:bg-background hover:text-foreground disabled:cursor-not-allowed disabled:border-unfocused-border-color disabled:bg-button-disabled-color disabled:text-disabled-text-color",
      secondary
        ? "border-unfocused-border-color bg-background text-foreground"
        : undefined
    )}
    disabled={disabled}
    onClick={onClick}
    ref={ref}
  >
    {loading && (
      <>
        <Spinner size={20} />
        <Spacing />
      </>
    )}
    {children}
  </button>
);

export const Button = forwardRef(ButtonForward);
