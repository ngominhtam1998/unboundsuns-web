const UPSTREAM = "http://api-unboundsuns.14-225-87-188.sslip.io:5188";
const ALLOWED_ORIGINS = new Set([
  "https://unboundsuns.pages.dev",
  "https://ngominhtam1998.github.io",
  "https://unboundsuns.com",
  "https://www.unboundsuns.com",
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
  if (context.request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(context.request) });
  }
  const resp = await fetch(`${UPSTREAM}/health`, {
    method: "GET",
    headers: { Accept: "application/json" },
  });
  const outHeaders = new Headers(resp.headers);
  for (const [k, v] of corsHeaders(context.request).entries()) outHeaders.set(k, v);
  outHeaders.set("Cache-Control", "no-store");
  return new Response(resp.body, { status: resp.status, headers: outHeaders });
}
