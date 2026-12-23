const PREFIX = "rich-comment:v1:";
const MAX_TEXT_LENGTH = 4000;
const MAX_DOCUMENT_LENGTH = 24_000;
const MAX_NODES = 250;
const MAX_IMAGES = 10;
const MAX_DEPTH = 12;

interface RichCommentMark {
  attrs?: { href?: string };
  type: string;
}

export interface RichCommentNode {
  attrs?: { alt?: string; href?: string; src?: string };
  content?: RichCommentNode[];
  marks?: RichCommentMark[];
  text?: string;
  type: string;
}

interface WalkState {
  images: number;
  nodes: number;
  text: number;
}

const safeUrl = (value: unknown, image = false): string | null => {
  if (typeof value !== "string") {
    return null;
  }
  const url = value.trim();
  if (!url || url.length > 2048) {
    return null;
  }
  if (url.startsWith("/") && !url.startsWith("//")) {
    return url;
  }
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return url;
    }
    if (!image && parsed.protocol === "mailto:") {
      return url;
    }
  } catch {
    return null;
  }
  return null;
};

const recordOf = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

const cleanMark = (value: unknown): RichCommentMark | null => {
  const mark = recordOf(value);
  if (!mark || typeof mark.type !== "string") {
    return null;
  }
  if (["bold", "italic", "strike", "code"].includes(mark.type)) {
    return { type: mark.type };
  }
  if (mark.type === "link") {
    const attrs = recordOf(mark.attrs);
    const href = safeUrl(attrs?.href);
    return href ? { attrs: { href }, type: "link" } : null;
  }
  return null;
};

const cleanTextNode = (
  node: Record<string, unknown>,
  state: WalkState
): RichCommentNode | null => {
  if (typeof node.text !== "string") {
    return null;
  }
  const remaining = MAX_TEXT_LENGTH - state.text;
  const text = node.text.slice(0, Math.max(0, remaining));
  state.text += text.length;
  return text
    ? {
        marks: Array.isArray(node.marks)
          ? node.marks.map(cleanMark).filter((mark) => mark !== null)
          : [],
        text,
        type: "text",
      }
    : null;
};

const cleanImageNode = (
  node: Record<string, unknown>,
  state: WalkState
): RichCommentNode | null => {
  const attrs = recordOf(node.attrs);
  const src = safeUrl(attrs?.src, true);
  if (!src || state.images >= MAX_IMAGES) {
    return null;
  }
  state.images += 1;
  const alt = typeof attrs?.alt === "string" ? attrs.alt.slice(0, 250) : "";
  return { attrs: { alt, src }, type: "image" };
};

const cleanNode = (
  value: unknown,
  state: WalkState,
  depth: number
): RichCommentNode | null => {
  const node = recordOf(value);
  if (!node || typeof node.type !== "string") {
    return null;
  }
  state.nodes += 1;
  if (state.nodes > MAX_NODES || depth > MAX_DEPTH) {
    return null;
  }
  if (node.type === "text") {
    return cleanTextNode(node, state);
  }
  if (node.type === "image") {
    return cleanImageNode(node, state);
  }
  if (["hardBreak", "horizontalRule"].includes(node.type)) {
    return { type: node.type };
  }
  if (
    ![
      "doc",
      "paragraph",
      "heading",
      "blockquote",
      "bulletList",
      "orderedList",
      "listItem",
    ].includes(node.type)
  ) {
    return null;
  }
  return {
    content: Array.isArray(node.content)
      ? node.content
          .map((child) => cleanNode(child, state, depth + 1))
          .filter((child) => child !== null)
      : [],
    type: node.type,
  };
};

export const richCommentDocument = (body: string): RichCommentNode | null => {
  if (!body.startsWith(PREFIX) || body.length > MAX_DOCUMENT_LENGTH) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(body.slice(PREFIX.length));
    const root = recordOf(parsed);
    if (root?.type !== "doc") {
      return null;
    }
    return cleanNode(root, { images: 0, nodes: 0, text: 0 }, 0);
  } catch {
    return null;
  }
};

/** Tiptap JSON travels as a marked string so legacy comments remain plain text. */
export const encodeRichComment = (document: unknown): string =>
  `${PREFIX}${JSON.stringify(document)}`;

/** Accepts editor JSON or legacy plain text and enforces safe, bounded content. */
export const normalizeCommentBody = (value: unknown): string => {
  if (typeof value !== "string") {
    return "";
  }
  const body = value.trim();
  if (!body.startsWith(PREFIX)) {
    return body.slice(0, MAX_TEXT_LENGTH);
  }
  const document = richCommentDocument(body);
  if (!document) {
    return "";
  }
  if (!commentBodyText(encodeRichComment(document)).trim()) {
    return "";
  }
  const normalized = encodeRichComment(document);
  return normalized.length <= MAX_DOCUMENT_LENGTH ? normalized : "";
};

export const escapeCommentHtml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const htmlMark = (html: string, mark: RichCommentMark): string => {
  const tags: Record<string, string> = {
    bold: "strong",
    code: "code",
    italic: "em",
    strike: "s",
  };
  const tag = tags[mark.type];
  if (tag) {
    return `<${tag}>${html}</${tag}>`;
  }
  if (mark.type === "link" && mark.attrs?.href) {
    const href = escapeCommentHtml(mark.attrs.href);
    return `<a href="${href}" target="_blank" rel="noopener noreferrer">${html}</a>`;
  }
  return html;
};

const htmlOf = (node: RichCommentNode): string => {
  if (node.type === "text") {
    return (node.marks ?? []).reduce(
      (html, mark) => htmlMark(html, mark),
      escapeCommentHtml(node.text ?? "")
    );
  }
  if (node.type === "image" && node.attrs?.src) {
    return `<img src="${escapeCommentHtml(node.attrs.src)}" alt="${escapeCommentHtml(node.attrs.alt ?? "")}" style="display:block;max-width:100%;height:auto;margin:8px 0">`;
  }
  if (node.type === "hardBreak") {
    return "<br>";
  }
  if (node.type === "horizontalRule") {
    return "<hr>";
  }
  const content = (node.content ?? []).map(htmlOf).join("");
  const tag: Record<string, string> = {
    blockquote: "blockquote",
    bulletList: "ul",
    doc: "div",
    heading: "h3",
    listItem: "li",
    orderedList: "ol",
    paragraph: "p",
  };
  const name = tag[node.type];
  return name ? `<${name}>${content}</${name}>` : content;
};

/** Safe HTML for email templates; plain comments stay escaped text. */
export const commentBodyHtml = (body: string): string => {
  const document = richCommentDocument(body);
  if (document) {
    return htmlOf(document);
  }
  return escapeCommentHtml(body).replace(/\n/g, "<br>");
};

const textOf = (node: RichCommentNode): string => {
  if (node.type === "text") {
    return node.text ?? "";
  }
  if (node.type === "image") {
    return node.attrs?.alt ?? "[image]";
  }
  const separator = node.type === "paragraph" ? "\n" : "";
  return (node.content ?? []).map(textOf).join(separator);
};

export const commentBodyText = (body: string): string => {
  const document = richCommentDocument(body);
  if (!document) {
    return body;
  }
  return textOf(document).trim();
};
