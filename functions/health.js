import { allowsVietnamPlaytest } from "./_middleware.js";

const UPSTREAM = "http://api-unboundsuns.14-225-87-188.sslip.io:5188";
const EXCLUDED_COUNTRIES = new Set(["VN"]);
const ALLOWED_ORIGINS = new Set([
  "https://unboundsuns.pages.dev",
]);

function corsHeaders(req) {
  const origin = req.headers.get("Origin") || "";
  const headers = new Headers();
  if (ALLOWED_ORIGINS.has(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Vary", "Origin");
  }
  headers.set("Access-Control-Allow-Methods", "GET, OPTIONS");
  headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
  return headers;
}

export async function onRequest(context) {
  const req = context.request;
  const country = String(req.cf?.country || "XX").toUpperCase();
  if (EXCLUDED_COUNTRIES.has(country) && !allowsVietnamPlaytest(context, country, "/health")) {
    return new Response(JSON.stringify({ code: "region_unavailable", country, restricted: true, message: "Unbound Suns is not available in Vietnam." }), {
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
  const resp = await fetch(`${UPSTREAM}/health`, {
    method: "GET",
    headers: { Accept: "application/json" },
  });
  const outHeaders = new Headers(resp.headers);
  for (const [k, v] of corsHeaders(req).entries()) outHeaders.set(k, v);
  outHeaders.set("Cache-Control", "no-store");
  outHeaders.set("X-Content-Type-Options", "nosniff");
  return new Response(resp.body, { status: resp.status, headers: outHeaders });
}
