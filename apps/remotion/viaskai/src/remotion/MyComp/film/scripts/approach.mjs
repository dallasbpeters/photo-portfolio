#!/usr/bin/env node
// Makes the "Approach" film with its voice, soundtrack, sound effects and logo.
//
//   node scripts/approach.mjs voices [search]            your ElevenLabs voices (free)
//   node scripts/approach.mjs make                       voice, soundtrack, sounds, both renders, posters
//   node scripts/approach.mjs upload                     puts the finished files on R2, after you've watched them
//
// The soundtrack is your clip, public/chemicals_short-01.wav, repeated to the
// length of the film. To use something else, add one of these to make:
//   --voice "Name"               the voice, if you don't want to pick from the list
//   --file path/to/track.mp3     another track of yours, as long as the film or longer (free)
//   --eleven-music               one ElevenLabs makes for the film (uses credits)
//   --clip                       back to your clip
//   --no-sounds                  leave the sound effects out
//
// To redo something, then run render:
//   node scripts/approach.mjs voice --redo claim         say one line again (or --redo all)
//   node scripts/approach.mjs sounds --redo tick         another take of one sound (or --redo all)
//   node scripts/approach.mjs music --eleven-music --redo   another take of the ElevenLabs track
//   node scripts/approach.mjs logo [address or file]     fetches the picked logo, or another one
// --yes skips the questions. --keep-music keeps the ElevenLabs track after the voice changes.
//
// It asks for your ElevenLabs key when it needs it, and nothing shows as you
// paste. The key goes only to api.elevenlabs.io, is used for that run and is
// never written down. If ELEVENLABS_API_KEY is set, it uses that instead.
//
// What's recorded is kept in public/approach/ and used again, so rendering
// again costs nothing. Only new or changed lines and sounds are sent.
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { fileURLToPath } from "node:url";
import {
  CLIP,
  LINES,
  MUSIC,
  PARTS,
  SOUNDS,
  SPOKEN_NAME,
  timing,
} from "../src/approachScript.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(ROOT, "public/approach");
const OUT = path.join(ROOT, "out");
const API = "https://api.elevenlabs.io";
const VOICE_MODEL = "eleven_multilingual_v2";
const VOICE_SETTINGS = {
  similarity_boost: 0.8,
  speed: 0.97,
  stability: 0.55,
  style: 0,
  use_speaker_boost: true,
};
const MUSIC_MODEL = "music_v2_5";
const SOUND_MODELS = ["eleven_text_to_sound_v3", "eleven_text_to_sound_v2"];
/** What ElevenLabs charges for a sound effect of a set length (their docs, Dec 2026). */
const SOUND_CREDITS = 40;
/** Loudness in LUFS: the voice, the music when nobody speaks, and the finished film. */
const VOICE_LUFS = -18,
  MUSIC_LUFS = -24,
  FILM_LUFS = -16;
const BUCKET = "video";
const PUBLIC = "https://pub-dd21d344f0bb4ed3b37ad45e3e69ec6f.r2.dev";
const FOLDER = "videos/viaskai";
/** Dallas's pick from the viaskai kit, Dec 23: "g Halant 00AB8C + FFFFFF", for dark grounds. */
const LOGO =
  "https://ftxhendy6jwk0sx5.public.blob.vercel-storage.com/brand-kits/logos/g%20Halant%2000AB8C%20%2B%20FFFFFF-iqb1fKSfEq9lzBxuFTeC2eK170bTQg.svg";
const SIZES = ["16x9", "9x16"];

/* ---------- small things ---------- */
const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const value = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--")
    ? args[i + 1]
    : undefined;
};
class Stop extends Error {}
const stop = (m) => {
  throw new Stop(m);
};
const say = (m = "") => console.log(m);
const hash = (x) =>
  createHash("sha256").update(JSON.stringify(x)).digest("hex").slice(0, 16);
const rel = (p) => path.relative(ROOT, p);
const ask = async (q) => {
  if (flag("yes")) {
    return true;
  }
  if (!process.stdin.isTTY) {
    stop(`${q}\nRun it in a terminal, or add --yes.`);
  }
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  const a = await rl.question(`${q} [y/N] `);
  rl.close();
  return /^y(es)?$/i.test(a.trim());
};
const NPX = process.platform === "win32" ? "npx.cmd" : "npx";
const run = (cmd, list, { quiet = false } = {}) =>
  new Promise((ok, no) => {
    // the key stays out of every program this starts
    const { ELEVENLABS_API_KEY: _, ...env } = process.env;
    const p = spawn(cmd, list, {
      cwd: ROOT,
      env,
      stdio: quiet ? ["ignore", "pipe", "pipe"] : "inherit",
    });
    let text = "";
    if (quiet) {
      for (const s of [p.stdout, p.stderr]) {
        s.on("data", (d) => (text += d));
      }
    }
    p.on("error", no);
    p.on("close", (code) =>
      code === 0
        ? ok(text)
        : no(
            new Stop(
              `${cmd} ${list.slice(0, 3).join(" ")} stopped (${code}).${quiet ? `\n${text.slice(-1500)}` : ""}`
            )
          )
    );
  });
