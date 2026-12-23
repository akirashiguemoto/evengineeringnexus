# EV Engineering Nexus

Website for the EV Engineering Nexus newsletter and YouTube channel.
Built with Astro on Cloudflare Workers with a D1 database. **Not deployed yet.**

## Publishing a new issue

Publish on Substack. Once the site is live it checks the feed every hour and adds
the new issue. Nothing to edit here. Substack still handles subscribers and email.

- **Summary:** the post's subtitle. If the subtitle is a section name, the first paragraph is used.
- **In this issue:** headings that start with a number, such as `1. ...`.
- **One number to watch:** a heading with that name, then a bold figure on its own line,
  a paragraph, and a `Source:` link.
- **Topics:** picked from keywords. Edits to an old post are picked up while it is still in the feed.

## Run it locally

Needs Node 22.23.4 or newer.

```bash
npm install
npm run dev                              # http://localhost:4321
curl http://localhost:4321/dev-import    # in a second terminal: fill the local database
curl 'http://localhost:4321/dev-import?type=videos'   # videos
npm test
```

To try the scheduled import on the built app: `npm run build && npm run preview`,
then open `/cdn-cgi/local/scheduled`.

## Where to change things

| What | File |
|---|---|
| Links, contact address, topic names | `src/lib/site.js` |
| Topic keywords | `src/lib/topics.js` |
| Start Here list | `src/lib/start-here.js` |
| Glossary terms | `src/lib/glossary.js` |
| YouTube channel ID (for video import) | `youtubeChannelId` in `src/lib/site.js` |
| How posts are read from the feed | `src/lib/feed.js` |
| Import schedule | `cloudflare.config.ts` |
| Colors and fonts | `src/styles/global.css` |
| Pages | `src/pages/` |

`vercel.json` stops Vercel from deploying the development branch.
