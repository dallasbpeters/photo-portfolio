import "server-only";
import { cache } from "react";
import { type FeedConfig, feedConfig } from "@/lib/settings";
import { feedConnector } from "./connectors/feed";
import { postgresConnector } from "./connectors/postgres";
import { pushedConnector } from "./connectors/pushed";
import { sampleConnector } from "./connectors/sample";
import type { StoryConnector } from "./connectors/types";
import type { Story } from "./model";
import { withPicture } from "./pictures";

/**
 * Today's stories from the source chosen on the Admin page. On "automatic",
 * the first one that is set up: the database, then the feed, then the
 * webhook, then the samples. A source that fails falls back to the samples
 * and says why, rather than leaving the Wire empty.
 */

export const CONNECTORS: StoryConnector[] = [
  postgresConnector,
  feedConnector,
  pushedConnector,
  sampleConnector,
];

/** The connector the settings choose, or null for the samples. */
export const chosenConnector = (config: FeedConfig): StoryConnector | null =>
  CONNECTORS.find((c) =>
    config.source === "auto"
      ? c.key !== "sample" && c.configured(config)
      : c.key === config.source
  ) ?? null;

export interface Brief {
  error: string | null;
  from: string;
  sample: boolean;
  stories: Story[];
}

const samples = async (error: string | null): Promise<Brief> => ({
  error,
  from: sampleConnector.name,
  sample: true,
  stories: (await sampleConnector.load({} as FeedConfig)).map(withPicture),
});

/** Reads one connector, as the Wire would: for the Admin page's test. */
export const briefFrom = async (
  connector: StoryConnector | null,
  config: FeedConfig
): Promise<Brief> => {
  if (!connector || connector.key === "sample") {
    return samples(null);
  }
  if (!connector.configured(config)) {
    return samples(`${connector.name} isn't set up yet`);
  }
  try {
    const stories = await connector.load(config);
    if (stories.length === 0) {
      return samples(`${connector.name} sent no stories`);
    }
    return {
      error: null,
      from: connector.name,
      sample: false,
      stories: stories.map(withPicture),
    };
  } catch (e) {
    return samples(
      `${connector.name} could not be read (${e instanceof Error ? e.message : "unknown error"})`
    );
  }
};

export const loadBrief = cache(async (): Promise<Brief> => {
  const config = await feedConfig();
  return briefFrom(chosenConnector(config), config);
});

export const findStory = async (id: string) =>
  (await loadBrief()).stories.find((s) => s.id === id) ?? null;
