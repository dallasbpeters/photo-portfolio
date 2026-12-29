import { Audio } from "@remotion/media";
import type { FC, ReactNode } from "react";
import {
  interpolate,
  Sequence,
  staticFile,
  useVideoConfig,
} from "remotion";
import {
  type AudioChoice,
  DEFAULT_AUDIO,
  OWN_TRACK_GAIN,
  type Track,
  TRACKS,
} from "../../../../../types/tracks";

/** The last frames, over which a track that runs on fades away. */
const FADE = 40;

const WEB = /^https?:\/\//;
const sourceOf = (file: string) => (WEB.test(file) ? file : staticFile(file));

const full = () => 1;

/**
 * What a video plays: its own music, unless another track is picked, and any
 * sounds put on top.
 */
export const Soundtrack: FC<{
  audio?: AudioChoice;
  /** The video's own music, cut to its length. */
  children: ReactNode;
  /** How loud a picked track may be at each frame, to leave room for a voice. */
  level?: (frame: number) => number;
}> = ({ audio = DEFAULT_AUDIO, children, level = full }) => {
  const { durationInFrames, fps } = useVideoConfig();
  const track: Track = audio.file
    ? { file: audio.file, gain: OWN_TRACK_GAIN }
    : TRACKS[audio.track];
  return (
    <>
      {track.own ? children : null}
      {track.file ? (
        <Audio
          loop
          loopVolumeCurveBehavior="extend"
          src={sourceOf(track.file)}
          volume={(frame) =>
            track.gain *
            audio.volume *
            level(frame) *
            interpolate(
              frame,
              [durationInFrames - FADE, durationInFrames - 1],
              [1, 0],
              { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
            )
          }
        />
      ) : null}
      {audio.sounds
        .filter(({ file }) => file)
        .map(({ at, file, volume }, i) => (
          <Sequence
            from={Math.round(at * fps)}
            key={`${i.toString()}-${file}`}
            layout="none"
            name={`Sound at ${at} s`}
          >
            <Audio src={sourceOf(file)} volume={volume} />
          </Sequence>
        ))}
    </>
  );
};
