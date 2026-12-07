import Link from "next/link";
import type {
  AnchorHTMLAttributes,
  ButtonHTMLAttributes,
  ReactNode,
} from "react";

/**
 * The kit's button, the one every button in the app is: its look is the
 * kit's component of that name (.button-primary, .button-teritiary, …, from
 * /api/brand-kit), so a change in the kit is a change here. With an href it
 * is a link that looks like the button: a page in the app through Next's
 * Link, any other address as a plain link.
 */

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "teritiary"
  | "danger"
  | "ghost"
  | "panel-nav"
  | "panel-nav-active";

interface Common {
  children: ReactNode;
  className?: string;
  /** "small" for a row of quiet actions (a table's). */
  size?: "small";
  variant?: ButtonVariant;
}

type AsButton = Common &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children"> & {
    href?: undefined;
  };

type AsLink = Common &
  Omit<
    AnchorHTMLAttributes<HTMLAnchorElement>,
    "className" | "children" | "href"
  > & {
    href: string;
  };

export type ButtonProps = AsButton | AsLink;

const classesOf = ({ className, size, variant = "teritiary" }: Common) =>
  [
    "button",
    `button-${variant}`,
    size === "small" ? "button--small" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

const isPage = (href: string) => href.startsWith("/") || href.startsWith("#");

export function Button(props: ButtonProps) {
  const { children, className, size, variant, ...rest } = props;
  const classes = classesOf({ children, className, size, variant });
  if (rest.href !== undefined) {
    const { href, ...link } = rest as AsLink;
    return isPage(href) ? (
      <Link className={classes} href={href} {...link}>
        {children}
      </Link>
    ) : (
      <a className={classes} href={href} {...link}>
        {children}
      </a>
    );
  }
  const { type = "button", ...button } = rest as AsButton;
  return (
    <button className={classes} type={type} {...button}>
      {children}
    </button>
  );
}
