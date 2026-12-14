const {test} = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {join} = require("node:path");
const vm = require("node:vm");
const settle = () => new Promise(resolve => setImmediate(resolve));

// Run the actual page script without network access. The cookie owner may change
// in a different tab even when the browser blocks storage notifications.
function page(script) {
  const elements = new Map(), listeners = {}, requests = [];
  const element = () => ({
    style:{}, children:[], value:"", classList:{add(){}, remove(){}},
    parentElement:{setAttribute(){}, removeAttribute(){}, querySelectorAll(){return [];}},
    append(...items){this.children.push(...items);}, replaceChildren(...items){this.children = items;},
    closest(){return this;}, querySelector(){return this;}, addEventListener(event,fn){this["on"+event] = fn;},
    showModal(){this.open = true;}, close(){this.open = false; this.onclose?.();}, scrollIntoView(){}, focus(){}
  });
  function get(id) {
    if (["shard-health-box","support-form","faq-list"].includes(id)) return null;
    if (!elements.has(id)) elements.set(id, element());
    return elements.get(id);
  }
  const state = {pilot:"PilotA", claimed:false, requests, get, listeners};
  const location = {hash:"",search:"",origin:"offline",pathname:"/shop.html",reload(){state.reloaded=true;}};
  const fetch = async (url, options) => {
    requests.push({url,...options});
    const routes = {
      "offline/api/me":{accountId:state.pilot,displayName:state.pilot},
      "offline/api/auth/status":{emailEnabled:false},
      "offline/api/region":{restricted:false},
      "offline/api/billing/history":{accountId:state.pilot, claimedSkus:state.claimed?["pack"]:[],
        orders:[{sku:"other",status:"delivered",createdAt:1800000000,reference:state.pilot+"-order"}]},
      "offline/api/billing/polar/checkout":{code:"quote_changed",message:"Refresh the shop."}
    };
    assert.ok(url in routes);
    const ok = !url.endsWith("checkout");
    return {ok,status:ok?200:409,json:async()=>routes[url]};
  };
  const window = {location,UNBOUND_CONFIG:{apiBase:"offline",polar:{mode:"live"}},
    UNBOUND_CATALOG:{shopBundles:[],goldPacks:[{sku:"pack",title:"Gold",baseGold:300,repeatBonus:30,seals:50,priceUsd:3.49}]},
    addEventListener(event,fn){listeners[event] = fn;}};
  const document = {getElementById:get,createElement:element,addEventListener(event,fn){listeners[event]=fn;}};
  vm.runInNewContext(readFileSync(join(__dirname,"../../assets/js",script),"utf8"),
    {document,location,window,URLSearchParams,AbortSignal,AbortController,setTimeout,clearTimeout,fetch});
  return state;
}

test("changing pilot in a different tab cannot mix profile and purchases", async () => {
  const tab = page("account.js");
  await settle();
  assert.equal(tab.get("auth-title").textContent,"PilotA");
  await tab.get("refresh-orders").onclick();
  assert.equal(tab.get("orders-list").children.length,1);
  tab.pilot = "PilotB";
  await tab.get("refresh-orders").onclick();
  assert.equal(tab.requests.at(-1).headers["X-Unbound-Pilot"],"PilotA");
  assert.equal(tab.get("orders-list").children.length,0);
  assert.equal(tab.get("signed-in").hidden,true);
  tab.listeners.storage({key:"unbound-session-event"});
  assert.equal(tab.reloaded,true);
});

test("stale Gold quote is reloaded and requires new consent", async () => {
  const tab = page("shop.js");
  await settle();
  const open = () => tab.listeners.click({target:{closest(){return {dataset:{buySku:"pack"}};}}});
  open();
  assert.match(tab.get("checkout-modal-body").innerHTML,/600 Gold/);
  tab.claimed = true;
  tab.get("co-agree").checked = true;
  tab.get("polar-checkout-form").onsubmit({preventDefault(){}});
  await settle();
  const orders = tab.requests.filter(r=>r.url.endsWith("checkout"));
  assert.equal(orders.length,1);
  assert.equal(JSON.parse(orders[0].body).expectedGold,600);
  assert.equal(tab.get("checkout-modal").open,false);
  open();
  assert.match(tab.get("checkout-modal-body").innerHTML,/330 Gold/);
});
