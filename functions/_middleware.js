const EXCLUDED_COUNTRIES = new Set(["VN"]);
const PRODUCTION_ORIGINS = new Set([
  "https://unboundsuns.com",
  "https://www.unboundsuns.com",
  "https://unboundsuns.pages.dev",
]);

export function isProductionOrigin(origin) {
  return PRODUCTION_ORIGINS.has(origin);
}

// Only the exact Pages environment binding "1" opens the Vietnam playtest.
// Billing and other API routes stay closed. The region endpoint still reports
// the purchase restriction even when pilots can sign in and play.
const PLAYTEST_API = new Map([
  ["/api/region", "GET"],
  ["/api/me", "GET"],
  ["/api/auth/status", "GET"],
  ["/api/auth/change-password", "POST"],
  ["/api/auth/email/request", "POST"],
  ["/api/auth/email/verify", "POST"],
  ["/api/auth/forgot-password", "POST"],
  ["/api/auth/reset-password", "POST"],
  ["/api/billing/history", "GET"],
  ["/api/auth/register", "POST"],
  ["/api/auth/login", "POST"],
  ["/api/auth/logout", "POST"],
  ["/api/feedback", "POST"],
]);

export function allowsVietnamPlaytest({ env, request }, country, path) {
  if (country !== "VN" || env?.UNBOUNDSUNS_VN_PLAYTEST !== "1") return false;
  // A historical Pages deployment URL must not keep the trial open after rollback.
  if (!isProductionOrigin(new URL(request.url).origin)) return false;
  const method = request.method;
  if (path === "/api" || path.startsWith("/api/")) {
    const allowed = PLAYTEST_API.get(path);
    return allowed !== undefined && (method === allowed || method === "OPTIONS" ||
      (method === "HEAD" && allowed === "GET"));
  }
  return method === "GET" || method === "HEAD" || (path === "/health" && method === "OPTIONS");
}

const BLOCKED_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <title>Regional availability | Unbound Suns</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px; color: #f1f5ff;
      background: radial-gradient(ellipse at top right,#15314b,transparent 65%),#070c14;
      font: 1rem/1.65 system-ui, sans-serif; }
    main { width: min(100%, 550px); }
    strong { font-size: .88rem; letter-spacing: .14em; color: #ffbf54; }
    h1 { margin: 18px 0; font-size: clamp(1.75rem,5vw,2.4rem); line-height: 1.15; }
    p { color: #c1cfdf; }
    p[lang] { padding-top: 20px; border-top: 1px solid #b9cdee40; }
    small { color: #a7b2c2; }
  </style>
</head>
<body>
  <main>
    <strong>✦ &nbsp; UNBOUND SUNS</strong>
    <h1>Unavailable in your region</h1>
    <p>Unbound Suns is unavailable in Vietnam due to regional distribution restrictions.</p>
    <p lang="vi">Unbound Suns hiện chưa được phân phối tại Việt Nam. Bạn không thể truy cập dịch vụ từ khu vực này.</p>
    <small>HTTP 451 · Unavailable for legal reasons</small>
  </main>
</body>
</html>`;

export async function onRequest(context) {
  const { request } = context;
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "").toLowerCase() || "/";
  const country = String(request.cf?.country || "").toUpperCase();

  // Polar server-to-server delivery is independent of playtest access.
  const isPolarWebhook = request.method === "POST" && path === "/api/billing/polar/webhook";

  if (!isPolarWebhook && EXCLUDED_COUNTRIES.has(country) && !allowsVietnamPlaytest(context, country, path)) {
    const accept = (request.headers.get("Accept") || "").toLowerCase();
    const wantsJson =
      path.startsWith("/api/") ||
      path === "/health" ||
      (accept.includes("application/json") && !accept.includes("text/html"));

    const headers = new Headers({
      "Cache-Control": "no-store, private",
      "Vary": "CF-IPCountry",
      "X-Robots-Tag": "noindex, nofollow",
      "X-Frame-Options": "DENY",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Content-Type": wantsJson
        ? "application/json; charset=utf-8"
        : "text/html; charset=utf-8",
    });

    if (request.method === "HEAD") {
      return new Response(null, { status: 451, headers });
    }

    const body = wantsJson
      ? JSON.stringify({
          code: "region_unavailable",
          country,
          restricted: true,
          message: context.env?.UNBOUNDSUNS_VN_PLAYTEST === "1"
            ? "This service is unavailable during the Vietnam playtest."
            : "Unbound Suns is not available in Vietnam.",
        })
      : BLOCKED_HTML;

    return new Response(body, { status: 451, headers });
  }

  // Keep old checkout links valid after a server upgrade. Never forward a
  // session, payer details or checkout identifiers between browser origins.
  if (url.origin === "https://unboundsuns.pages.dev" && (path === "/back/portal" || path === "/back/www")) {
    if (request.method !== "GET" && request.method !== "HEAD")
      return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
    const shop = new URL(path === "/back/www" ? "https://www.unboundsuns.com/shop" : "https://unboundsuns.com/shop");
    const result = url.searchParams.get("polar");
    if (result === "complete" || result === "cancel") shop.searchParams.set("polar", result);
    return new Response(null, { status: 303, headers: {
      Location: shop.href, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex"
    }});
  }
  return context.next();
}
