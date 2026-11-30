import axeUrl from "axe-core/axe.min.js?url";
import type { ComponentPreview } from "../../../config/componentPreview.js";
import type { ContrastFailure } from "../../lib/contrastFix";

/**
 * The kit editor's accessibility scan, run in this browser: each component
 * drawn as the docs draw it (scripts/docs-components.mjs), in a frame of its
 * own off screen, and checked by axe-core against WCAG 2.2 A and AA and
 * axe's best practices — the same rules as the docs' scan
 * (scripts/docs-components-scan.mjs), so the two agree.
 */

const TAGS = [
  "wcag2a",
  "wcag2aa",
  "wcag21a",
  "wcag21aa",
  "wcag22aa",
  "best-practice",
];

/** Rules about a whole page, not a component on it. */
const PAGE_RULES = [
  "bypass",
  "document-title",
  "html-has-lang",
  "landmark-one-main",
  "page-has-heading-one",
  "region",
];

/** The docs' preview frame (BASE_CSS in scripts/docs-components.mjs). */
const PREVIEW_CSS = `
body { margin: 0; background: #fff; }
.bk-preview {
  display: flex; flex-wrap: wrap; align-items: flex-start; gap: 1rem;
  padding: 2rem; margin: 1rem 0; background: #fff; color-scheme: light;
}
.bk-preview :is(strong, b) { color: inherit; }
.bk-preview :is(thead, tbody, tr) { border: 0; }
.bk-preview input[type="checkbox"] { margin: 0; }
.bk-preview details[open] > [class$="__list"] { position: static; margin-block-start: 4px; }
`;

const QUERY_STRING = /\?.*$/;

export interface A11yViolation {
  /** Color contrast's measurements, one per failing element. */
  contrast: ContrastFailure[];
  /** How many elements fail it. */
  count: number;
  help: string;
  helpUrl: string;
  id: string;
  impact: string;
}

export interface A11yResult {
  id: string;
  name: string;
  passes: number;
  violations: A11yViolation[];
}

interface AxeNode {
  any: { data?: Record<string, unknown> | null }[];
}

interface AxeRule {
  help: string;
  helpUrl: string;
  id: string;
  impact?: string | null;
  nodes: AxeNode[];
}

/** The frame's window once axe is in it (not Window: axe's own type is global). */
interface AxeWindow {
  axe: {
    run: (
      context: Element,
      options: Record<string, unknown>
    ) => Promise<{ passes: unknown[]; violations: AxeRule[] }>;
  };
}

const contrastOf = (rule: AxeRule): ContrastFailure[] =>
  rule.nodes.flatMap((node) => {
    const data = node.any.find((check) => check.data?.contrastRatio)?.data;
    return data && typeof data.fgColor === "string"
      ? [
          {
            background: String(data.bgColor),
            expected: String(data.expectedContrastRatio),
            foreground: data.fgColor,
            ratio: Number(data.contrastRatio),
          },
        ]
      : [];
  });

const escapeAttr = (value: string) =>
  value.replaceAll("&", "&amp;").replaceAll('"', "&quot;");

const documentFor = (previews: ComponentPreview[]) => {
  const fonts = [
    ...new Set(previews.flatMap((p) => (p.font ? [p.font] : []))),
  ].map((href) => `@import url(${JSON.stringify(href)});`);
  const css = [...fonts, PREVIEW_CSS, ...previews.map((p) => p.source.css)];
  const body = previews
    .map(
      (p) =>
        `<section class="bk-preview" data-component="${escapeAttr(p.id)}"${
          p.previewBackground
            ? ` style="background:${escapeAttr(p.previewBackground)}"`
            : ""
        }>${p.html}</section>`
    )
    .join("\n");
  // axe from its own file. Its `source` text was empty in a production
  // build, so the frame had no axe ("reading 'run'"); and run from that text
  // in dev it refused the frame's own elements.
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Scan</title><script src="${escapeAttr(axeUrl)}"></script><style>${css.join("\n")}</style></head><body>${body}</body></html>`;
};

/** A frame off screen, laid out (axe skips what isn't), holding the page. */
const openFrame = (html: string) =>
  new Promise<HTMLIFrameElement>((resolve) => {
    const frame = document.createElement("iframe");
    frame.setAttribute("aria-hidden", "true");
    frame.tabIndex = -1;
    frame.title = "Accessibility scan";
    Object.assign(frame.style, {
      border: "0",
      height: "900px",
      left: "-12000px",
      pointerEvents: "none",
      position: "fixed",
      top: "0",
      width: "1200px",
    });
    frame.addEventListener("load", () => resolve(frame), { once: true });
    frame.srcdoc = html;
    document.body.append(frame);
  });

/**
 * Scans each component; `onProgress` hears how many are done. The result
 * keeps the components' order.
 */
export const scanComponents = async (
  previews: ComponentPreview[],
  onProgress?: (done: number) => void
): Promise<A11yResult[]> => {
  const frame = await openFrame(documentFor(previews));
  try {
    const win = frame.contentWindow as unknown as Partial<AxeWindow>;
    const doc = frame.contentDocument as Document;
    await doc.fonts.ready;
    if (!win.axe) {
      throw new Error("The accessibility checker could not be loaded.");
    }
    const { axe } = win;
    // axe refuses a second run while one is going: each scan waits on the
    // one before it in the chain.
    return await previews.reduce<Promise<A11yResult[]>>(
      async (prior, preview) => {
        const results = await prior;
        const section = doc.querySelector(
          `[data-component="${CSS.escape(preview.id)}"]`
        );
        if (!section) {
          return results;
        }
        const raw = await axe.run(section, {
          resultTypes: ["violations"],
          rules: Object.fromEntries(
            PAGE_RULES.map((id) => [id, { enabled: false }])
          ),
          runOnly: { type: "tag", values: TAGS },
        });
        results.push({
          id: preview.id,
          name: preview.name,
          passes: raw.passes.length,
          violations: raw.violations.map((rule) => ({
            contrast: contrastOf(rule),
            count: rule.nodes.length,
            help: rule.help,
            helpUrl: rule.helpUrl.replace(QUERY_STRING, ""),
            id: rule.id,
            impact: rule.impact ?? "moderate",
          })),
        });
        onProgress?.(results.length);
        return results;
      },
      Promise.resolve([])
    );
  } finally {
    frame.remove();
  }
};
