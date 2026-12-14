import { canEncodeAudio, canEncodeVideo } from "mediabunny";
import { expect, it } from "vitest";
import {
  makeShotsVideo,
  makeVideo,
  VIDEO_SIZE,
} from "../../../../src/boards/io/videoExport";

/** A post's picture and track made into an MP4, in a real browser. */

const picture = () => {
  const canvas = new OffscreenCanvas(540, 960);
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#0730e9";
    ctx.fillRect(0, 0, 540, 960);
    ctx.fillStyle = "#fff";
    ctx.font = "64px sans-serif";
    ctx.fillText("Hello", 120, 480);
  }
  return canvas.convertToBlob({ type: "image/png" });
};

/** A one-second tone as a WAV, served from a blob: address. */
const toneUrl = () => {
  const rate = 48_000;
  const samples = rate;
  const buffer = new ArrayBuffer(44 + samples * 2);
  const view = new DataView(buffer);
  const text = (at: number, s: string) => {
    for (const [i, c] of [...s].entries()) {
      view.setUint8(at + i, c.charCodeAt(0));
    }
  };
  text(0, "RIFF");
  view.setUint32(4, 36 + samples * 2, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, samples * 2, true);
  for (let i = 0; i < samples; i += 1) {
    view.setInt16(
      44 + i * 2,
      Math.sin((i / rate) * 2 * Math.PI * 440) * 8000,
      true
    );
  }
  return URL.createObjectURL(new Blob([buffer], { type: "audio/wav" }));
};

it("makes a vertical MP4 with sound, or says plainly it can't", async () => {
  const supported = await canEncodeVideo("avc", VIDEO_SIZE);
  const run = makeVideo({
    picture: await picture(),
    seconds: 1,
    sound: toneUrl(),
  });
  if (!supported) {
    await expect(run).rejects.toThrow("can't make MP4 videos");
    return;
  }
  // A browser can have the video encoder and no AAC (plain Chromium, as CI
  // installs it): it says so about the sound, and still makes a silent video.
  const withSound = await canEncodeAudio("aac");
  if (!withSound) {
    await expect(run).rejects.toThrow("can't add sound to an MP4");
  }
  const video = withSound
    ? await run
    : await makeVideo({ picture: await picture(), seconds: 1 });
  expect(video.type).toBe("video/mp4");
  const head = new TextDecoder().decode(
    new Uint8Array(await video.slice(4, 8).arrayBuffer())
  );
  expect(head).toBe("ftyp");
  const el = document.createElement("video");
  el.src = URL.createObjectURL(video);
  await new Promise((resolve, reject) => {
    el.onloadedmetadata = resolve;
    el.onerror = reject;
  });
  expect(el.videoWidth).toBe(1080);
  expect(el.videoHeight).toBe(1920);
  expect(el.duration).toBeGreaterThan(0.9);
}, 60_000);

it("joins shots' clips into one video, with the words over them", async () => {
  if (!(await canEncodeVideo("avc", VIDEO_SIZE))) {
    return;
  }
  const clipOf = async () =>
    URL.createObjectURL(
      await makeVideo({ picture: await picture(), seconds: 1 })
    );
  const layer = new OffscreenCanvas(540, 960);
  const ink = layer.getContext("2d");
  if (ink) {
    ink.fillStyle = "#fff";
    ink.font = "48px sans-serif";
    ink.fillText("Words", 60, 480);
  }
  const words = await layer.convertToBlob({ type: "image/png" });
  const withSound = await canEncodeAudio("aac");
  if (!withSound) {
    await expect(
      makeShotsVideo({ clips: [], sound: toneUrl(), words })
    ).rejects.toThrow("can't add sound to an MP4");
  }
  const joined = await makeShotsVideo({
    clips: [await clipOf(), await clipOf()],
    sound: withSound ? toneUrl() : undefined,
    words,
  });
  expect(joined.type).toBe("video/mp4");
  const el = document.createElement("video");
  el.src = URL.createObjectURL(joined);
  await new Promise((resolve, reject) => {
    el.onloadedmetadata = resolve;
    el.onerror = reject;
  });
  expect(el.videoWidth).toBe(1080);
  expect(el.videoHeight).toBe(1920);
  expect(el.duration).toBeGreaterThan(1.9);
  expect(el.duration).toBeLessThan(2.3);
}, 120_000);
