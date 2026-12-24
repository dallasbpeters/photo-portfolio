import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";

const film = path.join(import.meta.dirname, "..");
const out = path.join(film, "out");
const base = "https://pub-dd21d344f0bb4ed3b37ad45e3e69ec6f.r2.dev/";
const types = {
  ".gif": "image/gif",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".m4v": "video/mp4",
  ".mov": "video/quicktime",
  ".mp3": "audio/mpeg",
  ".mp4": "video/mp4",
  ".png": "image/png",
  ".wav": "audio/wav",
  ".webm": "video/webm",
};
const check = async (key) =>
  (await fetch(base + key, { method: "HEAD" })).status;
const jobs = [];
const files = fs
  .readdirSync(out, { recursive: true })
  .filter(
    (f) =>
      !(
        f.split(path.sep).some((x) => x.startsWith(".")) ||
        f.endsWith(".raw.mp4")
      ) && fs.statSync(path.join(out, f)).isFile()
  );
for (const f of files) {
  const name = f
    .split(path.sep)
    .map((x) => x.replace(/[^\w.-]+/g, "-"))
    .join("/");
  const found = [
    await check(`videos/viaskai/${name}`),
    await check(`videos/${name}`),
  ];
  if (found.includes(200)) {
    console.log(`Already on R2: ${name}`);
    continue;
  }
  if (found.some((s) => s !== 404)) {
    console.log(`Could not check, skipped: ${name}`);
    continue;
  }
  jobs.push({
    f: path.join(out, f),
    key: `videos/viaskai/${name}`,
    type: types[path.extname(f).toLowerCase()] ?? "application/octet-stream",
  });
}
if (!jobs.length) {
  console.log("Nothing new to upload.");
  process.exit();
}
console.log("\nNew:");
for (const j of jobs) {
  console.log(
    `  ${(fs.statSync(j.f).size / 1e6).toFixed(1)} MB  ${base}${j.key}`
  );
}
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});
const a = await rl.question(`Upload ${jobs.length}? [y/N] `);
rl.close();
if (/^y/i.test(a)) {
  for (const j of jobs) {
    const r = spawnSync(
      "npx",
      [
        "wrangler",
        "r2",
        "object",
        "put",
        `video/${j.key}`,
        `--file=${j.f}`,
        `--content-type=${j.type}`,
        "--remote",
      ],
      { cwd: film, stdio: "inherit" }
    );
    console.log(r.status === 0 ? `Done: ${base}${j.key}` : `Failed: ${j.key}`);
  }
}
