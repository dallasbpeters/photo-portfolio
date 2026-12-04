/**
 * The places on a brand guide that hold a picture from a canvas.
 *
 * Each section of the guide has its own slots: a cover under the brand's
 * name, a photo beside the story, the logo or the type or the colours at
 * work, four examples of the photography, the stationery, and up to twelve
 * pieces of the brand in use. On a board, a frame or a picture is put into a slot from its toolbar
 * (FrameGuideSlot), and the guide shows it live from that board, so changing
 * the frame changes the guide. One item per slot: putting a second one in replaces the first.
 */

export const GUIDE_SLOTS = [
  { id: "cover", label: "Cover", section: "Foundations" },
  { id: "story", label: "Story", section: "Foundations" },
  { id: "logo-ground-1", label: "On ground 1", section: "Logo" },
  { id: "logo-ground-2", label: "On ground 2", section: "Logo" },
  { id: "logo-ground-3", label: "On ground 3", section: "Logo" },
  { id: "logo-ground-4", label: "On ground 4", section: "Logo" },
  { id: "logo-in-use", label: "Logo in use", section: "Logo" },
  { id: "type-in-use", label: "Type in use", section: "Typography" },
  { id: "color-in-use", label: "Color in use", section: "Color" },
  { id: "imagery-1", label: "Photo 1", section: "Imagery" },
  { id: "imagery-2", label: "Photo 2", section: "Imagery" },
  { id: "imagery-3", label: "Photo 3", section: "Imagery" },
  { id: "imagery-4", label: "Photo 4", section: "Imagery" },
  { id: "card-front", label: "Business card, front", section: "Stationery" },
  { id: "card-back", label: "Business card, back", section: "Stationery" },
  { id: "letterhead", label: "Letterhead", section: "Stationery" },
  { id: "envelope", label: "Envelope", section: "Stationery" },
  {
    id: "email-signature",
    label: "Email signature",
    section: "Email signature",
  },
  { id: "in-use-1", label: "In use 1", section: "In use" },
  { id: "in-use-2", label: "In use 2", section: "In use" },
  { id: "in-use-3", label: "In use 3", section: "In use" },
  { id: "in-use-4", label: "In use 4", section: "In use" },
  { id: "in-use-5", label: "In use 5", section: "In use" },
  { id: "in-use-6", label: "In use 6", section: "In use" },
  { id: "in-use-7", label: "In use 7", section: "In use" },
  { id: "in-use-8", label: "In use 8", section: "In use" },
  { id: "in-use-9", label: "In use 9", section: "In use" },
  { id: "in-use-10", label: "In use 10", section: "In use" },
  { id: "in-use-11", label: "In use 11", section: "In use" },
  { id: "in-use-12", label: "In use 12", section: "In use" },
  // A website page: the guide shows the site live in a frame (GuideWebsite).
  { id: "website", label: "Website", section: "Website" },
] as const;

export type GuideSlotId = (typeof GUIDE_SLOTS)[number]["id"];

export interface GuideSlot {
  boardId: string;
  /** A line under the picture. Absent until typed: the item's name shows. */
  caption?: string;
  /** A frame, or an item that holds a picture, on that board. */
  itemId: string;
  slot: GuideSlotId;
}

const ID = /^[\w-]{1,100}$/;
const MAX_CAPTION = 200;
const SLOT_IDS = new Set<string>(GUIDE_SLOTS.map((s) => s.id));

export const slotLabel = (id: GuideSlotId): string => {
  const slot = GUIDE_SLOTS.find((s) => s.id === id);
  return slot ? `${slot.section} · ${slot.label}` : id;
};

/** Well-formed slots only, one per slot id; the last one stated wins. */
export function cleanGuideSlots(value: unknown): GuideSlot[] {
  const slots = new Map<string, GuideSlot>();
  for (const item of Array.isArray(value) ? value : []) {
    if (!item || typeof item !== "object") {
      continue;
    }
    const { boardId, caption, itemId, slot } = item as Record<string, unknown>;
    if (
      typeof boardId !== "string" ||
      !ID.test(boardId) ||
      typeof itemId !== "string" ||
      !ID.test(itemId) ||
      typeof slot !== "string" ||
      !SLOT_IDS.has(slot)
    ) {
      continue;
    }
    const words =
      typeof caption === "string" ? caption.trim().slice(0, MAX_CAPTION) : "";
    slots.set(slot, {
      boardId,
      itemId,
      slot: slot as GuideSlotId,
      ...(words ? { caption: words } : {}),
    });
  }
  return [...slots.values()];
}
