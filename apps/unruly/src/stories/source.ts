import { useEffect, useState } from "react";
import { type Story, storiesFrom } from "./model";
import sample from "./sample.json";

/**
 * Where the stories come from. With VITE_STORIES_URL set (Mitch's feed, or
 * anything that serves JSON), from there; without it, or when it fails, from
 * the sample stories, and the app says which it is showing.
 */

const FEED = import.meta.env.VITE_STORIES_URL as string | undefined;

export interface Brief {
  error: string | null;
  from: "feed" | "sample";
  loading: boolean;
  stories: Story[];
}

const SAMPLE = storiesFrom(sample);

export const loadStories = async (): Promise<Omit<Brief, "loading">> => {
  if (!FEED) {
    return { error: null, from: "sample", stories: SAMPLE };
  }
  try {
    const res = await fetch(FEED, { headers: { Accept: "application/json" } });
    if (!res.ok) {
      throw new Error(`The feed answered ${res.status}`);
    }
    const stories = storiesFrom(await res.json());
    if (stories.length === 0) {
      throw new Error("The feed sent no stories");
    }
    return { error: null, from: "feed", stories };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "The feed could not be read",
      from: "sample",
      stories: SAMPLE,
    };
  }
};

export const useBrief = (): Brief => {
  const [brief, setBrief] = useState<Brief>({
    error: null,
    from: FEED ? "feed" : "sample",
    loading: Boolean(FEED),
    stories: FEED ? [] : SAMPLE,
  });
  useEffect(() => {
    if (!FEED) {
      return;
    }
    let live = true;
    loadStories().then((got) => {
      if (live) {
        setBrief({ ...got, loading: false });
      }
    });
    return () => {
      live = false;
    };
  }, []);
  return brief;
};
