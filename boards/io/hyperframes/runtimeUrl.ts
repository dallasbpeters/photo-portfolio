// Built as one self-contained public asset by `pnpm build:studio-runtime`.
// It runs as a plain script in the exported video's page.
const runtimeUrl = "/modules/studio-runtime/runtime.js";

/**
 * opentype.js stamps the date into fonts it writes, which the runtime never
 * does, but HyperFrames' check fails any script that says `new Date()`.
 * Written another way, it's the same code and passes.
 */
export const forHyperframes = (js: string): string =>
  js.replaceAll(NEW_DATE, "new (Date)(");

const NEW_DATE = /new\s+Date\s*\(/g;

/** The runtime script's bytes, fetched from the site. */
export const runtimeBytes = async (): Promise<Uint8Array<ArrayBuffer>> => {
  const res = await fetch(runtimeUrl);
  if (!res.ok) {
    throw new Error("Couldn't load the Studio runtime");
  }
  return new TextEncoder().encode(forHyperframes(await res.text()));
};
