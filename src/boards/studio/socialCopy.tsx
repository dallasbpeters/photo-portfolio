import { createContext, useContext } from "react";

/**
 * The words a social mock-up shows: its caption, or its title on YouTube
 * and Pinterest. Given by whoever draws the mock-up (a brand guide post);
 * with none given, each mock-up shows its own placeholder.
 */
export const SocialCopy = createContext<string | null>(null);

/** The post's words, or the placeholder when there are none. */
export const useSocialCopy = (placeholder: string): string =>
  useContext(SocialCopy)?.trim() || placeholder;

/** The words, or the placeholder, as a component inside a mock-up. */
export function CopyText({ placeholder }: { placeholder: string }) {
  return <>{useSocialCopy(placeholder)}</>;
}