const ffmpeg = (...list) =>
  run(NPX, ["remotion", "ffmpeg", "-hide_banner", "-y", ...list], {
    quiet: true,
  });

const BOOK = path.join(DIR, "audio.json");
const book = fs.existsSync(BOOK)
  ? JSON.parse(fs.readFileSync(BOOK, "utf8"))
  : { lines: {}, music: null, voice: null };
const save = () => {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(BOOK, `${JSON.stringify(book, null, 2)}\n`);
};
const seconds = () =>
  Object.fromEntries(
    LINES.filter((l) => book.lines[l.id]).map((l) => [
      l.id,
      book.lines[l.id].seconds,
    ])
  );
/** The film's clock: on the clip's beat while the clip is the soundtrack. */
const kind = () =>
  book.music?.key === "own" ? "own" : (book.music?.kind ?? "clip");
const beat = () => (kind() === "clip" ? CLIP.beat : 0);
const clock = () => timing(seconds(), beat());
/** Tells the film what there is to play. */
const tellFilm = () => {
  const ready = LINES.every((l) => book.lines[l.id]?.ready);
  const audio = {
    beat: ready ? beat() : 0,
    music: ready && book.music?.ready ? book.music.ready : null,
    seconds: ready ? seconds() : {},
    sounds:
      ready && !book.quiet
        ? Object.fromEntries(
            Object.entries(book.sounds ?? {})
              .filter(([id]) => SOUNDS[id])
              .map(([id, s]) => [id, { file: s.file, lead: s.lead }])
          )
        : {},
    voice: ready
      ? Object.fromEntries(LINES.map((l) => [l.id, book.lines[l.id].ready]))
      : {},
  };
  const file = path.join(ROOT, "src/approachAudio.ts");
  const head = fs.readFileSync(file, "utf8").split("export const AUDIO")[0];
  fs.writeFileSync(
    file,
    `${head}export const AUDIO: ApproachAudio = ${JSON.stringify(audio, null, 2)};\n`
  );
};

