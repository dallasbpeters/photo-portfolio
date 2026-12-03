import { defineCliConfig } from "sanity/cli";

export default defineCliConfig({
  api: {
    dataset: "production",
    projectId: "6bd3kvum",
  },
  /** The Studio's address: https://viaskai.sanity.studio */
  studioHost: "viaskai",
  deployment: {
    appId: "wcsrvxkhkz7o2kog41m0bazo",
    /**
     * Enable auto-updates for studios.
     * Learn more at https://www.sanity.io/docs/studio/latest-version-of-sanity#k47faf43faf56
     */
    autoUpdates: true,
  },
});
