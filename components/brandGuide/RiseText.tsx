import { type ReactNode, useEffect, useState } from "react";
import "./RiseText.css";

/**
 * How the guide's words arrive, as a brand hub does it (Perplexity's): a
 * title's letters rise into place one after another from behind each
 * word's edge, and a paragraph fades up a little. Each plays once, when it
 * first comes into view. With reduced motion asked for, the words are
 * simply there.
 */

/** True once the element has come into view; it stays true after. */
export const useInView = <T extends Element>() => {
  // A callback ref held in state: the effect runs again once the element
  // is attached, rather than reading a ref object that may still be empty.
  const [el, ref] = useState<T | null>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (el === null || seen) {
      return;
    }
    if (typeof IntersectionObserver === "undefined") {
      setSeen(true);
      return;
    }
    const watch = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true);
          watch.disconnect();
        }
      },
      // A little before it is fully in: the motion is done as it is read.
      { rootMargin: "0px 0px -10% 0px" }
    );
    watch.observe(el);
    return () => watch.disconnect();
  }, [el, seen]);
  return { ref, seen };
};

/** A title whose letters rise in. Screen readers hear the whole words. */
export function RiseTitle({
  as: Tag = "h2",
  className,
  id,
  text,
}: {
  as?: "h1" | "h2" | "h3";
  className?: string;
  id?: string;
  text: string;
}) {
  const { ref, seen } = useInView<HTMLHeadingElement>();
  let at = 0;
  return (
    <Tag
      aria-label={text}
      className={`rise-title${className ? ` ${className}` : ""}`}
      data-in={seen || undefined}
      id={id}
      ref={ref}
    >
      <span aria-hidden="true">
        {text.split(" ").map((word, w) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: words repeat, and the order is the identity
          <span key={w}>
            {w > 0 ? " " : null}
            <span className="rise-title__word">
              {[...word].map((letter, l) => {
                at += 1;
                return (
                  <span
                    className="rise-title__letter"
                    // biome-ignore lint/suspicious/noArrayIndexKey: letters repeat
                    key={l}
                    style={{ "--i": at } as React.CSSProperties}
                  >
                    {letter}
                  </span>
                );
              })}
            </span>
          </span>
        ))}
      </span>
    </Tag>
  );
}

/** A block that fades up into place once, when it comes into view. */
export function Rise({
  as: Tag = "p",
  children,
  className,
}: {
  as?: "div" | "p";
  children: ReactNode;
  className?: string;
}) {
  const { ref, seen } = useInView<HTMLParagraphElement>();
  return (
    <Tag
      className={`rise${className ? ` ${className}` : ""}`}
      data-in={seen || undefined}
      ref={ref}
    >
      {children}
    </Tag>
  );
}
