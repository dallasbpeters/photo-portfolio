// Uploads a film project's Remotion bundle, so the app's "Render film with
// current logos" button (api/brand-kits/film-render.ts) renders the film as
// it is now. Run it after changing a film's scenes, music or pictures; a
// logo change needs nothing (the render is given the kit's logo).
//
//   npm run ship-bundle            this project (film-bundles/film-….tgz)
//   npm run ship-bundle -- reel    the Pretext film (../reel)
//
// Signs in with the key from the app: Settings → Key for scripts.
import { execFileSync } from "node:child_process";
import {
  existsSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { upload } from "/Users/dallas/Development/addison-photos/node_modules/@vercel/blob/dist/client.js";

const APP = process.env.APP_URL ?? "https://www.dallaspeters.com";
const name = process.argv[2] === "reel" ? "reel" : "film";
const dir = new URL(name === "reel" ? "../../reel/" : "../", import.meta.url)
  .pathname;

const tokenFile = () => {
  const own = new URL("../.publish-token", import.meta.url);
  if (existsSync(own)) {
    return readFileSync(own, "utf8");
  }
  const dl = join(homedir(), "Downloads");
  const [newest] = readdirSync(dl)
    .filter((f) => /^publish-token.*\.txt$/.test(f))
    .map((f) => join(dl, f))
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  return newest ? readFileSync(newest, "utf8") : "";
};
const token = (process.env.PUBLISH_TOKEN ?? tokenFile())
  .trim()
  .replace(/^"|"$/g, "");
if (!token) {
  console.error(
    "No key. In the app: Settings → Key for scripts → Download key for scripts."
  );
  process.exit(1);
}

const out = join(tmpdir(), `${name}-bundle`);
const tgz = join(tmpdir(), `${name}-bundle.tgz`);
rmSync(out, { force: true, recursive: true });
console.log(`Bundling ${name}…`);
execFileSync(
  "npx",
  ["remotion", "bundle", "src/index.ts", `--out-dir=${out}`],
  { cwd: dir, stdio: "inherit" }
);
execFileSync("tar", ["czf", tgz, "-C", out, "."]);
const bytes = readFileSync(tgz);
console.log(`Uploading ${(bytes.length / 1e6).toFixed(1)} MB…`);
const blob = await upload(`film-bundles/${name}.tgz`, bytes, {
  access: "public",
  clientPayload: token,
  contentType: "application/gzip",
  handleUploadUrl: `${APP}/api/upload`,
  multipart: true,
});
console.log(`Done: ${blob.url}`);
