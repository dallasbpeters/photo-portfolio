# Print orders from the client area

Status: plan, not started (2026-12-26).

## Goal

A client sends a deliverable (business card, letterhead, flyer, poster) to
an online printer from the client area. They either connect their own
printer account, or pick a printer the studio has connected.

## What exists

- Print-ready PDFs: `exportPrintPdf` (boards/creative/exportPrint.ts) on the
  print server (`api/boards/print-pdf.ts`). Vector, with trim, bleed and
  crop marks. Admin only: it runs a browser over HTML the caller wrote.
- The Mac kit sync writes those PDFs to the kit's Deliverables folder.
- Sealed secrets: `api/_lib/sealed.ts` (AES-256-GCM), used for browser
  node logins. Fit for a client's printer API key.

## Design

1. **Print file per deliverable.** The PDF the order sends is made by the
   studio side (the sync, or an admin "Make print file" action) and stored
   in Blob as the deliverable's print file, with its size and a fingerprint
   of the design. Clients never reach the print server. A client sees
   "Print file out of date" when the design changed since it was made.
   - Why: the print server takes caller HTML; opening it to clients is a
     server-side request risk.
2. **Printers** (`config/printers.ts`): one entry per service, with its
   products mapped from our sizes (UK card 85×55, A4, A5, A6, DL, US card,
   Letter, posters) to the service's product codes (SKUs).
   - Prodigi first: v4 API, sandbox, one request creates and submits an
     order, assets go by public URL.
   - Gelato second.
3. **Accounts** (`printer_accounts` table): per client brand, the service,
   who pays ("own" = the client's API key, sealed; "studio" = the studio's
   key from Doppler), and the shipping address.
4. **Order flow** in the client area, on a deliverable tile:
   Print → pick printer (connected ones) → product and paper → amount →
   address → price quote from the service → Place order.
   - Orders saved (`print_orders`): service, order id, status, cost.
   - Status from the service's webhook, or a check when the page opens.
5. **Studio account orders** are billed to the client: each one adds a
   line to a draft invoice (the invoices feature already exists).

## Open questions (the user decides)

- Studio account orders: invoice at cost, or with a markup?
- Does the client approve the proof, or the studio, before an order goes?
- Which Prodigi products to offer first. Check the SKUs and their asset
  rules (PDF or image, sizes, bleed) with `GET /v4.0/products/{sku}` in the
  sandbox, with the studio's API key.

## Steps

1. Print file per deliverable (Blob, fingerprint, "out of date").
2. `config/printers.ts` with Prodigi products; sandbox check of each SKU.
3. Accounts: table, sealed keys, connect screen in the client area.
4. Quote and order, sandbox first; order list with status.
5. Studio-account billing to draft invoices.
6. Gelato.