/* ---------- ElevenLabs ---------- */
/** Reads a line without showing it. */
const hidden = (q) =>
  new Promise((ok, no) => {
    const { stdin, stdout } = process;
    let text = "";
    stdout.write(q);
    stdin.setRawMode(true);
    stdin.setEncoding("utf8");
    const done = (f, x) => {
      stdin.off("data", on);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write("\n");
      f(x);
    };
    const on = (s) => {
      for (const c of s.replace(/\x1b\[20[01]~/g, "")) {
        if (c === "\r" || c === "\n") {
          return done(ok, text.trim());
        }
        if (c === "\x03" || c === "\x04") {
          return done(no, new Stop("Stopped."));
        }
        if (c === "\x7f" || c === "\b") {
          text = text.slice(0, -1);
        } else if (c >= " ") {
          text += c;
        }
      }
    };
    stdin.on("data", on);
    stdin.resume();
  });
let given;
const theKey = async () => {
  given ??= process.env.ELEVENLABS_API_KEY?.trim();
  if (!given) {
    if (!process.stdin.isTTY) {
      stop(
        "I need your ElevenLabs key. Run this in a terminal and it will ask, or set ELEVENLABS_API_KEY."
      );
    }
    given = await hidden(
      "Paste your ElevenLabs API key and press Enter (nothing will show): "
    );
  }
  if (!/^[\w-]{8,}$/.test(given)) {
    given = undefined;
    stop(
      "That doesn't look like an ElevenLabs key. Copy it again from Proton Pass and run this once more."
    );
  }
  return given;
};
const eleven = async (where, body) => {
  const key = await theKey();
  const r = await fetch(API + where, {
    body: body && JSON.stringify(body),
    headers: {
      "xi-api-key": key,
      ...(body ? { "content-type": "application/json" } : {}),
    },
    method: body ? "POST" : "GET",
  });
  if (r.ok) {
    return r;
  }
  const text = await r.text();
  let detail = text;
  try {
    const d = JSON.parse(text).detail;
    detail = d?.message ?? (typeof d === "string" ? d : JSON.stringify(d));
  } catch {}
  const e = new Stop(
    `ElevenLabs answered ${r.status}: ${String(detail).slice(0, 600)}`
  );
  e.status = r.status;
  throw e;
};
const listVoices = async (search) => {
  const all = [];
  let next;
  do {
    const q = new URLSearchParams({
      page_size: "100",
      ...(search ? { search } : {}),
      ...(next ? { next_page_token: next } : {}),
    });
    const d = await (await eleven(`/v2/voices?${q}`)).json();
    all.push(...d.voices);
    next = d.has_more ? d.next_page_token : null;
  } while (next);
  return all;
};
const about = (v) =>
  `${v.name}  (${[v.category, v.labels?.gender, v.labels?.accent, v.labels?.description].filter(Boolean).join(", ")})  ${v.voice_id}`;
const askVoice = async () => {
  if (!process.stdin.isTTY) {
    stop(
      'Which voice? Add --voice "Name". To see yours: node scripts/approach.mjs voices'
    );
  }
  const all = await listVoices();
  if (!all.length) {
    stop(
      "There are no voices in your ElevenLabs account yet. Add one there first."
    );
  }
  say(
    `\nYour ElevenLabs voices:\n${all.map((v, i) => `  ${String(i + 1).padStart(2)}  ${about(v).replace(/ {2}\S+$/, "")}`).join("\n")}`
  );
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  const a = (
    await rl.question("Which one should read it? Type its number: ")
  ).trim();
  rl.close();
  const v = /^\d+$/.test(a) ? all[+a - 1] : undefined;
  return v
    ? { id: v.voice_id, name: v.name }
    : stop("No voice picked. Nothing was recorded.");
};
const pickVoice = async () => {
  const want = value("voice");
  if (!want) {
    return book.voice ?? (await askVoice());
  }
  if (
    book.voice &&
    (want === book.voice.id ||
      want.toLowerCase() === book.voice.name.toLowerCase())
  ) {
    return book.voice;
  }
  const all = await listVoices(),
    low = want.toLowerCase(),
    short = (v) =>
      v.name
        .split(/\s+[-–—]\s+/)[0]
        .trim()
        .toLowerCase();
  let hit = all.filter((v) => v.voice_id === want);
  if (!hit.length) {
    hit = all.filter((v) => v.name.toLowerCase() === low);
  }
  if (!hit.length) {
    hit = all.filter((v) => short(v) === low);
  }
  if (hit.length === 1) {
    return { id: hit[0].voice_id, name: hit[0].name };
  }
  const near = hit.length
    ? hit
    : all.filter((v) => v.name.toLowerCase().includes(low));
  stop(
    hit.length
      ? `More than one voice is called "${want}". Use the id instead:\n  ${near.map(about).join("\n  ")}`
      : `No voice called "${want}" in your ElevenLabs account.${near.length ? `\nClose:\n  ${near.map(about).join("\n  ")}` : "\nTo see yours: node scripts/approach.mjs voices"}`
  );
};

/* ---------- loudness ---------- */
const loudness = async (files) => {
  const list = files.flatMap((f) => ["-i", f]);
  const join =
    files.length > 1
      ? `${files.map((_, i) => `[${i}:a]aresample=48000,aformat=channel_layouts=stereo[a${i}]`).join(";")};${files.map((_, i) => `[a${i}]`).join("")}concat=n=${files.length}:v=0:a=1,`
      : "[0:a]";
  const text = await ffmpeg(
    ...list,
    "-filter_complex",
    `${join}loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json[o]`,
    "-map",
    "[o]",
    "-f",
    "null",
    "-"
  );
  const m = text.match(/\{[^{}]*"input_i"[^{}]*\}/);
  if (!m) {
    stop("Couldn't measure the loudness of the audio.");
  }
  const d = JSON.parse(m[0]);
  const len = text.match(/Duration: (\d+):(\d+):([\d.]+)/);
  return {
    i: +d.input_i,
    lra: +d.input_lra,
    offset: +d.target_offset,
    seconds: len ? +len[1] * 3600 + +len[2] * 60 + +len[3] : 0,
    thresh: +d.input_thresh,
    tp: +d.input_tp,
  };
};
const level = async (from, to, gain) =>
  ffmpeg(
    "-i",
    from,
    "-af",
    `volume=${gain.toFixed(2)}dB`,
    "-ar",
    "48000",
    ...(to.endsWith(".wav")
      ? ["-c:a", "pcm_s16le"]
      : ["-c:a", "libmp3lame", "-b:a", "192k"]),
    to
  );
/** 16-bit WAV in and out, as one array for each channel, from -1 to 1. */
const readWav = (file) => {
  const b = fs.readFileSync(file);
  let at = 12,
    fmt,
    data;
  while (at + 8 <= b.length && !data) {
    const id = b.toString("latin1", at, at + 4),
      n = b.readUInt32LE(at + 4);
    if (id === "fmt ") {
      fmt = {
        bits: b.readUInt16LE(at + 22),
        ch: b.readUInt16LE(at + 10),
        rate: b.readUInt32LE(at + 12),
      };
    }
    // a length that runs past the file means it was written as a stream
    if (id === "data") {
      data = b.subarray(at + 8, Math.min(b.length, at + 8 + n));
    }
    at += 8 + n + (n % 2);
  }
  if (!(fmt && data) || fmt.bits !== 16) {
    stop(`${rel(file)} isn't a 16-bit WAV.`);
  }
  const len = Math.floor(data.length / 2 / fmt.ch);
  return {
    ch: Array.from({ length: fmt.ch }, (_, c) =>
      Float32Array.from(
        { length: len },
        (_, i) => data.readInt16LE((i * fmt.ch + c) * 2) / 32_768
      )
    ),
    rate: fmt.rate,
  };
};
const writeWav = (file, { rate, ch }) => {
  const n = ch[0].length,
    k = ch.length,
    b = Buffer.alloc(44 + n * k * 2);
  b.write("RIFF", 0);
  b.writeUInt32LE(36 + n * k * 2, 4);
  b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(k, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * k * 2, 28);
  b.writeUInt16LE(k * 2, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36);
  b.writeUInt32LE(n * k * 2, 40);
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < k; c++) {
      b.writeInt16LE(
        Math.max(-32_768, Math.min(32_767, Math.round(ch[c][i] * 32_768))),
        44 + (i * k + c) * 2
      );
    }
  }
  fs.writeFileSync(file, b);
};

