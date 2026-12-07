"use client";
import { useState } from "react";
import { FOLD } from "@/drafts/checks";

/**
 * The post as it will read in someone's LinkedIn feed: the name, the role,
 * and the words cut off where LinkedIn puts "…see more", so the opening
 * can be judged as readers will first meet it.
 */

const initials = (name: string) =>
  name
    .split(" ")
    .map((w) => w[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

/** Where LinkedIn folds: at the third line break, or about FOLD letters. */
const foldAt = (text: string): number => {
  let breaks = 0;
  for (let i = 0; i < text.length && i < FOLD; i += 1) {
    if (text[i] === "\n") {
      breaks += 1;
      if (breaks === 3) {
        return i;
      }
    }
  }
  return text.length > FOLD ? FOLD : text.length;
};

export function LinkedInPreview({
  name,
  role,
  text,
}: {
  name: string;
  role: string;
  text: string;
}) {
  const [open, setOpen] = useState(false);
  const fold = foldAt(text);
  const folded = !open && fold < text.length;
  const visible = folded ? text.slice(0, fold).trimEnd() : text;
  return (
    <section aria-label="LinkedIn preview" className="li">
      <p className="li__label">How it reads on LinkedIn</p>
      <div className="li__post">
        <header className="li__head">
          <span aria-hidden className="li__avatar">
            {initials(name)}
          </span>
          <span>
            <strong className="li__name">{name}</strong>
            <span className="li__role">{role}</span>
            <span className="li__time">Now · Anyone</span>
          </span>
        </header>
        <p className="li__text">
          {visible}
          {folded ? (
            <>
              {"… "}
              <button
                className="li__more"
                onClick={() => setOpen(true)}
                type="button"
              >
                see more
              </button>
            </>
          ) : null}
        </p>
      </div>
    </section>
  );
}
