import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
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
  framer: "https://esm.sh/unframer@4.2.1?external=react,react-dom",
  "framer-motion":
    "https://esm.sh/framer-motion@12.34.2?external=react,react-dom",
  react: "https://esm.sh/react@19.2.0",
  "react-dom": "https://esm.sh/react-dom@19.2.0?external=react",
  "react-dom/client":
    "https://esm.sh/react-dom@19.2.0/client?external=react,react-dom",
  "react/jsx-dev-runtime":
    "https://esm.sh/react@19.2.0/jsx-dev-runtime?external=react",
  "react/jsx-runtime": "https://esm.sh/react@19.2.0/jsx-runtime?external=react",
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
  return `<!doctype html><html><head><meta charset="utf-8"><style>html,body,#root{margin:0;width:100%;height:100%;overflow:hidden}#root>*{width:100%!important;height:100%!important}.framer-error{font:13px system-ui;color:#888;display:grid;place-items:center;height:100%}</style><script type="importmap">${imports}</script></head><body><div id="root"></div><script type="module">
const data = ${data};
const root = document.getElementById("root");
const pick = (c, depth=0) => {
  if (!c || depth > 12) return undefined;
  const {type,title,defaultValue,options,optionTitles,min,max,step,maxCount} = c;
  return {type,title,defaultValue,options,optionTitles,min,max,step,maxCount,
    control: c.control && pick(c.control,depth+1),
    controls: c.controls && Object.fromEntries(Object.entries(c.controls).map(([k,v])=>[k,pick(v,depth+1)]))};
};
let stage = "Loading React";
const report = (status, details = {}) => parent.postMessage({type:"${FRAMER_CONTROLS_MESSAGE}",url:data.url,status,...details}, "*");
const fail = (error) => {
  const message = stage + ": " + (error?.message || String(error));
  root.textContent = message;
  root.className = "framer-error";
  report("failed", {message});
};
try {
  const [React, {createRoot}] = await Promise.all([import("react"), import("react-dom/client")]);
  stage = "Loading component module";
  const mod = await import(data.url);
  stage = "Reading component exports";
  const Component = mod.default ?? Object.values(mod).find(v => typeof v === "function");
  if (!Component) throw new Error("No React component was exported.");
  const controls = Component.propertyControls ?? {};
  const plain = {};

  for (const [key, c] of Object.entries(controls)) {
    if (c && typeof c.type === "string") {
      plain[key] = pick(c);
      plain[key].defaultValue ??= Component.defaultProps?.[key];
    }
  }
  const slots = new Map();
  function resolve(c, value) {
    if (value == null || !c) return value;
    const type = c.type.toLowerCase();
    if (type === "array" && Array.isArray(value)) return value.map(v => resolve(c.control,v));
    if (type === "object" && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,resolve(c.controls?.[k],v)]));
    if (type === "responsiveimage" && typeof value === "string") return {src:value,alt:""};
    if (type === "eventhandler") return () => {
      if (typeof value === "string" && (value.startsWith("https://") || value.startsWith("http://"))) window.open(value, "_blank","noopener,noreferrer");
    };
    if (type === "componentinstance" && typeof value === "string") {
      let url;
      try { url = new URL(value); } catch { return null; }
      if (url.protocol !== "https:" || !(url.hostname === "framer.com" && url.pathname.startsWith("/m/") || url.hostname === "framerusercontent.com")) return null;
      if (!slots.has(value)) slots.set(value, React.lazy(()=>import(value)));
      return React.createElement(React.Suspense,{fallback:null},React.createElement(slots.get(value)));
    }
    return value;
  }
  function resolveProps(values) {
    const props = {...values};
    for (const [key,c] of Object.entries(controls)) {
      const v = values[key];
      if (v !== undefined) props[key] = resolve(c,v);
      else if (c.defaultValue !== undefined) props[key] = c.defaultValue;
    }
    return props;
  }
  stage = "Rendering component";
  function Mounted() {
    const [values, setValues] = React.useState(data.props);
    React.useEffect(() => {
      const update = (event) => {
        if (event.source === parent && event.data?.type === "framer-props" && event.data.url === data.url) setValues(event.data.props);
      };
      window.addEventListener("message", update);
      report("ready", {controls:JSON.parse(JSON.stringify(plain, (k,v)=>v && typeof v === "object" && v.$$typeof ? undefined : v))});
      return () => window.removeEventListener("message", update);
    }, []);
    const props = resolveProps(values);
    return React.createElement(Component, {...props,style:{width:"100%",height:"100%"}});
  }
  createRoot(root, {onUncaughtError:fail}).render(React.createElement(Mounted));
} catch (error) {
  fail(error);
}
</script></body></html>`;
};

