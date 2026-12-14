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
  const pilotInput = byId("pilot-bind-input");
  const pilotState = byId("pilot-bind-state");
  const clearButton = byId("pilot-clear-btn");
  const modal = byId("checkout-modal");
  const modalBody = byId("checkout-modal-body");
  const pilotKey = "unboundsuns_webshop_pilot";
  let linkedPilot = "";
  let regionState = "checking";
  let pendingCheckout = null;

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  const format = (amount) => amount.toLocaleString("en-US");

  function updatePilotBanner(saved = true) {
    pilotInput.value = linkedPilot;
    pilotState.textContent = linkedPilot
      ? `${saved ? "Saved in this browser" : "Selected for this visit"} · ${linkedPilot}`
      : "Save a username or account ID in this browser, or enter it at checkout.";
    clearButton.hidden = !linkedPilot;
    clearButton.style.display = linkedPilot ? "inline-flex" : "none";
  }

  function savePilot(value) {
    linkedPilot = value;
    let saved = true;
    try {
      if (value) localStorage.setItem(pilotKey, value);
      else localStorage.removeItem(pilotKey);
    } catch (_) {
      saved = false;
    }
    updatePilotBanner(saved);
  }

  try { linkedPilot = localStorage.getItem(pilotKey) || ""; } catch (_) { /* Storage is optional. */ }
  updatePilotBanner();
  byId("pilot-bind-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const value = pilotInput.value.trim();
    if (value.length < 3) {
      pilotState.textContent = "Enter a username or account ID of at least 3 characters.";
      pilotInput.focus();
      return;
    }
    savePilot(value);
  });
  clearButton.addEventListener("click", () => {
    savePilot("");
    pilotInput.focus();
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
    const active = regionState === "available";
    const label = active ? "Review" : regionState === "checking" ? "Checking…" : "Unavailable";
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
    const first = firstTimeToggle.checked;
    goldEl.innerHTML = cat.goldPacks.map((item) => {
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
        const response = await fetch(`${apiBase}/api/region`, { cache: "no-store" });
        const data = await response.json().catch(() => ({}));
        if (response.status === 451 || data.restricted) {
          regionState = "restricted";
          availability.textContent = "Checkout is unavailable in your region.";
        } else if (response.ok && data.restricted === false) {
          regionState = "available";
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
    if (regionState !== "available" || modal.open) return;
    const item = [...cat.shopBundles, ...cat.goldPacks].find((product) => product.sku === sku);
    if (!item) return;
    const summary = item.perks
      ? item.perks.map(escapeHtml).join(" · ")
      : `First purchase of this pack · ${format(2 * item.baseGold)} Gold<br>
         Repeat purchase · ${format(item.baseGold + item.repeatBonus)} Gold<br>
         Both include ${format(item.seals)} Sovereign Seals.<br>
         Your account history determines the bonus.`;

    modalBody.innerHTML = `
      <div class="panel-box" style="padding:16px;margin-bottom:16px">
        <strong>${escapeHtml(item.title)}</strong>
        <div class="shop-price">$${item.priceUsd.toFixed(2)} USD</div>
        <div style="margin-top:10px;font-size:0.9rem;color:var(--text-secondary)">${summary}</div>
      </div>
      <form id="polar-checkout-form" method="post">
        <div class="co-grid-2">
          <div class="form-group" style="min-width:0">
            <label for="co-pilot">Username or account ID</label>
            <input id="co-pilot" type="text" required minlength="3" maxlength="64" autocomplete="off"
              autocapitalize="none" spellcheck="false" value="${escapeHtml(pilotInput.value.trim())}" aria-describedby="co-hint" />
          </div>
          <div class="form-group" style="min-width:0">
            <label for="co-email">Receipt email (optional)</label>
            <input id="co-email" type="email" autocomplete="email" />
          </div>
        </div>
        <p id="co-hint" style="font-size:0.9rem;color:var(--text-secondary);margin:0 0 16px">Double-check the recipient. Items go to the account entered above.</p>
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
      createCheckout(item);
    });
  }

  async function createCheckout(item) {
    if (regionState !== "available" || pendingCheckout || !byId("co-agree").checked) return;
    const pilot = byId("co-pilot");
    const email = byId("co-email");
    const agree = byId("co-agree");
    const submit = byId("co-submit-btn");
    const error = byId("co-error");
    const recipient = pilot.value.trim();
    error.className = "status-msg err";
    if (recipient.length < 3) {
      error.textContent = "Enter a username or account ID of at least 3 characters.";
      error.classList.add("show");
      pilot.focus();
      return;
    }

    const controller = new AbortController();
    pendingCheckout = controller;
    submit.disabled = agree.disabled = true;
    pilot.readOnly = email.readOnly = true;
    submit.textContent = "Checking order…";
    try {
      const response = await fetch(`${apiBase}/api/billing/polar/checkout`, {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          pilotRef: recipient,
          sku: item.sku,
          email: email.value.trim() || null,
          returnBaseUrl: `${window.location.origin}${window.location.pathname}`
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.checkoutUrl) {
        if (response.status === 451) {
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
        window.location.href = data.checkoutUrl;
      }
    } catch (_) {
      error.textContent = "Could not connect to checkout. Please try again.";
      error.classList.add("show");
    } finally {
      if (pendingCheckout === controller) pendingCheckout = null;
      submit.disabled = agree.disabled = regionState !== "available";
      pilot.readOnly = email.readOnly = false;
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
  checkRegion();
})();
