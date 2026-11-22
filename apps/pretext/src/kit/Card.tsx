import type { ComponentPropsWithoutRef, ReactNode } from "react";
import "./Card.css";

export const CARD_VARIANTS = [
  "default",
  "disabled",
  "no-border",
  "sign-in",
  "border-left-primary",
  "border-left-warning",
] as const;
export type CardVariant = (typeof CARD_VARIANTS)[number];

export interface CardProps
  extends Omit<ComponentPropsWithoutRef<"article">, "title"> {
  /** Supporting copy, rendered under the title. */
  children?: ReactNode;
  /** Free-form content placed after the body (actions, lists, forms). */
  footer?: ReactNode;
  /** Optional leading icon beside the title. */
  icon?: ReactNode;
  title?: ReactNode;
  variant?: CardVariant;
}

/** Card from the brand kit. One component, six looks. */
export function Card({
  children,
  className,
  footer,
  icon,
  title,
  variant = "default",
  ...rest
}: CardProps) {
  const classes = ["card", variant === "default" ? "" : `card--${variant}`];
  if (className) {
    classes.push(className);
  }
  const hasBody = children !== undefined && children !== null;
  return (
    <article
      aria-disabled={variant === "disabled" ? true : undefined}
      className={classes.filter(Boolean).join(" ")}
      {...rest}
    >
      <div className="card__slots">
        {title || icon ? (
          <div className="card__header" data-slot="header">
            {icon ? <span className="card__icon">{icon}</span> : null}
            <div className="card__text">
              {title ? <strong className="card__title">{title}</strong> : null}
            </div>
          </div>
        ) : null}
        {hasBody ? (
          <div className="card__slot" data-slot="body">
            {typeof children === "string" ? (
              <p className="card__body">{children}</p>
            ) : (
              children
            )}
          </div>
        ) : null}
        {footer ? (
          <div className="card__slot" data-slot="footer">
            {footer}
          </div>
        ) : null}
      </div>
    </article>
  );
}
