# EV Engineering Nexus

Website for the EV Engineering Nexus newsletter and YouTube channel.
Built with Astro on Cloudflare Workers. **Not deployed yet.**

Needs Node 22.23.4 or newer.

## Run it locally

```bash
npm install
npm run dev      # http://localhost:4321
npm test
```

## Where to change things

| What | File |
|---|---|
| Links, contact address, topic list | `src/lib/site.js` |
| Colors and fonts | `src/styles/global.css` |
| Pages | `src/pages/` |

Issues currently come from a saved copy of the Substack feed. Refresh it with
`node scripts/snapshot.mjs`. Automatic import replaces this in step 2.

`vercel.json` stops Vercel from deploying the development branch.
