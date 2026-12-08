import "server-only";
import { cache } from "react";
import type { Profile } from "@/drafts/types";
import { requireUser } from "@/lib/auth";
import { myProfile } from "@/lib/data";
import { type FeedConfig, feedConfig } from "@/lib/settings";
import { teamIdOf } from "@/lib/team";
import { feedConnector } from "./connectors/feed";
import { postgresConnector } from "./connectors/postgres";
import { pushedConnector } from "./connectors/pushed";
import { sampleConnector } from "./connectors/sample";
import type { StoryConnector } from "./connectors/types";
import type { Story } from "./model";
import { withPicture } from "./pictures";

/**
 * Today's stories for a team, from the source its owner chose on Feed.
 * Each team has its own; with no team, the samples. On "automatic",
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

/** A team's stories (cached for the request, per team). */
export const loadBrief = cache(
  async (teamId: string | null): Promise<Brief> => {
    const config = await feedConfig(teamId);
    return briefFrom(chosenConnector(config), config);
  }
);

/** The person's own feeds, read as news feeds; a feed that fails is skipped. */
export const storiesFromFeeds = async (feeds: string[]): Promise<Story[]> => {
  if (!feeds.length) {
    return [];
  }
  try {
    const stories = await feedConnector.load({
      teamId: null,
      url: feeds.join("\n"),
    } as FeedConfig);
    return stories.map((s) => ({ ...withPicture(s), mine: true }));
  } catch {
    return [];
  }
};

/**
 * The signed-in person's Wire: their team's stories and, on top, their own
 * feeds, newest first; a story both carry is shown once, as the team's.
 */
export const myBrief = cache(async (): Promise<Brief> => {
  const me = await requireUser();
  const [profile, teamId] = await Promise.all([myProfile(), teamIdOf(me.id)]);
  return briefFor(profile, teamId);
});

/** A person's Wire, from their profile and team (the connector too). */
export const briefFor = async (
  profile: Profile,
  teamId: string | null
): Promise<Brief> => {
  const brief = await loadBrief(teamId);
  const own = await storiesFromFeeds(profile.feeds);
  if (!own.length) {
    return brief;
  }
  const seen = new Set(brief.stories.map((s) => s.id));
  const stories = [...brief.stories, ...own.filter((s) => !seen.has(s.id))];
  stories.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  return { ...brief, stories };
};

export const findStory = async (id: string) =>
  (await myBrief()).stories.find((s) => s.id === id) ?? null;
