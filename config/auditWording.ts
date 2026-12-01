/**
 * The review agent's house wording, enforced after the model writes.
 *
 * Dallas (2026-12-01): no "we recommend", and no law tacked on the end of a
 * finding in parentheses ("(Fewer choices, faster decisions — Hick's Law)").
 * The prompts say so too; this catches the model when it does it anyway.
 *
 * Dependency-free: the audit's sanitizer runs it on every text it keeps.
 */

/** A closing parenthetical that cites a law, principle or effect. */
const TRAILING_CITATION =
  /\s*\((?:[^()]*\b(?:law|laws|principle|effect|rule|razor|theorem|heuristic|bias|gestalt)\b[^()]*)\)\s*([.!?]?)\s*$/i;

/** "We recommend that you add…" / "We suggest adding…" at a sentence start. */
const LEADING_WE =
  /(^|[.!?]\s+)we (?:would )?(?:strongly )?(?:recommend|suggest)(?: that)?(?: you)?\s+(\w+)/gi;

/** The same, mid-sentence: "…, we recommend moving it" reads "consider moving it". */
const INNER_WE =
  /\bwe (?:would )?(?:strongly )?(?:recommend|suggest)(?: that)?(?: you)?\s+/gi;

const GERUND = /ing$/i;
const DOUBLE_STOP = /\.\./g;

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const plainAuditText = (value: string): string => {
  let text = value;
  // Repeat: a finding can end with two citations.
  for (let i = 0; i < 3 && TRAILING_CITATION.test(text); i += 1) {
    text = text.replace(TRAILING_CITATION, (_m, end: string) => end || ".");
  }
  // "We recommend adding…" reads "Consider adding…"; "…that you add…" reads "Add…".
  text = text.replace(LEADING_WE, (_m, lead: string, word: string) =>
    GERUND.test(word)
      ? `${lead}Consider ${word.toLowerCase()}`
      : `${lead}${capitalise(word)}`
  );
  text = text.replace(INNER_WE, "consider ");
  text = text.replace(DOUBLE_STOP, ".").trim();
  return text ? capitalise(text) : text;
};
