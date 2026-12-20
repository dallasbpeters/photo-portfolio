import {
  ALL_FORMATS,
  AudioBufferSource,
  BlobSource,
  BufferTarget,
  CanvasSink,
  CanvasSource,
  canEncodeAudio,
  canEncodeVideo,
  Input,
  Mp4OutputFormat,
  Output,
  QUALITY_HIGH,
} from "mediabunny";

/**
 * A social post as a short vertical video, made in the browser: its picture
 * (the frame, words and all, as drawn by renderFrameAt) moving slowly, with
 * its sound track under it, encoded to MP4 (H.264 and AAC), which TikTok
 * and Instagram Stories both take. Nothing is uploaded to make it.
 *
 * The motion is a slow push in: enough that it reads as video, not so much
 * that the words move out of place.
 */

/** TikTok and Instagram Stories: 9:16, full HD. */
export const VIDEO_SIZE = { height: 1920, width: 1080 } as const;
export const VIDEO_SECONDS = 10;
const FPS = 30;
/** How far the picture pushes in over the video. */
const ZOOM = 0.06;
const FADE_IN = 0.3;
const FADE_OUT = 1.5;
const SAMPLE_RATE = 48_000;

export class VideoExportError extends Error {}

/** A slow start and a slow end. */
const ease = (t: number) => 0.5 - Math.cos(Math.PI * t) / 2;

/** Draws the picture to fill the canvas, pushed in by `zoom`. */
const drawFrame = (
  ctx: CanvasRenderingContext2D,
  picture: ImageBitmap,
  zoom: number,
  /** Black under it first; not for a layer drawn over another. */
  clear = true
) => {
  const { height, width } = ctx.canvas;
  const cover = Math.max(width / picture.width, height / picture.height);
  const scale = cover * (1 + zoom);
  const w = picture.width * scale;
  const h = picture.height * scale;
  if (clear) {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(picture, (width - w) / 2, (height - h) / 2, w, h);
};

/** The track, cut to the video's length, faded in and out. */
const soundFor = async (url: string, seconds: number) => {
  const res = await fetch(url);
  if (!res.ok) {
    throw new VideoExportError(
      `The sound track couldn't be read (${res.status}).`
    );
  }
  const length = Math.ceil(seconds * SAMPLE_RATE);
  const context = new OfflineAudioContext(2, length, SAMPLE_RATE);
  const decoded = await context.decodeAudioData(await res.arrayBuffer());
  const source = context.createBufferSource();
  source.buffer = decoded;
  const gain = context.createGain();
  gain.gain.setValueAtTime(0, 0);
  gain.gain.linearRampToValueAtTime(1, FADE_IN);
  const end = Math.min(seconds, decoded.duration);
  gain.gain.setValueAtTime(1, Math.max(FADE_IN, end - FADE_OUT));
  gain.gain.linearRampToValueAtTime(0, end);
  source.connect(gain).connect(context.destination);
  source.start(0);
  return context.startRendering();
};

export const makeVideo = async ({
  onProgress,
  picture,
  seconds = VIDEO_SECONDS,
  sound,
}: {
  /** 0 to 1, as the frames are encoded. */
  onProgress?: (share: number) => void;
  picture: Blob;
  seconds?: number;
  /** The track's address; none makes a silent video. */
  sound?: string;
}): Promise<Blob> => {
  const { height, width } = VIDEO_SIZE;
  if (!(await canEncodeVideo("avc", { height, width }))) {
    throw new VideoExportError(
      "This browser can't make MP4 videos. Use Chrome, Edge or Safari."
    );
  }
  if (sound && !(await canEncodeAudio("aac"))) {
    throw new VideoExportError(
      "This browser can't add sound to an MP4. Use Chrome, Edge or Safari."
    );
  }
  const [bitmap, audio] = await Promise.all([
    createImageBitmap(picture),
    sound ? soundFor(sound, seconds) : Promise.resolve(null),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new VideoExportError("The picture couldn't be drawn.");
  }

  const target = new BufferTarget();
  const output = new Output({
    format: new Mp4OutputFormat({ fastStart: "in-memory" }),
    target,
  });
  const video = new CanvasSource(canvas, {
    codec: "avc",
    quality: QUALITY_HIGH,
  });
  output.addVideoTrack(video, { frameRate: FPS });
  const track = audio
    ? new AudioBufferSource({ codec: "aac", quality: QUALITY_HIGH })
    : null;
  if (track) {
    output.addAudioTrack(track);
  }
  await output.start();
  try {
    const frames = Math.round(seconds * FPS);
    for (let i = 0; i < frames; i += 1) {
      drawFrame(ctx, bitmap, ZOOM * ease(i / (frames - 1)));
      // In order, on purpose: each waits for the encoder (backpressure).
      // biome-ignore lint/performance/noAwaitInLoops: frame by frame.
      await video.add(i / FPS, 1 / FPS);
      onProgress?.((i + 1) / frames);
    }
    if (track && audio) {
      await track.add(audio);
    }
    await output.finalize();
  } catch (e) {
    await output.cancel();
    throw e;
  } finally {
    bitmap.close();
  }
  if (!target.buffer) {
    throw new VideoExportError("The video came out empty.");
  }
  return new Blob([target.buffer], { type: "video/mp4" });
};

/** A clip's frames, read in order, each drawn to fill the video. */
const clipFrames = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) {
    throw new VideoExportError(
      `A shot's clip couldn't be read (${res.status}).`
    );
  }
  const input = new Input({
    formats: ALL_FORMATS,
    source: new BlobSource(await res.blob()),
  });
  const track = await input.getPrimaryVideoTrack();
  if (!track) {
    throw new VideoExportError("A shot's clip has no picture in it.");
  }
  const { height, width } = VIDEO_SIZE;
  const duration = await track.computeDuration();
  const sink = new CanvasSink(track, { fit: "cover", height, width });
  return { duration, frames: sink.canvases() };
};

