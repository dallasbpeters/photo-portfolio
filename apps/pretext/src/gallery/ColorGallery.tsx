import { useEffect, useState } from "react";
import { Text } from "../kit/Text";
import "./ColorGallery.css";

/**
 * The theme's colours as swatches: each token's name, the variable to use
 * and the value it has right now. Read from the page rather than listed
 * here, so it shows the kit as loaded (and the dark theme when it is on).
 */
const TOKENS = [
  { name: "primary", role: "Main action, current stage" },
  { name: "info", role: "Information" },
  { name: "mint", role: "Shared accent" },
  { name: "green", role: "Brand green" },
  { name: "success", role: "Done, approved" },
  { name: "warning", role: "Needs attention" },
  { name: "error", role: "Failed, destructive" },
  { name: "ink", role: "Text" },
  { name: "muted-ink", role: "Secondary text" },
  { name: "muted", role: "Quiet text and icons" },
  { name: "neutral", role: "Neutral marks" },
  { name: "border", role: "Rules and outlines" },
  { name: "disabled-border", role: "Disabled outlines" },
  { name: "field", role: "Field ground" },
  { name: "surface", role: "Raised ground" },
  { name: "background", role: "Page" },
] as const;

const readValues = () => {
  const style = getComputedStyle(document.documentElement);
  return Object.fromEntries(
    TOKENS.map(({ name }) => [
      name,
      style.getPropertyValue(`--color-${name}`).trim(),
    ])
  );
};

export function ColorGallery() {
  const [values, setValues] = useState<Record<string, string>>({});
  useEffect(() => {
    setValues(readValues());
    // The kit sheet can land after first paint, and the theme can switch.
    const again = window.setTimeout(() => setValues(readValues()), 600);
    const watch = new MutationObserver(() => setValues(readValues()));
    watch.observe(document.documentElement, {
      attributeFilter: ["class", "data-theme", "style"],
    });
    return () => {
      window.clearTimeout(again);
      watch.disconnect();
    };
  }, []);
  return (
    <ul aria-label="Theme colours" className="color-gallery">
      {TOKENS.filter(({ name }) => values[name] !== "").map(
        ({ name, role }) => (
          <li className="color-gallery__item" key={name}>
            <span
              aria-hidden="true"
              className="color-gallery__chip"
              style={{ background: `var(--color-${name})` }}
            />
            <span className="color-gallery__text">
              <Text as="span" variant="label">
                {name}
              </Text>
              <Text as="span" variant="small">
                {role}
              </Text>
              <code className="color-gallery__value">{`--color-${name}`}</code>
              <code className="color-gallery__value">{values[name]}</code>
            </span>
          </li>
        )
      )}
    </ul>
  );
}
