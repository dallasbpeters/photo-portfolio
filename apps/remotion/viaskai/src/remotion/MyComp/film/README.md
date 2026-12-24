# viaskai brand film

The brand film, made in Remotion. Its logo comes from the brand kit.

## Render

```bash
npm run render
```

This does three things:

1. Fetches the viaskai kit's main logo from its public brand guide.
2. Fits the logo into the film and writes `src/logoData.ts`.
3. Renders `out/viaskai-brand-film-16x9.mp4` and `out/viaskai-brand-film-9x16.mp4`.

To change the logo in the film, change the kit's main logo (the first SVG
logo in the kit, for light grounds). The Studio's Logo Type tool can save one
with "Save as the main logo". Then run `npm run render` again.

## The landing page film

```bash
npm run render:landing
```

About 45 seconds: who viaskai is, then Pretext's five steps on its own
screens (`public/pretext/`, from the local Pretext app's demo projects). It
writes `out/viaskai-landing-16x9.mp4` and `out/viaskai-landing-9x16.mp4`, and
takes its logo from the kit the same way.

## Other commands

- `npm run studio` opens the Remotion Studio to preview, after the logo sync.
- `npm run sync-logo` only updates the logo.

## What the logo must be

Nine shapes: two brackets in one color, then seven letters in another
(v, i, a, s, k, a, i). The sync stops with a message when it is not.
