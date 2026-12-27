import { z } from "zod";

/** A track in public/ that the audience videos can play. */
export interface Track {
  /** Its path in public/, or nothing for no music. */
  file?: string;
  /** Brings a loud master down to the level of Ambient Bright. */
  gain: number;
  /** Cut to the videos' length already, so it needs no loop and no fade. */
  ready?: boolean;
}

/**
 * The tracks to pick from. To add one for good, put its file in
 * public/tracks/ and give it a line here: it is then in Studio's menu too.
 */
export const TRACKS = {
  "Ambient Bright": {
    file: "audience/ambient-bright.mp3",
    gain: 1,
    ready: true,
  },
  Discovery: { file: "discovery.wav", gain: 0.54 },
  "Film score": { file: "film-score.wav", gain: 0.59 },
  "Reel track": { file: "track.wav", gain: 0.51 },
  "No music": { gain: 0 },
} satisfies Record<string, Track>;

export type TrackName = keyof typeof TRACKS;

export const TRACK_NAMES = [
  "Ambient Bright",
  "Discovery",
  "Film score",
  "Reel track",
  "No music",
] as const satisfies readonly TrackName[];

/** Added tracks are finished masters as a rule, so they come down as much. */
export const OWN_TRACK_GAIN = 0.55;

export const AudioSchema = z.object({
  /** The address of a track of your own. It plays in place of `track`. */
  file: z.string().default(""),
  track: z.enum(TRACK_NAMES).default("Ambient Bright"),
});

export type AudioChoice = z.infer<typeof AudioSchema>;

export const DEFAULT_AUDIO: AudioChoice = { file: "", track: "Ambient Bright" };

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
