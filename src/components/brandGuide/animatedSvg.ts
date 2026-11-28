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
