import { common, createLowlight } from "lowlight";

/**
 * Code blocks' highlighting, shared by the Pages editor and the published
 * page so a block reads the same in both. `common` carries the languages a
 * page is likely to show (HTML, CSS, JavaScript, TypeScript, JSON, shell,
 * Python and more) without the weight of every language there is.
 */
export const lowlight = createLowlight(common);

/**
 * A shell command: the first word of a line, or after &&, ||, | or ; — but
 * not the shell's own words (if, for, done…), which bash colors itself.
 */
const SHELL_COMMAND =
  /(?<=(?:^|&&|\|\||[|;(])[ \t]*)(?!(?:if|then|else|elif|fi|for|while|until|do|done|case|esac|function|in|select|time)\b)[A-Za-z_.~/][\w.+/-]*/;

/** A command's flag: -m, --port. */
const SHELL_FLAG = /(?<=\s)--?[A-Za-z][\w-]*/;

/**
 * Bash, with the command on each line in color.
 *
 * highlight.js colors only bash's keywords, strings, comments and variables,
 * so "pnpm install" or "git push origin main" — most of what a page shows
 * in a shell block — came out with no color at all. Here the command (the
 * first word of a line, or after &&, ||, | or ;) and its flags are colored
 * too. Registered as "bash", so "sh", "zsh" and "shell" get it as well.
 */
const shellWithCommands: typeof common.bash = (hljs) => {
  const bash = common.bash(hljs);
  return {
    ...bash,
    contains: [
      {
        begin: SHELL_COMMAND,
        className: "title",
        relevance: 0,
      },
      {
        begin: SHELL_FLAG,
        className: "attr",
        relevance: 0,
      },
      ...(bash.contains ?? []),
    ],
  };
};
lowlight.register({ bash: shellWithCommands });

interface HastNode {
  children?: HastNode[];
  properties?: { className?: string[] };
  type: string;
  value?: string;
}

/** A tree of highlighted pieces: text, or a span with its classes and children. */
export type CodePiece =
  | { text: string }
  | { className: string; pieces: CodePiece[] };

const piecesOf = (nodes: HastNode[] = []): CodePiece[] =>
  nodes.flatMap((node): CodePiece[] => {
    if (node.type === "text") {
      return [{ text: node.value ?? "" }];
    }
    if (node.type === "element") {
      return [
        {
          className: (node.properties?.className ?? []).join(" "),
          pieces: piecesOf(node.children),
        },
      ];
    }
    return piecesOf(node.children);
  });

/** Every character the pieces draw, in order. */
const textOf = (pieces: CodePiece[]): string =>
  pieces
    .map((piece) => ("text" in piece ? piece.text : textOf(piece.pieces)))
    .join("");

/**
 * Code, highlighted, as plain pieces to draw: in its language when it names
 * one lowlight knows, else as lowlight guesses, else as it is.
 */
export const highlightCode = (
  code: string,
  language?: unknown
): CodePiece[] => {
  try {
    const tree =
      typeof language === "string" && lowlight.registered(language)
        ? lowlight.highlight(language, code)
        : lowlight.highlightAuto(code);
    const pieces = piecesOf(tree.children as HastNode[]);
    // A guess that finds no language hands back nothing at all, not the
    // code uncolored: a block of words then drew empty on the page. Whatever
    // does not hold every character of the code is shown plain instead.
    return textOf(pieces) === code ? pieces : [{ text: code }];
  } catch {
    return [{ text: code }];
  }
};
