import { type RefObject, useEffect, useState } from "react";

/**
 * Whether a logo is an SVG that moves.
 *
 * The guide shows logos as pictures, and a picture never runs the script
 * inside it. An animated mark whose script waits until it is in view (the
 * viaskai reveal) then played once on load, out of sight, and the guide only
 * ever showed its last frame. Such a logo is shown as an <object> instead,
 * where its script runs; every other logo stays a picture.
 *
 * Read from the file rather than from a flag on the kit, so a motion logo
 * works as soon as it is uploaded. One fetch per address, shared.
 */

const SVG_FILE = /\.svg(?:[?#]|$)/i;
const MOTION = /@keyframes|<animate|<script/i;

const known = new Map<string, Promise<boolean>>();

const moves = (url: string): Promise<boolean> => {
  let answer = known.get(url);
  if (!answer) {
    answer = fetch(url)
      .then((res) => (res.ok ? res.text() : ""))
      .then((text) => MOTION.test(text))
      .catch(() => false);
    known.set(url, answer);
  }
  return answer;
};

const copies = new Map<string, Promise<string>>();

/**
 * A moving logo's own copy, served from this page (a blob: address).
 *
 * The logos live in blob storage, which sends a Content-Security-Policy
 * that lets a file load no pictures but its own (img-src 'self'). The
 * animated logo carries its clouds as embedded pictures, so opened straight
 * from storage its clouds were blocked. A copy made here has no such rule.
 */
const localCopy = (url: string): Promise<string> => {
  let copy = copies.get(url);
  if (!copy) {
    copy = fetch(url)
      .then((res) => (res.ok ? res.text() : Promise.reject(new Error("gone"))))
      .then((text) =>
        URL.createObjectURL(new Blob([text], { type: "image/svg+xml" }))
      );
    copies.set(url, copy);
    copy.catch(() => copies.delete(url));
  }
  return copy;
};

/** A moving logo's address to show: its local copy once made, else its own. */
export const useLocalSvg = (url: string, on: boolean): string | null => {
  const [local, setLocal] = useState<string | null>(null);
  useEffect(() => {
    if (!on) {
      return;
    }
    let live = true;
    localCopy(url)
      .then((copy) => live && setLocal(copy))
      .catch(() => live && setLocal(url));
    return () => {
      live = false;
    };
  }, [url, on]);
  return local;
};

export const useAnimatedSvg = (url: string): boolean => {
  const [animated, setAnimated] = useState(false);
  useEffect(() => {
    if (!SVG_FILE.test(url)) {
      setAnimated(false);
      return;
    }
    let live = true;
    moves(url).then((yes) => {
      if (live) {
        setAnimated(yes);
      }
    });
    return () => {
      live = false;
    };
  }, [url]);
  return animated;
};

/** How much of the logo must be on screen before it plays. */
const HALF = 0.5;

/**
 * Whether an element has been half on screen at least once.
 *
 * The page decides when an animated logo starts, not the logo. The logo's own
 * script waits for the view, but Safari tells a logo from another site that
 * it is always in view, so in Safari it played at once, out of sight. Here
 * the page itself watches, which works in every browser.
 */
export const useSeenOnce = (ref: RefObject<Element | null>): boolean => {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (seen || !el) {
      return;
    }
    if (typeof IntersectionObserver !== "function") {
      setSeen(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true);
          observer.disconnect();
        }
      },
      { threshold: HALF }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, seen]);
  return seen;
};
