import { common, createLowlight } from "lowlight";

/**
 * Code blocks' highlighting, shared by the Pages editor and the published
 * page so a block reads the same in both. `common` carries the languages a
 * page is likely to show (HTML, CSS, JavaScript, TypeScript, JSON, shell,
 * Python and more) without the weight of every language there is.
 */
export const lowlight = createLowlight(common);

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
    return piecesOf(tree.children as HastNode[]);
  } catch {
    return [{ text: code }];
  }
};