/**
 * A post's shots made into one video: each shot's clip in turn, the
 * post's words (`words`, a clear picture of the frame's text layers) laid
 * over every picture, sharp, and its sound track under all of it. What a
 * Story or TikTok post goes out as once its shots have clips.
 */
export const makeShotsVideo = async ({
  clips,
  onProgress,
  sound,
  words,
}: {
  clips: readonly string[];
  /** 0 to 1, shot by shot. */
  onProgress?: (share: number) => void;
  sound?: string;
  words: Blob | null;
}): Promise<Blob> => {
  const { height, width } = VIDEO_SIZE;
  if (!(await canEncodeVideo("avc", { height, width }))) {
    throw new VideoExportError(
      "This browser can't make MP4 videos. Use Chrome, Edge or Safari."
    );
  }
  if (sound && !(await canEncodeAudio("aac"))) {
    throw new VideoExportError(
      "This browser can't add sound to an MP4. Use Chrome, Edge or Safari."
    );
  }
  // Read in order, each one whole, before any is encoded: the sound
  // needs the total length.
  const shots: Awaited<ReturnType<typeof clipFrames>>[] = [];
  for (const url of clips) {
    // biome-ignore lint/performance/noAwaitInLoops: in order, one at a time.
    shots.push(await clipFrames(url));
  }
  const total = shots.reduce((sum, shot) => sum + shot.duration, 0);
  const [overlay, audio] = await Promise.all([
    words ? createImageBitmap(words) : Promise.resolve(null),
    sound ? soundFor(sound, total) : Promise.resolve(null),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new VideoExportError("The video couldn't be drawn.");
  }
  const target = new BufferTarget();
  const output = new Output({
    format: new Mp4OutputFormat({ fastStart: "in-memory" }),
    target,
  });
  const video = new CanvasSource(canvas, {
    codec: "avc",
    quality: QUALITY_HIGH,
  });
  output.addVideoTrack(video, { frameRate: FPS });
  const track = audio
    ? new AudioBufferSource({ codec: "aac", quality: QUALITY_HIGH })
    : null;
  if (track) {
    output.addAudioTrack(track);
  }
  await output.start();
  try {
    let offset = 0;
    for (const shot of shots) {
      // biome-ignore lint/performance/noAwaitInLoops: frame by frame, in order.
      for await (const frame of shot.frames) {
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(frame.canvas, 0, 0, width, height);
        if (overlay) {
          // Fitted as the clip is (cover), so the words sit where the
          // frame had them over the picture.
          drawFrame(ctx, overlay, 0, false);
        }
        await video.add(offset + frame.timestamp, frame.duration);
        onProgress?.(Math.min(1, (offset + frame.timestamp) / total));
      }
      offset += shot.duration;
    }
    if (track && audio) {
      await track.add(audio);
    }
    await output.finalize();
  } catch (e) {
    await output.cancel();
    throw e;
  } finally {
    overlay?.close();
  }
  if (!target.buffer) {
    throw new VideoExportError("The video came out empty.");
  }
  return new Blob([target.buffer], { type: "video/mp4" });
};
