# SEO: how sandnet.app shows up on Google

## What's in place

| Piece | Where | What it does |
|---|---|---|
| Landing page | `public/landing.html` | Plain HTML that explains Sandnet. Served at `/` to new visitors and search engines by `middleware.js`. |
| `/` split | `middleware.js` + `src/main.jsx` | The app sets a `sn_app` cookie when it opens. With the cookie, `/` is the app as before (startup shortcut to your league or a live tournament). Without it, `/` is the landing. The installed app always opens the app (its service worker answers `/`). |
| Page titles and descriptions | `src/hooks/usePageMeta.js`, `src/lib/seo.js` | Public league and tournament pages, Explore, Log in and Sign up set their own title, description, canonical URL and structured data (`SportsOrganization` for leagues, `SportsEvent` for dated tournaments). Private leagues keep the defaults. |
| Defaults and link previews | `index.html` | Description, Open Graph and Twitter tags, `public/og-image.png` (1200×630). WhatsApp and iMessage previews only read these. |
| robots.txt | `public/robots.txt` | Lets crawlers in, keeps them out of `/api/` and personal screens, points to the sitemap. |
| sitemap.xml | `api/sitemap.js` (rewritten from `/sitemap.xml` in `vercel.json`) | Home, Explore, Sign up and every public league and tournament, read from the database (anon key, so only public data), cached for an hour. |

To see the landing on a browser that has used the app: open a private window, or go to `/landing.html`.

## Search Console (one-time, by the owner)

1. Go to https://search.google.com/search-console and sign in with the Google account that should own the data.
2. Add property → **Domain** → `sandnet.app`.
3. Google shows a TXT record (`google-site-verification=…`). Add it where the domain's DNS is managed: if that is Vercel, the team's **Domains** page → `sandnet.app` → add a **TXT** record, name `@`, value as given.
4. Back in Search Console, press **Verify** (DNS can take a few minutes).
5. Sitemaps → enter `sitemap.xml` → Submit.
6. URL inspection → `https://sandnet.app/` → **Request indexing**. Do the same for the main public league page.

Expect the first pages in Google within days to a couple of weeks. Check Search Console → Performance after 4–6 weeks for searches and clicks.

## Next steps worth doing

- Ask for links: league Instagram bios, club pages and tournament posts linking to sandnet.app help ranking more than anything on the page itself.
- Link previews per tournament (WhatsApp shows the tournament name): would need the server to add the meta tags to `/league/...` responses.
- A free public tool page (e.g. pool play / round robin schedule maker) targets searches with more volume.
