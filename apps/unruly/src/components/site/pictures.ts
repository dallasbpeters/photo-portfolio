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
  admin: bySubject("quiet boardroom"),
  brand: bySubject("carpenter workshop wall"),
  brief: bySubject("reading a newspaper on a train"),
  desk: bySubject("writer at a laptop"),
  hero: bySubject("two colleagues shaking hands"),
  integrations: bySubject("whiteboard covered in sticky notes"),
  phonePost: bySubject("phone on a desk showing a social post"),
  podium: bySubject("speaking at a podium"),
  post: bySubject("trade show hall"),
  published: bySubject("control room"),
  redPen: bySubject("editing a printed draft with a red pen"),
  team: bySubject("a team of office staff"),
  voice: bySubject("lecture hall"),
  wire: bySubject("crowded newsroom desk"),
} as const;
