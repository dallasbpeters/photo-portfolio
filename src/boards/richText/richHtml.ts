import { blocksOf, isRich, markerOf, type Run } from "../../../config/richText";

/**
 * A text layer's words as HTML, for the HTML5 export: plain text exactly as
 * before (escaped, set pre-wrap), rich text with its marks and list markers.
 */

const ESCAPES: Record<string, string> = {
  "'": "&#39;",
  '"': "&quot;",
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
};
const ESCAPABLE = /[&<>"']/g;
const escapeHtml = (s: string) => s.replace(ESCAPABLE, (c) => ESCAPES[c] ?? c);

const runHtml = (r: Run): string => {
  let out = escapeHtml(r.text);
  if (r.italic) {
    out = `<em>${out}</em>`;
  }
  if (r.bold) {
    out = `<strong>${out}</strong>`;
  }
  return r.href
    ? `<a href="${escapeHtml(r.href)}" style="color:inherit">${out}</a>`
    : out;
};

export const richHtml = (body: string): string => {
  if (!isRich(body)) {
    return escapeHtml(body);
  }
  return blocksOf(body)
    .map((b) => {
      const words = b.runs.map(runHtml).join("") || "&#8203;";
      const marker = markerOf(b);
      return marker
        ? `<div style="display:grid;grid-template-columns:1.1em 1fr"><span>${marker}</span><span>${words}</span></div>`
        : `<div>${words}</div>`;
    })
    .join("");
};