/* ---------- 1. voice ---------- */
async function voice() {
  const who = await pickVoice();
  const redo =
    args.includes("--redo") && args[0] !== "music"
      ? (value("redo") ?? "all")
      : null;
  if (redo && redo !== "all" && !LINES.some((l) => l.id === redo)) {
    stop(
      `No line called "${redo}". They are: ${LINES.map((l) => l.id).join(", ")}`
    );
  }
  const jobs = LINES.map((l, i) => {
    const body = {
      model_id: VOICE_MODEL,
      next_text: LINES[i + 1]?.say,
      previous_text: LINES[i - 1]?.say,
      text: l.say,
      voice_settings: VOICE_SETTINGS,
    };
    // the neighbours only colour the reading, so changing one line doesn't send the others again
    const key = hash([who.id, body.text, body.model_id, body.voice_settings]);
    const have = book.lines[l.id];
    const fresh =
      have?.key === key &&
      fs.existsSync(path.join(ROOT, "public", have.file)) &&
      redo !== "all" &&
      redo !== l.id;
    return { body, fresh, key, l };
  });
  const todo = jobs.filter((j) => !j.fresh);
  if (todo.length) {
    const chars = todo.reduce((n, j) => n + j.body.text.length, 0);
    say(
      `\nVoice: ${who.name}. ${todo.length} of ${LINES.length} lines to record, ${chars} characters of your ElevenLabs credits.`
    );
    if (!(await ask("Record them?"))) {
      stop("Nothing was recorded.");
    }
    fs.mkdirSync(path.join(DIR, "voice"), { recursive: true });
    for (const { l, body, key } of todo) {
      const d = await (
        await eleven(
          `/v1/text-to-speech/${encodeURIComponent(who.id)}/with-timestamps?output_format=mp3_44100_128`,
          body
        )
      ).json();
      const a = d.alignment ?? d.normalized_alignment;
      const end = a?.character_end_times_seconds?.at(-1);
      if (!(d.audio_base64 && end > 0)) {
        stop(`The answer for "${l.id}" had no audio or timing.`);
      }
      const file = `approach/voice/${l.id}.mp3`;
      fs.writeFileSync(
        path.join(ROOT, "public", file),
        Buffer.from(d.audio_base64, "base64")
      );
      book.voice = who;
      book.lines[l.id] = { file, key, seconds: Math.round(end * 1000) / 1000 };
      save(); // each line is kept as it arrives, so a stop halfway loses nothing
      say(`  ${l.id.padEnd(8)} ${end.toFixed(1)}s  ${l.say}`);
    }
  } else {
    say(
      `\nVoice: all ${LINES.length} lines are already recorded (${book.voice.name}).`
    );
  }
  if (
    LINES.some(
      (l) =>
        !(
          book.lines[l.id].ready &&
          fs.existsSync(path.join(ROOT, "public", book.lines[l.id].ready))
        )
    )
  ) {
    const m = await loudness(
      LINES.map((l) => path.join(ROOT, "public", book.lines[l.id].file))
    );
    // one gain for every line, so the reading keeps its own rise and fall
    const gain = Math.min(VOICE_LUFS - m.i, -1.5 - m.tp);
    for (const l of LINES) {
      const ready = `approach/voice/${l.id}.level.mp3`;
      await level(
        path.join(ROOT, "public", book.lines[l.id].file),
        path.join(ROOT, "public", ready),
        gain
      );
      book.lines[l.id].ready = ready;
    }
    save();
  }
  tellFilm();
  say(`The film is now ${clock().total.toFixed(1)} seconds.`);
}

/* ---------- 2. music ---------- */
/**
 * The clip at the film's length. Working back from the end: the clip once
 * through to its own ending, and before that its three bars over and over. The
 * film starts wherever that lands, which is always on a beat, because the
 * film's length is a whole number of beats.
 */
