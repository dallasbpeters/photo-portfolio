import { expect, it } from "vitest";
import { type CodePiece, highlightCode } from "../../../src/cms/codeHighlight";

/** Shell blocks color their commands and flags, not only keywords. */

/** Each colored piece as "class:text". */
const colored = (pieces: CodePiece[]): string[] =>
  pieces.flatMap((piece) =>
    "text" in piece
      ? []
      : [
          `${piece.className}:${piece.pieces.map((p) => ("text" in p ? p.text : "")).join("")}`,
          ...colored(piece.pieces),
        ]
  );

it("colors each command and its flags in bash, sh and zsh", () => {
  for (const language of ["bash", "sh", "zsh"]) {
    const found = colored(
      highlightCode("pnpm install\ncd ~/Dev && pnpm dev --port 3000", language)
    );
    expect(found).toContain("hljs-title:pnpm");
    expect(found).toContain("hljs-title:cd");
    expect(found).toContain("hljs-attr:--port");
  }
});

it("leaves the shell's own words to bash", () => {
  const found = colored(highlightCode("if true; then echo $HOME; fi", "bash"));
  expect(found).toContain("hljs-keyword:if");
  expect(found).not.toContain("hljs-title:if");
  expect(found).toContain("hljs-variable:$HOME");
});
