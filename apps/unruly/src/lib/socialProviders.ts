/**
 * The other ways to sign in, by name, for the browser and the server alike
 * (lib/auth switches each on when its keys are set).
 */
export const SOCIAL_PROVIDERS = ["google", "discord"] as const;
export type SocialProvider = (typeof SOCIAL_PROVIDERS)[number];

export const PROVIDER_NAMES: Record<SocialProvider, string> = {
  discord: "Discord",
  google: "Google",
};
