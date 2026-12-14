(() => {
  const { ships, frontiers, news, banners } = window.UNBOUND_CATALOG;
  const el = id => document.getElementById(id);
  // Each switcher works with touch, the keyboard and screen readers. No timed rotations.
  function switcher(group, render) {
    const buttons = Array.from(group.querySelectorAll('button'));
    const select = index => {
      buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(index === i)));
      render(index, buttons[index]);
    };
    buttons.forEach((button, i) => {
      button.addEventListener('click', () => select(i));
      button.addEventListener('keydown', e => {
        const n = buttons.length;
        const index = { ArrowLeft: (i + n - 1) % n, ArrowRight: (i + 1) % n, Home: 0, End: n - 1 }[e.key];
        if (index === undefined) return;
        e.preventDefault();
        buttons[index].focus();
        select(index);
      });
    });
    select(0);
  }

  switcher(document.querySelector('.scenes'), (_, button) => {
    const base = 'assets/media/' + button.dataset.art;
    const art = el('hero-art');
    art.srcset = base + '-mid.webp 880w, ' + base + '.webp 1856w';
    art.src = base + '.webp';
    el('scene-title').textContent = button.getAttribute('aria-label');
  });

  el('ships').innerHTML = ships.map(s => `<button type="button"><span>${s.tier}</span>${s.name}</button>`).join('');
  switcher(el('ships'), i => {
    const s = ships[i];
    const { engines, barrels, grid } = s.stats;
    const { credits, scrap, ores } = s.craftCost;
    el('ship').innerHTML = `
      <div class="hull"><img loading="lazy" src="${s.img}" alt="${s.name} viewed from above"></div>
      <div class="ship-copy">
        <div class="kicker">${s.tier} &nbsp; / &nbsp; ${s.role}</div>
        <h3>${s.name}</h3><p>${s.tagline}</p>
        <dl>
          <div><dt>Engines</dt><dd>${engines}</dd></div>
          <div><dt>Barrels</dt><dd>${barrels}</dd></div>
          <div><dt>Fitting grid</dt><dd>${grid} × ${grid}</dd></div>
        </dl>
        <h4>Base crafting cost</h4>
        <p>${credits} · ${scrap}${i ? ' · ' + ores : ''}</p>
      </div>`;
  });

  el('zone-options').innerHTML = frontiers.map(f =>
    `<button type="button" style="--accent:${f.color}"><i></i>${f.name}</button>`).join('');
  switcher(el('zone-options'), i => {
    const f = frontiers[i];
    el('zone').innerHTML = `
      <img src="${f.img}" alt="" loading="lazy">
      <div><div class="kicker">${f.count} sectors &nbsp; / &nbsp; ${f.ores.join(' · ')}</div>
        <h3>${f.risk}</h3>
        <p>${f.pvpRule}</p><p>${f.desc}</p>
      </div>`;
  });

  el('guides').innerHTML = news.map(n => `
    <details id="${n.id}">
      <summary><span class="kicker">${n.date} &nbsp; / &nbsp; ${n.tag}</span>${n.title}</summary>
      <ol>${n.body.map(step => '<li>' + step + '</li>').join('')}</ol>
    </details>`).join('') + `
    <details id="economy">
      <summary><span class="kicker">Guide 04 &nbsp; / &nbsp; Citadel</span>Crafting and optional draws</summary>
      <div class="draws">
        <p>All five shipyard hulls can be crafted without Gold. Visit the Foundry to see what you need for a specific ship. If you prefer a random reward, check the draw pool and its counter before spending currency.</p>
        ${banners.map(b => `
          <h4>${b.name}</h4>
          <p>One draw costs ${b.cost1x}. Ten draws cost ${b.cost10x}.</p>
          <p>${b.desc} ${b.pity}.</p>`).join('')}
      </div>
    </details>`;

  const viewer = document.querySelector('.viewer');
  const media = el('viewer-media');
  document.querySelectorAll('[data-video],.still').forEach(link => {
    link.addEventListener('click', e => {
      if (!viewer.showModal || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      const video = link.hasAttribute('data-video');
      const item = document.createElement(video ? 'video' : 'img');
      item.src = link.href;
      if (video) {
        item.controls = true;
        item.playsInline = true;
        item.poster = 'assets/media/flight.webp';
        item.setAttribute('aria-label', 'Ship fitting, flight and combat gameplay');
      } else item.alt = link.querySelector('img').alt;
      media.replaceChildren(item);
      viewer.showModal();
      if (video) item.play().catch(() => {}); // Native controls remain available.
    });
  });
  viewer.addEventListener('click', e => { if (e.target === viewer) viewer.close(); });
  viewer.addEventListener('close', () => {
    media.querySelector('video')?.pause();
    media.replaceChildren();
  });

  // Keep links saved from the earlier portal useful.
  const anchor = el(location.hash === '#play-modal' ? 'top' : location.hash.slice(1));
  if (anchor?.tagName === 'DETAILS') anchor.open = true;
  if (anchor) anchor.scrollIntoView({ behavior: 'instant' });
})();
