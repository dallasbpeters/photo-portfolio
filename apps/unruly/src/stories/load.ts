import "server-only";
import { cache } from "react";
import { feedConnector } from "./connectors/feed";
import { postgresConnector } from "./connectors/postgres";
import { sampleConnector } from "./connectors/sample";
import type { StoryConnector } from "./connectors/types";
import type { Story } from "./model";
import { withPicture } from "./pictures";

/**
 * Today's stories from the first connector that is set up: the database,
 * then the feed, then the samples. A source that fails falls back to the
 * samples and says why, rather than leaving the Wire empty.
 */

const CONNECTORS: StoryConnector[] = [postgresConnector, feedConnector];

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
  stories: (await sampleConnector.load()).map(withPicture),
});

export const loadBrief = cache(async (): Promise<Brief> => {
  const connector = CONNECTORS.find((c) => c.configured());
  if (!connector) {
    return samples(null);
  }
  try {
    const stories = await connector.load();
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
});

export const findStory = async (id: string) =>
  (await loadBrief()).stories.find((s) => s.id === id) ?? null;
