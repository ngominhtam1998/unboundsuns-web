/**
 * UNBOUND SUNS — Central Portal & Tebex Headless Storefront Configuration
 * Edit this single file after attaching your custom domain, HTTPS API proxy,
 * and your personal Tebex Store Public Token + Package IDs.
 */
window.UNBOUND_CONFIG = {
  brand: "UNBOUND SUNS",
  studio: "AetherForge Interactive",
  packageId: "com.aetherforge.unboundsuns",
  supportEmail: "ngominhtam1998@gmail.com",

  // Same-origin Cloudflare Pages Functions HTTPS API proxy (/health, /api/*)
  // Automatically works on https://unboundsuns.pages.dev, future custom domain, and GitHub Pages fallback
  apiBase: (typeof window !== "undefined" && window.location && window.location.protocol === "https:" && !window.location.hostname.endsWith(".github.io"))
    ? window.location.origin
    : "https://unboundsuns.pages.dev",

  // Exact topology synced with Assets/Resources/OpenWorld/map_manifest.json
  shardInfo: {
    name: "AETHER-01 GLOBAL SHARD",
    region: "Global Single-Shard (International)",
    tickRate: "20 Hz Authoritative UDP",
    matrixDims: "21×17 Matrix",
    sectorCount: 349,
    stationCount: 16,      // 11 Blue Safe Citadels + 5 Yellow Outpost Citadels
    landmarkCount: 24,     // 6 Portals + 6 Ore Belts + 6 Wrecks + 6 Boss Hazards
    zonePilotCap: 100,
    protocolVersion: 2
  },

  links: {
    googlePlay: "#play-modal",
    discord: "https://discord.gg/",
    youtube: "https://youtube.com/",
    x: "https://x.com/",
    pcDownload: "#play-modal"
  },

  // Official Standalone Web Shop powered by POLAR (Global Merchant of Record · USD · VN Excluded)
  // Server-side checkout session creation (POST /api/billing/polar/checkout) keeps all API keys off the client.
  polar: {
    mode: "live", // "live" | "disabled"
    organization: "unboundsuns",
    webDiscountPercent: 30,
    currency: "USD",
    excludedRegions: ["VN"]
  }
};