function repeatClip(total) {
  const { rate, ch } = readWav(path.join(ROOT, "public", CLIP.file));
  const at = (b) => Math.round(b * CLIP.beat * rate),
    size = Math.round(total * rate),
    early = Math.round(0.001 * rate),
    blend = Math.round(0.006 * rate);
  const zero = size - at(CLIP.endBefore + CLIP.lastHit),
    out = ch.map(() => new Float32Array(size));
  // each pass runs from just before one downbeat to just before the next, and hands over there
  const pass = (start, last) => {
    const a = at(CLIP.from) - early,
      z = last ? ch[0].length : at(CLIP.to) - early;
    for (let i = a - blend; i < z; i++) {
      const to = start + i;
      if (to < 0 || to >= size || i < 0) {
        continue;
      }
      const up = Math.min(1, (i - a + blend) / blend),
        down = last ? 1 : Math.min(1, (z - i) / blend);
      const g = Math.sin((up * Math.PI) / 2) * Math.sin((down * Math.PI) / 2);
      ch.forEach((c, k) => (out[k][to] += c[i] * g));
    }
  };
  pass(zero, true);
  const bars = CLIP.to - CLIP.from;
  let times = 1;
  for (let n = 1; zero + at(CLIP.from) - at(bars * (n - 1)) > 0; n++, times++) {
    pass(zero - Math.round(bars * n * CLIP.beat * rate), false);
  }
  return { times, wav: { ch: out, rate } };
}
async function music() {
  if (!LINES.every((l) => book.lines[l.id])) {
    stop("Record the voice first: the music is made to its length.");
  }
  const own = value("file");
  if (flag("file") && !own) {
    stop("--file needs a file, like --file path/to/track.mp3");
  }
  const same =
    own &&
    fs.existsSync(path.resolve(own)) &&
    fs.existsSync(path.join(ROOT, "public", CLIP.file)) &&
    fs
      .readFileSync(path.resolve(own))
      .equals(fs.readFileSync(path.join(ROOT, "public", CLIP.file)));
  const want =
    own && !same
      ? "own"
      : flag("eleven-music")
        ? "eleven"
        : flag("clip") || same
          ? "clip"
          : kind();
  if (want === "clip") {
    return clip();
  }
  const T = timing(seconds());
  const ms = Object.fromEntries(
    PARTS.map((p) => [
      p.id,
      Math.max(3000, Math.round((T.parts[p.id].z - T.parts[p.id].a) * 1000)),
    ])
  );
  const total = Object.values(ms).reduce((a, b) => a + b, 0);
  const plan = {
    chunks: PARTS.map((p, i) => ({
      context_adherence: "high",
      duration_ms: ms[p.id],
      negative_styles: MUSIC.avoid,
      positive_styles: [
        ...(i ? [] : MUSIC.sound),
        ...MUSIC.parts[p.id].feel,
        ...(i ? ["instrumental", "92 BPM", "D major"] : []),
      ],
      text: `[${MUSIC.parts[p.id].name}]`,
    })),
  };
  const key = hash([MUSIC_MODEL, plan]);
  const have =
    book.music &&
    kind() === want &&
    fs.existsSync(path.join(ROOT, "public", book.music.file));
  const redo = args[0] === "music" && flag("redo");
  if (own) {
    const from = path.resolve(own);
    if (!fs.existsSync(from)) {
      stop(`There's no file at ${own}.`);
    }
    const m = await loudness([from]);
    if (m.seconds < T.total - 2) {
      stop(
        `${path.basename(own)} is ${m.seconds.toFixed(0)} seconds and the film is ${T.total.toFixed(0)}, so the music would stop partway. I only know how to repeat ${CLIP.file}. Use a longer version of the track.`
      );
    }
    const file = `approach/music-own${path.extname(from).toLowerCase()}`;
    fs.mkdirSync(DIR, { recursive: true });
    fs.copyFileSync(from, path.join(ROOT, "public", file));
    book.music = { file, key: "own", kind: "own" };
    save();
    say(`\nMusic: using ${path.basename(own)}.`);
  } else if (
    have &&
    !redo &&
    (book.music.key === key || book.music.key === "own" || flag("keep-music"))
  ) {
    say("\nMusic: using the track you have.");
  } else {
    if (have && !redo) {
      say(
        "\nThe scenes changed length, so the music no longer changes where they do. --keep-music keeps the old track."
      );
    }
    say(
      `\nMusic: ${(total / 1000).toFixed(1)} seconds, instrumental, changing with each scene. This uses ElevenLabs music credits and needs a paid plan.`
    );
    if (!(await ask("Make it?"))) {
      stop("No music was made.");
    }
    let r;
    try {
      r = await eleven("/v1/music", {
        composition_plan: plan,
        model_id: MUSIC_MODEL,
      });
    } catch (e) {
      if (e.status !== 400 && e.status !== 422) {
        throw e;
      }
      say(
        `  The scene-by-scene plan was refused (${e.message}). Asking in plain words instead.`
      );
      let t = 0;
      const prompt = `Instrumental background score for a short brand film with a speaking voice over it. ${MUSIC.sound.join(", ")}. ${PARTS.map(
        (p) => {
          const s = `From ${Math.round(t / 1000)}s, ${MUSIC.parts[p.id].name.toLowerCase()}: ${MUSIC.parts[p.id].feel.join(", ")}.`;
          t += ms[p.id];
          return s;
        }
      ).join(" ")} Avoid ${MUSIC.avoid.join(", ")}.`;
      r = await eleven("/v1/music", {
        force_instrumental: true,
        model_id: MUSIC_MODEL,
        music_length_ms: total,
        prompt,
      });
    }
    const file = "approach/music.mp3";
    fs.mkdirSync(DIR, { recursive: true });
    fs.writeFileSync(
      path.join(ROOT, "public", file),
      Buffer.from(await r.arrayBuffer())
    );
    book.music = { file, key, kind: "eleven" };
    save();
  }
  if (
    !(
      book.music.ready &&
      fs.existsSync(path.join(ROOT, "public", book.music.ready))
    )
  ) {
    const from = path.join(ROOT, "public", book.music.file),
      m = await loudness([from]);
    await level(
      from,
      path.join(DIR, "music.level.mp3"),
      Math.min(MUSIC_LUFS - m.i, -1.5 - m.tp)
    );
    book.music.ready = "approach/music.level.mp3";
    save();
  }
  tellFilm();
}
async function clip() {
  const from = path.join(ROOT, "public", CLIP.file);
  if (!fs.existsSync(from)) {
    stop(
      `Your clip isn't at public/${CLIP.file}. It's in the zip these files came in.`
    );
  }
  const { total } = timing(seconds(), CLIP.beat),
    key = hash([
      createHash("sha256").update(fs.readFileSync(from)).digest("hex"),
      CLIP,
      total,
    ]);
  if (
    kind() !== "clip" ||
    book.music?.key !== key ||
    !fs.existsSync(path.join(ROOT, "public", book.music.ready))
  ) {
    const { wav, times } = repeatClip(total),
      raw = path.join(DIR, "music.raw.wav"),
      ready = "approach/music.level.wav";
    writeWav(raw, wav);
    const m = await loudness([raw]);
    await level(
      raw,
      path.join(ROOT, "public", ready),
      Math.min(MUSIC_LUFS - m.i, -1.5 - m.tp)
    );
    fs.unlinkSync(raw);
    book.music = { file: ready, key, kind: "clip", ready };
    save();
    say(
      `\nMusic: your clip, ${times} times round, on the beat with the scene changes. The film is ${total.toFixed(1)} seconds.`
    );
  } else {
    say("\nMusic: your clip is already at the film's length.");
  }
  tellFilm();
}

