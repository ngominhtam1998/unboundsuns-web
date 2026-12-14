/** The checkout service validates the recipient and creates a hosted Polar session. */
(function initPolarWebShop() {
  const cat = window.UNBOUND_CATALOG;
  const cfg = window.UNBOUND_CONFIG || {};
  const apiBase = (cfg.apiBase || "").replace(/\/$/, "");
  const byId = (id) => document.getElementById(id);
  const availability = byId("shop-availability");
  if (!cat) {
    availability.textContent = "The shop could not load. Please refresh the page.";
    return;
  }

  const bundlesEl = byId("shop-bundles");
  const goldEl = byId("shop-gold");
  const returnBanner = byId("polar-return-banner");
  const firstTimeToggle = byId("first-time-toggle");
  const accountLink = byId("shop-account");
  const pilotState = byId("pilot-bind-state");
  const claims = new Set(), pending = new Set();
  const modal = byId("checkout-modal");
  const modalBody = byId("checkout-modal-body");
  let profile = null;
  let accountReady = false;
  try { localStorage.removeItem("unboundsuns_webshop_pilot"); } catch { /* Storage is optional. */ }
  let regionState = "checking";
  let pendingCheckout = null;

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  const format = (amount) => amount.toLocaleString("en-US");

  async function checkPilot() {
    if (!apiBase) { pilotState.textContent = "Sign in on the official website to shop."; return; }
    try {
      const get = url => fetch(apiBase + url, { cache: "no-store", signal: AbortSignal.timeout(12000) });
      const auth = await get("/api/me");
      if (auth.status === 401) {
        pilotState.textContent = "Sign in to see your actual bonuses and choose a pack.";
        return;
      }
      if (!auth.ok) throw new Error();
      const me = await auth.json();
      if (!me.accountId || !me.displayName) throw new Error();
      const history = await fetch(apiBase + "/api/billing/history", {
        cache: "no-store", signal: AbortSignal.timeout(12000), headers: {"X-Unbound-Pilot":me.accountId}
      });
      if (!history.ok) throw new Error();
      const { orders, claimedSkus, accountId } = await history.json();
      if (accountId !== me.accountId) throw new Error();
      claims.clear();
      pending.clear();
      claimedSkus.forEach(sku => claims.add(sku));
      orders.filter(o => o.status === "pending" || o.status === "review").forEach(o => pending.add(o.sku));
      profile = me;
      pilotState.textContent = me.displayName + " · " + me.accountId;
      accountLink.href = "account.html#orders";
      accountLink.textContent = "Purchase history";
      firstTimeToggle.closest("label").style.display = "none";
      byId("gold-hint").textContent = "Bonuses shown below reflect this pilot’s purchase history. Each pack size doubles its base Gold on its first purchase.";
    } catch {
      pilotState.textContent = "Could not check your pilot. Refresh the page or sign in again.";
    } finally {
      accountReady = true;
      renderShop();
    }
  }
  window.addEventListener("pageshow", event => { if (event.persisted) location.reload(); });
  window.addEventListener("storage", event => {
    if (event.key !== "unbound-session-event") return;
    pendingCheckout?.abort();
    if (modal.open) modal.close();
    location.reload();
  });

  // A return URL is not proof of a paid or fulfilled order.
  const params = new URLSearchParams(window.location.search);
  if (params.get("polar") === "complete") {
    returnBanner.className = "status-msg show info";
    returnBanner.textContent = "You’re back from Polar. Check your receipt for payment confirmation and open the game to check delivery.";
  } else if (params.get("polar") === "cancel") {
    returnBanner.className = "status-msg show info";
    returnBanner.textContent = "You left Polar checkout. Check your order status before trying again.";
  }

  const icons = {
    Gold: ["gold", "gold_coin"],
    Silver: ["silver", "silver_coin"],
    "Nano-Alloy": ["alloy", "nano_alloy"]
  };

  function formatPerkCurrency(str) {
    return escapeHtml(str).replace(/\b([\d,]+)\s*(Gold|Silver|Nano-Alloy)\b/g, (_, value, label) => {
      const [type, filename] = icons[label];
      return `<span class="${type}-amt">${value} <img src="assets/img/icons/${filename}.png" alt="${label}" title="${label}" class="${type}-icon" /></span>`;
    });
  }

  function priceAndAction(item) {
    const owned = item.badge === "ONE PER ACCOUNT" && claims.has(item.sku);
    const held = pending.has(item.sku);
    const active = regionState === "available" && accountReady && !held && !owned;
    const label = owned ? "Owned" : held ? "Processing" : regionState === "checking" || !accountReady ? "Checking…"
        : !active ? "Unavailable" : profile ? "Review" : "Sign in";
    return `<div class="shop-footer" style="margin-top:auto;flex-wrap:wrap">
      <div class="shop-price">$${item.priceUsd.toFixed(2)} <span style="font-size:0.8rem;color:var(--text-secondary)">USD</span></div>
      <button type="button" class="btn ${item.highlight || item.popular ? "btn-gold" : "btn-cyan"} btn-sm"
        data-buy-sku="${item.sku}" aria-haspopup="dialog" aria-label="${label} ${escapeHtml(item.title)}" ${active ? "" : "disabled"}>${label}</button>
    </div>`;
  }

  function renderBundles() {
    bundlesEl.innerHTML = cat.shopBundles.map((item) => `
      <article class="shop-card" style="min-width:0">
        ${item.badge ? `<span class="shop-badge">${escapeHtml(item.badge)}</span>` : ""}
        <div class="shop-icon-wrap"><img src="${item.icon}" alt="" loading="lazy" /></div>
        <h3>${escapeHtml(item.title)}</h3>
        <ul class="shop-perks">
          ${item.perks.map((p) => `<li>${formatPerkCurrency(p)}</li>`).join("")}
        </ul>
        ${priceAndAction(item)}
      </article>
    `).join("");
  }

  function renderGoldPacks() {
    const preview = firstTimeToggle.checked;
    goldEl.innerHTML = cat.goldPacks.map((item) => {
      const first = profile ? !claims.has(item.sku) : preview;
      const bonus = first ? item.baseGold : item.repeatBonus;
      return `
        <article class="shop-card" style="min-width:0">
          <h3>${escapeHtml(item.title)}</h3>
          <div class="gold-amount">${format(item.baseGold + bonus)}
            <img src="assets/img/icons/gold_coin.png" alt="" width="24" height="24" />
            <span style="font-size:1rem">Gold</span>
          </div>
          <div class="gold-bonus-line">${first ? "First purchase" : "Repeat purchase"}${bonus ? ` · Includes ${format(bonus)} bonus Gold` : ""}</div>
          <div class="gold-seals-line">${format(item.baseGold)} base Gold · ${format(item.seals)} Sovereign Seals</div>
          ${priceAndAction(item)}
        </article>
      `;
    }).join("");
  }

  function renderShop() {
    renderBundles();
    renderGoldPacks();
  }

  async function checkRegion() {
    if (!apiBase || cfg.polar?.mode !== "live") {
      regionState = "offline";
      availability.textContent = "Checkout is currently unavailable.";
    } else {
      try {
        const response = await fetch(`${apiBase}/api/region`, { cache: "no-store", signal: AbortSignal.timeout(12000) });
        const data = await response.json().catch(() => ({}));
        if (response.status === 451 || data.restricted) {
          regionState = "restricted";
          availability.textContent = "Checkout is unavailable in your region.";
        } else if (response.ok && data.restricted === false) {
          regionState = "available";
          availability.textContent = "Checkout is available. Confirm your pilot and order before payment.";
        } else {
          throw new Error("Missing region status");
        }
      } catch (_) {
        regionState = "offline";
        availability.textContent = "We couldn’t check regional availability. Refresh the page to try again.";
      }
    }
    renderShop();
  }

  function openCheckout(sku) {
    if (regionState !== "available" || modal.open || !accountReady || pending.has(sku)) return;
    if (!profile) { location.assign("account.html?next=shop"); return; }
    const item = [...cat.shopBundles, ...cat.goldPacks].find((product) => product.sku === sku);
    if (!item) return;
    const expectedGold = item.perks ? null : item.baseGold + (claims.has(sku) ? item.repeatBonus : item.baseGold);
    const summary = item.perks
      ? item.perks.map(escapeHtml).join(" · ")
      : `${claims.has(sku) ? "Repeat purchase" : "First purchase"} · ${format(expectedGold)} Gold<br>
         Includes ${format(item.seals)} Sovereign Seals.`;

    modalBody.innerHTML = `
      <div class="panel-box" style="padding:16px;margin-bottom:16px">
        <strong>${escapeHtml(item.title)}</strong>
        <div class="shop-price">$${item.priceUsd.toFixed(2)} USD</div>
        <div style="margin-top:10px;font-size:0.9rem;color:var(--text-secondary)">${summary}</div>
      </div>
      <form id="polar-checkout-form" method="post">
        <div class="co-grid-2">
          <div class="form-group" style="min-width:0">
            <label for="co-pilot">Signed-in pilot</label>
            <input id="co-pilot" readonly value="${escapeHtml(profile.displayName)}" aria-describedby="co-hint" />
          </div>
          <div class="form-group" style="min-width:0">
            <label for="co-email">Receipt email (optional)</label>
            <input id="co-email" type="email" autocomplete="email" />
          </div>
        </div>
        <p id="co-hint" style="font-size:0.9rem;color:var(--text-secondary);margin:0 0 16px">Deliver to ${escapeHtml(profile.displayName)} · ${escapeHtml(profile.accountId)}. The receipt email does not change the recipient.</p>
        <label style="display:flex;align-items:flex-start;gap:10px;font-size:0.9rem;margin:0 0 16px;cursor:pointer">
          <input id="co-agree" type="checkbox" required style="margin-top:3px;accent-color:var(--gold)" />
          <span>I confirm that I’m outside Vietnam and other restricted regions. I agree to the
            <a href="terms.html" target="_blank" rel="noopener" style="color:var(--cyan);text-decoration:underline">Terms of Service</a>.
          </span>
        </label>
        <div id="co-error" class="status-msg err" role="alert" style="margin:0 0 14px;overflow-wrap:anywhere"></div>
        <button type="submit" class="btn btn-gold" style="width:100%;white-space:normal" id="co-submit-btn">Continue to Polar</button>
      </form>
    `;
    // Native dialog keeps focus in the order review and restores it when dismissed.
    modal.showModal();
    modal.classList.add("open");
    modal.querySelector(".modal-dialog").scrollTop = 0;
    byId("polar-checkout-form").addEventListener("submit", (event) => {
      event.preventDefault();
      createCheckout(item, expectedGold);
    });
  }

  async function createCheckout(item, expectedGold) {
    if (regionState !== "available" || pendingCheckout || !byId("co-agree").checked) return;
    const email = byId("co-email");
    const agree = byId("co-agree");
    const submit = byId("co-submit-btn");
    const error = byId("co-error");
    const recipient = profile.accountId;
    error.className = "status-msg err";
    if (!recipient) {
      error.textContent = "Sign in again to confirm the recipient.";
      error.classList.add("show");
      return;
    }

    const controller = new AbortController();
    pendingCheckout = controller;
    submit.disabled = agree.disabled = true;
    email.readOnly = true;
    const timer = setTimeout(() => controller.abort(), 25000);
    submit.textContent = "Checking order…";
    try {
      const response = await fetch(`${apiBase}/api/billing/polar/checkout`, {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json", Accept: "application/json", "X-Unbound-Pilot": recipient },
        body: JSON.stringify({
          pilotRef: recipient,
          sku: item.sku,
          expectedGold,
          email: email.value.trim() || null,
          returnBaseUrl: `${window.location.origin}${window.location.pathname}`
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.checkoutUrl) {
        if (["quote_changed","checkout_pending","already_owned","pilot_changed","pilot_mismatch"].includes(data.code)) {
          modal.close();
          profile = null;
          accountReady = false;
          renderShop();
          await checkPilot();
          availability.textContent = data.message || "Your shop changed. Review the updated offer before checkout.";
          return;
        } else if (response.status === 401) {
          error.textContent = "Your session ended. Sign in again and review your order.";
        } else if (response.status === 451) {
          regionState = "restricted";
          availability.textContent = "Checkout is unavailable in your region.";
          error.textContent = availability.textContent;
          renderShop();
        } else if (response.status >= 500 || data.code === "unknown_sku") {
          error.textContent = "Checkout for this item is temporarily unavailable. Please try again later.";
        } else {
          error.textContent = data.message || "Could not open checkout. Check the recipient and try again.";
        }
        error.classList.add("show");
        return;
      }
      if (modal.open && !controller.signal.aborted) {
        const url = new URL(data.checkoutUrl);
        if (url.protocol !== "https:" || !/(^|\.)polar\.sh$/.test(url.hostname) || data.pilotAccountId !== recipient) throw new Error();
        window.location.href = url.href;
      }
    } catch (_) {
      error.textContent = "Could not confirm checkout. Check your purchase history before trying again.";
      error.classList.add("show");
    } finally {
      clearTimeout(timer);
      if (pendingCheckout === controller) pendingCheckout = null;
      submit.disabled = agree.disabled = regionState !== "available";
      email.readOnly = false;
      submit.textContent = submit.disabled ? "Unavailable" : "Continue to Polar";
    }
  }

  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-buy-sku]");
    if (button && !button.disabled) openCheckout(button.dataset.buySku);
  });
  modal.querySelector("[data-close-modal]").addEventListener("click", () => modal.close());
  modal.addEventListener("click", (event) => { if (event.target === modal) modal.close(); });
  modal.addEventListener("close", () => {
    pendingCheckout?.abort();
    pendingCheckout = null;
    modal.classList.remove("open");
    modalBody.replaceChildren();
  });
  firstTimeToggle.addEventListener("change", renderGoldPacks);
  renderShop();
  checkPilot();
  checkRegion();
})();
