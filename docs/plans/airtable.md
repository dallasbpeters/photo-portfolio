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
