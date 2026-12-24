// Written by scripts/approach.mjs. Don't edit: run the script again instead.
// Empty until the voice and music are made; the film then runs silent, on guessed timings.
export interface ApproachAudio {
  /** Seconds between the beats of the soundtrack, or 0 when the scenes don't follow it. */
  beat: number;
  music: string | null;
  /** Seconds each recorded line takes, by line id. */
  seconds: Record<string, number>;
  /** The sound effects: the file, and how far into it the moment is that lands on the picture. */
  sounds: Record<string, { file: string; lead: number }>;
  /** The files, in public/. */
  voice: Record<string, string>;
}
export const AUDIO: ApproachAudio = {
  beat: 0.789_473_684_210_526_3,
  music: "approach/music.level.wav",
  seconds: {
    approve: 2.136,
    claim: 3.344,
    decide: 2.972,
    expert: 3.855,
    fit: 4.087,
    logo: 0.929,
    open: 3.065,
    pile: 4.365,
    pretext: 4.598,
    roles: 3.808,
    show: 3.204,
    slip: 1.625,
    source: 3.855,
    who: 2.647,
  },
  sounds: {
    air: {
      file: "approach/sounds/air.level.wav",
      lead: 0.35,
    },
    lock: {
      file: "approach/sounds/lock.level.wav",
      lead: 0.01,
    },
    paper: {
      file: "approach/sounds/paper.level.wav",
      lead: 0.52,
    },
    tick: {
      file: "approach/sounds/tick.level.wav",
      lead: 0,
    },
  },
  voice: {
    approve: "approach/voice/approve.level.mp3",
    claim: "approach/voice/claim.level.mp3",
    decide: "approach/voice/decide.level.mp3",
    expert: "approach/voice/expert.level.mp3",
    fit: "approach/voice/fit.level.mp3",
    logo: "approach/voice/logo.level.mp3",
    open: "approach/voice/open.level.mp3",
    pile: "approach/voice/pile.level.mp3",
    pretext: "approach/voice/pretext.level.mp3",
    roles: "approach/voice/roles.level.mp3",
    show: "approach/voice/show.level.mp3",
    slip: "approach/voice/slip.level.mp3",
    source: "approach/voice/source.level.mp3",
    who: "approach/voice/who.level.mp3",
  },
};
