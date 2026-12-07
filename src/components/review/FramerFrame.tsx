import {
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  type FramerComponent,
  type FramerControl,
  framerScope,
  isStageMenu,
  plainControls,
} from "../../../config/framerComponent.js";
import {
  FRAMER_CONTROLS_MESSAGE,
  FRAMER_IMPORTS,
  FRAMER_MOUNT,
} from "./framerRuntime";
import { SiteMarkupContext } from "./siteStates";
import { type StageCards, stageCardMarkup } from "./stageCardMarkup";

const LT = /</g;

/**
 * The page a Framer component is drawn in: its own document, so its
 * runtime, styles and React stay apart from the page around it. Runs in the
 * builder and on published sites alike, and tells its parent which property
 * controls the component has. Boxes count their padding inside their size,
 * as on every Framer site: without it a card with padding drew wider than
 * its layer and lost its right and bottom corners.
 */
export const framerDocument = (
  component: FramerComponent,
  cards?: StageCards
): string => {
  const menu = isStageMenu(component.url);
  const data = JSON.stringify({
    cards: cards ?? stageCardMarkup(component),
    props: component.props,
    stageMenu: menu,
    url: component.url,
  }).replace(LT, "\\u003c");
  const imports = JSON.stringify({ imports: FRAMER_IMPORTS });
  return `<!doctype html><html><head><meta charset="utf-8"><style>*,*::before,*::after{box-sizing:border-box}html,body,#root{margin:0;width:100%;height:100%;overflow:hidden}#root>*{width:100%!important;height:${menu ? "auto" : "100%"}!important}.framer-error{font:13px system-ui;color:#888;display:grid;place-items:center;height:100%}</style><script type="importmap">${imports}</script></head><body><div id="root"></div><script type="module">
const data = ${data};
const root = document.getElementById("root");
${FRAMER_MOUNT}
await mountFramer(root, data, true, () => true);
</script></body></html>`;
};

interface FrameStatus {
  controls?: Record<string, FramerControl>;
  error?: string;
}
const statuses = new Map<string, FrameStatus>();
/**
 * Every layer's controls as last reported, kept after its frame closes, so
 * the Sanity sync (useSanityPageSync.ts) still knows each prop's type.
 */
const knownControls = new Map<string, Record<string, FramerControl>>();
let version = 0;
const listeners = new Set<() => void>();
const notify = () => {
  version += 1;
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
/** A layer's controls, from its frame now or when it last reported. */
export const framerControlsOf = (key: string) =>
  statuses.get(key)?.controls ?? knownControls.get(key);

/** Changes whenever any frame reports, for code that reads controls. */
export const useFramerReports = () =>
  useSyncExternalStore(
    subscribe,
    () => version,
    () => 0
  );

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
  const publishing = useContext(SiteMarkupContext);
  const cards = useMemo(() => stageCardMarkup(component), [component]);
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
  if (publishing && framerScope(component) === "page") {
    return (
      <div
        className="framer-page-mount"
        data-framer-module={JSON.stringify({
          ...(isStageMenu(component.url) ? { stageMenu: true } : {}),
          cards,
          props: component.props,
          url: component.url,
        })}
      />
    );
  }
  return (
    <FrameRun
      cards={cards}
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
  cards,
  component,
  height,
  width,
}: {
  id: string;
  cards?: StageCards;
  component: FramerComponent;
  height: number;
  width: number;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [doc] = useState(() => framerDocument(component, cards));
  const message = useRef({ cards, props: component.props });
  useLayoutEffect(() => {
    message.current = { cards, props: component.props };
    frame.current?.contentWindow?.postMessage(
      { ...message.current, type: "framer-props", url: component.url },
      "*"
    );
  }, [component.props, component.url, cards]);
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
          { ...message.current, type: "framer-props", url: component.url },
          "*"
        );
      }
      const controls = m.status === "failed" ? null : plainControls(m.controls);
      if (controls) {
        knownControls.set(key, controls);
      }
      statuses.set(
        key,
        controls ? { controls } : { error: String(m.message).slice(0, 400) }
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
