/**
 * UNBOUND SUNS — Central Portal & Polar Web Shop Configuration
 * Cloudflare Pages serves https://unboundsuns.com and its aliases with the same regional rules.
 */
window.UNBOUND_CONFIG = {
  brand: "UNBOUND SUNS",
  studio: "AetherForge Interactive",
  packageId: "com.aetherforge.unboundsuns",
  supportEmail: "ngominhtam1998@gmail.com",

  // Same-origin Cloudflare Pages Functions HTTPS API proxy (/health, /api/*)
  apiBase: location.protocol === "https:" || ["localhost", "127.0.0.1"].includes(location.hostname)
    ? location.origin : "",

  links: { tapTap: 'https://www.taptap.io/app/34309998' },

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
