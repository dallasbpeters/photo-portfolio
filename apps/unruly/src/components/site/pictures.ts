import pictures from "@/stories/images.json";

/**
 * Pictures for the marketing pages, from the 45 made with the UnrulyAuthors
 * model trained on the brand: picked by the subject they show.
 */
const bySubject = (words: string) =>
  pictures.find((p) => p.subject.includes(words))?.url ??
  pictures[0]?.url ??
  "";

export const SITE_PICTURES = {
  admin: bySubject("empty boardroom"),
  brand: bySubject("workshop wall"),
  desk: bySubject("writer at a laptop"),
  hero: bySubject("humanoid robot and a worker shaking hands"),
  post: bySubject("trade show booth"),
  published: bySubject("control room wall"),
  voice: bySubject("lecture hall"),
  wire: bySubject("crowded newsroom desk"),
} as const;
