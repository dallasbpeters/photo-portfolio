# Stage Menu

The site's Stage header (config/stageHeader.ts), hosted here rather than
loaded from Framer. It began as Dallas's Framer component StageMenu
(framerusercontent.com/modules/BFbEAErnOASJLadFt2eB/BPFmIPixrVP6KIo1H0rk),
formatted for editing; this copy is the one the builder, the Sanity preview
and the live site run, and the one to change.

It imports `framer`, `react` and `react-dom` by bare name: the page's import
map (src/components/review/framerRuntime.ts FRAMER_IMPORTS) resolves them.
