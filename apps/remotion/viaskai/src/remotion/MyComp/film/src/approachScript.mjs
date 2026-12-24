// "How we think, how we work, who it's for": what is on screen, what the voice
// says, and when. The film and scripts/approach.mjs both read this file, so a
// change here reaches the picture, the voiceover, the music and the mix.
//
// The words come from the site (About, Beliefs, Audience, Features) and the
// brand guide. The voice adds to the line on screen; it doesn't read it aloud.

/** How the voice should say the name. Spelled the way it sounds. */
export const SPOKEN_NAME = "Via Sky";

/**
 * text: on screen. accent: words set in mint. sub: the small line under it.
 * say: the voiceover for that line. size: in px of a 1080 frame.
 */
export const PARTS = [
  {
    ground: "blue",
    id: "open",
    lines: [
      {
        accent: ["paperwork."],
        center: true,
        id: "open",
        say: "The results are in. What comes next shouldn't be the slow part.",
        size: 92,
      },
    ],
  },
  {
    ground: "flat",
    id: "problem",
    lines: [
      {
        id: "pile",
        say: "But first, someone copies every number across by hand. Checks it. Then checks it again.",
        size: 60,
      },
      { id: "slip", say: "That's the part we take on.", size: 72 },
    ],
  },
  {
    ground: "dim",
    id: "think",
    lines: [
      {
        id: "claim",
        say: "When our tools say something, you can see exactly where it came from.",
      },
      {
        id: "expert",
        say: "Our tools gather, sort and draft. The judgment stays with you.",
      },
      {
        id: "show",
        say: "We'd rather show you how something works than make big promises.",
      },
    ],
  },
  {
    ground: "cream",
    id: "work",
    lines: [
      {
        id: "fit",
        say: "Your workflow took years to get right. We build into it, not around it.",
      },
      {
        id: "pretext",
        say: "Give it your results tables. It pulls out the findings, finds the literature, and drafts the manuscript.",
        size: 60,
      },
      {
        id: "source",
        say: "Behind each one is the finding, the table or the paper it came from.",
      },
      { id: "approve", say: "Nothing goes out without your say-so." },
    ],
  },
  {
    ground: "mint",
    id: "who",
    lines: [
      {
        id: "who",
        say: "All of it is for the people closest to the evidence.",
        size: 68,
      },
      {
        id: "roles",
        roles: true,
        say: "The ones who write it up, check the numbers, and answer for every line.",
      },
    ],
  },
  {
    ground: "dim",
    id: "close",
    lines: [
      {
        accent: ["confidence."],
        id: "decide",
        say: "So when it's time to decide, you know what you're standing on.",
        size: 104,
      },
      { id: "logo", logo: true, say: `${SPOKEN_NAME}.` },
    ],
  },
];

/** Number of audience labels in the timing pass; their copy lives in the Studio schema. */
const ROLE_COUNT = 6;

export const LINES = PARTS.flatMap((p) => p.lines);

export const FPS = 30;
const snap = (s) => Math.round(s * FPS) / FPS;
const words = (s) => s.split(/\s+/).filter(Boolean).length;

/** Room to breathe: before the voice starts, and after it stops. */
const LEAD = { first: 0.8, logo: 1.9, next: 0.5, open: 0.9 };
const TAIL = { line: 0.65, logo: 3.2, part: 0.9 };

/** Before the voice is recorded, how long a line should take to say. */
export const guess = (say) => words(say) / 2.6 + 0.2;

/** Seconds after logoAt when the marks have closed into brackets and the logo itself takes over. */
export const LOGO_IN = 1.25;

/**
 * The film's clock, in seconds, from the length of each recorded line. A line
 * stays up for its voice or for a comfortable read, whichever is longer.
 * With a steady soundtrack, `beat` is the seconds between its beats: the scene
 * changes, the six audiences and the brackets closing then land on it.
 */
export function timing(voice = {}, beat = 0) {
  const up = (x, step = beat) => (beat ? Math.ceil(x / step - 1e-3) * step : x);
  let t = 0;
  const lines = {},
    parts = {};
  let roles = [];
  for (const p of PARTS) {
    const from = t;
    p.lines.forEach((l, i) => {
      const lead = l.logo
        ? LEAD.logo
        : p.id === "open"
          ? LEAD.open
          : i === 0
            ? LEAD.first
            : LEAD.next;
      const last = i === p.lines.length - 1;
      const speech = voice[l.id] ?? guess(l.say);
      const n = (l.text ? words(l.text) : 0) + (l.sub ? words(l.sub) : 0);
      let len = Math.max(
        lead + speech + (l.logo ? TAIL.logo : last ? TAIL.part : TAIL.line),
        n ? n / 3.4 + 1.3 : 0
      );
      if (l.roles) {
        const step = up(
            Math.max(0.95, Math.min(1.5, speech / ROLE_COUNT)),
            beat / 2
          ),
          first = up(t + 0.35, beat / 2);
        roles = Array.from({ length: ROLE_COUNT }, (_, k) =>
          snap(first + k * step)
        );
        len = Math.max(len, first - t + (ROLE_COUNT - 1) * step + 1.9);
      }
      const a = t,
        z = snap(
          p.lines[i + 1]?.logo
            ? up(t + len + LOGO_IN) - LOGO_IN
            : last
              ? up(t + len)
              : t + len
        );
      lines[l.id] = { a, speech, voiceAt: snap(a + lead), z };
      t = z;
    });
    parts[p.id] = { a: from, z: t };
  }
  return { lines, logoAt: lines.logo.a, parts, roles, total: t };
}

