import { continueRender, delayRender, staticFile } from "remotion";

const FACES: [string, string, string][] = [
  ["Literata", "200 900", "literata-var"],
  ["Geist", "100 900", "geist-var"],
  ["Space Mono", "400", "spacemono-400"],
  ["Space Mono", "700", "spacemono-700"],
];
if (typeof document !== "undefined") {
  const handle = delayRender("Loading brand fonts");
  Promise.all(
    FACES.map(([family, weight, file]) => {
      const face = new FontFace(
        family,
        `url(${staticFile(`fonts/${file}.woff2`)}) format("woff2")`,
        { weight }
      );
      document.fonts.add(face);
      return face.load();
    })
  ).then(
    () => continueRender(handle),
    (e) => {
      console.error(e);
      continueRender(handle);
    }
  );
}

export const F = {
  body: "Geist, system-ui, sans-serif",
  head: "Literata, Georgia, serif",
  mono: "'Space Mono', monospace",
};

export const C = {
  border: "#d7d4cd",
  cream: "#faf8f1",
  field: "#ffffff",
  ink: "#020402",
  lightYellow: "#d3f39c",
  mint: "#00ab8c",
  muted: "#636861",
  mutedInk: "#2c312b",
  primary: "#0d23bd",
  purple: "#8489ff",
  skyBottom: "#2a7fd0",
  skyTop: "#1c3fb8",
  surface: "#f1eee7",
  yellow: "#e3c51f",
};

/** 120 BPM at 30 fps: one beat is 15 frames. */
export const BEAT = 15;
export const b = (n: number) => Math.round(n * BEAT);
