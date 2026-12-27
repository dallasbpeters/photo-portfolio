# Print orders from the client area

Status: paid checkout built (2026-12-26). Needs the database patches
`db/patches/082_print_orders.sql` and `083_print_checkout.sql`.

## Decision

The studio orders from its own Prodigi account. The client pays Prodigi's
own price, no markup, by card through the studio's Stripe account (Stripe
Checkout). The order goes to Prodigi when Stripe says it is paid.

(The first version, 2026-12-26, had each client paste their own printer API
key. That was too technical for clients and is gone. `printer_accounts` is
no longer used.)

## How it works

1. **Print files.** The Mac kit sync makes each print deliverable's PDF
   (cards, letterheads, flyers, posters, "Print ·" sizes, stationery). It
   writes it to the kit's Deliverables folder, and also uploads it to Blob
   (`print-files/<kit>/…`) and saves it in `print_files`
   (`publishPrintFile`, services/printOrdersApi.ts). The client area shows a
   preview of each one.
2. **Print products (studio only).** In Deliverables → Print, the studio
   names a product ("Business cards"), enters the Prodigi product code, and
   picks a print file for each printed side and the options. The server
   checks the code with Prodigi and that every required side has a file.
   Kept in `print_products`.
3. **Price.** The client picks a product, the copies and the country. The
   server asks Prodigi for the price of each shipping method.
4. **Pay.** The client picks the shipping and presses Pay. The server asks
   Prodigi again, keeps the order (`AwaitingPayment`) and opens a Stripe
   Checkout page at exactly Prodigi's total. Stripe asks for the delivery
   address (only the quoted country) and the card. The page is open 1 hour.
5. **Send.** Stripe's `checkout.session.completed` event
   (api/webhooks/stripe.ts → `settleCheckout`, api/_lib/printCheckout.ts)
   moves the order to `Placing` once, asks Prodigi's price again, and sends
   it to Prodigi with the order id as the idempotency key.
   - If Prodigi now costs more than the client paid, or Prodigi refuses it,
     the order is `OnHold` and the studio is emailed. The studio can press
     "Send anyway" in the order list.
   - An unpaid page that runs out becomes `Expired` and is not listed.
6. **Status.** Open orders are checked with Prodigi when the list loads (5 at
   a time).

## Set up

- `PRODIGI_API_KEY` (Doppler, and on Vercel). `PRODIGI_SANDBOX=true` sends
  orders to Prodigi's sandbox, for a sandbox key.
- `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` (already used by invoices).
- In Stripe → Developers → Webhooks, add these events to the existing
  endpoint: `checkout.session.completed`,
  `checkout.session.async_payment_succeeded`, `checkout.session.expired`.

## Code

- Server: api/_lib/printOrders.ts (actions `portal.print*`, routed from
  api/_lib/clientBrands.ts, so no new Vercel function),
  api/_lib/printCheckout.ts, api/_lib/printCommon.ts, api/_lib/prodigi.ts,
  `createCheckoutSession` in api/_lib/stripe.ts.
- Client: components/client/PrintSection.tsx, services/printOrdersApi.ts.
- Upload type: `print-files/` takes PDFs only (api/upload.ts).

## Not done yet

- Check real Prodigi stationery products with the studio key: which product
  codes, print area names, and whether they take a PDF at our size with
  bleed. The v4 docs list no stationery codes.
- Gelato, or another printer: `service` is kept on products and orders.
- Refunds for a held order the studio cancels: done in Stripe by hand.
- Prodigi's status callback (webhook). The list checks status instead.

## Print from the design screen (the site is the truth)

- The design screen's top bar has a **Print** button when a studio product
  prints one of the design's files (`components/client/PrintSheet.tsx`).
- The sheet shows the card's sides, the lowest price ("From £X": one copy,
  the client's country, the cheapest shipping), **Download PDF** and
  **Print with Prodigi**. Print opens the order form (`OrderPrints`).
- Before either, the design is saved, and each side's print file is made
  again if the design changed since it was made. A file's `design` is a
  fingerprint (`boards/creative/printDesign.ts`); both the client area and
  the Mac sync use it, and both make the PDF with
  `boards/creative/printFile.ts`.
- A client may keep a print file only for a canvas design on a board they
  edit, and only at their kit's `print-files/<kitId>/` Blob folder
  (`saveFile` in `api/_lib/printOrders.ts`).
- The print server takes clients' prints too. Their sheets load only this
  site, Blob storage and font and picture hosts (`mayLoad` in
  `api/_lib/printSheet.ts`); everything else is blocked.
- The Mac kit sync sends only its own changes up. When the file online
  already has the design's fingerprint, the sync downloads it to the
  Deliverables folder and does not print it again.
