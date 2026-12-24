// Publishes the rendered films to the brand, replacing the last ones.
//
//   npm run publish             every film in out/
//   npm run publish -- landing  only the files whose names contain "landing"
//   KIT=pretext npm run publish the Pretext film, from ../reel/out/
//
// Each film is uploaded to the app's blob storage, then the app swaps the
// old file's address for the new one wherever it is used: the brand kit's
// film, a page's Video item, a board (the same "replace everywhere" step a
// logo update uses, api/_lib/replaceLogoUrl.ts). out/published.json
// remembers which address each film has now, so the next run replaces it.
//
// It signs in as you, once a week: in the app, Settings → Key for scripts →
// Download key for scripts. It reads the newest publish-token*.txt in
// Downloads (or film/.publish-token, or $PUBLISH_TOKEN).
import {
  existsSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { basename, join } from "node:path";
import { upload } from "/Users/dallas/Development/addison-photos/node_modules/@vercel/blob/dist/client.js";

const APP = process.env.APP_URL ?? "https://www.dallaspeters.com";
const KIT = process.env.KIT ?? "viaskai";
const OUT =
  KIT === "pretext"
    ? new URL("../../reel/out/", import.meta.url)
    : new URL("../out/", import.meta.url);
const TOKEN_FILE = new URL("../.publish-token", import.meta.url);
const MANIFEST = new URL("published.json", OUT);

/** The films this publishes, and what each is called in the kit. */
const FILMS =
  KIT === "pretext"
    ? [
        {
          file: "pretext-film-16x9.mp4",
          kitFilm: true,
          label: "pretext brand film",
        },
        { file: "pretext-film-9x16.mp4", label: "pretext brand film, tall" },
      ]
    : [
        {
          file: "viaskai-brand-film-16x9.mp4",
          kitFilm: true,
          label: "viaskai brand film",
        },
        {
          file: "viaskai-brand-film-9x16.mp4",
          label: "viaskai brand film, tall",
        },
        { file: "viaskai-landing-16x9.mp4", label: "viaskai landing film" },
        {
          file: "viaskai-landing-9x16.mp4",
          label: "viaskai landing film, tall",
        },
      ];

const fail = (message) => {
  console.error(`\n${message}\n`);
  process.exit(1);
};

/** The newest key downloaded from the app's Settings. */
const downloadedKey = () => {
  const dir = join(homedir(), "Downloads");
  const files = existsSync(dir)
    ? readdirSync(dir)
        .filter((f) => /^publish-token.*\.txt$/.test(f))
        .map((f) => join(dir, f))
        .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)
    : [];
  return files[0] ? readFileSync(files[0], "utf8") : "";
};

const SIGN_IN =
  "In the app: Settings → Key for scripts → Download key for scripts. Then run this again.";

const readToken = () => {
  const token =
    (
      process.env.PUBLISH_TOKEN ??
      (existsSync(TOKEN_FILE) ? readFileSync(TOKEN_FILE, "utf8") : "") ??
      ""
    ).trim() || downloadedKey();
  return check(token);
};

const check = (raw) => {
  const token = raw.trim().replace(/^"|"$/g, "");
  if (!token) {
    fail(`No key yet. ${SIGN_IN}`);
  }
  try {
    const { exp } = JSON.parse(
      Buffer.from(token.split(".")[1], "base64url").toString()
    );
    if (exp && exp * 1000 < Date.now()) {
      fail(`Your key has run out (they last a week). ${SIGN_IN}`);
    }
  } catch {
    fail(`That key isn't a sign-in. ${SIGN_IN}`);
  }
  return token;
};

const token = readToken();
const headers = {
  authorization: `Bearer ${token}`,
  "content-type": "application/json",
};

const api = async (path, init = {}) => {
  const res = await fetch(`${APP}${path}`, { headers, ...init });
  if (!res.ok) {
    fail(`${path}: ${res.status} ${(await res.text()).slice(0, 200)}`);
  }
  return res.json();
};

const manifest = existsSync(MANIFEST)
  ? JSON.parse(readFileSync(MANIFEST, "utf8"))
  : {};
const only = process.argv.slice(2);
const films = FILMS.filter(
  (f) =>
    existsSync(new URL(f.file, OUT)) &&
    (only.length === 0 || only.some((word) => f.file.includes(word)))
);
if (films.length === 0) {
  fail("No rendered films in out/ to publish. Run npm run render first.");
}

// The kit, for its film: the first run finds the old film there.
const kits = await api("/api/brand-kits");
const kit = (kits.kits ?? kits).find(
  (k) => k.name.toLowerCase().replace(/[^a-z0-9]/g, "") === KIT.toLowerCase()
);
if (!kit) {
  fail(`No brand kit called "${KIT}".`);
}

for (const film of films) {
  const path = new URL(film.file, OUT);
  const bytes = readFileSync(path);
  process.stdout.write(
    `${film.file}: uploading ${(bytes.length / 1e6).toFixed(1)} MB… `
  );
  const blob = await upload(`brand-kits/films/${film.file}`, bytes, {
    access: "public",
    clientPayload: token,
    contentType: "video/mp4",
    handleUploadUrl: `${APP}/api/upload`,
    multipart: true,
  });
  const was =
    manifest[film.file] ?? (film.kitFilm ? kit.doc.film?.url : undefined);
  if (was && was !== blob.url) {
    const { replaced } = await api("/api/brand-kits", {
      body: JSON.stringify({ action: "replaceLogo", from: was, to: blob.url }),
      method: "POST",
    });
    const places = Object.entries(replaced)
      .filter(([, n]) => n > 0)
      .map(([where, n]) => `${where} ${n}`);
    console.log(`replaced in ${places.join(", ") || "no saved places"}`);
  } else {
    console.log("uploaded (nothing to replace yet)");
  }
  // A kit with no film yet gets the brand film.
  if (film.kitFilm && !kit.doc.film) {
    const fresh = await api(`/api/brand-kits/${kit.id}`);
    await api(`/api/brand-kits/${kit.id}`, {
      body: JSON.stringify({
        doc: { ...fresh.doc, film: { label: film.label, url: blob.url } },
      }),
      method: "PATCH",
    });
    console.log("  set as the kit's film");
  }
  manifest[film.file] = blob.url;
  writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`  ${blob.url}`);
}
console.log(`\nDone. The addresses are in ${basename(MANIFEST.pathname)}.`);
