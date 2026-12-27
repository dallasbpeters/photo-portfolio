import { Widget } from "./ui";

/**
 * The feedback widget, built to public/modules/feedback/feedback.js
 * (pnpm build:feedback). A website adds it with one tag:
 *
 *   <script src="https://www.dallaspeters.com/modules/feedback/feedback.js"
 *     data-key="fb_…" async></script>
 *
 * The site it talks to is the one the script came from. A page can also
 * start it by hand: window.DPFeedback.init({ key: "fb_…" }).
 */

declare global {
  interface Window {
    DPFeedback?: {
      destroy: () => void;
      init: (options: { base?: string; key: string }) => void;
      open: () => void;
    };
  }
}

const script = document.currentScript as HTMLScriptElement | null;
const scriptBase = (): string => {
  if (script?.dataset.api) {
    return script.dataset.api;
  }
  return script?.src ? new URL(script.src).origin : window.location.origin;
};
const defaultBase = scriptBase();

let widget: Widget | null = null;

const init = (options: { base?: string; key: string }) => {
  widget?.destroy();
  widget = new Widget(options.base ?? defaultBase, options.key);
  void widget.start();
};

if (!window.DPFeedback) {
  window.DPFeedback = {
    destroy: () => {
      widget?.destroy();
      widget = null;
    },
    init,
    open: () => widget?.openPanel(),
  };
  const key = script?.dataset.key;
  if (key) {
    const begin = () => init({ key });
    if (document.body) {
      begin();
    } else {
      document.addEventListener("DOMContentLoaded", begin, { once: true });
    }
  }
}
