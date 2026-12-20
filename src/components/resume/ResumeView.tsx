import "./ResumeView.css";
import { type CSSProperties, type ReactNode, useEffect, useRef } from "react";
import type { ResumeContent } from "../../../config/resumeContent";
import { type NodePath, pathKey } from "../../../config/resumeEdit";
import {
  asText,
  evaluate,
  lookup,
  type ResumeScope,
  repeatEntries,
  testCondition,
} from "../../../config/resumeEval";
import type { ResumeNode } from "../../../config/resumeLayout";
import type { ResumeDesign } from "../../../config/resumeTemplates";
import {
  PAGE_RULE,
  type ResumeTheme,
  ruleCss,
  themeFontIds,
} from "../../../config/resumeTheme";
import type { FontId } from "../../../config/theme";
import { loadFont } from "../../theme/fonts";

/**
 * A resume, drawn: the one drawing behind the editor's preview, the public
 * page and the PDF (the server prints the public page).
 *
 * Walks the layout tree (config/resumeLayout.ts) with the content in scope.
 * Every node carries its path, so a click in the editor finds the node, and
 * every copy a repeat draws leads to the same one.
 */

interface Drawing {
  selected: string | null;
  theme: ResumeTheme;
}

const WEB = /^https?:\/\//i;
const MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** An address a link may go to; "" for anything else. */
const hrefOf = (value: string): string => {
  const trimmed = value.trim();
  if (WEB.test(trimmed)) {
    return trimmed;
  }
  return MAIL.test(trimmed) ? `mailto:${trimmed}` : "";
};

const classOf = (base: string, path: NodePath, drawing: Drawing): string =>
  drawing.selected === pathKey(path)
    ? `${base} resume-sheet__node--selected`
    : base;

const wordsOf = (
  node: ResumeNode,
  scope: ResumeScope,
  path: NodePath,
  drawing: Drawing
): ReactNode => {
  const inner = node.children?.length
    ? drawList(node.children, scope, path, drawing)
    : evaluate(node.content ?? { kind: "static", value: "" }, scope);
  const href = node.href ? hrefOf(evaluate(node.href, scope)) : "";
  return href ? (
    <a className="resume-sheet__link" href={href} rel="noopener">
      {inner}
    </a>
  ) : (
    inner
  );
};

const drawOne = (
  node: ResumeNode,
  scope: ResumeScope,
  path: NodePath,
  drawing: Drawing,
  key: string
): ReactNode => {
  if (node.when && !testCondition(node.when, scope)) {
    return null;
  }
  const style = ruleCss(
    node.style ? drawing.theme[node.style] : undefined
  ) as CSSProperties;
  const shared = { "data-path": pathKey(path), style };
  switch (node.type) {
    case "image": {
      const src = asText(lookup(scope, node.src ?? ""));
      return WEB.test(src) ? (
        // biome-ignore lint/correctness/useImageSize: the theme's rule sizes it
        <img
          alt=""
          className={classOf("resume-sheet__image", path, drawing)}
          key={key}
          src={src}
          {...shared}
        />
      ) : null;
    }
    case "rule":
      return (
        <hr
          className={classOf("resume-sheet__rule", path, drawing)}
          key={key}
          {...shared}
        />
      );
    case "span":
      return (
        <span
          className={classOf("resume-sheet__span", path, drawing)}
          key={key}
          {...shared}
        >
          {wordsOf(node, scope, path, drawing)}
        </span>
      );
    case "text": {
      const Tag = node.tag ?? "p";
      return (
        <Tag
          className={classOf("resume-sheet__text", path, drawing)}
          key={key}
          {...shared}
        >
          {wordsOf(node, scope, path, drawing)}
        </Tag>
      );
    }
    default:
      return (
        <div
          className={classOf(
            node.keepTogether
              ? "resume-sheet__view resume-sheet__view--together"
              : "resume-sheet__view",
            path,
            drawing
          )}
          key={key}
          {...shared}
        >
          {drawList(node.children ?? [], scope, path, drawing)}
        </div>
      );
  }
};

function drawList(
  list: ResumeNode[],
  scope: ResumeScope,
  parent: NodePath,
  drawing: Drawing
): ReactNode[] {
  return list.flatMap((node) => {
    const path = [...parent, node.id];
    const { repeat } = node;
    if (!repeat) {
      return [drawOne(node, scope, path, drawing, node.id)];
    }
    return repeatEntries(scope, repeat).map((entry, index) =>
      drawOne(
        node,
        { ...scope, [repeat.as]: entry },
        path,
        drawing,
        `${node.id}:${index}`
      )
    );
  });
}

/** The page rule, with its top and bottom padding as variables (print). */
const sheetStyle = (theme: ResumeTheme): CSSProperties => {
  // A rule sets only some properties, so either padding may be missing.
  const css: Partial<Record<string, string | number>> = ruleCss(
    theme[PAGE_RULE]
  );
  const { paddingBottom, paddingTop, ...rest } = css;
  return {
    ...rest,
    "--resume-pad-bottom": paddingBottom ?? "0pt",
    "--resume-pad-top": paddingTop ?? "0pt",
  } as CSSProperties;
};

export function ResumeView({
  content,
  design,
  onSelect,
  selected = null,
}: {
  content: ResumeContent;
  design: ResumeDesign;
  /** The editor's: a click on the sheet picks the node under it. */
  onSelect?: (path: NodePath) => void;
  selected?: string | null;
}) {
  const fonts = themeFontIds(design.theme).join(",");
  useEffect(() => {
    for (const id of fonts.split(",").filter(Boolean)) {
      void loadFont(id as FontId);
    }
  }, [fonts]);

  // The wrapper listens for the click itself: it is no control, and the
  // editor's outline is the keyboard's way to the same nodes.
  const wrapper = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = wrapper.current;
    if (!(node && onSelect)) {
      return;
    }
    const pick = (event: MouseEvent) => {
      const hit = (event.target as HTMLElement).closest<HTMLElement>(
        "[data-path]"
      );
      if (hit?.dataset.path) {
        event.preventDefault();
        onSelect(hit.dataset.path.split("/"));
      }
    };
    node.addEventListener("click", pick);
    return () => node.removeEventListener("click", pick);
  }, [onSelect]);

  const sheet = (
    <article
      className={
        onSelect ? "resume-sheet resume-sheet--editing" : "resume-sheet"
      }
      style={sheetStyle(design.theme)}
    >
      {drawList(design.layout.children, { resume: content }, [], {
        selected,
        theme: design.theme,
      })}
    </article>
  );
  if (!onSelect) {
    return sheet;
  }

  return (
    // The editor's wrapper takes the click; it makes no box, so the sheet lays out as before.
    <div ref={wrapper} style={{ display: "contents" }}>
      {sheet}
    </div>
  );
}