/* ---------- 3. sound effects ---------- */
async function sounds() {
  const redo =
    args[0] === "sounds" && flag("redo") ? (value("redo") ?? "all") : null;
  if (redo && redo !== "all" && !SOUNDS[redo]) {
    stop(
      `No sound called "${redo}". They are: ${Object.keys(SOUNDS).join(", ")}`
    );
  }
  if (flag("no-sounds")) {
    book.quiet = true;
    save();
    tellFilm();
    return say(
      "\nSounds: left out. To put them back: node scripts/approach.mjs sounds"
    );
  }
  if (args[0] === "make" && book.quiet) {
    return say(
      "\nSounds: still left out. To put them back: node scripts/approach.mjs sounds"
    );
  }
  book.quiet = false;
  book.sounds ??= {};
  const todo = Object.entries(SOUNDS).filter(
    ([id, s]) =>
      redo === "all" ||
      redo === id ||
      book.sounds[id]?.key !== hash([s.say, s.seconds]) ||
      !fs.existsSync(path.join(ROOT, "public", book.sounds[id].raw))
  );
  if (todo.length) {
    const long = todo.reduce((n, [, s]) => n + s.seconds, 0);
    say(
      `\nSounds: ${todo.length} short ${todo.length > 1 ? "effects" : "effect"} to make (${todo.map(([id]) => id).join(", ")}), ${long.toFixed(1)} seconds, about ${Math.ceil(long * SOUND_CREDITS)} ElevenLabs credits.`
    );
    if (!(await ask("Make them?"))) {
      stop(
        "No sounds were made. To go on without them, add --no-sounds to make."
      );
    }
    fs.mkdirSync(path.join(DIR, "sounds"), { recursive: true });
    for (const [id, s] of todo) {
      const body = (model_id) => ({
        duration_seconds: s.seconds,
        model_id,
        prompt_influence: 0.5,
        text: s.say,
      });
      let r;
      try {
        r = await eleven(
          "/v1/sound-generation?output_format=mp3_44100_128",
          body(SOUND_MODELS[0])
        );
      } catch (e) {
        if (e.status !== 400 && e.status !== 422) {
          throw e;
        }
        r = await eleven(
          "/v1/sound-generation?output_format=mp3_44100_128",
          body(SOUND_MODELS[1])
        );
      }
      const raw = `approach/sounds/${id}.mp3`;
      fs.writeFileSync(
        path.join(ROOT, "public", raw),
        Buffer.from(await r.arrayBuffer())
      );
      book.sounds[id] = { key: hash([s.say, s.seconds]), raw };
      save();
      say(`  ${id}`);
    }
  } else {
    say("\nSounds: using the ones you have.");
  }
  for (const [id, s] of Object.entries(SOUNDS)) {
    const b = book.sounds[id],
      how = hash([s.peak, s.sync]),
      file = `approach/sounds/${id}.level.wav`,
      to = path.join(ROOT, "public", file);
    if (b.how === how && fs.existsSync(to)) {
      continue;
    }
    await ffmpeg(
      "-i",
      path.join(ROOT, "public", b.raw),
      "-ar",
      "48000",
      "-c:a",
      "pcm_s16le",
      to
    );
    const { rate, ch } = readWav(to),
      n = ch[0].length,
      step = Math.round(rate / 200);
    let top = 0;
    for (const c of ch) {
      for (const x of c) {
        top = Math.max(top, Math.abs(x));
      }
    }
    if (top < 0.003) {
      stop(
        `The sound "${id}" came back silent. Try: node scripts/approach.mjs sounds --redo ${id}`
      );
    }
    // find the moment to line up with the picture, drop the silence before the sound, and set how loud it is
    const loud = Array.from({ length: Math.floor(n / step) }, (_, i) => {
      let m = 0;
      for (const c of ch) {
        for (let k = i * step; k < (i + 1) * step; k++) {
          m = Math.max(m, Math.abs(c[k]));
        }
      }
      return m;
    });
    const first = loud.findIndex((x) => x > top * 0.02) * step,
      hit =
        (s.sync === "loudest"
          ? loud.indexOf(Math.max(...loud))
          : loud.findIndex((x) => x > top * 0.25)) * step;
    const g = 10 ** (s.peak / 20) / top,
      len = n - first,
      fadeIn = Math.min(Math.round(rate * 0.003), Math.max(1, hit - first)),
      fadeOut = Math.min(Math.round(rate * 0.15), len / 3);
    writeWav(to, {
      ch: ch.map((c) =>
        Float32Array.from(
          { length: len },
          (_, i) =>
            c[first + i] *
            g *
            Math.min(1, i / fadeIn) *
            Math.min(1, (len - i) / fadeOut)
        )
      ),
      rate,
    });
    Object.assign(b, {
      file,
      how,
      lead: Math.round(((hit - first) / rate) * 1000) / 1000,
    });
    save();
  }
  tellFilm();
}

