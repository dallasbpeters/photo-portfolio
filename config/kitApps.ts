/**
 * The apps built from a brand kit, by the kit's docs slug (config/docsSite.ts
 * docsSlugOf): each reads its kit live through its own /api/brand-kit. The
 * kit editor checks each is in step with the kit (KitSiteSync), and the
 * brand guide shows it running in its Website section (GuideWebsite). An
 * app shown in the guide must allow dallaspeters.com to frame it.
 */

export interface KitApp {
  /** The app's own page showing the kit, when it has one. */
  kitPage?: string;
  /** How the app is named in a sentence: "the demo", "the app". */
  name: string;
  /** What the guide calls it. */
  title: string;
  url: string;
}

export const KIT_APPS: Record<string, KitApp> = {
  pretext: {
    kitPage: "https://pretext.dallaspeters.com/#/kit",
    name: "the demo",
    title: "Pretext, the app",
    url: "https://pretext.dallaspeters.com",
  },
  "unruly-authors": {
    name: "the app",
    title: "Unruly Authors, the app",
    url: "https://unruly-authors.vercel.app",
  },
};
