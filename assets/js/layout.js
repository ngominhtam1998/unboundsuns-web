(() => {
  const page = document.body.dataset.page;
  const home = page === 'home' ? '' : './';
  const main = document.querySelector('main');
  main.id = 'content';
  main.tabIndex = -1;
  const logo = '<a class="brand" href="./" aria-label="Unbound Suns home"><img src="assets/img/favicon.svg" width="39" height="39" alt="">Unbound <span>Suns</span></a>';
  const links = [['#pillars','Gameplay'], ['#fleet','Ships'], ['#atlas','Star map'], ['#news','Guides'],
    ['shop','Shop'], ['support','Support'], ['account','Account']];
  const nav = links.map(([url, title]) => {
    const href = url.startsWith('#') ? home + url : url + '.html';
    return '<a href="' + href + '"' + (page === url ? ' aria-current="page"' : '') + '>' + title + '</a>';
  }).join('');
  const store = window.UNBOUND_CONFIG.links.tapTap;
  document.getElementById('site-header').innerHTML = `
    <a class="skip" href="#content">Skip to content</a>
    <header class="mast"><div class="container mast-inner">
      ${logo}
      <button class="menu-toggle" type="button" aria-controls="navigation" aria-expanded="false" aria-label="Menu"><span></span><span></span></button>
      <nav aria-label="Main" id="navigation">${nav}</nav>
      <a class="btn btn-gold btn-sm nav-install" href="${store}">Get on TapTap <span aria-hidden="true">↗</span></a>
    </div></header>`;
  document.getElementById('site-footer').innerHTML = `
    <footer class="foot"><div class="container">
      <div class="foot-row">${logo}
        <nav aria-label="Player links">
          <a href="${store}">TapTap</a><a href="account.html">Account</a>
          <a href="shop.html">Shop</a><a href="support.html">Support</a>
        </nav>
      </div>
      <div class="foot-row">
        <small>© ${new Date().getFullYear()} AetherForge Interactive. All rights reserved.</small>
        <nav aria-label="Legal"><a href="privacy.html">Privacy policy</a><a href="terms.html">Terms of service</a></nav>
      </div>
    </div></footer>`;
  const menu = document.querySelector('.menu-toggle');
  const mast = document.querySelector('.mast');
  const setOpen = open => {
    menu.setAttribute('aria-expanded', String(open));
    mast.classList.toggle('expanded', open);
  };
  menu.addEventListener('click', () => setOpen(menu.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('click', e => { if (!menu.contains(e.target)) setOpen(false); });
  document.addEventListener('focusin', e => { if (!mast.contains(e.target)) setOpen(false); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && mast.classList.contains('expanded')) {
      setOpen(false);
      menu.focus();
    }
  });
  matchMedia('(min-width: 1081px)').addEventListener('change', () => setOpen(false));
})();
