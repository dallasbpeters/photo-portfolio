# Airtable: client content on the canvas and in designs

The studio keeps client content in its own Airtable. One token reads it:
`AIRTABLE_TOKEN` in Doppler, synced to Vercel. It needs the scopes
`data.records:read` and `schema.bases:read`, and access to the bases used.

## How it works

- Each brand kit can point at one Airtable table (`kit_airtable`, patch 084).
  Only the studio picks it, in the frame editor's **Airtable** panel (the top bar's Airtable button):
  base, then table, then **Link table**.
- The section shows the table's rows. Pick a row, then click a field:
  - text comes in as a text layer, a picture as a picture layer;
  - with a text or picture layer selected, the field fills that layer.
- Each layer keeps its cell in `config.airtable`
  (`{ kitId, recordId, fieldId, pictureId? }`, `config/airtable.ts`).
  Each time the rows load (opening the editor, or **Refresh**), linked
  layers take the cell's new value. **Unlink** stops that for one layer.
- Airtable's picture addresses expire after a few hours, so each picture
  is copied to Blob (`airtable/<kitId>/`) once, and remembered by its
  attachment id in `kit_airtable.pictures`.
- Clients see their own brand's table in the client area's design screen
  (the same editor). They cannot change which table it is.

## Rows in Covers

- The prompt on the Covers page has an **Airtable** button. It starts on the
  table the brand is linked to; **Change table** picks another for covers
  only, kept per brand in the browser. The Canvas's link stays as it is.
- A row with a field named Scene fills the whole cover in one press: the
  scene, and the colors from fields named Main Color, Second Color, Accent
  Color and Ground Color. A color is a name from the brand's palette, or a
  hex value. A name the brand lacks is looked for in its parent and the
  brands beside it. Fields named Brand and Idea say what the row is.
- Any other row opens to its cells: text goes in the words, a picture
  becomes a reference.
- The studio's `portal.airtableRecords` and `portal.airtablePicture` take a
  `baseId` and `tableId` for this. A client's may not.
- Code: `boards/studio/covers/AirtablePill.tsx`, `airtableRows.ts`,
  `useCoverTable.ts`; `boards/AirtableTablePick.tsx` picks a table in both
  places.

## Sending images to Airtable

- A brand kit's image library has **Send to Airtable** under its pictures
  (`components/admin/SendToAirtable.tsx`). Pick a base and a table, then
  **Send**. Each image becomes one row. The table is remembered, and a
  second send adds only new images.
- The table needs an Attachment field. The primary field takes the title,
  a URL field the image's address (this is how a second send skips what is
  there), and fields named Description, Colors, Alt text, Width and Height
  take those.
- The token also needs the scope `data.records:write` for this.
- Code: `api/_lib/imagesAirtable.ts` (`images.airtable*` actions).

## The images API

Other sites and apps read a collection's images from
`/api/collections?images=…`, behind `IMAGES_API_KEY` (Doppler, synced to
Vercel), sent in the `x-images-key` header (or `?key=`).

- `?images=collections`: every collection, with its image count.
- `?images=<collectionId>`: that collection's images.
- `?images=kit:<kitId>`: a brand kit's image library.
- Filters: `kind=image|video`, `limit` (1–500, default 100), `offset`.
- Code: `api/_lib/imagesApi.ts`.

## Code

- `api/_lib/airtable.ts`: the Airtable REST calls; fields keyed by id.
- `api/_lib/kitAirtable.ts`: the `portal.airtable*` actions, through
  `/api/collections` (the project is at its function limit).
- `services/airtableApi.ts`: the browser's calls.
- `boards/creative/AirtablePanel.tsx`: the floating panel (drag by its header, size by its corner); `useAirtable.ts` keeps linked layers up to date; `airtablePlace.ts` places a cell.
- Tests: `_tests/api/_lib/kitAirtable.node.test.ts`.

## Later

- Fill many: one design per row (a business card for each person).
- Update linked layers without opening the design (from the server).
