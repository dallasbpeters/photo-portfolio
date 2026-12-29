# Website feedback

A feedback button for clients' own websites, built on the ideas of
RoleModel's feedback toolbar, on this site's sign-in and comments.

## How it works

- **A project per website** (`feedback_projects`, patch 085): a name, a
  public key (`fb_…`), the addresses allowed to use it, and optionally a
  brand kit whose clients alone may comment. Made on the Comments page,
  Websites tab.
- **The widget** (`widget/feedback`, built to
  `public/modules/feedback/feedback.js` by `pnpm build:feedback`): one script
  tag with `data-key`. Shadow DOM, the site's colours and font from site
  settings. Click a spot or drag a box, pick a kind (the review pin kinds),
  write, send. A screenshot of the window is taken with the spot marked.
- **Pins** keep the element (a CSS selector, using Framer's
  `data-framer-name`) and the spot inside it, so they follow the layout; the
  page spot is the fallback.
- **Sign-in**: a popup at `/feedback/sign-in` uses the client sign-in
  (password, emailed link, forgot and reset password). Any client on the
  site's list can sign in. The site's token is traded for a widget token
  (`api/_lib/feedbackToken.ts`): its own secret, one project, nothing else.
  It is posted to the opener only at the page's own origin.
- **Storage**: `asset_comments`, with `project_id`, `kind`, `selector`,
  `view`, `screenshot_url`, `page_title`, `resolved_at`. Screenshots go to
  public Blob under `feedback/<project>/`.
- **Server**: `/api/collections?feedback=<op>&key=` (function limit).
  CORS is answered per project; only listed origins (plus this site and
  localhost) get answers.
- **Framer**: the admin copies a code component. On a `*.framer.app`,
  `*.framer.website` or `*.framercanvas.com` host, or a custom domain whose
  page has Framer's generator tag, the address is added to the project the
  first time the widget loads (when the project allows it).
- **Notices**: client comments go to the activity feed, push and email
  (`feedback.comment`). The admin's replies are emailed to the thread's
  clients.
