/**
 * Which theme the app is in, as a choice rather than a state.
 *
 * "system" is a third answer, not the absence of one: a machine that goes dark
 * at sunset should take the app with it, and a two-way switch can only freeze
 * the choice at whatever it happened to be the first time it was pressed.
 *
 * Kept apart from the component that draws the switch so both the app's initial
 * theme and the switch use the same stored choice and system preference.
 */
export type ThemeChoice = "dark" | "light" | "system";

export const THEME_KEY = "theme";

export const SYSTEM_QUERY = "(prefers-color-scheme: dark)";

const isChoice = (value: unknown): value is ThemeChoice =>
  value === "dark" || value === "light" || value === "system";

/**
 * What was chosen last, defaulting to following the machine.
 *
 * An unrecognised value is treated as no value: "dark" and "light" written by
 * the two-way switch this replaced are still read exactly as they were meant.
 */
export const storedTheme = (): ThemeChoice => {
  const saved = localStorage.getItem(THEME_KEY);
  return isChoice(saved) ? saved : "system";
};

/** Whether a choice means dark right now — the only place "system" is resolved. */
export const isDarkTheme = (choice: ThemeChoice): boolean =>
  choice === "dark" ||
  (choice === "system" && window.matchMedia(SYSTEM_QUERY).matches);

/**
 * The same choice, as a script for the page head: it runs before the first
 * paint, where React cannot, so a saved dark theme does not flash light.
 * Built from the constants above so the two cannot drift apart.
 */
export const THEME_BEFORE_PAINT = `try{var s=localStorage.getItem(${JSON.stringify(THEME_KEY)});var c=s==="dark"||s==="light"?s:"system";document.documentElement.classList.toggle("dark",c==="dark"||(c==="system"&&matchMedia(${JSON.stringify(SYSTEM_QUERY)}).matches))}catch(e){}`;

export const applyTheme = (choice: ThemeChoice): void => {
  document.documentElement.classList.toggle("dark", isDarkTheme(choice));
};

/** The order the one button cycles through: what you have, then the two others. */
export const nextTheme = (choice: ThemeChoice): ThemeChoice => {
  if (choice === "system") {
    return "light";
  }
  return choice === "light" ? "dark" : "system";
};
