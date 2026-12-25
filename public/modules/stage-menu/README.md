# Stage Menu (built file)

`StageMenu.js` here is **built**, not edited: the root `build:stage` script makes it
from the app's own parts in `vendor/stageMenu/` on every deploy
(`pnpm build`), and the copy is committed so `pnpm dev` serves it too.
Change `vendor/stageMenu/`, then run
`pnpm build:stage` (esbuild).

Published pages load it from this address; the builder's canvas imports the
same parts directly. It has no Framer code: React comes from the page's
import map (components/review/framerRuntime.ts FRAMER_IMPORTS).

It began as the StageMenu Framer component
(framerusercontent.com/modules/BFbEAErnOASJLadFt2eB/BPFmIPixrVP6KIo1H0rk),
built by Matthias Ölschlegel.
