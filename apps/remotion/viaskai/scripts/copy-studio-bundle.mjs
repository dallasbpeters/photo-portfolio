import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { FEEDBACK_KEY, feedbackTag } from "../feedback.mjs";

const appDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const bundleDirectory = resolve(appDirectory, "build/studio");
const publicDirectory = resolve(appDirectory, "public");
const studioDirectory = resolve(publicDirectory, "studio");

await mkdir(publicDirectory, { recursive: true });
await rm(studioDirectory, { force: true, recursive: true });
await cp(bundleDirectory, studioDirectory, { recursive: true });

// The studio page is Remotion's static HTML, outside the Next layout, so the
// feedback widget goes into it here.
const studioPage = resolve(studioDirectory, "index.html");
const html = await readFile(studioPage, "utf8");
if (!html.includes(FEEDBACK_KEY)) {
  if (!html.includes("</body>")) {
    throw new Error("studio/index.html has no </body> for the feedback widget");
  }
  await writeFile(studioPage, html.replace("</body>", `${feedbackTag()}</body>`));
}
