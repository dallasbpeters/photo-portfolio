import { z } from "zod";

/** A track in public/ that a video can play. */
export interface Track {
  /** Its path in public/, or nothing for no music. */
  file?: string;
  /** Brings a loud master down to sit under a video. */
  gain: number;
  /** Stands for the music that a video was cut to. */
  own?: boolean;
}

/**
 * The tracks to pick from. Everything in public/ is in a public repository, so
 * licensed music goes in through the app instead, which stores it privately.
 */
export const TRACKS = {
  "Video default": { gain: 1, own: true },
  Discovery: { file: "discovery.wav", gain: 0.54 },
  "Film score": { file: "film-score.wav", gain: 0.59 },
  "Reel track": { file: "track.wav", gain: 0.51 },
  "No music": { gain: 0 },
} satisfies Record<string, Track>;

export type TrackName = keyof typeof TRACKS;

export const TRACK_NAMES = [
  "Video default",
  "Discovery",
  "Film score",
  "Reel track",
  "No music",
] as const satisfies readonly TrackName[];

/** Added tracks are finished masters as a rule, so they come down as much. */
export const OWN_TRACK_GAIN = 0.55;

/** A sound on top of the music. */
export const SoundSchema = z.object({
  /** Seconds into the video. */
  at: z.number().min(0).default(0),
  /** A path in public/, or the web address of a sound. */
  file: z.string().default(""),
  volume: z.number().min(0).max(1).default(1),
});

export type Sound = z.infer<typeof SoundSchema>;

export const AudioSchema = z.object({
  /** The web address of a track of your own. It plays in place of `track`. */
  file: z.string().default(""),
  sounds: z.array(SoundSchema).default([]),
  track: z.enum(TRACK_NAMES).default("Video default"),
  /** How loud a picked track plays. The video's own music has its own level. */
  volume: z.number().min(0).max(1).default(1),
});

export type AudioChoice = z.infer<typeof AudioSchema>;

export const DEFAULT_AUDIO: AudioChoice = {
  file: "",
  sounds: [],
  track: "Video default",
  volume: 1,
};

/** Where added tracks are kept in the app's file storage. */
export const OWN_TRACKS_FOLDER = "remotion-tracks/";

/** A track someone added from their computer. */
export interface OwnTrack {
  name: string;
  /** Where it is in the app's file storage. */
  pathname: string;
  /** A link that plays it for a day. */
  url: string;
}
