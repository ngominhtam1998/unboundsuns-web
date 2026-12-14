// Read-only star chart. Grid coordinates and jump gates come from the exported map.
(async function initStarAtlas() {
  const canvas = document.getElementById("atlas-canvas");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  const dossierEl = document.getElementById("atlas-dossier");
  const searchInput = document.getElementById("atlas-search-input");
  const filterBtns = document.querySelectorAll(".atlas-toolbar [data-filter]");


  const PALETTE = {
    Blue:   { color: "#68bffa", fill: "#123250", line: "#295676", pvp: "No PvP", ores: "Ferrite" },
    Yellow: { color: "#ffcd77", fill: "#432f1b", line: "#775730", pvp: "Knockdown", ores: "Argent" },
    Red:    { color: "#ff8581", fill: "#451d29", line: "#783547", pvp: "Full loot", ores: "Aurum" },
    Black:  { color: "#be9ffa", fill: "#2c2146", line: "#543f7a", pvp: "Full loot", ores: "Plasmite, Voidite" }
  };
  const landmarks = {
    Station: "Orbital citadel", Portal: "Warp portal", OreBelt: "Rich ore belt",
    Wreck: "Ancient wreck", Hazard: "Boss hazard", PK: "Central core"
  };

  let atlas;
  try {
    const response = await fetch("assets/data/world-atlas.json");
    if (!response.ok) throw new Error();
    atlas = await response.json();
  } catch {
    dossierEl.textContent = "The star chart could not load. Check your connection and refresh the page.";
    return;
  }

  const zoneMap = new Map(atlas.zones.map(z => [z.id, z]));
  const {cols: COLS, rows: ROWS, start: startId} = atlas;
  const grid = new Map();
  for (const z of atlas.zones) {
    const radius = z.pk ? 1 : 0;
    for (let c = z.c - radius; c <= z.c + radius; c++) {
      for (let r = z.r - radius; r <= z.r + radius; r++) grid.set(c + "," + r, z);
    }
  }
  let selected = zoneMap.get(startId);
  let hovered = null;
  let activeFilter = "ALL";
  let route = [startId], showPath = false;
  let scale = 1, offsetX = 0, offsetY = 0;
  let width = 0, height = 0, frame = 0;
  const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
  const colLabel = c => String.fromCharCode(65 + c);
  const requestDraw = () => {
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; draw(); });
  };

  function findShortestPath(fromId, toId) {
    if (fromId === toId) return [fromId];
    const parent = new Map([[fromId, null]]);
    const q = [fromId];
    let head = 0;
    while (head < q.length) {
      const cur = q[head++];
      if (cur === toId) break;
      const z = zoneMap.get(cur);
      if (!z) continue;
      for (const nb of z.ex || []) {
        if (!parent.has(nb) && zoneMap.has(nb)) {
          parent.set(nb, cur);
          q.push(nb);
        }
      }
    }
    if (!parent.has(toId)) return [];
    const path = [];
    for (let cur = toId; cur !== null; cur = parent.get(cur)) path.push(cur);
    path.reverse();
    return path;
  }


  function board() {
    const cs = Math.max(1, Math.min((width - 32) / COLS, (height - 32) / ROWS)) * scale;
    const mx = Math.max(0, (COLS * cs + 32 - width) / 2);
    const my = Math.max(0, (ROWS * cs + 32 - height) / 2);
    offsetX = clamp(offsetX, -mx, mx);
    offsetY = clamp(offsetY, -my, my);
    const ox = (width - COLS * cs) / 2 + 8 + offsetX;
    const oy = (height - ROWS * cs) / 2 + 8 + offsetY;
    const x = c => ox + (c + .5) * cs;
    const y = r => oy + (r + .5) * cs;
    return { ox, oy, cs, x, y };
  }

  function matchesFilter(z) {
    if (activeFilter === "ALL") return true;
    if (activeFilter === "STATION") return z.lm === "Station";
    if (activeFilter === "LANDMARK") return !!z.lm && !z.pk && z.lm !== "Station";
    return z.t === activeFilter;
  }

  // ---------- Low-level vector primitives mirroring LocalMapMesh ----------
  function drawNgon(c, cx, cy, rx, ry, sides, rot, fill) {
    c.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = rot + (i / sides) * Math.PI * 2;
      const px = cx + Math.cos(a) * rx;
      const py = cy - Math.sin(a) * ry; // Unity Y-up -> Canvas Y-down
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  }

  function drawRing(c, cx, cy, rOuter, rInner, sides, rot, fill) {
    c.save();
    c.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = rot + (i / sides) * Math.PI * 2;
      const px = cx + Math.cos(a) * rOuter;
      const py = cy - Math.sin(a) * rOuter;
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.closePath();
    for (let i = sides - 1; i >= 0; i--) {
      const a = rot + (i / sides) * Math.PI * 2;
      const px = cx + Math.cos(a) * rInner;
      const py = cy - Math.sin(a) * rInner;
      if (i === sides - 1) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.closePath();
    c.fillStyle = fill;
    c.fill("evenodd");
    c.restore();
  }

  function drawChamferedRect(cx, cy, hx, hy, ch) {
    ctx.beginPath();
    ctx.moveTo(cx - hx + ch, cy - hy);
    ctx.lineTo(cx + hx - ch, cy - hy);
    ctx.lineTo(cx + hx, cy - hy + ch);
    ctx.lineTo(cx + hx, cy + hy - ch);
    ctx.lineTo(cx + hx - ch, cy + hy);
    ctx.lineTo(cx - hx + ch, cy + hy);
    ctx.lineTo(cx - hx, cy + hy - ch);
    ctx.lineTo(cx - hx, cy - hy + ch);
    ctx.closePath();
  }

  // Icons shared by the map and its key.
  function drawStationEmblem(c, cx, cy, r) {
    drawNgon(c, cx, cy, r * 1.55, r * 1.55, 16, 0, "rgba(255,210,75,0.16)");
    drawNgon(c, cx, cy, r * 1.25, r * 1.25, 16, 0, "rgba(90,235,255,0.22)");
    drawNgon(c, cx + 1.2, cy + 1.2, r * 1.05, r * 1.05, 6, 0, "rgba(0,0,0,0.78)");
    drawNgon(c, cx, cy, r, r, 6, 0, "#0a101c");
    drawRing(c, cx, cy, r, r * 0.78, 6, 0, "#ffe069");
    drawNgon(c, cx, cy, r * 0.62, r * 0.62, 6, 0, "#1a2436");
    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI) / 3;
      const bx = cx + Math.cos(ang) * (r * 0.86);
      const by = cy - Math.sin(ang) * (r * 0.86);
      drawNgon(c, bx, by, r * 0.25, r * 0.25, 6, 0, "#ffe069");
      drawNgon(c, bx, by, r * 0.13, r * 0.13, 6, 0, "#fff8d7");
    }
    drawNgon(c, cx, cy, r * 0.36, r * 0.36, 6, 0, "#fff8d7");
    drawNgon(c, cx, cy, r * 0.20, r * 0.20, 6, 0, "#5af0ff");
  }

  function drawPortalEmblem(c, cx, cy, r) {
    drawNgon(c, cx, cy, r * 1.65, r * 1.65, 20, 0, "rgba(145,70,255,0.20)");
    drawNgon(c, cx, cy, r * 1.30, r * 1.30, 20, 0, "rgba(60,235,255,0.25)");
    drawNgon(c, cx, cy, r * 0.96, r * 0.96, 24, 0, "rgba(8,12,28,0.98)");
    drawRing(c, cx, cy, r * 1.02, r * 0.80, 24, 0, "#4bf5ff");
    drawRing(c, cx, cy, r * 0.72, r * 0.50, 20, 0, "#c35fff");
    c.strokeStyle = "#ebfcff";
    c.lineWidth = Math.max(1.4, r * 0.22);
    for (let i = 0; i < 4; i++) {
      const ang = i * (Math.PI * 0.5);
      c.beginPath();
      c.moveTo(cx + Math.cos(ang) * r * 0.56, cy - Math.sin(ang) * r * 0.56);
      c.lineTo(cx + Math.cos(ang) * r * 1.18, cy - Math.sin(ang) * r * 1.18);
      c.stroke();
    }
    drawNgon(c, cx, cy, r * 0.34, r * 0.34, 16, 0, "#ebfcff");
    drawNgon(c, cx, cy, r * 0.18, r * 0.18, 12, 0, "#4bf5ff");
  }

  function drawOreBeltEmblem(c, cx, cy, r) {
    drawNgon(c, cx, cy, r * 1.55, r * 1.55, 16, 0, "rgba(30,245,165,0.18)");
    drawNgon(c, cx, cy, r * 1.22, r * 1.22, 16, 0, "rgba(80,255,200,0.22)");
    drawNgon(c, cx, cy, r * 0.95, r * 0.95, 8, 0.3927, "rgba(6,22,18,0.96)");
    drawRing(c, cx, cy, r * 0.98, r * 0.80, 8, 0.3927, "#2afcac");
    drawNgon(c, cx - r * 0.32, cy + r * 0.06, r * 0.24, r * 0.48, 4, 0.35, "#2afcac");
    drawNgon(c, cx + r * 0.32, cy + r * 0.06, r * 0.24, r * 0.48, 4, -0.35, "#2afcac");
    drawNgon(c, cx, cy - r * 0.06, r * 0.32, r * 0.68, 4, 0, "#b9ffe6");
    drawNgon(c, cx, cy - r * 0.06, r * 0.16, r * 0.42, 4, 0, "#2afcac");
  }

  function drawWreckEmblem(c, cx, cy, r) {
    drawNgon(c, cx, cy, r * 1.55, r * 1.55, 16, 0, "rgba(255,135,28,0.18)");
    drawNgon(c, cx, cy, r * 1.22, r * 1.22, 16, 0, "rgba(255,185,65,0.24)");
    drawNgon(c, cx, cy, r * 0.96, r * 0.96, 4, 0, "rgba(24,12,6,0.96)");
    drawRing(c, cx, cy, r * 1.02, r * 0.80, 4, 0, "#ff9424");
    const d = r * 0.52;
    c.strokeStyle = "#ffe487";
    c.lineWidth = Math.max(1.5, r * 0.22);
    c.beginPath();
    c.moveTo(cx - d, cy - d); c.lineTo(cx + d, cy + d);
    c.moveTo(cx - d, cy + d); c.lineTo(cx + d, cy - d);
    c.stroke();
    drawNgon(c, cx, cy, r * 0.28, r * 0.28, 4, 0, "#ff9424");
    drawNgon(c, cx, cy, r * 0.14, r * 0.14, 4, 0, "#fffadc");
  }

  function drawHazardEmblem(c, cx, cy, r) {
    drawNgon(c, cx, cy, r * 1.65, r * 1.65, 16, 0, "rgba(255,32,85,0.20)");
    drawNgon(c, cx, cy, r * 1.28, r * 1.28, 16, 0, "rgba(255,75,125,0.26)");
    drawRing(c, cx, cy, r * 1.04, r * 0.86, 16, 0, "rgba(255,48,92,0.75)");
    drawNgon(c, cx, cy + r * 0.06, r * 0.92, r * 0.92, 3, Math.PI * 0.5, "rgba(26,6,14,0.97)");
    drawRing(c, cx, cy + r * 0.06, r * 0.95, r * 0.72, 3, Math.PI * 0.5, "#ff305c");
    drawNgon(c, cx, cy + r * 0.04, r * 0.34, r * 0.34, 6, 0, "#ffafc8");
    drawNgon(c, cx, cy + r * 0.04, r * 0.16, r * 0.16, 6, 0, "#ff305c");
  }

  function drawLandmarkEmblem(c, kind, cx, cy, r) {
    if (kind === "Station") drawStationEmblem(c, cx, cy, r);
    else if (kind === "Portal") drawPortalEmblem(c, cx, cy, r);
    else if (kind === "OreBelt") drawOreBeltEmblem(c, cx, cy, r);
    else if (kind === "Wreck") drawWreckEmblem(c, cx, cy, r);
    else if (kind === "Hazard") drawHazardEmblem(c, cx, cy, r);
  }

  // Render crisp matching miniature emblems inside the legend bar below the map
  function renderLegendCanvases() {
    document.querySelectorAll("[data-legend-kind]").forEach((el) => {
      const kind = el.dataset.legendKind;
      const lctx = el.getContext("2d");
      if (!lctx) return;
      el.width = el.height = 64;
      drawLandmarkEmblem(lctx, kind, el.width / 2, el.height / 2, el.width * 0.34);
    });
  }


  // Load real Unity Black Hole VFX sprites and pre-tint them onto offscreen canvases to match BuildPkBlackHoleVfx
  function loadTintedSprite(src, tintColor) {
    const entry = { img: null, ready: false };
    const raw = new Image();
    raw.onload = () => {
      requestDraw();
      if (!tintColor) {
        entry.img = raw;
        entry.ready = true;
        return;
      }
      const off = document.createElement("canvas");
      off.width = raw.naturalWidth || 128;
      off.height = raw.naturalHeight || 128;
      const octx = off.getContext("2d");
      octx.drawImage(raw, 0, 0);
      octx.globalCompositeOperation = "multiply";
      octx.fillStyle = tintColor;
      octx.fillRect(0, 0, off.width, off.height);
      octx.globalCompositeOperation = "destination-in";
      octx.drawImage(raw, 0, 0);
      entry.img = off;
      entry.ready = true;
    };
    raw.src = src;
    return entry;
  }

  const pkSprites = {
    cloud:     loadTintedSprite("assets/img/map/cloud.png", "rgb(242, 41, 97)"),
    twister:   loadTintedSprite("assets/img/map/twister.png", "rgb(255, 163, 46)"),
    vortex:    loadTintedSprite("assets/img/map/vortex.png", "rgb(255, 71, 107)"),
    blackhole: loadTintedSprite("assets/img/map/blackhole.png", null)
  };


  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    requestDraw();
  }

  function draw() {
    if (!width || !height) return;
    ctx.clearRect(0, 0, width, height);
    const { cs, x, y } = board();
    ctx.save();
    ctx.beginPath();
    ctx.rect(21, 21, width - 21, height - 21);
    ctx.clip();
    const path = new Set(showPath ? route : []);
    for (const z of atlas.zones) {
      const sx = x(z.c), sy = y(z.r);
      const half = cs * (z.pk ? 1.44 : .425);
      if (sx < -half || sy < -half || sx > width + half || sy > height + half) continue;
      const pal = PALETTE[z.t];
      const isSelected = selected === z;
      const onPath = path.has(z.id);
      ctx.save();
      ctx.globalAlpha = matchesFilter(z) || isSelected || onPath || hovered === z ? 1 : .16;
      drawChamferedRect(sx, sy, half, half, half * .3);
      ctx.fillStyle = z.pk ? "#1e112a" : pal.fill;
      ctx.fill();
      ctx.lineWidth = isSelected ? 2.5 : hovered === z || onPath ? 1.7 : 1;
      ctx.strokeStyle = isSelected || onPath ? "#ffbf54" : hovered === z ? "#fff" : z.pk ? "#bd629e" : pal.line;
      ctx.stroke();
      if (z.pk) {
        for (const [sprite, size] of [[pkSprites.cloud, 2], [pkSprites.twister, 1.8], [pkSprites.vortex, 1.5], [pkSprites.blackhole, 1.1]]) {
          if (!sprite.ready) continue;
          const side = half * size;
          ctx.drawImage(sprite.img, sx - side / 2, sy - side / 2, side, side);
        }
        ctx.font = "bold " + clamp(cs * .46, 10, 22) + "px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#fff";
        ctx.fillText("PK", sx, sy);
      } else if (z.lm) {
        drawLandmarkEmblem(ctx, z.lm, sx, sy, half * .83);
      } else {
        const r = clamp(cs * .085, 1.2, 4);
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fillStyle = onPath ? "#ffdf99" : pal.color;
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "500 " + clamp(cs * .46, 9, 12) + "px sans-serif";
    for (let c = 0; c < COLS; c++) {
      ctx.fillStyle = c === selected.c ? "#ffbf54" : "#98aabc";
      if (x(c) > 20) ctx.fillText(colLabel(c), x(c), 11);
    }
    for (let r = 0; r < ROWS; r++) {
      ctx.fillStyle = r === selected.r ? "#ffbf54" : "#98aabc";
      if (y(r) > 20) ctx.fillText(String(r + 1), 11, y(r));
    }
    if (hovered) {
      const sx = x(hovered.c), sy = y(hovered.r);
      const tag = hovered.g + "  ·  " + hovered.name;
      ctx.font = "600 12px sans-serif";
      const tw = Math.min(width - 8, ctx.measureText(tag).width + 22);
      const lx = clamp(sx, tw / 2 + 4, width - tw / 2 - 4);
      const d = (hovered.pk ? 1.5 : .5) * cs + 18;
      const ly = sy - d < 18 ? sy + d : sy - d;
      ctx.fillStyle = "#070c14";
      ctx.strokeStyle = PALETTE[hovered.t].color;
      ctx.lineWidth = 1;
      ctx.fillRect(lx - tw / 2, ly - 14, tw, 28);
      ctx.strokeRect(lx - tw / 2, ly - 14, tw, 28);
      ctx.fillStyle = "#fff";
      ctx.fillText(tag, lx, ly, tw - 10);
    }
  }

  const controls = document.querySelector(".atlas-controls");
  const readout = document.createElement("output");
  controls.prepend(readout);
  const plus = document.getElementById("atlas-zoom-in");
  const minus = document.getElementById("atlas-zoom-out");
  const reset = document.getElementById("atlas-reset");
  const tip = document.querySelector(".atlas-legend-bar .legend-tip");
  tip.id = "atlas-help";
  tip.textContent = "Select a sector or use the arrow keys. Zoom with + and −, then drag to pan. Home resets the map.";
  canvas.tabIndex = 0;
  canvas.setAttribute("aria-describedby", tip.id);
  const escapeText = s => String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;");

  function renderDossier(z) {
    const pal = PALETTE[z.t];
    const hops = route.length - 1;
    const rows = [
      ["Region", z.rg],
      ["Biome", z.b],
      ["PvP", z.np ? "Free-for-all · No parties" : pal.pvp],
      ["Ore", pal.ores],
      ["From Hearthwell", hops < 0 ? "No route" : hops === 0 ? "Starting point" : hops + (hops === 1 ? " jump" : " jumps")]
    ];
    const gates = z.ex.map(id => zoneMap.get(id)).filter(Boolean);
    dossierEl.style.setProperty("--sector", pal.color);
    dossierEl.innerHTML = `
      <p class="dossier-pill">${escapeText(z.g)} · ${escapeText(z.t)} sector</p>
      <h3 class="dossier-title">${escapeText(z.name)}</h3>
      <p class="dossier-sub">${escapeText([landmarks[z.lm], z.m].filter(Boolean).join(" · "))}</p>
      <dl class="dossier-rows">${rows.map(([key, value]) => `<div><dt>${key}</dt><dd>${escapeText(value)}</dd></div>`).join("")}</dl>
      ${hops > 0 ? `<button type="button" class="path-toggle" aria-pressed="${showPath}">${showPath ? "Hide" : "Show"} shortest path</button>` : ""}
      <h4>Jump gates · ${gates.length}</h4>
      <div class="jump-gates">${gates.map(g => `
        <button type="button" class="gate-btn" data-jump="${escapeText(g.id)}" style="--gate:${PALETTE[g.t].color}">
          <b>${escapeText(g.g)}</b>${escapeText(g.name)}<span aria-hidden="true">→</span>
        </button>`).join("")}</div>`;
    readout.textContent = z.g + " · " + z.name;
  }

  function setFilter(filter) {
    activeFilter = filter;
    for (const btn of filterBtns) {
      btn.classList.toggle("active", btn.dataset.filter === filter);
      btn.setAttribute("aria-pressed", String(btn.dataset.filter === filter));
    }
    requestDraw();
  }

  function zoom(value, cx, cy) {
    const { x, y } = board();
    const centerX = width / 2 + 8, centerY = height / 2 + 8;
    const k = clamp(value, 1, 5) / scale;
    cx ??= clamp(x(selected.c), 24, width);
    cy ??= clamp(y(selected.r), 24, height);
    offsetX = offsetX * k + (cx - centerX) * (1 - k);
    offsetY = offsetY * k + (cy - centerY) * (1 - k);
    scale = clamp(value, 1, 5);
    if (scale === 1) offsetX = offsetY = 0;
    canvas.classList.toggle("zoomed", scale > 1);
    plus.disabled = scale === 5;
    minus.disabled = scale === 1;
    hovered = null;
    requestDraw();
  }

  function select(z, center = false) {
    if (!z) return;
    selected = z;
    if (!matchesFilter(z)) setFilter("ALL");
    if (center) {
      const { cs } = board();
      offsetX = ((COLS - 1) / 2 - z.c) * cs;
      offsetY = ((ROWS - 1) / 2 - z.r) * cs;
    }
    hovered = null;
    route = findShortestPath(startId, z.id);
    renderDossier(z);
    requestDraw();
  }

  function resetMap() {
    searchInput.value = "";
    results.hidden = true;
    setFilter("ALL");
    showPath = false;
    zoom(1);
    select(zoneMap.get(startId));
  }

  dossierEl.addEventListener("click", e => {
    const gate = e.target.closest("[data-jump]");
    if (gate) {
      select(zoneMap.get(gate.dataset.jump), true);
      if (e.detail === 0) canvas.focus();
    } else if (e.target.closest(".path-toggle")) {
      showPath = !showPath;
      const btn = e.target.closest(".path-toggle");
      btn.textContent = showPath ? "Hide shortest path" : "Show shortest path";
      btn.setAttribute("aria-pressed", String(showPath));
      if (showPath) zoom(1);
      requestDraw();
    }
  });

  let drag;
  function pick(e) {
    const bounds = canvas.getBoundingClientRect();
    const { ox, oy, cs } = board();
    const x = e.clientX - bounds.left, y = e.clientY - bounds.top;
    if (x < 21 || y < 21) return null;
    return grid.get(Math.floor((x - ox) / cs) + "," + Math.floor((y - oy) / cs)) || null;
  }
  canvas.addEventListener("pointerdown", e => {
    if (!e.isPrimary || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = {id: e.pointerId, x: e.clientX, y: e.clientY, ox: offsetX, oy: offsetY, moved: false};
  });
  canvas.addEventListener("pointermove", e => {
    if (drag && drag.id === e.pointerId) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.hypot(dx, dy) > 5) drag.moved = true;
      if (!drag.moved) return;
      hovered = null;
      offsetX = drag.ox + dx;
      offsetY = drag.oy + dy;
      requestDraw();
    } else if (!drag && e.pointerType === "mouse") {
      const next = pick(e);
      if (next !== hovered) { hovered = next; requestDraw(); }
    }
  });
  canvas.addEventListener("pointerup", e => {
    if (!drag || drag.id !== e.pointerId) return;
    if (!drag.moved) select(pick(e));
    drag = null;
  });
  canvas.addEventListener("lostpointercapture", e => { if (drag?.id === e.pointerId) drag = null; });
  canvas.addEventListener("pointerleave", () => { hovered = null; requestDraw(); });
  canvas.addEventListener("wheel", e => {
    if (!e.shiftKey || !e.cancelable || e.ctrlKey || e.metaKey) return;
    const bounds = canvas.getBoundingClientRect();
    e.preventDefault();
    zoom(scale * ((e.deltaY || e.deltaX) < 0 ? 1.2 : 1 / 1.2), e.clientX - bounds.left, e.clientY - bounds.top);
  }, { passive: false });
  plus.addEventListener("click", () => zoom(scale * 1.5));
  minus.addEventListener("click", () => zoom(scale / 1.5));
  reset.addEventListener("click", resetMap);
  const arrows = { ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1] };
  canvas.addEventListener("keydown", e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (arrows[e.key]) {
      const [dx, dy] = arrows[e.key];
      const step = selected.pk ? 2 : 1;
      select(grid.get((selected.c + dx * step) + "," + (selected.r + dy * step)), true);
    } else if (e.key === "+" || e.key === "=") zoom(scale * 1.5);
    else if (e.key === "-") zoom(scale / 1.5);
    else if (e.key === "Home") resetMap();
    else return;
    e.preventDefault();
  });

  for (const btn of filterBtns) btn.addEventListener("click", () => {
    setFilter(btn.dataset.filter);
    showPath = false;
    zoom(1);
    select(matchesFilter(selected) ? selected : atlas.zones.find(matchesFilter));
  });

  const results = document.createElement("div");
  results.className = "atlas-results";
  searchInput.after(results);
  searchInput.autocomplete = "off";
  function search() {
    const q = searchInput.value.trim().toLowerCase();
    results.replaceChildren();
    results.hidden = !q;
    if (!q) return;
    const coord = /^([a-u])(\d{1,2})$/.exec(q);
    const exact = coord ? grid.get((q.charCodeAt(0) - 97) + "," + (Number(coord[2]) - 1)) :
      atlas.zones.find(z => [z.g, z.id, z.name].some(s => s.toLowerCase() === q));
    const hits = exact ? [exact] : atlas.zones.filter(z => [z.name,z.id,z.g].some(s => s.toLowerCase().includes(q))).slice(0,6);
    if (!hits.length) results.textContent = "No matching sectors";
    for (const z of hits) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = z.g + " · " + z.name;
      // Keep focus in the field until the selection is committed, including in Safari.
      btn.addEventListener("mousedown", e => e.preventDefault());
      btn.addEventListener("click", () => {
        searchInput.value = z.name;
        results.hidden = true;
        zoom(Math.max(1.5, scale));
        select(z, true);
        canvas.focus({ preventScroll: true });
      });
      results.append(btn);
    }
  }
  searchInput.addEventListener("input", search);
  searchInput.addEventListener("focus", search);
  searchInput.parentElement.addEventListener("focusout", e => {
    if (!searchInput.parentElement.contains(e.relatedTarget)) results.hidden = true;
  });
  searchInput.parentElement.addEventListener("keydown", e => {
    if (e.key === "Escape") { searchInput.focus(); results.hidden = true; return; }
    if (results.hidden) return;
    if (e.key === "Enter" && e.target === searchInput) {
      e.preventDefault();
      results.firstElementChild?.click();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next = e.target === searchInput ? results.firstElementChild :
        e.key === "ArrowDown" ? e.target.nextElementSibling : e.target.previousElementSibling;
      (next || searchInput).focus();
    }
  });
  renderLegendCanvases();
  resetMap();
  resize();
  new ResizeObserver(resize).observe(canvas);
})();
