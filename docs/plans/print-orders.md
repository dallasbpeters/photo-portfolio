# Print orders from the client area

Status: first version built (2026-12-26). Needs the database patch
`db/patches/082_print_orders.sql` before it works.

## Decision

An add-on for convenience. The client uses their own printer account and
pays the printer. The studio only provides the print files. No studio
account, no markup, no invoices for prints.

## How it works

1. **Print files.** The Mac kit sync makes each print deliverable's PDF
   (cards, letterheads, flyers, posters, "Print ·" sizes, stationery). It
   writes it to the kit's Deliverables folder, as before, and now also
   uploads it to Blob (`print-files/<kit>/…`) and saves it in `print_files`
   (`publishPrintFile`, services/printOrdersApi.ts). A file that fails to
   upload is tried again on the next pass (`printed` in the sync record).
   - Clients never reach the print server: it takes caller HTML, so it
     stays admin only.
2. **Printer account.** In the client area, Deliverables → Print, the client
   pastes their printer API key. The server checks it with the printer, then
   seals it (api/_lib/sealed.ts) in `printer_accounts`. Only the last four
   characters come back. A "Test mode" box marks a sandbox key.
3. **Order.** The client enters the printer's product code. The server
   reads the product (its print areas, such as front and back, and its
   options). The client picks a print file for each area, the options, the
   copies, the address and shipping, gets a price, and places the order.
   - The server sends only the brand's own print files (by id, never a URL
     from the browser), with an idempotency key.
   - Orders are kept in `print_orders`. Open orders are checked with the
     printer when the list loads (5 at a time).
4. **Printers** are in `config/printers.ts`. Prodigi first (v4 API,
   api/_lib/prodigi.ts).

## Code

- Server: api/_lib/printOrders.ts (actions `portal.print*`, routed from
  api/_lib/clientBrands.ts, so no new Vercel function), api/_lib/prodigi.ts.
- Client: components/client/PrintSection.tsx, services/printOrdersApi.ts.
- Upload type: `print-files/` takes PDFs only (api/upload.ts).

## Not done yet

- Check real Prodigi stationery products with a sandbox key: which product
  codes, print area names, and whether they take a PDF at our size with
  bleed. The v4 docs list no stationery codes.
- Prodigi's status callback (webhook). The list checks status instead.
- Gelato, or another printer.
- An old card's print file is made on the next sync pass after this
  change, one time.
