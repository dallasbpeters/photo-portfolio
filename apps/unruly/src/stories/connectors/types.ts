import type { FeedConfig, Source } from "@/lib/settings";
import type { Story } from "../model";

/**
 * Where stories come from. Each connector reads its own source, with the
 * settings from the Admin page (lib/settings), and hands back stories in
 * the app's one shape (model.ts storiesFrom), so a new source is a new file
 * here and nothing else changes.
 */
export interface StoryConnector {
  /** True when its settings are present, so it should be tried. */
  configured: (config: FeedConfig) => boolean;
  /** Which choice on the Admin page this is. */
  key: Exclude<Source, "auto">;
  load: (config: FeedConfig) => Promise<Story[]>;
  /** Shown on the Wire: where today's stories came from. */
  name: string;
}