/* ---------- logo ---------- */
async function logo(from = LOGO) {
  let svg;
  if (/^https:\/\//.test(from)) {
    const r = await fetch(from);
    if (!r.ok) {
      stop(`That address answered ${r.status}.`);
    }
    svg = await r.text();
  } else {
    svg = fs.readFileSync(path.resolve(from), "utf8");
  }
  if (!/<svg\b/.test(svg)) {
    stop("That isn't an SVG.");
  }
  if (/<text\b/.test(svg)) {
    stop(
      "This logo has live text in it, so its font wouldn't load in the film. Outline the letters first (in Figma: Outline stroke or Flatten), then use that file."
    );
  }
  if (/<script\b|\son\w+\s*=|<foreignObject\b/i.test(svg)) {
    stop("That SVG has code in it, so I left it alone.");
  }
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(path.join(DIR, "logo.svg"), svg);
  say(`Logo saved to ${rel(path.join(DIR, "logo.svg"))}.`);
}

/* ---------- 4. render ---------- */
const film = (s) => path.join(OUT, `viaskai-approach-film-${s}.mp4`);
const poster = (s) => path.join(OUT, `viaskai-approach-film-${s}-poster.png`);
async function render() {
  if (!fs.existsSync(path.join(DIR, "logo.svg"))) {
    stop("No logo yet. Run: node scripts/approach.mjs logo");
  }
  if (!(LINES.every((l) => book.lines[l.id]?.ready) && book.music?.ready)) {
    stop(
      "The voice or the music is missing. Run: node scripts/approach.mjs make"
    );
  }
  if (kind() === "clip") {
    await clip(); // follows any change to the timing
  }
  tellFilm();
  fs.mkdirSync(OUT, { recursive: true });
  const at = Math.round(clock().lines.open.z * 30) - 20;
  for (const s of SIZES) {
    const raw = path.join(OUT, `approach-${s}.raw.mp4`);
    say(`\nRendering ${s}`);
    await run(NPX, [
      "remotion",
      "render",
      "src/index.ts",
      `Approach${s}`,
      rel(raw),
      "--codec=h264",
      "--crf=21",
      "--audio-bitrate=256k",
    ]);
    const m = await loudness([raw]);
    await ffmpeg(
      "-i",
      raw,
      "-c:v",
      "copy",
      "-af",
      `loudnorm=I=${FILM_LUFS}:TP=-1.5:LRA=11:measured_I=${m.i}:measured_TP=${m.tp}:measured_LRA=${m.lra}:measured_thresh=${m.thresh}:linear=true`,
      "-ar",
      "48000",
      "-c:a",
      "aac",
      "-b:a",
      "192k",
      "-movflags",
      "+faststart",
      film(s)
    );
    fs.unlinkSync(raw);
    await run(NPX, [
      "remotion",
      "still",
      "src/index.ts",
      `Approach${s}`,
      rel(poster(s)),
      `--frame=${at}`,
    ]);
  }
  say(
    `\nDone. Watch these, then run "node scripts/approach.mjs upload" when you're happy:\n${SIZES.map((s) => `  ${rel(film(s))}`).join("\n")}`
  );
}

