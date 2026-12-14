# Unbound Suns web portal

The primary address is [unboundsuns.com](https://unboundsuns.com/). Cloudflare Pages project `unboundsuns` serves this site from the repository root without a bundling step. Keep [www](https://www.unboundsuns.com/) and the [Pages address](https://unboundsuns.pages.dev/) available for existing links. The English homepage links directly to the [Android listing](https://www.taptap.io/app/34309998). Update the static links and `assets/js/config.js` together if the listing changes.

## Content and media

* `assets/media/` contains four responsive covers from the game's loading artwork, a social preview, three unaltered gameplay stills and a 38-second video from the fleet capture. Only opening the gameplay viewer requests the video.
* `assets/data/catalog.js` contains five Foundry hulls, zone rules, draw pools, shop products, guides and FAQs. Recheck hull layout, recipe fees and inventory grants against the matching game and server builds when balancing changes.
* `assets/data/world-atlas.json` is the exported world chart. Recheck sector, station and landmark counts in the homepage after changing this file. Routes start at Hearthwell. The route overlay is optional.
* The Latin typefaces are served from `assets/fonts/` with their OFL license files.

## Local review

Serve the static files on loopback, for example with `python -m http.server 8127 --bind 127.0.0.1` from this directory. A static server does not execute Pages Functions. Use isolated mock data for shop, profile and status checks. Avoid live purchases when testing.

Check the navigation and cover controls, viewer playback and dismissal, all hulls and zones, map search (A1, K9), filters and zoom, guide expansion and support categories. Verify keyboard navigation and reduced motion at both desktop and phone widths. Check that the shop stays disabled if the region check fails.

## Hosting and operations

Keep the Pages middleware, API functions and `_headers` together. Vietnam is blocked by default. The temporary playtest requires both a production origin from `functions/_middleware.js` and `UNBOUNDSUNS_VN_PLAYTEST = "1"` under `[env.production.vars]` in `wrangler.toml`. This opens the site, status, registration, sign-in, sign-out, profile and feedback for Vietnamese IPs. It leaves the web shop restricted in Vietnam, including the checkout endpoint. The server-to-server Polar webhook keeps its existing exception.

To close the playtest set that variable to `"0"` and redeploy production. Verify HTTP 451 from Vietnam on the site, health and region endpoints. This switch does not change TapTap distribution or access to the native game server.

The browser uses same-origin HTTPS with a session-only Secure HttpOnly cookie. Pages Functions send the bearer credential to the HTTPS API. Local static previews need a test bridge to exercise authenticated routes. Do not log request bodies or cookies. Keep origin credentials and Polar secrets out of the public files.

Each hostname has its own signed-in session. Keep login, support, and checkout links relative so that players continue on the same host. The API must accept the shop return path on each production origin. Canonical URLs and the sitemap point to the apex domain. The legacy GitHub Pages workflow only publishes a redirect stub.

Run `node --test .github/tests/*.test.cjs` with Node 24 to check origin handling, regional restrictions, account switching and shop quotes using local fixtures.

The account service sends email only when the server has a valid UNBOUNDSUNS_RESEND_API_KEY and UNBOUNDSUNS_EMAIL_FROM on a verified sender domain. Without them, sign-in and password change remain available, and the recovery screen directs players to support.

## Server Configuration (Gdata Cloud)
Configure Polar credentials via a root-only systemd drop-in (`/etc/systemd/system/unboundsuns-trial.service.d/polar.conf` — never commit secrets to git):
```ini
[Service]
Environment=UNBOUNDSUNS_POLAR_ACCESS_TOKEN=<YOUR_POLAR_ACCESS_TOKEN>
Environment=UNBOUNDSUNS_POLAR_WEBHOOK_SECRET=<YOUR_POLAR_WEBHOOK_SECRET>
Environment=UNBOUNDSUNS_POLAR_PRODUCT_MAP={"<polar_product_id>":"citadel_pack_starter",...}
```
