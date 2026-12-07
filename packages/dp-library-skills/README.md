# dp-library-skills

Add a skill from GitHub to the Library on dallaspeters.com.

```bash
npx dp-library-skills add owner/repo
npx dp-library-skills add owner/repo@skill-name --output tags
npx dp-library-skills list
```

A skill is a repo's `SKILL.md`: its name, description and instructions. The
site fetches it from GitHub and saves it to the Library's Skills.

`--output` is what the skill gives: `actions` (the default: it does tasks with
the app's tools, as the Library's **Add from GitHub** makes) or what it gives
each picture: `tags`, `alt`, `title`, `notes` or `check`.

Sign in once on the site: Settings → **Download key for scripts**. The key
saves to `~/Downloads/publish-token.txt`, where this command looks for it. It
lasts a week. Or set `DP_LIBRARY_KEY`, or pass `--key <file>`.
