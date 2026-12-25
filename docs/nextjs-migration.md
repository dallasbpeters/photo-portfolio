# Next.js migration: sites, canvas, and Electron

## Scope

Move the root application, admin and client areas, canvas editor, and local
Electron development shell to Next.js. The three site deployments keep their
own `SITE`, Neon database, Blob store, and secrets. `apps/pretext` remains a
separate Vite app for now.

## Current shape

- `app/` owns the Next.js App Router entry points and dynamic admin route.
- Existing interactive screens and the canvas remain React client components,
  mounted by the Next route shell while route-by-route migration continues.
- `api/` keeps its Vercel function URLs and is proxied to the local API server
  during development.
- `electron:local` starts the local API, Next.js, then opens the same app in
  Electron at `/admin`.
- `apps/pretext` retains its own Vite config and scripts.
- Vitest still uses Vite internally for browser tests. Root Vite app configs and
  the old Vite app entry point are removed.

## Site environment

`SITE` selects the site for the server, build, and scripts. `NEXT_PUBLIC_SITE`
is available to client components when needed. `next.config.ts` temporarily
maps existing `VITE_*` project variables into their `NEXT_PUBLIC_*` names so
the current Vercel settings continue to work while they are renamed.

## Commands

```bash
pnpm dev                      # Next + local API, dallas-images
pnpm dev:addison              # Next + local API, addison
pnpm dev:cyan                 # Next + local API, cyan
pnpm electron:local           # same Next app inside Electron
pnpm build:addison            # build one site's Next app
pnpm build:cyan
pnpm build:dallas-images
```

The stage-menu module used by published Framer pages is bundled from
`vendor/stageMenu` with esbuild as part of the root build. Its generated file
stays at `public/modules/stage-menu/StageMenu.js`.

## Deployment sequence

Before changing a Vercel project's framework setting, verify the Next build,
dynamic route coverage, login/session behavior, API rewrites, site branding,
assets, metadata, and Electron local startup. Deploy all three site projects
with their matching `SITE` values. Keep the previous deployment available for
rollback until each live site is checked.
