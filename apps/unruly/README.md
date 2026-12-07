# Unruly Authors

The app for posting what you know, under your own name. Two screens do the
work; the rest is setup.

- **The Wire** — the morning's stories, one row each, with who is making the
  claim. Pick one.
- **The Desk** — the source and its bias check beside the draft; an angle;
  the draft with its checks; how it reads on LinkedIn; Post.
- **Published** — what went out, what is in review, what is still a draft.
- **My Voice** — name, topics, past posts, words never to use, delivery.

Next.js (App Router), a Neon database through Drizzle, sign-in with Better
Auth, its own Vercel project (`unruly-authors`, root `apps/unruly`).

```bash
pnpm install
vercel env pull .env.local   # DATABASE_URL, BETTER_AUTH_SECRET, …
pnpm db:migrate              # drizzle/ into the app's own database
pnpm dev                     # http://localhost:5190
```

| Setting                 | What it is                                             |
| ----------------------- | ------------------------------------------------------ |
| `DATABASE_URL`          | The app's Neon database (set by Vercel's Neon integration) |
| `BETTER_AUTH_SECRET`    | Signs sessions                                         |
| `BETTER_AUTH_URL`       | The app's address                                      |
| `ALLOWED_EMAIL_DOMAINS` | Comma-separated: who may make an account               |
| `STORIES_DATABASE_URL`  | Mitch's database, read-only (with `STORIES_TABLE`, `STORIES_ORDER_BY`) |
| `STORIES_URL`           | Or a JSON feed (with `STORIES_TOKEN`)                   |

Tests live in the repo's `_tests/apps/unruly/` and run with the root
`pnpm test`.

## Stories

Stories come in through a connector (`src/stories/connectors/`): Mitch's
database read directly with Drizzle (`STORIES_DATABASE_URL`), or any JSON
feed (`STORIES_URL`), or, with neither set or when one fails, the sample
stories (the Wire says which). A feed is a JSON list of stories, or a list
under `stories`, `items` or `data`; a database table or view is read row by
row the same way. `src/stories/model.ts` reads each story's fields by any of
these names:

| Field       | Read from                                       |
| ----------- | ----------------------------------------------- |
| title       | `title`, `headline`, `name` (required)          |
| summary     | `summary`, `description`, `take`, `body`, `text`|
| full text   | `url`, `link`, `fullText`                        |
| sources     | `sources`, `links`: addresses or `{name, url}`   |
| trust       | `trust`, `stamp`, `sourceType`                   |
| pile        | `pile`, `bucket`                                 |
| topic       | `topic`, `category`, `section`                   |
| date        | `publishedAt`, `date`, `published`, `ts`         |
| picture     | `image`, `imageUrl`, `thumbnail`                 |
| pattern     | `pattern: true`, or `kind: "pattern"`            |

Trust is one of Independent lab, Reporting, Pre-print, Vendor claim; other
words are matched to the nearest (a "press release" is a vendor claim).
Mitch's bias checker is meant to fill it.

## Brand kit

The look comes from the **Unruly Authors** brand kit, live, as Pretext's
comes from its own: `/api/brand-kit` serves the kit's component CSS from
the component feed (`DOCS_FEED_KEY`), cached for a minute; each build saves
a copy at `public/brand/unruly-kit.css` (`pnpm kit:sync`), which the route
falls back to. The app's elements wear the kit's classes (`.button-primary`,
`.input-primary`, …) and its CSS only lays them out, so change the kit, not
the app. The kit editor's sync check covers this app.

Full docs: `docs/site/apps/unruly-authors*.mdx` on the Mintlify site.

## Posting

Post copies the words and opens LinkedIn's own post box with them in it; the
author presses Post there, then marks it posted here. Nothing is posted on
anyone's behalf. Drafts and profiles are kept in the app's database, each
person's only ever their own.
