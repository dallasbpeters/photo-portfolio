import { BUTTON_VARIANTS, Button, type ButtonVariant } from "../kit/Button";
import { ResetIcon } from "../kit/ButtonGroup";
import "./ButtonGallery.css";

const LABELS: Record<ButtonVariant, string> = {
  danger: "Danger",
  ghost: "Ghost",
  "ghost-danger": "Ghost Danger",
  "ghost-dark": "Ghost Dark",
  "ghost-positive": "Ghost Positive",
  "no-border": "No Border",
  "no-border-danger": "No Border Danger",
  "no-border-text": "No Border Text",
  positive: "Positive",
  primary: "Primary",
  secondary: "Secondary",
};

const DARK_VARIANTS: readonly ButtonVariant[] = ["ghost-dark"];

function cellClass(variant: ButtonVariant): string {
  return DARK_VARIANTS.includes(variant)
    ? "button-gallery__cell button-gallery__cell--dark"
    : "button-gallery__cell";
}

/** Every Button variant, at rest, with icons, and disabled. */
export function ButtonGallery() {
  return (
    <section aria-labelledby="button-gallery-title" className="button-gallery">
      <h2 className="button-gallery__title" id="button-gallery-title">
        Button
      </h2>

      <ul className="button-gallery__grid">
        {BUTTON_VARIANTS.map((variant) => (
          <li className={cellClass(variant)} key={variant}>
            <Button variant={variant}>{LABELS[variant]}</Button>
            <span className="button-gallery__label">variant="{variant}"</span>
          </li>
        ))}
      </ul>

      <ul className="button-gallery__grid">
        {BUTTON_VARIANTS.map((variant) => (
          <li className={cellClass(variant)} key={variant}>
            <Button leadingIcon={<ResetIcon />} variant={variant}>
              {LABELS[variant]}
            </Button>
            <span className="button-gallery__label">
              {variant}, leading icon
            </span>
          </li>
        ))}
        <li className="button-gallery__cell">
          <Button trailingIcon={<ResetIcon />} variant="ghost">
            Trailing
          </Button>
          <span className="button-gallery__label">ghost, trailing icon</span>
        </li>
        <li className="button-gallery__cell">
          <Button leadingIcon={null} variant="positive">
            Positive
          </Button>
          <span className="button-gallery__label">
            positive, leadingIcon=null
          </span>
        </li>
        <li className="button-gallery__cell">
          <Button
            aria-label="Reset"
            leadingIcon={<ResetIcon />}
            variant="ghost"
          />
          <span className="button-gallery__label">ghost, icon only</span>
        </li>
      </ul>

      <ul className="button-gallery__grid">
        <li className="button-gallery__cell">
          <Button disabled>Primary Diasabled</Button>
          <span className="button-gallery__label">disabled</span>
        </li>
        <li className="button-gallery__cell">
          <Button disabled leadingIcon={<ResetIcon />}>
            Disabled with icon
          </Button>
          <span className="button-gallery__label">disabled, leading icon</span>
        </li>
      </ul>
    </section>
  );
}
