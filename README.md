# UNBOUND SUNS — Official Game Portal & Polar Web Shop (−30% Global USD)

Official web portal for **Unbound Suns** (`com.aetherforge.unboundsuns`) by **AetherForge Interactive**, deployed exclusively on **Cloudflare Pages** (`https://unboundsuns.pages.dev`) with whole-site edge regional enforcement.

## Live Features (Audited Against Unity & Server Codebase)
- **Cinematic Space Hero (`index.html`)**: High-res Dyson Halo key art layered with a Three.js r164 WebGL additive starfield & orbital solar ring, showcasing the apex **T5 Abyssal Dreadnought** (`fns7.png`).
- **Exact 21×17 Galactic Sector Matrix Star Chart**: Built 1-to-1 from `Assets/Resources/OpenWorld/map_manifest.json` & `OpenWorldWorldMapRenderer.cs` (**349 sectors**, **656 warp routes**, **16 Orbital Citadels**, **24 Tactical Landmarks**, and the animated **3×3 Central PK Zone** at `J8–L10` with shortest-path route plotter from **Hearthwell (A1)**).
- **Interactive Citadel Fleet Hangar**: All **5 playable progression warships** (`T1 Frontier Frigate` → `T5 Abyssal Dreadnought`) matching `OpenWorldCitadelRules.cs` sprites, crafting recipes, and Armada Crest redemptions.
- **Four Security Frontiers & Sovereign Banners**: Exact PvP rules (Blue safe, Yellow knockdown `8% durability + 10% ore scatter`, Red/Black full-loot), exact server PvE payouts, and all 3 server-audited banners.
- **Standalone Polar Global USD Web Shop (`shop.html`, −30% vs In-App Store)**:
  - All **9 official Citadel SKUs** priced **~30% lower** than mobile store pricing (`$0.69` – `$69.99` USD).
  - Official **Polar Merchant of Record** server-side Checkout (`POST /api/billing/polar/checkout` → Polar Hosted Checkout with Visa, Mastercard, Apple Pay & Google Pay, global tax compliance).
  - Cryptographic backend webhook on `UnboundSuns.Server` (`POST /api/billing/polar/webhook` verifying Standard Webhooks HMAC-SHA256 signature, idempotent SQLite credit, and automatic refund clawback).
- **Compliance & Regional Controls (`functions/_middleware.js`, `_headers`, `privacy.html`, `terms.html`, `support.html`)**:
  - Whole-site Cloudflare Edge geo-block (`HTTP 451`) for Vietnam across all pages and API routes (exempting only `POST /api/billing/polar/webhook`), backed by server-side VN IP enforcement on `UnboundSuns.Server`.
  - Strict security headers (`HSTS`, `CSP`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`).
  - Public Privacy Policy & 7-day Data Deletion SLA (`ngominhtam1998@gmail.com`).

## Server Configuration (Gdata Cloud)
Configure Polar credentials via a root-only systemd drop-in (`/etc/systemd/system/unboundsuns-trial.service.d/polar.conf` — never commit secrets to git):
```ini
[Service]
Environment=UNBOUNDSUNS_POLAR_ACCESS_TOKEN=<YOUR_POLAR_ACCESS_TOKEN>
Environment=UNBOUNDSUNS_POLAR_WEBHOOK_SECRET=<YOUR_POLAR_WEBHOOK_SECRET>
Environment=UNBOUNDSUNS_POLAR_PRODUCT_MAP={"<polar_product_id>":"citadel_pack_starter",...}
```
> **Note**: Do NOT host duplicate static mirrors on GitHub Pages (which lacks edge geo-blocking). Always serve exclusively from Cloudflare Pages (`https://unboundsuns.pages.dev`).
