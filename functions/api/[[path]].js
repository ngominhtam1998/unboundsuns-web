import { allowsVietnamPlaytest } from "../_middleware.js";

const UPSTREAM = "http://api-unboundsuns.14-225-87-188.sslip.io:5188";
const EXCLUDED_COUNTRIES = new Set(["VN"]);
const ALLOWED_ORIGINS = new Set([
  "https://unboundsuns.pages.dev",
]);

const ALLOWED_PATHS = new Set([
  "/api/region",
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/logout",
  "/api/me",
  "/api/feedback",
  "/api/catalog",
  "/api/gold/quote",
  "/api/world/hotspots",
  "/api/billing/polar/checkout",
  "/api/billing/polar/webhook",
]);

function corsHeaders(req) {
  const origin = req.headers.get("Origin") || "";
  const headers = new Headers();
  if (ALLOWED_ORIGINS.has(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Vary", "Origin");
  }
  headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization, webhook-id, webhook-timestamp, webhook-signature");
  return headers;
}

export async function onRequest(context) {
  const req = context.request;
  const incomingUrl = new URL(req.url);
  const path = incomingUrl.pathname.replace(/\/+$/, "").toLowerCase();
  const country = String(req.cf?.country || "XX").toUpperCase();
  const restricted = EXCLUDED_COUNTRIES.has(country);
  const isPolarWebhook = req.method === "POST" && path === "/api/billing/polar/webhook";

  // Keep checkout restricted independently of playtest access.
  if (restricted && !isPolarWebhook && !allowsVietnamPlaytest(context, country, path)) {
    const message = context.env?.UNBOUNDSUNS_VN_PLAYTEST === "1"
      ? "This service is unavailable during the Vietnam playtest."
      : "Unbound Suns is not available in Vietnam.";
    return new Response(JSON.stringify({ code: "region_unavailable", country, restricted: true, message }), {
      status: 451,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store, private",
        "Vary": "CF-IPCountry",
        "X-Content-Type-Options": "nosniff",
        ...Object.fromEntries(corsHeaders(req).entries()),
      },
    });
  }

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(req) });
  }

  if (path === "/api/region") {
    return new Response(JSON.stringify({ country, restricted }), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        ...Object.fromEntries(corsHeaders(req).entries()),
      },
    });
  }

  if (!ALLOWED_PATHS.has(path)) {
    return new Response(JSON.stringify({ code: "forbidden", message: "Endpoint not exposed on public web proxy." }), {
      status: 403,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
        ...Object.fromEntries(corsHeaders(req).entries()),
      },
    });
  }

  const targetUrl = `${UPSTREAM}${incomingUrl.pathname}${incomingUrl.search}`;

  const fwdHeaders = new Headers();
  for (const h of ["content-type", "authorization", "accept", "webhook-id", "webhook-timestamp", "webhook-signature"]) {
    const v = req.headers.get(h);
    if (v) fwdHeaders.set(h, v);
  }
  const clientIp = req.headers.get("CF-Connecting-IP");
  if (clientIp) fwdHeaders.set("X-Forwarded-For", clientIp);
  if (country && country !== "XX") fwdHeaders.set("CF-IPCountry", country);
  const edgeSecret = context.env && context.env.UNBOUNDSUNS_EDGE_SECRET;
  if (edgeSecret) fwdHeaders.set("X-Unbound-Edge-Secret", edgeSecret);

  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  const resp = await fetch(targetUrl, {
    method: req.method,
    headers: fwdHeaders,
    body: hasBody ? await req.arrayBuffer() : undefined,
  });

  const outHeaders = new Headers(resp.headers);
  for (const [k, v] of corsHeaders(req).entries()) outHeaders.set(k, v);
  outHeaders.set("Cache-Control", "no-store");
  outHeaders.set("X-Content-Type-Options", "nosniff");
  return new Response(resp.body, { status: resp.status, headers: outHeaders });
}
