# Stage Menu (built file)

`StageMenu.js` here is **built**, not edited: `vite.stage.config.ts` makes it
from the app's own parts in `src/vendor/stageMenu/` on every deploy
(`pnpm build`), and the copy is committed so `pnpm dev` serves it too.
Change `src/vendor/stageMenu/`, then run
`pnpm exec vite build --config vite.stage.config.ts`.

Published pages load it from this address; the builder's canvas imports the
same parts directly. It has no Framer code: React comes from the page's
import map (src/components/review/framerRuntime.ts FRAMER_IMPORTS).

It began as the StageMenu Framer component
(framerusercontent.com/modules/BFbEAErnOASJLadFt2eB/BPFmIPixrVP6KIo1H0rk),
built by Matthias Ölschlegel.
