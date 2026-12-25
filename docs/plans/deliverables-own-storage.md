# Deliverables get their own storage

Status: planned 2026-12-25. Owner: Dallas. Not started.

## The problem

A deliverable (business card, letterhead, envelope, slide, flyer) is a frame
on a canvas board. Three places point at it: `doc.deliverables` in the kit
version, `brand_decks` rows, and the board itself. Every "Design", "New card",
"Upload a PDF" and "Move to canvas" button makes a new board and navigates
away to `/admin/boards/<id>?frame=`. Designs end up spread across many boards,
and the deliverables panel never edits anything itself.

## The goal

- A deliverable is one record, owned by its kit.
- The deliverables panel opens the frame editor (`CreativeEditor`) in an
  overlay, and Save writes back to that record. No board is made or opened.
- The client area, previews, the Mac sync and PDF export all read that record.
- A board can still *send* a frame to a kit ("Add to kit"), but that copies it
  in. It does not make the board the store.

## Data

New table `brand_deliverables` (patch 08x):

| column | type | notes |
|---|---|---|
| id | uuid pk | |
| kit_id | uuid → brand_kits, cascade | |
| kind | text | card, letterhead, envelope, slides, deliverable |
| name | text | |
| frame | jsonb | the frame item (size, fill, card side) |
| layers | jsonb | the frame's layers, as `BoardItem[]` |
| paired_id | uuid → brand_deliverables, null | card front/back |
| position | int | order in the panel |
| source_board_id, source_item_id | uuid, null | where it was copied from, for one-time migration only |
| created_at, updated_at | timestamptz | |

`brand_deck_copies.deck_id` gets a sibling `deliverable_id`, so client words
stay attached to the deliverable.

## Migration (one patch, safe to run again)

1. For every `brand_decks` row and every `doc.deliverables` entry, copy the
   frame and its layers (`config.frame` membership, else position) from
   `board_items` into `brand_deliverables`. Skip rows that already have a
   `source_board_id` + `source_item_id` match.
2. Point `brand_deck_copies.deliverable_id` at the new rows.
3. Leave `brand_decks`, `doc.deliverables` and the boards in place, read-only,
   for one release, so a rollback loses nothing.

Before deploy: `pnpm db:info`, a Neon branch snapshot, and a dry run of the
copy on that branch with row counts per kit.

## Code, in order

1. API `api/_lib/brandDeliverables.ts`: list, get, save (frame + layers),
   create, delete, pair. Zod routes in `schemas/`, openapi regenerated.
2. Panel editor: a `DeliverableEditor` overlay that hosts `CreativeEditor`
   with the record's `[frame, ...layers]`, saves on Done, warns on Cancel with
   changes. Components get `rememberComponents` before it opens.
3. Switch the readers: `MadeSection`, `CanvasDesigns` (`DesignTile`,
   `DeckThumb`, `DeckSides`), `DecksSection`, `DeckFill`, `GuideDeliverables`,
   `GuideCards`, `clientBrands.ts` portal routes, `FrameSlide` present mode.
4. Switch the makers: New card / letterhead, Upload a PDF, Move to canvas,
   PowerPoint import and New slide deck create a deliverable record, then open
   the editor. No `boardsApi.create`.
5. Mac sync: export from records (fingerprint = `updated_at`); a dropped PDF
   becomes a new deliverable record, not a canvas board.
6. Canvas: `FrameKitDeliverable` becomes "Add to kit" (copy in).
   `FrameBrandSlides` and `FrameCardSide` move into the editor.
7. After one release with no rollback: drop the old reads, then
   `brand_decks` and `doc.deliverables` in a later patch.

## Checks

- Tests for each API action, the migration copy (fixture boards), the editor
  save round trip, and the sync export and import.
- Browser: open a card from the panel, edit, Done, reopen: same design, no new
  board in Boards.
