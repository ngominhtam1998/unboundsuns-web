import { allowsVietnamPlaytest, isProductionOrigin } from "../_middleware.js";

const UPSTREAM = "https://api.unboundsuns.com";
const SESSION = "__Host-unbound";
const COOKIE_FLAGS = "; Secure; HttpOnly; Path=/; SameSite=Strict";
const EXCLUDED_COUNTRIES = new Set(["VN"]);

const ALLOWED_PATHS = new Set([
  "/api/region",
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/logout",
  "/api/me",
  "/api/auth/status",
  "/api/auth/change-password",
  "/api/auth/email/request",
  "/api/auth/email/verify",
  "/api/auth/forgot-password",
  "/api/auth/reset-password",
  "/api/billing/history",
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
  if (isProductionOrigin(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Vary", "Origin");
  }
  headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Unbound-Pilot, webhook-id, webhook-timestamp, webhook-signature");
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
    const unknown = !/^[A-Z]{2}$/.test(country) || country === "XX";
    return new Response(JSON.stringify({ country, restricted: restricted || unknown }), {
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

  const isWrite = req.method === "POST";
  if (path === "/api/billing/polar/checkout" && (!/^[A-Z]{2}$/.test(country) || country === "XX")) {
    return Response.json({message: "Unable to verify your region."}, {status: 451});
  }
  const targetUrl = `${UPSTREAM}${path}${incomingUrl.search}`;
  if (!isPolarWebhook && isWrite && (req.headers.get("Origin") !== incomingUrl.origin ||
      req.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json")) {
    return Response.json({ message: "Please reload the official portal and try again." }, { status: 403 });
  }
  if (!isWrite && !["GET", "HEAD"].includes(req.method)) return new Response(null, { status: 405 });

  const fwdHeaders = new Headers();
  for (const h of ["content-type", "accept", "webhook-id", "webhook-timestamp", "webhook-signature"]) {
    const v = req.headers.get(h);
    if (v) fwdHeaders.set(h, v);
  }
  if (!isPolarWebhook && req.headers.has("X-Unbound-Pilot"))
    fwdHeaders.set("X-Unbound-Pilot", req.headers.get("X-Unbound-Pilot"));
  // Scope cookies to the current host. Never expose game bearer tokens to page scripts.
  const session = (req.headers.get("Cookie") || "").split(";").map(p => p.trim()).find(p => p.startsWith(SESSION + "="));
  const token = session?.slice(SESSION.length + 1);
  if (!isPolarWebhook && token && /^[A-Za-z0-9+/=]{32,128}$/.test(token)) {
    fwdHeaders.set("Authorization", "Bearer " + token);
  }
  const clientIp = req.headers.get("CF-Connecting-IP");
  if (clientIp) fwdHeaders.set("X-Unbound-Web-IP", clientIp);
  if (country && country !== "XX") fwdHeaders.set("CF-IPCountry", country);
  const edgeSecret = context.env && context.env.UNBOUNDSUNS_EDGE_SECRET;
  if (edgeSecret) fwdHeaders.set("X-Unbound-Edge-Secret", edgeSecret);

  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  let resp;
  try {
    let body = hasBody ? await req.arrayBuffer() : undefined;
    // The live 1.12.6 server accepts only pages.dev for Polar return URLs.
    // Always derive the return route from the verified storefront origin.
    if (isWrite && path === "/api/billing/polar/checkout") {
      const back = incomingUrl.origin === "https://unboundsuns.com" ? "back/portal"
        : incomingUrl.origin === "https://www.unboundsuns.com" ? "back/www"
        : incomingUrl.origin === "https://unboundsuns.pages.dev" ? "shop" : null;
      if (!back) return Response.json({ message: "Use the official storefront." }, { status: 403 });
      let payload;
      try { payload = JSON.parse(new TextDecoder().decode(body)); } catch {}
      if (!payload || typeof payload !== "object" || Array.isArray(payload))
        return Response.json({ message: "Invalid checkout request." }, { status: 400 });
      payload.returnBaseUrl = "https://unboundsuns.pages.dev/" + back;
      body = JSON.stringify(payload);
    }
    resp = await fetch(targetUrl, {
      method: req.method,
      redirect: "manual",
      headers: fwdHeaders,
      body,
    });
  } catch {
    return Response.json({ message: "The game service is temporarily unavailable." }, { status: 502 });
  }
  if (resp.status >= 300 && resp.status < 400) {
    return Response.json({ message: "Unexpected game service redirect." }, { status: 502 });
  }

  const outHeaders = new Headers(resp.headers);
  for (const [k, v] of corsHeaders(req).entries()) outHeaders.set(k, v);
  outHeaders.set("Cache-Control", "no-store");
  outHeaders.set("X-Content-Type-Options", "nosniff");
  outHeaders.delete("Set-Cookie");
  if (isWrite && resp.ok && ["/api/auth/register", "/api/auth/login"].includes(path)) {
    const payload = await resp.json();
    if (!/^[A-Za-z0-9+/=]{32,128}$/.test(payload.token || "")) {
      return Response.json({ message: "Session unavailable." }, { status: 502 });
    }
    outHeaders.set("Set-Cookie", SESSION + "=" + payload.token + COOKIE_FLAGS);
    outHeaders.delete("Content-Length");
    outHeaders.delete("Content-Encoding");
    return Response.json({ accountId: payload.accountId, displayName: payload.displayName },
      { status: resp.status, headers: outHeaders });
  }
  if ((isWrite && resp.ok && ["/api/auth/logout", "/api/auth/change-password"].includes(path)) ||
      (path === "/api/me" && resp.status === 401)) {
    outHeaders.set("Set-Cookie", SESSION + "=; Max-Age=0" + COOKIE_FLAGS);
  }
  return new Response(resp.body, { status: resp.status, headers: outHeaders });
}
