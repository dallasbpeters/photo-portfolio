# Board Capture (Chrome extension)

Screenshots the page you're on and puts it on your open board as a Browser
node, ready for markup and numbered notes.

## Install

1. Chrome → `chrome://extensions` → turn on **Developer mode**.
2. **Load unpacked** → choose this folder (`chrome-extension/board-capture`).
3. Reload any board tab that was already open, once.

## Use

1. Open the board in a Chrome tab (dallaspeters.com/admin → the board).
2. Go to the page you want, signed in as you need to be.
3. Click the extension → **Whole page** (or **What's on screen**).
   Shortcut: Alt+Shift+S captures the whole page to the first open board.

The picture lands near the middle of what the board is showing.

## How it works

- **Whole page** scrolls the page a screen at a time and joins the pictures
  (up to 12,000 px), so you'll see it scroll for a few seconds. A fixed
  header appears once at the top. A page that scrolls inside a panel, not the
  window, captures as far as the window scrolls.
- The picture is handed to the board tab, which uploads it signed in as it
  already is. The extension never sees or stores a login, and talks only to
  the board's own site.
- The board must be open in Chrome. The desktop app can't hear a Chrome
  extension; it has its own live Browser node instead.

## Copy to the page builder

Copy any part of any web page into a page, as Paper's extension does.

1. On the page, click the extension → **Copy an element** (or Alt+Shift+C).
2. Point at what you want. ↑ picks the parent, ↓ goes back in. Click (or
   Enter) to copy it. Esc stops.
3. In the page builder, press ⌘V. It lands as the page's own layers: groups
   for rows, columns and grids, text, buttons, links and images.

- The copy keeps each box's computed styles, written inline, so it looks
  the same in the builder. Scripts, frames and class names are left out.
- HTML from anywhere else pastes too: copied from a browser, a section
  library's Copy HTML (BYQ and the like), or HTML with a `<style>` pasted
  as text.
- A whole section (a `<section>`, or a band as wide as the page) lands as a
  new page section at the end of the page: its background on the section,
  its content in the section's slot. Its content column narrows and its
  grids stack on a phone. A card or a button lands as layers.
- **BYQ:** two ways. In BYQ, Copy → **Copy HTML**, then ⌘V in the page
  builder. Or use **Copy an element** on BYQ's own page: the picker works
  inside the frames BYQ draws its sections in. A copy from a frame goes on
  the clipboard as HTML text, which the builder pastes the same way.
- A wrapper that draws nothing is taken out, so deep sections keep their
  boxes. What still nests past four groups is set in the group above.
- Icons drawn as SVG aren't brought in yet. A section's background picture
  is; a picture behind a smaller box isn't.

## Save images to a collection

Right-click any image on any site → **Save image to collection** → pick one.
The collection you used last comes first in the menu; the popup also has a
picker for it, and **Refresh collections** after making a new one.

- A dallaspeters.com tab must be open and signed in (any page). The site
  copies the picture into its own store, so it survives the original being
  removed, and describes it for search by color and mood.
- The toolbar icon shows ✓ when it's saved and ! when it isn't.
- After updating the extension (1.4.0 adds this), reload it in
  `chrome://extensions` and reload your dallaspeters.com tabs once.