interface FrameStatus {
  controls?: Record<string, FramerControl>;
  error?: string;
}
const statuses = new Map<string, FrameStatus>();
const listeners = new Set<() => void>();
const notify = () => {
  for (const fn of listeners) {
    fn();
  }
};
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
export const useFramerStatus = (key: string | undefined) =>
  useSyncExternalStore(
    subscribe,
    () => (key ? statuses.get(key) : undefined),
    () => undefined
  );

/** A Framer component, drawn in its own frame at the layer's size. */
export function FramerFrame({
  component,
  height,
  layerId,
  width,
}: {
  component: FramerComponent;
  height: number;
  layerId?: string;
  width: number;
}) {
  const key = layerId ?? component.url;
  const [attempt, setAttempt] = useState(0);
  useLayoutEffect(() => {
    const retry = (event: Event) => {
      if ((event as CustomEvent).detail === key) {
        setAttempt((n) => n + 1);
      }
    };
    window.addEventListener("retry-framer-component", retry);
    return () => window.removeEventListener("retry-framer-component", retry);
  }, [key]);
  return (
    <FrameRun
      component={component}
      height={height}
      id={key}
      key={`${attempt}:${component.url}`}
      width={width}
    />
  );
}

function FrameRun({
  id: key,
  component,
  height,
  width,
}: {
  id: string;
  component: FramerComponent;
  height: number;
  width: number;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [doc] = useState(() => framerDocument(component));
  const props = useRef(component.props);
  useLayoutEffect(() => {
    props.current = component.props;
    frame.current?.contentWindow?.postMessage(
      { props: component.props, type: "framer-props", url: component.url },
      "*"
    );
  }, [component.props, component.url]);
  useLayoutEffect(() => {
    const node = frame.current;
    if (!node) {
      return;
    }
    statuses.delete(key);
    notify();
    const reportTimeout = window.setTimeout(() => {
      statuses.set(key, {
        error: "Timed out waiting for the Framer component.",
      });
      notify();
    }, 25_000);
    const onMessage = (event: MessageEvent) => {
      const m = event.data;
      if (
        !node.contentWindow ||
        event.source !== node.contentWindow ||
        m?.type !== FRAMER_CONTROLS_MESSAGE ||
        m.url !== component.url
      ) {
        return;
      }
      if (m.status !== "failed" && m.status !== "ready") {
        return;
      }
      window.clearTimeout(reportTimeout);
      if (m.status === "ready") {
        node.contentWindow.postMessage(
          { props: props.current, type: "framer-props", url: component.url },
          "*"
        );
      }
      statuses.set(
        key,
        m.status === "failed"
          ? { error: String(m.message).slice(0, 400) }
          : { controls: plainControls(m.controls) }
      );
      notify();
    };
    window.addEventListener("message", onMessage);
    return () => {
      window.clearTimeout(reportTimeout);
      window.removeEventListener("message", onMessage);
      statuses.delete(key);
      notify();
    };
  }, [key, component.url]);
  return (
    <iframe
      className="concept-framer"
      // Its own origin: the component can't reach the page around it.
      ref={frame}
      sandbox="allow-scripts allow-popups"
      srcDoc={doc}
      style={{ border: 0, display: "block", height, width }}
      title={component.name}
    />
  );
}
