/**
 * Official Standalone Web Shop powered by POLAR Merchant of Record (Global USD · −30% Direct)
 * Flow:
 *   1. Browser checks GET /api/region (Cloudflare Edge geo-block excludes Vietnam)
 *   2. POST /api/billing/polar/checkout validates Pilot ID on AETHER-01 & creates Polar Checkout Session server-side
 *   3. Browser redirects straight to Polar Hosted Checkout (Visa, Mastercard, Apple Pay, Google Pay — PCI-DSS Level 1)
 *   4. Polar fires Standard Webhooks HMAC-SHA256 order.paid -> POST /api/billing/polar/webhook -> instant in-game credit
 */
(function initPolarWebShop() {
  const cat = window.UNBOUND_CATALOG;
  const cfg = window.UNBOUND_CONFIG || {};
  const polar = cfg.polar || { mode: "live", currency: "USD" };
  const apiBase = (cfg.apiBase || "").replace(/\/$/, "");
  if (!cat) return;

  const bundlesEl = document.getElementById("shop-bundles");
  const goldEl = document.getElementById("shop-gold");
  const returnBanner = document.getElementById("tebex-return-banner");
  const firstTimeToggle = document.getElementById("first-time-toggle");
  const pilotInput = document.getElementById("pilot-bind-input");
  const pilotBtn = document.getElementById("pilot-bind-btn");
  const pilotState = document.getElementById("pilot-bind-state");
  const modal = document.getElementById("checkout-modal");
  const modalBody = document.getElementById("checkout-modal-body");

  let linkedPilot = localStorage.getItem("unboundsuns_webshop_pilot") || "";
  if (pilotInput && linkedPilot) pilotInput.value = linkedPilot;
  let regionRestricted = false;

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  // Enforce Cloudflare Edge regional check (exclude Vietnam from web checkout)
  (async function checkRegion() {
    if (!apiBase) return;
    try {
      const r = await fetch(`${apiBase}/api/region`, { cache: "no-store" });
      if (!r.ok) return;
      const d = await r.json();
      regionRestricted = !!d.restricted;
      if (regionRestricted && returnBanner && !returnBanner.textContent.trim()) {
        returnBanner.className = "status-msg show err";
        returnBanner.innerHTML = "<strong>Region Restricted:</strong> Unbound Suns and its Official Web Shop are not available in Vietnam.";
      }
      if (regionRestricted) {
        renderBundles();
        renderGoldPacks();
      }
    } catch (_) {}
  })();

  // Handle Polar return query params
  (function handleReturnParams() {
    if (!returnBanner) return;
    const params = new URLSearchParams(window.location.search);
    const status = params.get("polar") || params.get("tebex");
    const sku = params.get("sku") || "";
    const pilot = params.get("pilot") || linkedPilot;
    if (status === "complete") {
      returnBanner.className = "status-msg show ok";
      returnBanner.innerHTML = `<strong>Checkout Completed!</strong> Order for <code>${escapeHtml(sku || "Citadel Package")}</code> is being credited automatically to Pilot <strong>${escapeHtml(pilot || "your account")}</strong> via verified Polar Webhook. Log in to AETHER-01 to see your Gold &amp; Sovereign Seals.`;
    } else if (status === "cancel") {
      returnBanner.className = "status-msg show info";
      returnBanner.textContent = "Checkout was cancelled — no charge was made. You can select another package anytime.";
    }
  })();

  function updatePilotBanner() {
    if (!pilotState) return;
    if (linkedPilot) {
      pilotState.innerHTML = `<span style="color:var(--green)">● Linked Pilot: <strong>${escapeHtml(linkedPilot)}</strong></span>`;
    } else {
      pilotState.innerHTML = `<span style="color:var(--text-muted)">Enter your exact in-game Pilot Username or Account ID for instant verified delivery.</span>`;
    }
  }

  if (pilotBtn && pilotInput) {
    pilotBtn.addEventListener("click", () => {
      const val = pilotInput.value.trim();
      if (!val || val.length < 3) {
        pilotState.innerHTML = `<span style="color:var(--red)">Please enter a valid Pilot Username or Account ID (min 3 characters).</span>`;
        return;
      }
      linkedPilot = val;
      localStorage.setItem("unboundsuns_webshop_pilot", linkedPilot);
      updatePilotBanner();
    });
  }
  updatePilotBanner();

  const SILVER_ICON = `<img src="assets/img/icons/silver_coin.png?v=20261121f" alt="Silver" title="Silver" class="silver-icon" />`;
  const GOLD_ICON = `<img src="assets/img/icons/gold_coin.png?v=20261121f" alt="Gold" title="Gold" class="gold-icon" />`;
  const ALLOY_ICON = `<img src="assets/img/icons/nano_alloy.png?v=20261121f" alt="Nano-Alloy" title="Nano-Alloy" class="alloy-icon" />`;

  function formatPerkCurrency(str) {
    return String(str)
      .replace(/\b([\d,]+)\s*Gold\b/g, `<span class="gold-amt">$1${GOLD_ICON}</span>`)
      .replace(/\b([\d,]+)\s*Silver\b/g, `<span class="silver-amt">$1${SILVER_ICON}</span>`)
      .replace(/\b([\d,]+)\s*Nano-Alloy\b/g, `<span class="alloy-amt">$1${ALLOY_ICON}</span>`);
  }

  const isStoreEnabled = () => polar.mode === "live" && !!apiBase && !regionRestricted;

  function buttonLabel() {
    if (regionRestricted) return "Unavailable in Region";
    return polar.mode === "live" ? "Checkout via Polar" : "Opening Soon";
  }

  function renderBundles() {
    if (!bundlesEl) return;
    bundlesEl.innerHTML = cat.shopBundles.map((b) => {
      const saved = (b.inAppUsd - b.priceUsd).toFixed(2);
      return `
        <article class="shop-card ${b.highlight ? "featured" : ""}">
          <span class="shop-badge">${b.badge}</span>
          <div class="shop-icon-wrap">
            <img src="${b.icon}" alt="${b.title}" loading="lazy" />
          </div>
          <h3>${b.title}</h3>
          <ul class="shop-perks">
            ${b.perks.map((p) => `<li>${formatPerkCurrency(p)}</li>`).join("")}
          </ul>
          <div class="shop-footer">
            <div>
              <div class="price-compare">
                <span class="price-old">$${b.inAppUsd.toFixed(2)}</span>
                <span class="price-save">−${b.discountPct}% · SAVE $${saved}</span>
              </div>
              <div class="shop-price">$${b.priceUsd.toFixed(2)} <span style="font-size:0.75rem;color:var(--text-muted)">USD</span></div>
            </div>
            <button type="button" class="btn ${b.highlight ? "btn-gold" : "btn-cyan"} btn-sm" data-buy-sku="${b.sku}" ${regionRestricted ? "disabled" : ""}>${buttonLabel()}</button>
          </div>
        </article>
      `;
    }).join("");
  }

  function renderGoldPacks() {
    if (!goldEl) return;
    const isFirst = !firstTimeToggle || firstTimeToggle.checked;

    goldEl.innerHTML = cat.goldPacks.map((g) => {
      const bonusGold = isFirst ? g.baseGold : g.repeatBonus;
      const totalGold = g.baseGold + bonusGold;
      const saved = (g.inAppUsd - g.priceUsd).toFixed(2);
      const bonusLabel = isFirst
        ? `2× FIRST-TIME BONUS (+${g.baseGold.toLocaleString()} GOLD)`
        : (g.repeatBonus > 0 ? `+${g.repeatBonus.toLocaleString()} REPEAT BONUS GOLD` : `STANDARD TOP-UP RESERVE`);

      return `
        <article class="shop-card ${g.popular ? "featured" : ""}">
          <span class="shop-badge">${g.badge}</span>
          <div class="gold-amount">${totalGold.toLocaleString()} <img src="assets/img/icons/gold_coin.png?v=20261121f" alt="Gold" title="Gold" class="gold-icon" style="width:24px;height:24px;vertical-align:-4px" /> <span style="font-size:1rem;color:var(--gold)">GOLD</span></div>
          <div class="gold-bonus-line">${bonusLabel}</div>
          <div class="gold-seals-line">Base ${g.baseGold.toLocaleString()} Gold · Includes <strong style="color:#fff">+${g.seals.toLocaleString()} Sovereign Seals (◊)</strong></div>
          <div style="font-family:var(--font-display);font-size:0.95rem;color:var(--text-secondary);margin-bottom:16px">${g.title}</div>
          <div class="shop-footer" style="margin-top:auto">
            <div>
              <div class="price-compare">
                <span class="price-old">$${g.inAppUsd.toFixed(2)}</span>
                <span class="price-save">−${g.discountPct}% · SAVE $${saved}</span>
              </div>
              <div class="shop-price">$${g.priceUsd.toFixed(2)}</div>
            </div>
            <button type="button" class="btn ${g.popular ? "btn-gold" : "btn-cyan"} btn-sm" data-buy-sku="${g.sku}" ${regionRestricted ? "disabled" : ""}>${buttonLabel()}</button>
          </div>
        </article>
      `;
    }).join("");
  }

  function getItemBySku(sku) {
    const bundle = cat.shopBundles.find((b) => b.sku === sku);
    const gold = cat.goldPacks.find((g) => g.sku === sku);
    const item = bundle || gold;
    if (!item) return null;
    const isFirst = !firstTimeToggle || firstTimeToggle.checked;
    const deliverySummary = bundle
      ? bundle.perks.join(" · ")
      : `${(gold.baseGold + (isFirst ? gold.baseGold : gold.repeatBonus)).toLocaleString()} Total Gold + ${gold.seals.toLocaleString()} Sovereign Seals (◊)`;
    return { item, bundle, gold, deliverySummary, saved: (item.inAppUsd - item.priceUsd).toFixed(2) };
  }

  function openCheckout(sku) {
    if (!modal || !modalBody || regionRestricted) return;
    const ctx = getItemBySku(sku);
    if (!ctx) return;
    const { item, deliverySummary, saved } = ctx;
    const live = isStoreEnabled();

    modalBody.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;padding-right:46px">
        <div class="eyebrow gold">POLAR GLOBAL CHECKOUT</div>
        <span class="card-brand-pill">${live ? "POLAR SECURE" : "RESTRICTED"}</span>
      </div>

      <div class="panel-box" style="padding:16px;margin-bottom:16px;border-color:rgba(240,185,86,0.34)">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:14px;flex-wrap:wrap">
          <div>
            <strong style="font-family:var(--font-display);font-size:1.08rem;display:block">${item.title}</strong>
            <span style="font-size:0.84rem;color:var(--text-secondary)">Server SKU: <code>${item.sku}</code></span>
          </div>
          <div style="text-align:right">
            <div class="price-compare" style="justify-content:flex-end">
              <span class="price-old">$${item.inAppUsd.toFixed(2)}</span>
              <span class="price-save">SAVE $${saved} (−30%)</span>
            </div>
            <div style="font-family:var(--font-display);font-size:1.45rem;font-weight:900;color:var(--gold-bright)">$${item.priceUsd.toFixed(2)} USD</div>
          </div>
        </div>
        <div style="margin-top:10px;padding-top:10px;border-top:1px solid rgba(116,178,255,0.12);font-size:0.85rem;color:var(--text-secondary)">
          <strong style="color:var(--cyan)">Fulfillment:</strong> ${deliverySummary}
        </div>
      </div>

      <div id="co-stage">
        <form id="polar-checkout-form" novalidate>
          <div class="co-grid-2">
            <div class="form-group">
              <label for="co-pilot">Target Pilot Username / Account ID *</label>
              <input id="co-pilot" type="text" required placeholder="e.g. CommanderVance" value="${escapeHtml(linkedPilot)}" />
              <div class="field-err" id="err-pilot"></div>
            </div>
            <div class="form-group">
              <label for="co-email">Receipt Email (Optional)</label>
              <input id="co-email" type="email" placeholder="pilot@example.com" />
              <div class="field-err" id="err-email"></div>
            </div>
          </div>

          <div class="panel-box" style="padding:14px;margin-bottom:14px;background:rgba(4,9,20,0.75)">
            <div style="font-family:var(--font-tech);font-size:0.78rem;letter-spacing:0.14em;color:var(--cyan);margin-bottom:8px">HOSTED BY POLAR (MERCHANT OF RECORD · ZERO CARD DATA ON GAME SERVER)</div>
            <div class="visa-badges">
              <span class="visa-badge">VISA</span>
              <span class="visa-badge">MASTERCARD</span>
              <span class="visa-badge">APPLE PAY</span>
              <span class="visa-badge">GOOGLE PAY</span>
              <span class="visa-badge">GLOBAL TAX HANDLED</span>
            </div>
          </div>

          <label style="display:flex;align-items:flex-start;gap:10px;font-size:0.86rem;color:var(--text-secondary);margin:8px 0 16px;cursor:pointer">
            <input id="co-agree" type="checkbox" style="margin-top:3px;accent-color:var(--gold)" checked />
            <span>I confirm I am located outside restricted regions (Vietnam excluded) and accept the <a href="terms.html" target="_blank" style="color:var(--cyan);text-decoration:underline">Terms of Service</a>.</span>
          </label>

          <div id="co-error" class="status-msg err" style="margin:0 0 14px"></div>

          <button type="submit" class="btn btn-gold" style="width:100%" id="co-submit-btn" ${live ? "" : "disabled"}>
            Continue to Polar Secure Checkout ($${item.priceUsd.toFixed(2)} USD)
          </button>

          <div style="margin-top:12px;text-align:center;font-size:0.79rem;color:var(--text-muted)">
            Merchant of Record: Polar Software Inc. · Verified Standard Webhooks Fulfillment to AETHER-01
          </div>
        </form>
      </div>
    `;

    modal.classList.add("open");
    wirePolarForm(ctx);
  }

  function wirePolarForm(ctx) {
    const form = document.getElementById("polar-checkout-form");
    if (!form) return;

    const elPilot = document.getElementById("co-pilot");
    const elEmail = document.getElementById("co-email");
    const elAgree = document.getElementById("co-agree");
    const elErr = document.getElementById("co-error");
    const elBtn = document.getElementById("co-submit-btn");

    const showErr = (msg) => {
      if (!elErr) return;
      elErr.className = "status-msg show err";
      elErr.textContent = msg;
    };

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      form.querySelectorAll(".field-err").forEach((el) => (el.textContent = ""));
      if (elErr) { elErr.className = "status-msg err"; elErr.textContent = ""; }

      if (regionRestricted) {
        showErr("Purchases are not available in Vietnam.");
        return;
      }
      if (!elAgree.checked) {
        showErr("Please accept the Terms of Service and region confirmation to proceed.");
        return;
      }

      const pilot = elPilot.value.trim();
      const email = elEmail.value.trim();
      if (pilot.length < 3) {
        const ep = document.getElementById("err-pilot");
        if (ep) ep.textContent = "Target Pilot Username / Account ID is required (min 3 characters).";
        return;
      }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        const ee = document.getElementById("err-email");
        if (ee) ee.textContent = "Invalid email format.";
        return;
      }

      linkedPilot = pilot;
      localStorage.setItem("unboundsuns_webshop_pilot", linkedPilot);
      if (pilotInput) pilotInput.value = linkedPilot;
      updatePilotBanner();

      elBtn.disabled = true;
      elBtn.textContent = "Verifying Pilot & Creating Polar Checkout…";
      try {
        const returnBaseUrl = `${window.location.origin}${window.location.pathname}`;
        const resp = await fetch(`${apiBase}/api/billing/polar/checkout`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            pilotRef: pilot,
            sku: ctx.item.sku,
            email: email || null,
            returnBaseUrl
          })
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data.checkoutUrl) {
          throw new Error(data.message || data.code || `Checkout initialization failed (HTTP ${resp.status}).`);
        }
        window.location.href = data.checkoutUrl;
      } catch (err) {
        elBtn.disabled = false;
        elBtn.textContent = `Continue to Polar Secure Checkout ($${ctx.item.priceUsd.toFixed(2)} USD)`;
        showErr(err.message || "Could not initialize Polar checkout.");
      }
    });
  }

  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-buy-sku]");
    if (btn && !btn.disabled) openCheckout(btn.dataset.buySku);
  });

  if (modal) {
    const close = () => modal.classList.remove("open");
    modal.querySelector("[data-close-modal]")?.addEventListener("click", close);
    modal.addEventListener("click", (e) => { if (e.target === modal) close(); });
  }

  firstTimeToggle?.addEventListener("change", renderGoldPacks);
  renderBundles();
  renderGoldPacks();
})();
