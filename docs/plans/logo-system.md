# One chosen logo, linked everywhere

Status: in progress. Owner: Dallas. Pairs with `deliverables-own-storage.md`
(the editor overlay places linked logos).

Done (2026-12-26): the choice is a mark on the logo (`chosenFor`), not a
`logoSet` field. Linked copies keep `config.kitLogo = { kitId, ground }` and
follow the choice on save (`api/_lib/followChosenLogo.ts`) and live
(`useKitLogoFollow`). Linked when placed: the Brand panel, Studio layouts made
into frames, brand guide pages, and client-area cards and letterheads
(`linkKitLogos` in `layoutFrame`). A logo layer's bar has Light / Dark /
Unlink, or Link for a plain copy (`LogoLinkControl`). "Link placed logos" in
the kit links older copies. Auto (`kitLogo.auto`): the ground is the colour
behind the layer (`boards/creative/groundBehind.ts`), and every frame-editor
write moves Auto logos to the new ground in the same change, so one undo
puts both back. Not done: Claude's layout tool (`boards/agent/layoutTool.ts`)
has no kit to link to; Auto is re-checked only in the frame editor, not when
a background changes elsewhere.

## The problem

- `doc.logos` is a list of pictures. A logo placed on a canvas, a card, a
  slide or a Studio layout is a copy of one picture's URL. Changing the kit's
  logo changes none of them.
- Light and dark versions are guessed from the name: `ON_DARK =
  /on[ -]?dark|white|reverse|knock/i` in `boards/studio/layouts/brandCopy.ts`.
  `avatarLogo` guesses the main one.
- Client picks (`api/_lib/logoSelection.ts`) record what clients like, but a
  pick never becomes the kit's logo.

## The goal

- The kit has a **chosen logo** with two versions: **for light grounds** and
  **for dark grounds**. The studio picks each from the kit's logos, or from
  the client picks with one click ("Use this logo").
- Every logo placed from the kit is a **link** to the chosen logo, not a copy.
  It shows the light or dark version by the ground behind it, or a version
  the studio fixes on that layer.
- Pick a new logo and every linked instance changes: canvases, deliverables,
  stationery, Studio layouts, the brand guide, PDFs and the Mac sync.

## Data

- Kit doc: `logoSet: { light: string; dark: string }`, the ids (URLs) of two
  entries in `doc.logos`. Cleaned so both must exist in `doc.logos`. Inherited
  by sub-brands like the rest of the doc (`brandKitInherit.ts`).
- Logo layer: `config.logo: { kit: string; version: "auto" | "light" |
  "dark" }` on a `photo` / `reference` item. `imageUrl` stays as the last
  drawn picture, so old readers and exports still work.
- No database migration: both live in JSON already stored (the kit version doc
  and `board_items.config`).

## Resolving a linked logo

One function, `logoFor(layer, kit, ground)`, in `config/logoSet.ts`:
- `version` "light" or "dark" gives that version.
- "auto" checks the colour behind the layer (the frame fill, or the shape
  under it): dark ground gives the dark version, light gives the light one.
- Used by the canvas renderer, `FrameSlide`, `exportPrint`, `guidePages`,
  Studio `layoutTool` (replaces `logoOnDark` and `avatarLogo`), and the
  server's print path.

## Screens

1. Brand kit, Logos: a "Chosen logo" row with two wells, Light ground and Dark
   ground. Each opens a picker of the kit's logos. Client picks show a "Use
   this logo" action.
2. Frame editor and canvas: "Place logo" adds a linked layer (auto). The
   layer's bar offers Auto / Light / Dark, and "Unlink" (turns it back into a
   plain picture).
3. Existing logos: a one-time "Link logos" action per kit finds layers whose
   `imageUrl` is one of the kit's logos and links them. Nothing is linked
   without that step, so no design changes by surprise.

## Order

1. `logoSet` in the doc + cleaning + tests; chosen-logo wells in the kit
   editor; "Use this logo" on client picks.
2. `logoFor` + the linked layer; render paths read it.
3. Place logo and the Auto / Light / Dark control in the editor.
4. Studio layouts and brand guide switch from the name guesses to `logoSet`.
5. "Link logos" for existing designs; Mac sync re-exports what changed (the
   fingerprint already covers it, since the layer's resolved picture changes).

## Checks

- Unit: cleaning, `logoFor` (auto on light and dark fills, fixed versions,
  missing logo falls back to `imageUrl`).
- Browser: choose a new light logo; a card, a slide and a Studio layout all
  show it without opening them.
