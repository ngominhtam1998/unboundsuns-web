(function initAccountAndSupport() {
  const cfg = window.UNBOUND_CONFIG || {};
  const apiBase = (cfg.apiBase || "").replace(/\/$/, "");
  const byId = (id) => document.getElementById(id);

  function showMsg(el, cls, text) {
    el.className = `status-msg show ${cls}`;
    el.textContent = text;
  }

  function showRows(el, rows) {
    const group = document.createElement("div");
    group.className = "dossier-rows";
    group.style.marginBottom = "0";
    for (const [label, value] of rows) {
      if (value == null || value === "") continue;
      const row = document.createElement("div");
      row.className = "dossier-row";
      const key = document.createElement("span");
      key.textContent = label;
      const item = document.createElement("strong");
      item.textContent = typeof value === "number" ? value.toLocaleString("en-US") : value;
      row.append(key, item);
      group.append(row);
    }
    el.replaceChildren(group);
  }

  const healthBox = byId("shard-health-box");
  if (healthBox) {
    healthBox.textContent = apiBase ? "Checking server status…" : "Server status unavailable.";
    if (apiBase) {
      fetch(`${apiBase}/health`, { cache: "no-store" })
        .then(async (response) => {
          if (response.status === 451) {
            healthBox.textContent = "The game is unavailable in your region.";
            return;
          }
          const data = await response.json();
          const world = data.openWorldUdp;
          if (!response.ok || data.status !== "ok" || typeof world?.running !== "boolean") {
            throw new Error("Missing server status");
          }
          showRows(healthBox, [
            ["Open world", world.running ? "Online" : "Offline"],
            ["Pilots online", world.running ? world.peers : null],
            ["Pilots per sector", world.maxPeersPerZone]
          ]);
        })
        .catch(() => { healthBox.textContent = "Could not check server status. Try again later."; });
    }
  }

  const authForm = byId("pilot-auth-form");
  if (authForm) {
    const mode = byId("auth-mode"), user = byId("auth-user"), pass = byId("auth-pass");
    const signed = byId("signed-in"), title = byId("auth-title"), msg = byId("pilot-auth-msg");
    const value = id => byId(id).value;
    const wantsShop = new URLSearchParams(location.search).get("next") === "shop";
    const emailUnavailable = "Automatic recovery is currently unavailable. Contact support for account help.";
    let emailEnabled = false, resetting = false, busy = false, active = false;
    let accountId = "", orderRequest = 0;
    function sessionChanged() {
      // Only publish an event, never a pilot ID or a token.
      try { localStorage.setItem("unbound-session-event", crypto.randomUUID()); } catch {}
    }
    window.addEventListener("storage", event => {
      if (event.key !== "unbound-session-event") return;
      panelReset();
      signed.hidden = true;
      location.reload();
    });
    const note = (el, kind, text) => {
      showMsg(el, kind, text);
      el.focus({preventScroll:true});
      el.scrollIntoView({block:"nearest"});
    };
    function clear(el) {
      el.textContent = "";
      el.className = "status-msg";
    }
    async function api(route, body) {
      if (!apiBase) throw new Error("Please open the official Unbound Suns website.");
      let response, data;
      try {
        response = await fetch(apiBase + "/api/" + route, {
          method: body ? "POST" : "GET", cache: "no-store", credentials: "same-origin",
          headers: { ...(body ? { "Content-Type": "application/json" } : {}),
                     ...(accountId ? { "X-Unbound-Pilot": accountId } : {}) },
          body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15000)
        });
        data = await response.json().catch(() => null);
      } catch {
        throw new Error("Could not reach the server. Check your connection and try again.");
      }
      if (!response.ok || !data) {
        const message = response.status === 429 ? "Too many attempts. Wait a few minutes before trying again."
          : data?.code === "email_disabled" ? emailUnavailable
          : data?.message || "The server could not complete this request. Please try again.";
        throw Object.assign(new Error(message), { status: response.status, code:data?.code });
      }
      return data;
    }
    function run(target, task) {
      if (busy) return;
      busy = true;
      const panel = title.parentElement;
      panel.setAttribute("aria-busy", "true");
      panel.inert = true;
      clear(target);
      Promise.resolve().then(task).catch(err => {
        if (active && (err.code === "pilot_changed" || (err.status === 401 && target === msg))) {
          signInScreen("login");
          note(msg, "err", "This session ended. Sign in again.");
        } else note(target, "err", err.message);
      }).finally(() => {
        busy = false;
        panel.inert = false;
        panel.removeAttribute("aria-busy");
      });
    }
    function field(id, visible) {
      const input = byId(id);
      input.closest(".form-group").hidden = input.disabled = !visible;
      input.required = visible;
      if (!visible) input.value = "";
    }
    function syncMode(codeStep = false) {
      resetting = codeStep;
      clear(msg);
      const create = mode.value === "register", forgot = mode.value === "forgot";
      const canReset = forgot && emailEnabled;
      const label = create ? "Create account" : !forgot ? "Sign in" : resetting ? "Reset password" : "Send recovery code";
      title.textContent = forgot ? "Password recovery" : create ? "Create a pilot" : "Pilot sign-in";
      byId("auth-submit").textContent = label;
      byId("auth-submit").hidden = forgot && !emailEnabled;
      byId("forgot-link").hidden = mode.value !== "login";
      byId("support-link").hidden = !forgot;
      byId("new-code").hidden = !resetting;
      byId("auth-hint").hidden = !create;
      field("auth-user", !forgot || canReset);
      field("reset-email", canReset);
      field("reset-code", resetting);
      field("auth-pass", !forgot || resetting);
      field("auth-confirm", create || resetting);
      user.maxLength = create ? 24 : 32;
      user.readOnly = byId("reset-email").readOnly = resetting;
      pass.value = byId("auth-confirm").value = byId("reset-code").value = "";
      pass.autocomplete = create || resetting ? "new-password" : "current-password";
      byId("auth-pass-label").textContent = resetting ? "New password" : "Password";
      const help = byId("access-help");
      help.hidden = !forgot && !create && !wantsShop && location.hash !== "#security";
      help.textContent = forgot ? !emailEnabled ? emailUnavailable : resetting
        ? "Enter the code within 10 minutes. Check your spam folder too."
        : "Use the address verified in Account security. If you have no verified email, contact support."
        : create ? emailEnabled ? "After creating your account, verify an email under Account security to enable recovery."
          : "Email recovery is not available yet. Keep your password safe."
        : wantsShop ? "Sign in to shop for your own pilot." : emailEnabled ? "Sign in to manage your password and recovery email." : "Sign in to manage your password.";
    }
    function signInScreen(action) {
      active = false;
      accountId = "";
      signed.hidden = true;
      authForm.hidden = false;
      panelReset();
      mode.value = action;
      syncMode();
    }
    function panelReset() {
      ++orderRequest;
      title.parentElement.querySelectorAll("form").forEach(form => form.reset());
      ["change-msg", "email-msg"].forEach(id => clear(byId(id)));
      ["pilot-profile-out", "orders-list", "email-state"].forEach(id => byId(id).replaceChildren());
      byId("orders").open = false;
      byId("verify-email").hidden = true;
    }
    async function loadOrders() {
      const pilot = accountId, request = ++orderRequest;
      if (!pilot) return;
      const out = byId("orders-list");
      out.textContent = "Loading purchases…";
      try {
        const {orders,accountId:owner} = await api("billing/history");
        if (request !== orderRequest || pilot !== accountId) return;
        if (owner !== pilot) throw Object.assign(new Error("The signed-in pilot changed. Refresh the page."), {code:"pilot_changed"});
        const cat = window.UNBOUND_CATALOG;
        const products = [...cat.shopBundles, ...cat.goldPacks];
        out.textContent = orders.length ? "Your latest purchases" : "No purchases on this account yet.";
        const states = {review:"Under review", delivered:"Delivered", pending:"Awaiting payment confirmation", reversed:"Reversed by provider"};
        for (const order of orders) {
          const entry = document.createElement("article");
          const heading = document.createElement("strong");
          const date = document.createElement("time");
          const ref = document.createElement("small");
          const product = products.find(p => p.sku === order.sku);
          heading.textContent = (product?.title || order.sku) + " · " + (states[order.status] || "Updating");
          if (order.status === "review") heading.className = "review";
          const stamp = new Date(order.createdAt * 1000);
          date.dateTime = stamp.toISOString();
          date.textContent = stamp.toLocaleString();
          ref.textContent = "Support reference " + order.reference;
          entry.append(date, heading);
          if (order.status === "delivered") {
            const grants = [[order.gold,"Gold"],[order.seals,"Seals"],[order.silver,"Silver"],[order.vipDays,"Premium days"]];
            entry.append(grants.filter(([n])=>n>0).map(([n,label])=>n.toLocaleString("en-US")+" "+label).join(" · "));
          }
          entry.append(ref);
          out.append(entry);
        }
      } catch (err) {
        if (request !== orderRequest || pilot !== accountId) return;
        if (err.code === "pilot_changed" || err.status === 401) {
          signInScreen("login");
          note(msg,"err","Your session changed. Refresh the page to load the current pilot.");
        } else out.textContent = err.message;
      }
    }
    function setEmail(status) {
      const enabled = status?.emailEnabled;
      byId("email-state").textContent = status?.emailVerified ? "Verified · " + status.maskedEmail : enabled
        ? "Verify an email you control to recover this account. Never share a code." : emailUnavailable;
      byId("link-email").hidden = !enabled || status?.emailVerified;
      byId("verify-email").hidden = true;
    }
    async function showAccount(profile, created = false) {
      authForm.hidden = true;
      signed.hidden = false;
      active = true;
      accountId = profile.accountId;
      panelReset();
      title.textContent = profile.displayName;
      showRows(byId("pilot-profile-out"), [
        ["Account ID", profile.accountId], ["Silver", profile.credits], ["Gold", profile.gold],
        ["Sovereign Seals", profile.sovereignSeals], ["Station", profile.stationId || profile.station]
      ]);
      if (created) showMsg(msg, "ok", "Your pilot is ready.");
      const status = await api("auth/status").catch(err => {
        if (err.code === "pilot_changed" || err.status === 401) throw err;
        return null;
      });
      emailEnabled = !!status?.emailEnabled;
      setEmail(status);
      byId("security").open = location.hash === "#security" || (created && emailEnabled);
      byId("orders").open = location.hash === "#orders";
      if (wantsShop && !created) { location.replace("shop.html"); return; }
      const focus = byId("orders").open ? byId("orders") : location.hash === "#security" ? byId("security") : title;
      focus.scrollIntoView({block:"start"});
    }
    mode.onchange = () => syncMode();
    byId("forgot-link").onclick = () => { mode.value = "forgot"; syncMode(); };
    byId("new-code").onclick = () => syncMode();
    authForm.onsubmit = event => {
      event.preventDefault();
      run(msg, async () => {
        const username = user.value.trim(), password = pass.value;
        const create = mode.value === "register";
        if (create && !/^[A-Za-z0-9_-]{3,24}$/.test(username)) throw new Error(byId("auth-hint").textContent);
        if ((create || resetting) && password !== value("auth-confirm")) throw new Error("Passwords do not match.");
        if (mode.value === "forgot") {
          const email = value("reset-email").trim();
          if (!resetting) {
            await api("auth/forgot-password", { username, email });
            syncMode(true);
            note(msg, "info", "If the details match a verified account, a recovery code will arrive by email.");
          } else {
            await api("auth/reset-password", {username,email,code:value("reset-code"),newPassword:password});
            signInScreen("login");
            note(msg,"ok","Password reset. Sign in with your new password.");
          }
          return;
        }
        const data = await api(create ? "auth/register" : "auth/login", {username,password});
        sessionChanged();
        pass.value = byId("auth-confirm").value = "";
        try {
          const profile = await api("me");
          if (!profile.accountId || data.accountId !== profile.accountId) throw new Error();
          await showAccount(profile,create);
        } catch {
          signInScreen("login");
          note(msg,"err",(create ? "Account created. " : "") + "Could not load your profile. Please sign in again.");
        }
      });
    };
    byId("logout").onclick = () => run(msg, async () => {
      await api("auth/logout",{});
      sessionChanged();
      signInScreen("login");
      note(msg,"ok","Signed out of this browser.");
    });
    byId("change-pass").onsubmit = event => {
      event.preventDefault();
      run(byId("change-msg"),async () => {
        const currentPassword = value("old-pass"), newPassword = value("new-pass");
        if (newPassword !== value("new-confirm")) throw new Error("Passwords do not match.");
        await api("auth/change-password", {currentPassword,newPassword});
        sessionChanged();
        signInScreen("login");
        note(msg,"ok","Password changed. Please sign in again on all devices.");
      });
    };
    const emailMsg = byId("email-msg");
    byId("link-email").onsubmit = event => {
      event.preventDefault();
      run(emailMsg,async () => {
        await api("auth/email/request",{currentPassword:value("link-pass"),email:value("link-address").trim()});
        byId("link-pass").value = "";
        byId("link-email").hidden = true;
        byId("verify-email").hidden = false;
        note(emailMsg,"info","Check your email for an 8-digit code. It is valid for 10 minutes.");
      });
    };
    byId("change-address").onclick = () => {
      byId("verify-email").hidden = true;
      byId("verify-code").value = "";
      byId("link-email").hidden = false;
      clear(emailMsg);
    };
    byId("verify-email").onsubmit = event => {
      event.preventDefault();
      run(emailMsg,async () => {
        await api("auth/email/verify",{code:value("verify-code")});
        byId("verify-email").reset();
        setEmail(await api("auth/status"));
        note(emailMsg,"ok","Email verified. You can now recover your password.");
      });
    };
    byId("orders").ontoggle = () => { if (byId("orders").open) loadOrders(); };
    byId("refresh-orders").onclick = loadOrders;
    window.addEventListener("pageshow", e => { if (e.persisted) location.reload(); });
    run(msg, async () => {
      const me = await api("me").catch(() => null);
      const status = me?.accountId ? null : await api("auth/status").catch(() => null);
      emailEnabled = !!status?.emailEnabled;
      if (me?.accountId) {
        await showAccount(me);
        if (location.hash === "#forgot") {
          byId("security").open = true;
          note(msg, "info", emailEnabled ? "Already signed in. Change your password below or sign out to request a recovery code." : "Already signed in. Change your password below. Automatic recovery is currently unavailable.");
        }
        return;
      }
      signInScreen(location.hash === "#forgot" ? "forgot" : "login");
    });
  }

  const faqMount = byId("faq-list");
  const faqs = window.UNBOUND_CATALOG?.faqs;
  if (faqMount && faqs) {
    faqs.forEach(({ q, a }, index) => {
      const item = document.createElement("div");
      const button = document.createElement("button");
      const question = document.createElement("span");
      const icon = document.createElement("span");
      const answer = document.createElement("div");
      item.className = "faq-item";
      button.type = "button";
      button.className = "faq-q";
      question.textContent = q;
      icon.setAttribute("aria-hidden", "true");
      icon.style.color = "var(--cyan)";
      answer.id = `faq-answer-${index}`;
      answer.className = "faq-a";
      answer.textContent = a;
      button.setAttribute("aria-controls", answer.id);
      function setOpen(open) {
        item.classList.toggle("open", open);
        button.setAttribute("aria-expanded", String(open));
        icon.textContent = open ? "−" : "+";
      }
      setOpen(index === 0);
      button.addEventListener("click", () => setOpen(!item.classList.contains("open")));
      button.append(question, icon);
      item.append(button, answer);
      faqMount.append(item);
    });
  }

  const supportForm = byId("support-form");
  if (supportForm) {
    const submit = supportForm.querySelector('button[type="submit"]');
    const msg = byId("support-msg");
    const category = byId("sup-cat");
    const pilot = byId("sup-pilot");
    const contact = byId("sup-contact");
    const details = byId("sup-msg");
    supportForm.addEventListener("input", () => { msg.replaceChildren(); msg.className = "status-msg"; });
    const email = byId("support-email");
    if (cfg.supportEmail) email.href = `mailto:${cfg.supportEmail}`;
    const hints = {
      bug: "Include your device, game version and steps to reproduce the problem.",
      account: "Tell us what you tried and include the exact error message.",
      billing: "Include your order reference, date of purchase and the item you bought.",
      beta: "Tell us your platform, region and which step is blocking you.",
      anticheat: "Include the time, sector and what happened.",
      data_deletion: "Describe your deletion request. Once completed, deletion is permanent and includes your ships and currencies."
    };
    const topic = new URLSearchParams(window.location.search).get("category");
    if ([...category.options].some((option) => option.value === topic)) category.value = topic;
    function syncCategory() {
      contact.required = ["account","billing","data_deletion"].includes(category.value);
      byId("contact-optional").hidden = contact.required;
      pilot.required = category.value === "data_deletion";
      byId("pilot-optional").hidden = pilot.required;
      byId("support-hint").textContent = hints[category.value];
      submit.textContent = pilot.required ? "Request deletion" : "Send report";
    }
    syncCategory();
    category.addEventListener("change", syncCategory);

    supportForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (submit.disabled) return;
      const type = category.value;
      const name = pilot.value.trim();
      const message = details.value.trim();
      if (pilot.required && !name) {
        showMsg(msg, "err", "Enter the username or account ID for this request.");
        pilot.focus();
        return;
      }
      if (message.length < 10) {
        showMsg(msg, "err", "Please describe your request in at least 10 characters.");
        details.focus();
        return;
      }

      if (apiBase) {
        submit.disabled = category.disabled = true;
        contact.readOnly = pilot.readOnly = details.readOnly = true;
        showMsg(msg, "info", "Sending your report…");
        try {
          const response = await fetch(`${apiBase}/api/feedback`, {
            method: "POST", signal: AbortSignal.timeout(15000),
            headers: { "Content-Type": "application/json" },
            // FeedbackRequest stores no category field. Keep the topic in the 1,000-character message.
            body: JSON.stringify({
              pilotName: name || "WebVisitor",
              zoneId: "web_portal",
              message: `[${type}]${contact.value.trim() ? " Reply email " + contact.value.trim() : ""}\n${message}`
            })
          });
          if (response.status === 429) {
            showMsg(msg, "err", "Too many requests. Wait a minute before sending another report.");
            return;
          }
          const data = await response.json();
          if (response.ok && data.id) {
            showMsg(msg, "ok", `Report received. Keep this reference for follow-up — ${data.id}`);
            supportForm.reset();
            category.value = type;
            syncCategory();
            return;
          }
        } catch (_) {
          // Keep the original text available for email.
        } finally {
          submit.disabled = category.disabled = false;
          contact.readOnly = pilot.readOnly = details.readOnly = false;
        }
      }

      const subject = encodeURIComponent(`[Unbound Suns] ${category.selectedOptions[0].text}`);
      const body = encodeURIComponent(`Pilot: ${name || "N/A"}\n\n${message}`);
      showMsg(msg, "err", "We couldn’t confirm delivery. You can send your report by email instead.");
      const link = document.createElement("a");
      link.href = `${email.href}?subject=${subject}&body=${body}`;
      link.className = "btn btn-cyan btn-sm";
      link.style.marginTop = "10px";
      link.textContent = "Draft email";
      msg.append(document.createElement("br"), link);
    });
  }
})();
