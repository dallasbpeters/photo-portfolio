import { CARD_VARIANTS, Card, type CardVariant } from "../kit/Card";
import { LoginCard } from "../kit/LoginCard";
import "./SurfaceGallery.css";

const LABELS: Record<CardVariant, string> = {
  "border-left-primary": "Border Left Primary",
  "border-left-warning": "Border Left Warning",
  default: "Card",
  disabled: "Disabled",
  "no-border": "No Border",
  "sign-in": "Sign in to Pretext",
};

/** Every Card variant, title only and with body copy, plus LoginCard. */
export function CardGallery() {
  return (
    <section aria-labelledby="card-gallery-title" className="surface-gallery">
      <h2 className="surface-gallery__title" id="card-gallery-title">
        Card
      </h2>

      <ul className="surface-gallery__grid">
        {CARD_VARIANTS.map((variant) => (
          <li className="surface-gallery__cell" key={variant}>
            <Card title={LABELS[variant]} variant={variant} />
            <span className="surface-gallery__label">variant="{variant}"</span>
          </li>
        ))}
      </ul>

      <ul className="surface-gallery__grid">
        {CARD_VARIANTS.map((variant) => (
          <li className="surface-gallery__cell" key={variant}>
            <Card title={LABELS[variant]} variant={variant}>
              Supporting copy goes here.
            </Card>
            <span className="surface-gallery__label">{variant}, with body</span>
          </li>
        ))}
      </ul>

      <ul className="surface-gallery__grid">
        <li className="surface-gallery__cell">
          <LoginCard />
          <span className="surface-gallery__label">LoginCard</span>
        </li>
        <li className="surface-gallery__cell">
          <LoginCard
            defaultEmail="researcher@example.org"
            error="That email and password do not match."
          />
          <span className="surface-gallery__label">LoginCard, error</span>
        </li>
        <li className="surface-gallery__cell">
          <LoginCard submitLabel="Signing in" submitting />
          <span className="surface-gallery__label">LoginCard, submitting</span>
        </li>
      </ul>
    </section>
  );
}
