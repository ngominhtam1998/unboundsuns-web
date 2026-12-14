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
    const mode = byId("auth-mode");
    const user = byId("auth-user");
    const pass = byId("auth-pass");
    const submit = authForm.querySelector('button[type="submit"]');
    const msg = byId("pilot-auth-msg");
    const profile = byId("pilot-profile-out");

    function clearProfile() {
      msg.className = "status-msg";
      msg.textContent = "";
      profile.replaceChildren();
    }

    function syncMode() {
      clearProfile();
      const register = mode.value === "register";
      submit.textContent = register ? "Create account" : "Sign in";
      byId("auth-hint").hidden = !register;
      user.maxLength = register ? 24 : 32;
      pass.autocomplete = register ? "new-password" : "current-password";
    }
    syncMode();
    mode.addEventListener("change", syncMode);
    user.addEventListener("input", clearProfile);

    authForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (submit.disabled) return;
      clearProfile();
      const register = mode.value === "register";
      const username = user.value.trim();
      const password = pass.value;
      if (username.length < 3 || (register && !/^[A-Za-z0-9_-]{3,24}$/.test(username))) {
        showMsg(msg, "err", register ? byId("auth-hint").textContent : "Enter a username of at least 3 characters.");
        user.focus();
        return;
      }
      if (!apiBase) {
        showMsg(msg, "info", "Web sign-in is unavailable. Please use the game to access your account.");
        return;
      }

      submit.disabled = mode.disabled = true;
      user.readOnly = pass.readOnly = true;
      showMsg(msg, "info", register ? "Creating your account…" : "Signing in…");
      let authenticated = false;
      try {
        const endpoint = register ? "/api/auth/register" : "/api/auth/login";
        const response = await fetch(`${apiBase}${endpoint}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, password })
        });
        const data = await response.json();
        if (!response.ok || !data.token) {
          showMsg(msg, "err", data.message || "Could not access your account. Check your details and try again.");
          return;
        }
        authenticated = true;
        pass.value = "";
        if (register) {
          mode.value = "login";
          syncMode();
        }
        showMsg(msg, "info", "Loading your pilot profile…");
        const meResp = await fetch(`${apiBase}/api/me`, {
          headers: { Authorization: `Bearer ${data.token}` },
          cache: "no-store"
        });
        const me = await meResp.json();
        if (!meResp.ok || !me.accountId) throw new Error("Missing profile");
        showRows(profile, [
          ["Account ID", me.accountId],
          ["Pilot", me.displayName],
          ["Silver", me.credits],
          ["Gold", me.gold],
          ["Sovereign Seals", me.sovereignSeals],
          ["Station", me.stationId || me.station],
          ["Inventory types", Array.isArray(me.inventory) ? me.inventory.length : null]
        ]);
        showMsg(msg, "ok", register ? "Account created. Your pilot profile is below." : "Pilot profile loaded.");
        const hide = document.createElement("button");
        hide.type = "button";
        hide.className = "btn btn-ghost btn-sm";
        hide.style.marginTop = "16px";
        hide.textContent = "Clear profile";
        hide.addEventListener("click", () => {
          clearProfile();
          user.value = "";
          user.focus();
        });
        profile.append(hide);
      } catch (_) {
        const state = register ? "Your account was created." : "You signed in.";
        showMsg(msg, "err", authenticated
          ? `${state} Your profile could not be loaded. Try signing in again later.`
          : "Could not connect to the account service. Try again later.");
      } finally {
        submit.disabled = mode.disabled = false;
        user.readOnly = pass.readOnly = false;
      }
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
    const details = byId("sup-msg");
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
        pilot.readOnly = details.readOnly = true;
        showMsg(msg, "info", "Sending your report…");
        try {
          const response = await fetch(`${apiBase}/api/feedback`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            // FeedbackRequest stores no category field. Keep the topic in the 1,000-character message.
            body: JSON.stringify({
              pilotName: name || "WebVisitor",
              zoneId: "web_portal",
              message: `[${type}] ${message}`
            })
          });
          const data = await response.json();
          if (response.ok && data.id) {
            showMsg(msg, "ok", `Report received. Keep this reference for follow-up — ${data.id}`);
            supportForm.reset();
            syncCategory();
            return;
          }
        } catch (_) {
          // Keep the original text available for email.
        } finally {
          submit.disabled = category.disabled = false;
          pilot.readOnly = details.readOnly = false;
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
