# Simplify the platform

Status: proposed 2026-12-25. Owner: Dallas.
Goal: a digital asset creation and management tool for designers and their
clients. One brand, its assets, its designs, and the files that go out.

Folds in `deliverables-own-storage.md` and `logo-system.md`.

## What we measured

| Area | Today | Why it hurts |
|---|---|---|
| Text sizes | 114 distinct `font-size` values; three overlapping scales (`--text-*`, `--text-micro-*`, `--text-*-ui`); `--text-sm` (0.88rem) is bigger than `--text-base` (0.85rem) | Text size is "all over the map" |
| Control heights | Button `default` 36px, `sm` 44px, `xs` 40px; Select/Input `default` 32px, `sm` 28px; about 15 heights in CSS | A small button beside a small select is 44 vs 28 |
| Icons | 10 files imported whole Hugeicons sets (`@hugeicons-pro/core-stroke-sharp` etc.) | Chunks of 7.9 MB and 4.6 MB. **Fixed 2026-12-25**: one icon per import |
| Rendering | 69 client-only pages in `app/spa-pages`; no `"use cache"`, no `cacheComponents` | Every page waits for JS, then fetches. Nothing is served from a cache |
| Data | Deliverables live on canvas boards; designs are copied when edited | Designs spread across the app; renames, logos, exports drift |
| CSS | 263 files, 42k lines | Many local one-off sizes |

## 1. One model (the product)

Five things, and nothing else the user has to learn:

1. **Brand**: name, people, the client portal.
2. **Assets**: logos (one chosen set, light and dark), colours, fonts,
   images, sounds. Picked once; linked everywhere.
3. **Designs**: one record per design (frame + layers). Opened in one editor,
   saved back in place. Boards become scratch space, not storage.
4. **Deliverables**: a design shared with the client: a name, a type, a
   status (draft, in review, approved), comments, versions.
5. **Exports**: the PDF/PNG/SVG of a deliverable, made on save and synced to
   the Mac folder.

Client view: see, comment, fill in words, approve, download. That is all.

Work: `deliverables-own-storage.md` steps 1 to 7, then `logo-system.md`.

## 2. One UI system

**Type scale: 7 sizes, one set of tokens.**

| Token | Size | Use |
|---|---|---|
| `--text-2xs` | 11px | Captions, badges, board chrome |
| `--text-xs` | 12px | Labels, small controls |
| `--text-sm` | 13px | Controls, panel text (default) |
| `--text-base` | 15px | Body, prose |
| `--text-lg` | 17px | Card and section headings |
| `--text-xl` | 20px | Panel titles |
| `--text-2xl` | 24px | Page titles |

Done 2026-12-25: the tokens in `index.css`, the old `--text-micro-*` and
`--text-*-ui` names pointed at them and replaced in code, and raw sizes in
87 app CSS files moved onto the scale. Files that draw a design at its own
size (site pages, slides, resume, stationery, email) were left alone.

Found: this app's Tailwind spacing unit is 0.28rem, so `h-7`/`h-8`/
`min-h-11` were 31/36/49px, not 28/32/44. Controls now use
`h-control-sm|md|lg` (tokens `--control-*`).

The old names map to these (a codemod), then are deleted. A Stylelint/Biome
check fails on a raw `font-size` outside `theme/`.

**Control heights: 3 sizes, shared by every control.**

| Token | Height | Text |
|---|---|---|
| `--control-sm` | 28px | `--text-xs` |
| `--control-md` | 32px | `--text-sm` (default) |
| `--control-lg` | 44px | `--text-md` (touch, forms) |

Button, Select, Input, OptionSelect, Toggle, Tabs and icon buttons all read
the same token through one `size` prop: `sm | md | lg`. Icon buttons are
square at the same heights. Touch targets grow with an invisible `::after`,
never with the box. Uppercase tracking on buttons goes away, or it is applied
to every size alike.

**One page shell.** Every page: title row (title left, actions right, one
filled action), then content. Panels use one accordion. Lists use one empty
state and one loading skeleton (`loading.tsx` per route).

Work order: tokens and the three controls first (one PR, visible
everywhere), then the codemod, then the lint rule.

## 3. Speed

1. **Icons**: done (one icon per import). Check the next build's chunk sizes.
2. **Cache Components** (`cacheComponents: true` in `next.config.ts`):
   - Move reads for brand pages, the client portal, the brand guide and the
     library from client `useSWR` into server components with `"use cache"`
     and `cacheTag("kit:<id>")`, `cacheTag("deliverable:<id>")`.
   - Saves call `revalidateTag` for those tags, so a save shows at once and
     every other visit is served from cache.
   - Pages stream: the shell paints at once; slow parts sit in `<Suspense>`.
3. **Client-only pages**: convert the 69 `spa-pages` one route group at a
   time, client portal first (clients are the slowest connections), then the
   brand kit, then admin.
4. **Heavy editors load on demand**: canvas, SVG editor, MuPDF, Three.js and
   d3 load with `next/dynamic` only on the routes that use them.
5. **Measure** with `pnpm build` chunk sizes and a Lighthouse run on
   `/client`, `/admin/brand/<id>` and a board, before and after each step.

## Order

1. UI system: tokens and controls (fast, visible, low risk).
2. Speed: Cache Components on the client portal.
3. Model: deliverables storage, then the logo system.
4. Rest of the speed and UI work, route by route.

## Checks

- Visual: screenshots of the same five pages before and after each UI step.
- Tests: control sizes in `_tests/components/ui/` (computed heights equal).
- Speed: chunk sizes and Lighthouse numbers recorded in this file.
