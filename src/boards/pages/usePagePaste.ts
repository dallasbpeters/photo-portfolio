import type { ClipboardEvent, KeyboardEvent } from "react";
import { useRef } from "react";
import { toast } from "sonner";
import { clipboardHtml, htmlToLayers, LAYERS_MARK } from "./htmlImport";
import { typing } from "./pageShortcuts";
import type { usePageCanvas } from "./usePageCanvas";

/**
 * Copy and paste in the page builder, through the system clipboard.
 *
 * ⌘C and ⌘X mark the clipboard as the builder's own layers. ⌘V pastes
 * those, or, when the clipboard holds HTML from anywhere else (the Board
 * Capture extension's Copy element, a web page, HTML and CSS as code), makes
 * it into layers (htmlImport.ts). When no paste event comes (a key sent by
 * a script), ⌘V still pastes the builder's own layers.
 */
export const usePagePaste = (editor: ReturnType<typeof usePageCanvas>) => {
  const waiting = useRef<number>(0);
  const stopWaiting = () => {
    window.clearTimeout(waiting.current);
    waiting.current = 0;
  };
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const command = event.metaKey || event.ctrlKey;
    if (
      command &&
      event.key.toLowerCase() === "v" &&
      !typing(event.target) &&
      !editor.playing
    ) {
      stopWaiting();
      waiting.current = window.setTimeout(() => {
        waiting.current = 0;
        editor.paste();
      }, 0);
    }
  };
  const mark = (event: ClipboardEvent<HTMLElement>) => {
    event.preventDefault();
    event.clipboardData.setData("text/plain", LAYERS_MARK);
  };
  const onCopy = (event: ClipboardEvent<HTMLElement>) => {
    if (!typing(event.target) && editor.selection.length) {
      mark(event);
    }
  };
  // The cut layers may already be gone from the selection by now.
  const onCut = (event: ClipboardEvent<HTMLElement>) => {
    if (!typing(event.target)) {
      mark(event);
    }
  };
  const onPaste = (event: ClipboardEvent<HTMLElement>) => {
    if (typing(event.target) || editor.playing) {
      return;
    }
    stopWaiting();
    event.preventDefault();
    const html = clipboardHtml(event.clipboardData);
    if (!html) {
      editor.paste();
      return;
    }
    htmlToLayers(html, editor.layout.width)
      .then((clip) => {
        if (clip) {
          editor.paste(clip);
          toast.success("Pasted the HTML as layers");
        } else {
          toast.error("Nothing in that HTML could be made into layers.");
        }
      })
      .catch(() => toast.error("Couldn't read that HTML."));
  };
  return { onCopy, onCut, onKeyDown, onPaste };
};
