/**
 * What a post is checked for before it goes out, each one shown beside the
 * editor as it is typed. "block" stops Post; "warn" only says so.
 */

export const LINKEDIN_LIMIT = 3000;
/** About where LinkedIn cuts a post off behind "…see more". */
export const FOLD = 210;

export interface Check {
  id: string;
  level: "ok" | "warn" | "block";
  text: string;
}

const BRACKETS = /\[[^\]]*\]/g;
const HASHTAG = /(^|\s)#\w+/g;
const MAX_HASHTAGS = 5;

const SPECIAL = /[.*+?^${}()|[\]\\]/g;
const literal = (word: string) => word.replace(SPECIAL, "\\$&");

export const checksFor = (
  text: string,
  options: { never: readonly string[]; sourceTitle: string }
): Check[] => {
  const checks: Check[] = [];
  const { length } = text;
  checks.push(
    length > LINKEDIN_LIMIT
      ? {
          id: "length",
          level: "block",
          text: `${length - LINKEDIN_LIMIT} characters over LinkedIn's ${LINKEDIN_LIMIT}`,
        }
      : {
          id: "length",
          level: "ok",
          text: `${length.toLocaleString()} of ${LINKEDIN_LIMIT.toLocaleString()} characters`,
        }
  );
  const open = text.match(BRACKETS)?.length ?? 0;
  if (open > 0) {
    checks.push({
      id: "brackets",
      level: "block",
      text: `${open} ${open === 1 ? "gap" : "gaps"} in [brackets] still to fill`,
    });
  }
  const found = options.never.filter(
    (word) =>
      word.trim() && new RegExp(`\\b${literal(word.trim())}\\b`, "i").test(text)
  );
  if (found.length) {
    checks.push({
      id: "never",
      level: "block",
      text: `Never in a post: ${found.join(", ")}`,
    });
  }
  const tags = text.match(HASHTAG)?.length ?? 0;
  if (tags > MAX_HASHTAGS) {
    checks.push({
      id: "hashtags",
      level: "warn",
      text: `${tags} hashtags. Three or fewer read better.`,
    });
  }
  if (
    !(
      text.includes(options.sourceTitle) ||
      text.toLowerCase().includes("source")
    )
  ) {
    checks.push({
      id: "source",
      level: "warn",
      text: "The source isn't named in the post",
    });
  }
  const firstBreak = text.indexOf("\n\n");
  const opening = firstBreak === -1 ? text : text.slice(0, firstBreak);
  if (opening.length > FOLD) {
    checks.push({
      id: "fold",
      level: "warn",
      text: "The first paragraph runs past “see more”. Make the opening shorter.",
    });
  }
  return checks;
};

export const canPost = (checks: readonly Check[]) =>
  !checks.some((c) => c.level === "block");
