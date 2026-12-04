# Stage Menu, taken apart

The site's Stage header (config/stageHeader.ts), as the app's own code:

- `helpers.js` — defaults, colors, fonts, the spring, finding the page.
- `engine.js` — the motion: the page shrinking and tilting, the sheet stack,
  the Close morph, the hover preview, drag and keys.
- `StageMenu.js` — the parts you see: header bar, logo, Menu button, and the
  layers (sheets, panel, links, footer links, Close). `isStatic` draws the
  bar only (the builder's canvas).
- `controls.js` — every setting, as plain data; the builder's fields.
- `index.js` — one import for the app and for the published page's build
  (vite.stage.config.ts → public/modules/stage-menu/StageMenu.js).

Plain JavaScript as it was written; lint skips src/vendor. It began as the
StageMenu Framer component by Matthias Ölschlegel.
