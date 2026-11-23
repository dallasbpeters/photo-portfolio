# Pretext review app

This independent React/Vite project powers the interactive workspace on the Pretex[t] review. The interactive components in `src/kit` use styles from the published Pretex[t] brand kit. The dev server refreshes the stylesheet on a page load after five minutes. Each build bundles a fresh copy. Offline, the server uses its last successful refresh or the checked-in OKLCH stylesheet at `public/brand/pretext-kit.css`. The five stages use example data. File selection retains filenames in memory for the current visit.

## Local development

The shared dev overlay installs from GitHub Packages. Authenticate pnpm for `npm.pkg.github.com` with a credential that has read access to `@rolemodel/dev-overlay`. From this directory run

```sh
pnpm install --frozen-lockfile
pnpm dev
```

In development or production, choose **Developer tools** from the account menu or open `/?dev=1` to inspect components. Alt enables inspection, clicking pins an element, T opens tokens, and Escape closes the tools.

In the local dev server, saving `public/brand/pretext-kit.css` or a component stylesheet updates open tabs in place, including forms in progress. Local kit edits survive refreshes and builds while the published CSS has the same revision. A new published revision replaces that snapshot on the next sync.

## Deploy

Pushing to `main` deploys Pretext. The Vercel project `pretext-review-app` is linked to GitHub with `apps/pretext` as its Root Directory, and `vercel.json` here holds the install and build. A push that changes nothing under `apps/pretext` is skipped.

The install needs two tokens on the Vercel project: `HUGEICONS_TOKEN` for the icon registry and `GITHUB_PACKAGES_TOKEN`, a GitHub token that can read packages, for `@rolemodel/dev-overlay`.

To deploy the working tree without pushing, run `sh deploy.sh` with the Vercel CLI signed into the Dallas team.

## Reviewer accounts

Open **Request access** on the sign-in screen. Accounts stay pending until an administrator approves the request. To approve a local account, run the following from this directory, substituting the reviewer’s email.

```sh
pnpm auth:manage approve reviewer@example.com
```

Local development and preview use Node 24+ and SQLite in `.local/auth/`. Password recovery writes a private reset message to that directory when local mail is unconfigured. Set `RESEND_API_KEY` and `PRETEXT_EMAIL_FROM` to deliver real reset emails. Study and project changes remain in the browser and use the signed-in account’s ID.

The deployment also includes a same-origin Better Auth function. Configure `PRETEXT_DATABASE_URL` for a dedicated Pretext PostgreSQL database, `BETTER_AUTH_URL` for its HTTPS origin, a random `BETTER_AUTH_SECRET` of at least 32 bytes, and the two mail variables on the Pretext project. Export those same server settings in the shell and run `pnpm auth:manage migrate` before the first deployment. With these settings the approval command targets Pretext’s PostgreSQL database.