/* ---------- 5. upload ---------- */
async function upload() {
  const files = SIZES.flatMap((s) => [
    [film(s), "video/mp4"],
    [poster(s), "image/png"],
  ]);
  const missing = files.filter(([f]) => !fs.existsSync(f));
  if (missing.length) {
    stop(`Render first. Missing: ${missing.map(([f]) => rel(f)).join(", ")}`);
  }
  const as = value("as");
  if (as && !/^[\w-]+$/.test(as)) {
    stop("--as takes letters, numbers and dashes, like --as v2");
  }
  const jobs = files.map(([f, type]) => ({
    f,
    key: `${FOLDER}/${path.basename(f).replace("-film-", as ? `-film-${as}-` : "-film-")}`,
    type,
  }));
  for (const j of jobs) {
    const r = await fetch(`${PUBLIC}/${j.key}`, { method: "HEAD" });
    if (r.ok) {
      stop(
        `${j.key} is already on R2, and I don't replace files there. Give these a new name with --as, like: node scripts/approach.mjs upload --as v2`
      );
    }
    if (r.status !== 404) {
      stop(
        `Couldn't check whether ${j.key} is already there (the address answered ${r.status}). Nothing was uploaded.`
      );
    }
  }
  say(
    `\nThese go to your R2 bucket "${BUCKET}", where anyone with the address can open them:\n${jobs.map((j) => `  ${PUBLIC}/${j.key}  (${(fs.statSync(j.f).size / 1e6).toFixed(1)} MB)`).join("\n")}`
  );
  if (!(await ask("Upload them?"))) {
    stop("Nothing was uploaded.");
  }
  for (const j of jobs) {
    await run(NPX, [
      "wrangler",
      "r2",
      "object",
      "put",
      `${BUCKET}/${j.key}`,
      `--file=${rel(j.f)}`,
      `--content-type=${j.type}`,
      "--remote",
    ]);
  }
  say(`\nUploaded:\n${jobs.map((j) => `  ${PUBLIC}/${j.key}`).join("\n")}`);
}

/* ---------- go ---------- */
const steps = {
  logo: () => logo(args[1]),
  make: async () => {
    if (value("logo") || !fs.existsSync(path.join(DIR, "logo.svg"))) {
      await logo(value("logo"));
    }
    await voice();
    await music();
    await sounds();
    await render();
  },
  music,
  render,
  script: async () => {
    for (const l of LINES) {
      say(`${l.id.padEnd(8)} ${l.say}`);
    }
    say(
      `\nThe name is said as "${SPOKEN_NAME}". Change it at the top of src/approachScript.mjs.`
    );
  },
  sounds,
  upload,
  voice,
  voices: async () => {
    for (const v of await listVoices(
      args[1]?.startsWith("--") ? undefined : args[1]
    )) {
      say(about(v));
    }
  },
};
try {
  if (!steps[args[0]]) {
    stop(
      fs
        .readFileSync(fileURLToPath(import.meta.url), "utf8")
        .split("\n")
        .slice(1, 28)
        .map((l) => l.replace(/^\/\/ ?/, ""))
        .join("\n")
    );
  }
  await steps[args[0]]();
} catch (e) {
  if (!(e instanceof Stop)) {
    if (e?.message !== "fetch failed") {
      throw e;
    }
    e = new Stop(
      `Couldn't reach ${e.cause?.hostname ?? "the internet"}. Check your connection and run it again; what's already recorded is kept.`
    );
  }
  console.error(`\n${e.message}`);
  process.exit(1);
}
