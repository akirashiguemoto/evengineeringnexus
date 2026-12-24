# EV Engineering Nexus

Website for the EV Engineering Nexus newsletter and YouTube channel.
Built with Astro on Cloudflare Workers with a D1 database (free plan).
It is live at https://www.evengineeringnexus.com, deployed from this branch with `npm run deploy`.
`main` still holds the old static site, which GitHub Pages and Vercel can publish.

## Publishing a new issue

Publish on Substack. The site checks the Substack feed and the YouTube feed every hour and adds
anything new. Nothing to edit here. Substack still handles subscribers and email.

Both feeds fail now and then (HTTP 429, 503 or 403 from Substack or YouTube). That is normal:
the next hourly run tries again, so a new issue can take a few hours to appear. If one stays
missing for a day, sign in to `/admin` and use the import button.

- **Summary:** the post's subtitle. If the subtitle is a section name, the first paragraph is used.
- **In this issue:** headings that start with a number, such as `1. ...`.
- **One number to watch:** a heading with that name, then a bold figure on its own line,
  a paragraph, and a `Source:` link.
- **Topics:** picked from keywords. Edits to an old post are picked up while it is still in the feed.

## Admin page

`/admin` lets you fix topics, choose the Start Here list, import on demand and see clicks.
Sign in with any user name and the `ADMIN_PASSWORD` secret (at least 16 characters;
without one, nobody can sign in). Use a long random password from a password manager,
as sign-in attempts are not rate limited.

## Visitor statistics

Clicks on Subscribe, YouTube and Substack links are counted with no cookies or visitor details.
For page views, turn on Cloudflare Web Analytics and put its token in `analyticsToken`
in `src/lib/site.js`.

## Run it locally

Needs Node 22.23.4 or newer.

```bash
npm install
cp .dev.vars.example .dev.vars           # then set your own admin password
npm run dev                              # http://localhost:4321
curl http://localhost:4321/dev-import    # in a second terminal: fill the local database
curl 'http://localhost:4321/dev-import?type=videos'   # videos
npm test
```

To try the scheduled import on the built app: `npm run build && npm run preview`,
then open `/cdn-cgi/local/scheduled`.

## Deploying to Cloudflare

```bash
npx cf auth login            # opens a browser; log out again with: npx cf auth logout
npm run deploy               # runs cf deploy
```

- The first deploy of a new Worker needs the `ADMIN_PASSWORD` secret in the same step:
  `npx cf deploy --secrets-file <file>`, where the file has one line `ADMIN_PASSWORD=...`.
  Delete that file afterwards. Later deploys keep the secret.
- The D1 database (`DB`) and the session store (`SESSION`) are created or reused automatically.
- `domains` in `cloudflare.config.ts` attaches `www` and the short domain. `src/lib/canonical.js`
  redirects the short domain and plain http to https `www`. The `workers.dev` address is off.

## Checking the hourly import

`observability` is on in `cloudflare.config.ts`. Each run logs what it imported or why a feed failed.
Read the logs with `npx cf o11y telemetry query --view events --limit 100 --timeframe-from <ms> --timeframe-to <ms> --query-id q1 --parameters-datasets cloudflare-workers`
(times are Unix milliseconds). A run counts as failed only when both feeds fail.

Free plan limits to keep in mind: 10 ms CPU per request is documented, but import runs of 20 to 35 ms
have finished normally so far; Cloudflare could start enforcing it. The paid plan (about $5 a month)
or a scheduled GitHub job are the fallbacks.

## Where to change things

| What | File |
|---|---|
| Links, contact address, topic names | `src/lib/site.js` |
| Topic keywords | `src/lib/topics.js` |
| Start Here list | `/admin` |
| Calculator formulas | `src/lib/calc.js` |
| Glossary terms | `src/lib/glossary.js` |
| YouTube channel ID (for video import) | `youtubeChannelId` in `src/lib/site.js` |
| How posts are read from the feed | `src/lib/feed.js` |
| Domains, import schedule, logging | `cloudflare.config.ts` |
| Retry and error handling of the feeds | `src/lib/import.js`, `src/worker.js` |
| Colors and fonts | `src/styles/global.css` |
| Pages | `src/pages/` |

`vercel.json` stops Vercel from deploying the development branch.
