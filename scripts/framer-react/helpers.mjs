/** The few lines of plain React that a component carries along when it needs them. */
export const HELPER_CODE = {
  press: `/** Makes a plain element work like a button, for a mouse and a keyboard. */
const press = (action?: () => void) =>
  action
    ? {
        onClick: action,
        onKeyDown: (event: React.KeyboardEvent) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            action();
          }
        },
        role: "button",
        tabIndex: 0,
      }
    : {};`,
  useControlled: `/** State that a parent can take over by passing a value and a change handler. */
function useControlled<T>(value: T, onChange?: (value: NonNullable<T>) => void) {
  const [inner, setInner] = React.useState(value);
  React.useEffect(() => setInner(value), [value]);
  const set: (next: NonNullable<T>) => void = onChange ?? setInner;
  return [onChange ? value : inner, set] as const;
}`,
  useScreenSize: `const TABLET = "(min-width: 810px)";
const DESKTOP = "(min-width: 1200px)";

const watchScreen = (changed: () => void) => {
  const queries = [TABLET, DESKTOP].map((query) => window.matchMedia(query));
  for (const query of queries) {
    query.addEventListener("change", changed);
  }
  return () => {
    for (const query of queries) {
      query.removeEventListener("change", changed);
    }
  };
};

const screenNow = () => {
  if (window.matchMedia(DESKTOP).matches) {
    return "desktop";
  }
  return window.matchMedia(TABLET).matches ? "tablet" : "phone";
};

/** The screen size, so the right variant shows when you don't pass one. */
const useScreenSize = () =>
  React.useSyncExternalStore<"desktop" | "phone" | "tablet">(watchScreen, screenNow, () => "desktop");`,
  useVariant: `/** The variant on show: yours at first, then whatever a click changes it to. */
function useVariant<T>(variant: T) {
  const [current, setCurrent] = React.useState(variant);
  React.useEffect(() => setCurrent(variant), [variant]);
  return [current, setCurrent] as const;
}`,
};
