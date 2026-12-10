const EXCLUDED_COUNTRIES = new Set(["VN"]);

const BLOCKED_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex, nofollow" />
  <title>451 — Unavailable For Legal Reasons</title>
  <style>
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #070d16; color: #dbe7f5; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 24px; }
    main { max-width: 520px; background: #0d1726; border: 1px solid #1e3554; border-radius: 10px; padding: 28px 32px; text-align: center; }
    h1 { margin: 0 0 12px; font-size: 1.35rem; color: #7ee3ff; }
    p { margin: 0; color: #9fb4ce; line-height: 1.6; font-size: 0.96rem; }
  </style>
</head>
<body>
  <main>
    <h1>451 — Unavailable For Legal Reasons</h1>
    <p>This service is not available in Vietnam due to regional distribution restrictions.</p>
  </main>
</body>
</html>`;

export async function onRequest(context) {
  const { request } = context;
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "").toLowerCase() || "/";
  const country = String(request.cf?.country || "").toUpperCase();

  // Only exempt Polar server-to-server webhook delivery (HMAC-SHA256 verified upstream)
  const isPolarWebhook = request.method === "POST" && path === "/api/billing/polar/webhook";

  if (!isPolarWebhook && EXCLUDED_COUNTRIES.has(country)) {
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
          message: "Unbound Suns is not available in Vietnam.",
        })
      : BLOCKED_HTML;

    return new Response(body, { status: 451, headers });
  }

  return context.next();
}
