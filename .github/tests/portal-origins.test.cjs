const {test} = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync,existsSync} = require("node:fs");
const {join} = require("node:path");
const vm = require("node:vm");
const middleware = require("../../functions/_middleware.js");
const api = require("../../functions/api/[[path]].js");
const health = require("../../functions/health.js");
const root = join(__dirname,"../..");
const read = file => readFileSync(join(root,file),"utf8");
const origins = ["https://unboundsuns.com","https://www.unboundsuns.com","https://unboundsuns.pages.dev"];

function request(origin,path,{country="VN",playtest="1",method="GET",from=origin}={}) {
  const req = new Request(origin+path,{method,headers:{Origin:from,"Content-Type":"application/json"},
    body:method==="POST" ? "{}" : undefined});
  req.cf = {country};
  const context = {request:req,env:{UNBOUNDSUNS_VN_PLAYTEST:playtest}};
  context.next = () => path.startsWith("/api/") ? api.onRequest(context)
    : path==="/health" ? health.onRequest(context) : new Response("page");
  return middleware.onRequest(context);
}

test("SEO and share images use one primary domain", () => {
  const sitemap = read("sitemap.xml");
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
  assert.equal(urls.length,6);
  assert.equal(new Set(urls).size,6);
  for (const url of urls) {
    const {origin,pathname} = new URL(url);
    assert.equal(origin,origins[0]);
    const file = pathname==="/" ? "index.html" : pathname.slice(1)+".html";
    assert.ok(read(file).includes('rel="canonical" href="'+url+'"'));
  }
  assert.ok(read("robots.txt").includes("Sitemap: "+origins[0]+"/sitemap.xml"));
  assert.ok(existsSync(join(root,"assets/media/share.jpg")));
  const html = read("index.html");
  for (const tag of ["og:image","twitter:image"])
    assert.ok(html.includes(tag+'" content="'+origins[0]+'/assets/media/share.jpg"'));
});

test("production hosts keep same-origin requests, sessions and Vietnam rules", async t => {
  const calls = [];
  t.mock.method(globalThis,"fetch",async (url,options) => {
    calls.push({url,options});
    return Response.json({status:"ok"});
  });
  for (const origin of origins) {
    const window = {};
    vm.runInNewContext(read("assets/js/config.js"),{window,location:new URL(origin)});
    assert.equal(window.UNBOUND_CONFIG.apiBase,origin);
    for (const path of ["/","/health","/api/me","/api/auth/status","/api/billing/history"]) {
      assert.equal((await request(origin,path,{playtest:"0"})).status,451);
      assert.equal((await request(origin,path)).status,200);
    }
    for (const path of ["/health","/api/me"]) {
      const preflight = await request(origin,path,{method:"OPTIONS"});
      assert.equal(preflight.status,204);
      assert.equal(preflight.headers.get("Access-Control-Allow-Origin"),origin);
      const other = await request(origin,path,{method:"OPTIONS",from:"https://preview.unboundsuns.pages.dev"});
      assert.equal(other.headers.get("Access-Control-Allow-Origin"),null);
    }
    assert.equal((await (await request(origin,"/api/region")).json()).restricted,true);
    const checkout = "/api/billing/polar/checkout";
    assert.equal((await request(origin,checkout,{method:"POST"})).status,451);
    for (const path of ["/api/auth/change-password","/api/feedback","/api/billing/polar/webhook",checkout]) {
      const response = await request(origin,path,{method:"POST",country:path===checkout?"US":"VN"});
      assert.equal(response.status,200);
      assert.equal(response.headers.get("Location"),null);
      assert.equal(calls.at(-1).url,"https://api.unboundsuns.com"+path);
      assert.equal(calls.at(-1).options.method,"POST");
      assert.equal(calls.at(-1).options.redirect,"manual");
    }
    const other = origins.find(item=>item!==origin);
    assert.equal((await request(origin,"/api/auth/logout",{method:"POST",from:other})).status,403);
  }
  for (const origin of ["https://preview.unboundsuns.pages.dev","https://other.unboundsuns.com","https://unboundsuns.com:8443"])
    assert.equal((await request(origin,"/api/me")).status,451);
});

test("Legacy checkout returns to its own host without forwarding private query fields", async t => {
  let forwarded;
  t.mock.method(globalThis,"fetch",async (_,options) => {
    forwarded = options.body;
    return Response.json({status:"ok"});
  });
  for (const [index,origin] of origins.entries()) {
    const path = ["/back/portal","/back/www","/shop"][index];
    const res = await request(origin,"/api/billing/polar/checkout",{country:"US",method:"POST"});
    assert.equal(res.status,200);
    assert.equal(JSON.parse(forwarded).returnBaseUrl,origins[2]+path);
    if (index===2) continue;
    for (const result of ["complete","cancel","invalid"]) {
      const returned = await request(origins[2],path+"?polar="+result+"&checkout_id=omit&next=https://example.org");
      assert.equal(returned.status,303);
      assert.equal(returned.headers.get("Location"),origin+"/shop"+(result==="invalid"?"":"?polar="+result));
      assert.equal(returned.headers.get("Referrer-Policy"),"no-referrer");
    }
    assert.equal((await request(origins[2],path,{country:"US",method:"POST"})).status,405);
    assert.equal((await request(origins[2],path,{playtest:"0"})).status,451);
    await request(origin,"/api/billing/polar/webhook",{country:"US",method:"POST"});
    assert.equal(new TextDecoder().decode(forwarded),"{}");
  }
});
