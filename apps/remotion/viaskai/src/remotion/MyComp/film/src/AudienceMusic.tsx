import type { FC } from "react";
import { Audio, interpolate, staticFile, useVideoConfig } from "remotion";
import {
  type AudioChoice,
  DEFAULT_AUDIO,
  OWN_TRACK_GAIN,
  type Track,
  TRACKS,
} from "../../../../../types/tracks";

/** The last frames, over which a track that runs on fades away. */
const FADE = 40;

/** The track picked for a video: the viewer's own file, or one in public/. */
export const AudienceMusic: FC<{ audio?: AudioChoice }> = ({
  audio = DEFAULT_AUDIO,
}) => {
  const { durationInFrames } = useVideoConfig();
  const own = audio.file.startsWith("https://");
  const track: Track = own ? { gain: OWN_TRACK_GAIN } : TRACKS[audio.track];
  const src = own ? audio.file : track.file && staticFile(track.file);
  if (!src) {
    return null;
  }
  if (track.ready) {
    return <Audio src={src} />;
  }
  return (
    <Audio
      loop
      loopVolumeCurveBehavior="extend"
      src={src}
      volume={(frame) =>
        track.gain *
        interpolate(
          frame,
          [durationInFrames - FADE, durationInFrames - 1],
          [1, 0],
          { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
        )
      }
    />
  );
};