/** How far the music drops under the voice: 0.3 is about 10 dB. */
const MUSIC_UNDER = 0.3;
const ramp = (t, a, z) => {
  const x = Math.min(1, Math.max(0, (t - a) / (z - a)));
  return x * x * (3 - 2 * x);
};
/** The music's level at `t` seconds: full on its own, down before each line starts, back once it has ended. */
export const musicLevel = (t, clock, voice = {}) => {
  let under = 0;
  for (const id of Object.keys(voice)) {
    const l = clock.lines[id];
    if (l) {
      under = Math.max(
        under,
        ramp(t, l.voiceAt - 0.5, l.voiceAt - 0.05) *
          (1 -
            ramp(t, l.voiceAt + voice[id] + 0.2, l.voiceAt + voice[id] + 1.1))
      );
    }
  }
  return (
    ramp(t, 0, 0.4) *
    (1 - ramp(t, clock.total - 1.8, clock.total)) *
    (1 - under * (1 - MUSIC_UNDER))
  );
};

/**
 * The sound effects: four short ones, from ElevenLabs. peak: how loud, in dBFS
 * (the voice peaks around -3). sync: which moment of the sound lands on the
 * picture, its loudest or its first.
 */
export const SOUNDS = {
  air: {
    peak: -16,
    say: "A very soft, short breath of air passing by, smooth rise and fall, no impact",
    seconds: 1,
    sync: "loudest",
  },
  lock: {
    peak: -12,
    say: "Two small metal pieces clicking neatly together, one soft precise click, then a warm low ring that fades away",
    seconds: 2,
    sync: "start",
  },
  paper: {
    peak: -16,
    say: "A few sheets of paper sliding over each other on a desk, soft, close and dry",
    seconds: 1.2,
    sync: "start",
  },
  tick: {
    peak: -20,
    say: "One tiny soft tap on glass, delicate, clean, close and dry",
    seconds: 0.5,
    sync: "start",
  },
};
/** When each one plays, in seconds, from what's on screen at that moment. */
export const cues = (clock) => [
  { sound: "paper", t: clock.lines.pile.a + 0.15 }, // the pile of marks draws in
  { sound: "air", t: clock.parts.think.a }, // the scene changes
  { sound: "air", t: clock.parts.work.a },
  { sound: "paper", t: clock.lines.pretext.a + 0.3 }, // the marks stack into sheets
  { sound: "air", t: clock.parts.who.a },
  ...clock.roles.map((t) => ({ sound: "tick", t })), // each circle lights for its audience
  { sound: "air", t: clock.parts.close.a },
  { sound: "lock", t: clock.logoAt + LOGO_IN }, // the brackets close
];

/** Where the words and the drawing sit, in px of a 1080 frame. The words never sit on the lines. */
export const place = (vertical) =>
  vertical
    ? {
        cx: 540,
        cy: 1360,
        role: 52,
        roleStep: 84,
        size: 840,
        top: 250,
        width: 900,
        x: 90,
      }
    : {
        cx: 1450,
        cy: 540,
        role: 50,
        roleStep: 80,
        size: 800,
        top: 318,
        width: 800,
        x: 100,
      };

/**
 * Your clip as the soundtrack. It runs at a steady 76 beats a minute: one beat
 * of pickup, three full bars, then a part bar that ends on its last hit (beat
 * 15) and rings out. The three bars repeat, and the last time round the clip
 * plays through to its own ending.
 */
export const CLIP = {
  beat: 60 / 76,
  endBefore: 3,
  file: "chemicals_short-01.wav",
  from: 1,
  lastHit: 15,
  to: 13,
};

/** The other soundtrack, one stretch for each part of the film, for ElevenLabs Music. */
export const MUSIC = {
  avoid: [
    "vocals",
    "choir",
    "spoken word",
    "lead guitar",
    "big drums",
    "trap hi-hats",
    "cinematic trailer hits",
    "risers",
    "corporate ukulele",
    "claps",
    "harsh synths",
    "busy melody",
  ],
  parts: {
    close: {
      feel: [
        "theme returns simply",
        "drums drop away",
        "final sustained chord",
        "natural ringing ending",
      ],
      name: "Resolve",
    },
    open: {
      feel: ["sparse single piano notes", "soft pad", "a held breath"],
      name: "Intro",
    },
    problem: {
      feel: [
        "low ticking pulse",
        "uneasy repeating piano figure",
        "unresolved harmony",
        "restrained",
      ],
      name: "Tension",
    },
    think: {
      feel: [
        "the pulse steadies",
        "clear simple piano theme",
        "harmony resolves",
        "assured",
      ],
      name: "Theme",
    },
    who: {
      feel: [
        "warmer and wider",
        "strings pad underneath",
        "human",
        "gentle lift",
      ],
      name: "Lift",
    },
    work: {
      feel: [
        "light forward motion",
        "soft percussion enters",
        "mallet pattern",
        "bright and open",
      ],
      name: "Build",
    },
  },
  sound: [
    "minimal modern score",
    "felt piano",
    "warm analog synth pulse",
    "soft mallet accents",
    "round sub bass",
    "92 BPM",
    "D major",
    "calm and precise",
    "quietly confident",
    "clean spacious mix",
    "instrumental",
    "uncluttered midrange",
  ],
};
