import { useEffect, useSyncExternalStore } from "react";
import {
  type FramerComponent,
  type FramerControl,
  plainControls,
} from "../../../config/framerComponent.js";

/**
 * Where a Framer module's imports come from. Framer components import React
 * and Framer's runtime by name, so the frame maps those names to copies on
 * a CDN; unframer is the community build of Framer's runtime for use outside
 * Framer.
 */
export const FRAMER_IMPORTS = {
  framer: "https://esm.sh/unframer?external=react,react-dom",
  "framer-motion":
    "https://esm.sh/framer-motion@11.18.2?external=react,react-dom",
  react: "https://esm.sh/react@18.3.1",
  "react-dom": "https://esm.sh/react-dom@18.3.1",
  "react-dom/client": "https://esm.sh/react-dom@18.3.1/client",
  "react/jsx-runtime": "https://esm.sh/react@18.3.1/jsx-runtime",
};

export const FRAMER_CONTROLS_MESSAGE = "framer-controls";

const LT = /</g;

/**
 * The page a Framer component is drawn in: its own document, so its
 * runtime, styles and React stay apart from the page around it. Runs in the
 * builder and on published sites alike, and tells its parent which property
 * controls the component has.
 */
export const framerDocument = (component: FramerComponent): string => {
  const data = JSON.stringify({
    props: component.props,
    url: component.url,
  }).replace(LT, "\\u003c");
  const imports = JSON.stringify({ imports: FRAMER_IMPORTS });
  return `<!doctype html><html><head><meta charset="utf-8"><style>html,body,#root{margin:0;width:100%;height:100%;overflow:hidden}#root>*{width:100%!important;height:100%!important}.framer-error{font:13px system-ui;color:#888;display:grid;place-items:center;height:100%;padding:8px;box-sizing:border-box;text-align:center;overflow-wrap:anywhere}</style><script type="importmap">${imports}</script></head><body><div id="root"></div><script type="module">
const data = ${data};
const root = document.getElementById("root");
const pick = (c) => ({ type: c.type, title: c.title, defaultValue: c.defaultValue, options: c.options, optionTitles: c.optionTitles, min: c.min, max: c.max, step: c.step });
try {
  const [{ createElement }, { createRoot }, mod] = await Promise.all([import("react"), import("react-dom/client"), import(data.url)]);
  const Component = mod.default ?? Object.values(mod).find((v) => typeof v === "function");
  const controls = Component.propertyControls ?? {};
  const plain = {};
  for (const [key, c] of Object.entries(controls)) {
    if (c && typeof c.type === "string") plain[key] = pick(c);
  }
  parent.postMessage({ type: "${FRAMER_CONTROLS_MESSAGE}", url: data.url, controls: JSON.parse(JSON.stringify(plain)) }, "*");
  const props = { ...data.props };
  for (const [key, c] of Object.entries(controls)) {
    if (c && c.type === "responsiveimage" && typeof props[key] === "string") props[key] = { src: props[key], alt: "" };
  }
  createRoot(root).render(createElement(Component, { ...props, style: { width: "100%", height: "100%" } }));
} catch (error) {
  const note = document.createElement("div");
  note.className = "framer-error";
  const why = error && error.message ? error.message : String(error);
  note.textContent = "This Framer component didn\\'t load: " + why;
  root.replaceChildren(note);
  console.error(error);
}
</script></body></html>`;
};

/** Controls each loaded component reported, by module URL. */
const controlsByUrl = new Map<string, Record<string, FramerControl>>();
const listeners = new Set<() => void>();

const onMessage = (event: MessageEvent) => {
  const message = event.data as {
    controls?: unknown;
    type?: string;
    url?: unknown;
  } | null;
  if (
    message?.type !== FRAMER_CONTROLS_MESSAGE ||
    typeof message.url !== "string"
  ) {
    return;
  }
  controlsByUrl.set(message.url, plainControls(message.controls));
  for (const listener of listeners) {
    listener();
  }
};

const subscribe = (listener: () => void) => {
  if (listeners.size === 0) {
    window.addEventListener("message", onMessage);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.removeEventListener("message", onMessage);
    }
  };
};

/** A component's property controls, once its frame has loaded it. */
export const useFramerControls = (url: string | undefined) =>
  useSyncExternalStore(
    subscribe,
    () => (url ? controlsByUrl.get(url) : undefined),
    () => undefined
  );

/** A Framer component, drawn in its own frame at the layer's size. */
export function FramerFrame({
  component,
  height,
  width,
}: {
  component: FramerComponent;
  height: number;
  width: number;
}) {
  // Keeps the controls listener alive while any frame is on screen.
  useEffect(() => subscribe(() => undefined), []);
  return (
    <iframe
      className="concept-framer"
      // Its own origin: the component can't reach the page around it.
      sandbox="allow-scripts allow-popups"
      srcDoc={framerDocument(component)}
      style={{ border: 0, display: "block", height, width }}
      title={component.name}
    />
  );
}
