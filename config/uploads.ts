/**
 * What may be uploaded, decided once.
 *
 * There were two lists — one in the browser to fail early with a readable
 * message, one on the server to actually refuse — and a comment on each asking
 * the next person to keep them in step. That is not a mechanism. A type added
 * to one and not the other is an upload that either dies at the handler with a
 * worse message or is turned away by the browser for no reason the server
 * agrees with.
 *
 * In config/ because it is the one place both halves already import from.
 */
export const IMAGE_UPLOAD_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
  // SVG, so a vector dropped onto a board can be kept as a vector rather than
  // always being rasterised. Nothing downstream minds: the run endpoint
  // rasterises an SVG the moment a model needs pixels.
  "image/svg+xml",
  /*
   * Photoshop documents, so a PSD can sit on a board as the thing somebody
   * actually works in. The board never renders one — it uploads a flattened
   * PNG beside it and shows that; see src/boards/io/psdPreview.ts — so nothing
   * downstream has to learn a new format.
   *
   * Every spelling browsers use, because they disagree: the type comes from
   * the operating system's own table, and one machine's
   * "image/vnd.adobe.photoshop" is another's "application/x-photoshop".
   */
  "application/x-photoshop",
  "image/vnd.adobe.photoshop",
  "image/x-photoshop",
] as const;

/**
 * Source clips, for a Video node to rework and a Bundle to carry.
 *
 * Kept apart from the pictures because twenty callers upload a picture and
 * expect one back — a portfolio photo, a brand logo, a mask — and none of them
 * can do anything with an mp4. Only the board's clip path asks for these.
 *
 * QuickTime is what a Mac names a screen recording or a phone clip; M4V is the
 * same file under the name iTunes gave it.
 */
export const VIDEO_UPLOAD_TYPES = [
  "video/mp4",
  "video/quicktime",
  "video/webm",
  "video/x-m4v",
] as const;

/**
 * Sound tracks, for a brand kit's music (config/kitSound.ts). Accepted only
 * under brand-sounds/ (api/upload.ts), so no picture or clip button starts
 * taking audio.
 */
export const AUDIO_UPLOAD_TYPES = [
  "audio/mpeg",
  "audio/mp4",
  "audio/x-m4a",
  "audio/aac",
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
] as const;

/** Where kit sound tracks go in the blob store. */
export const SOUND_UPLOAD_PREFIX = "brand-sounds";

export const AUDIO_REFUSAL = "Choose an MP3, M4A, AAC or WAV track";

/** Whether a file is a sound track this app can take. */
export const isAudioUploadType = (type: string): boolean =>
  (AUDIO_UPLOAD_TYPES as readonly string[]).includes(type);

/** Everything the signing handler will accept, of either kind. */
export const UPLOAD_TYPES = [
  ...IMAGE_UPLOAD_TYPES,
  ...VIDEO_UPLOAD_TYPES,
] as const;

/** What to say when a file is turned away. Named formats, not MIME types. */
export const UPLOAD_REFUSAL =
  "Pictures can be JPG, PNG, WebP, GIF, AVIF, SVG or Photoshop files";

export const CLIP_REFUSAL = "Choose an MP4, MOV or WebM clip";

/** Whether a file is a picture this app can take. */
export const isUploadType = (type: string): boolean =>
  (IMAGE_UPLOAD_TYPES as readonly string[]).includes(type);

/** Whether a file is a clip this app can take. */
export const isVideoUploadType = (type: string): boolean =>
  (VIDEO_UPLOAD_TYPES as readonly string[]).includes(type);

/** Each type by its file name's ending, for a file the computer gave no type. */
const BY_ENDING: Record<string, string> = {
  aac: "audio/aac",
  avif: "image/avif",
  gif: "image/gif",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  m4a: "audio/x-m4a",
  m4v: "video/x-m4v",
  mov: "video/quicktime",
  mp3: "audio/mpeg",
  mp4: "video/mp4",
  png: "image/png",
  psd: "image/vnd.adobe.photoshop",
  svg: "image/svg+xml",
  wav: "audio/wav",
  webm: "video/webm",
  webp: "image/webp",
};

const ENDING = /\.([a-z0-9]+)$/i;

/** A file name's ending, lower case ("photo.HEIC" → "heic"), or "". */
const endingOf = (name: string): string =>
  name.match(ENDING)?.[1]?.toLowerCase() ?? "";

/**
 * A file's type: the one the computer gave it, else the one its name says.
 * Some systems hand a file over with no type at all, and a JPG with no type
 * was turned away as if it were something else.
 */
export const uploadTypeOf = (file: { name: string; type: string }): string =>
  file.type || BY_ENDING[endingOf(file.name)] || "";

/** What every upload button lets the file picker show: types and endings both. */
export const UPLOAD_ACCEPT = [
  ...UPLOAD_TYPES,
  // Only the endings of pictures and clips: a sound track has its own button.
  ...Object.entries(BY_ENDING)
    .filter(([, type]) => (UPLOAD_TYPES as readonly string[]).includes(type))
    .map(([ending]) => `.${ending}`),
].join(",");

/** What a sound track button lets the file picker show. */
export const AUDIO_ACCEPT = [
  ...AUDIO_UPLOAD_TYPES,
  ...Object.entries(BY_ENDING)
    .filter(([, type]) => isAudioUploadType(type))
    .map(([ending]) => `.${ending}`),
].join(",");

/**
 * Why a file was turned away, in words: which file, what it is, and what
 * would work. A HEIC (an iPhone photo) says how to make it a JPG.
 */
export const uploadRefusalFor = (file: { name: string; type: string }) => {
  const ending = endingOf(file.name);
  const what = ending ? ending.toUpperCase() : file.type || "unknown";
  const heic =
    ending === "heic" || ending === "heif" || file.type.includes("hei");
  return heic
    ? `"${file.name}" is a HEIC photo, which browsers can't show. Open it in Preview and choose File → Export → JPEG, then upload that.`
    : `"${file.name}" is a ${what} file. ${UPLOAD_REFUSAL}; clips can be MP4, MOV or WebM.`;
};

/** A picture's type, or an Error saying why the file can't be one. */
export const pictureTypeOf = (file: { name: string; type: string }): string => {
  const type = uploadTypeOf(file);
  if (!isUploadType(type)) {
    throw new Error(uploadRefusalFor(file));
  }
  return type;
};
