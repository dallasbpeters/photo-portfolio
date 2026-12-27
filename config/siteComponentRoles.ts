/**
 * The parts of the public site a brand kit can style. Its own
 * dependency-free module so theme/SiteSettingsProvider, on every public page,
 * can read the list without config/siteComponents.ts and the concept and
 * component-source modules it imports.
 */
export const SITE_COMPONENT_ROLES = [
  "button",
  "button-secondary",
  "input",
  "select",
  "tag",
  "tabs",
  "card",
  "link",
] as const;

export type SiteComponentRole = (typeof SITE_COMPONENT_ROLES)[number];
