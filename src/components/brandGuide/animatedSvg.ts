import { useEffect, useState } from "react";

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
