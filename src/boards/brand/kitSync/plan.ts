/**
 * What to do to bring a kit's logos and its folder on the Mac into step
 * (electron/kitSync.mjs). Pure: given the kit's logos, the files in the
 * folder and the record of the last sync, it says what to download, what to
 * upload and what to add. useKitSync does it.
 *
 * The record (`.kit-sync.json`) says, for each file, which logo address it
 * was last in step with and what its bytes were then. That is what tells an
 * edit on the Mac (the bytes changed) from an edit in the kit (the address
 * changed). Nothing is ever deleted: a file removed on the Mac stays out of
 * the folder, and a logo removed from the kit leaves its file where it is.
 */

export interface KitLogo {
  label: string;
  url: string;
}

export interface LocalFile {
  name: string;
  sha: string;
}

export interface SyncRecord {
  files: Record<
    string,
    {
      /** The file's logo left the kit: its file stays, and is not re-added. */
      detached?: boolean;
      sha: string;
      url: string;
    }
  >;
  /** Files deleted on the Mac: not downloaded again. */
  removed: string[];
}

export type SyncAction =
  /** The kit's logo, into the folder. */
  | { kind: "download"; name: string; url: string }
  /** The file, edited on the Mac, in place of the kit's logo. */
  | { kind: "upload"; name: string; url: string }
  /** A new file on the Mac, as a new logo in the kit. */
  | { kind: "add"; name: string }
  /** The record only: a file deleted on the Mac, or a logo gone. */
  | { kind: "forget"; name: string }
  | { kind: "detach"; name: string };

export const EMPTY_RECORD: SyncRecord = { files: {}, removed: [] };

/** The record as read from disk, or an empty one. */
export const recordOf = (raw: unknown): SyncRecord => {
  const value = raw as Partial<SyncRecord> | null;
  return {
    files:
      value?.files && typeof value.files === "object" ? { ...value.files } : {},
    removed: Array.isArray(value?.removed)
      ? value.removed.filter((n): n is string => typeof n === "string")
      : [],
  };
};

/**
 * What one synced folder holds: which files count (by their ending), the
 * type a file gets when its address doesn't say, and what an untitled one
 * is called. Logos are the default; sounds have their own.
 */
export interface PartRules {
  /** The ending in an address, before any ? or #. */
  addressEnding: RegExp;
  defaultEnding: string;
  /** The ending of a file in the folder. */
  fileEnding: RegExp;
  untitled: string;
}

export const LOGO_RULES: PartRules = {
  addressEnding: /\.(svg|png|jpe?g|webp|gif)(?:[?#]|$)/i,
  defaultEnding: "svg",
  fileEnding: /\.(svg|png|jpe?g|webp|gif)$/i,
  untitled: "Logo",
};

export const SOUND_RULES: PartRules = {
  addressEnding: /\.(mp3|m4a|aac|wav)(?:[?#]|$)/i,
  defaultEnding: "mp3",
  fileEnding: /\.(mp3|m4a|aac|wav)$/i,
  untitled: "Track",
};

const FILE_EXTENSION = LOGO_RULES.fileEnding;
const UNSAFE = /[^\p{L}\p{N} ._()&'+,-]+/gu;
const SPACES = /\s+/g;
const LEADING_DOTS = /^\.+/;

/** A file type from an address; the part's default when it says nothing. */
export const extensionOf = (url: string, rules = LOGO_RULES): string => {
  const found = url.match(rules.addressEnding)?.[1]?.toLowerCase();
  if (found === "jpeg") {
    return "jpg";
  }
  return found ?? rules.defaultEnding;
};

/** What the main process will call a name (kitSync.mjs safeName). */
export const safeName = (name: string): string =>
  name
    .replace(UNSAFE, " ")
    .replace(SPACES, " ")
    .trim()
    .replace(LEADING_DOTS, "")
    .slice(0, 120) || "Untitled";

/** Whether a file in the folder is a picture the kit can hold. */
export const isLogoFile = (name: string): boolean => FILE_EXTENSION.test(name);

/** A file's name without its type: the new entry's label. */
export const labelOf = (name: string, rules = LOGO_RULES): string =>
  name.replace(rules.fileEnding, "").trim() || rules.untitled;

/** A file name for each logo: its label, its type, made unique. */
export const fileNames = (
  logos: readonly KitLogo[],
  record: SyncRecord,
  rules = LOGO_RULES
): Map<string, string> => {
  const byUrl = new Map<string, string>();
  const taken = new Set<string>();
  // A logo already in the record keeps the name it has on the Mac.
  for (const [name, entry] of Object.entries(record.files)) {
    if (!entry.detached && logos.some((l) => l.url === entry.url)) {
      byUrl.set(entry.url, name);
      taken.add(name.toLowerCase());
    }
  }
  for (const logo of logos) {
    if (byUrl.has(logo.url)) {
      continue;
    }
    const base = safeName(logo.label || rules.untitled);
    const ext = extensionOf(logo.url, rules);
    let name = `${base}.${ext}`;
    for (let n = 2; taken.has(name.toLowerCase()); n += 1) {
      name = `${base} ${n}.${ext}`;
    }
    taken.add(name.toLowerCase());
    byUrl.set(logo.url, name);
  }
  return byUrl;
};

const entryFor = (record: SyncRecord, name: string) => record.files[name];

/** What one kit logo needs, given the file of its name on the Mac. */
const actionFor = (
  logo: KitLogo,
  name: string,
  file: LocalFile | undefined,
  record: SyncRecord
): SyncAction | null => {
  const entry = entryFor(record, name);
  if (!file) {
    if (entry && !entry.detached) {
      // Deleted on the Mac: forgotten, and not brought back.
      return { kind: "forget", name };
    }
    if (!record.removed.includes(name)) {
      return { kind: "download", name, url: logo.url };
    }
    return null;
  }
  if (!entry || entry.detached) {
    // A file of that name already there, never synced: it was put there on
    // purpose, so it is taken as the logo. Nothing is lost either way: the
    // kit's history keeps what it replaces.
    return { kind: "upload", name, url: logo.url };
  }
  const editedHere = file.sha !== entry.sha;
  if (editedHere) {
    // Edited on the Mac: the file wins, even if the kit changed too; the
    // kit's history keeps the version it replaces.
    return { kind: "upload", name, url: logo.url };
  }
  if (entry.url !== logo.url) {
    return { kind: "download", name, url: logo.url };
  }
  return null;
};

export const planSync = (
  logos: readonly KitLogo[],
  local: readonly LocalFile[],
  record: SyncRecord,
  rules = LOGO_RULES
): SyncAction[] => {
  const actions: SyncAction[] = [];
  const files = new Map(local.map((f) => [f.name, f]));
  const names = fileNames(logos, record, rules);
  const used = new Set<string>();

  for (const logo of logos) {
    const name = names.get(logo.url) as string;
    used.add(name);
    const action = actionFor(logo, name, files.get(name), record);
    if (action) {
      actions.push(action);
    }
  }

  for (const [name, entry] of Object.entries(record.files)) {
    if (!(used.has(name) || entry.detached)) {
      actions.push({ kind: "detach", name });
    }
  }

  for (const file of local) {
    if (
      !(used.has(file.name) || record.files[file.name]) &&
      rules.fileEnding.test(file.name)
    ) {
      actions.push({ kind: "add", name: file.name });
    }
  }
  return actions;
};
