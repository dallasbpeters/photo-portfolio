# Unruly Authors

The app for posting what you know, under your own name. Two screens do the
work; the rest is setup.

- **The Wire** — the morning's stories, one row each, with who is making the
  claim. Pick one.
- **The Desk** — the source and its bias check beside the draft; an angle;
  the draft with its checks; how it reads on LinkedIn; Post.
- **Published** — what went out, what is in review, what is still a draft.
- **My Voice** — name, topics, past posts, words never to use, delivery.

```bash
pnpm install
pnpm dev     # http://localhost:5190
pnpm build
```

Tests live in the repo's `_tests/apps/unruly/` and run with the root
`pnpm test`.

## Stories

`src/stories/source.ts` reads stories from `VITE_STORIES_URL` when it is set,
and from `src/stories/sample.json` when it isn't (or the feed fails; the Wire
says so). The feed is any JSON list of stories, or a list under `stories`,
`items` or `data`. `src/stories/model.ts` reads each story's fields by any of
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

## Posting

Post copies the words and opens LinkedIn's own post box with them in it; the
author presses Post there, then marks it posted here. Nothing is posted on
anyone's behalf. Drafts are kept in the browser until the app has a server.
