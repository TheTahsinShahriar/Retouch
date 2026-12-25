// Tab name, tab icon and small behaviour fixes for a site.
(() => {
  if (globalThis.RGTweaks) return;
  let t = {};
  const top = window === window.top;

  // ---- Tab name and icon ----
  let realTitle = '', ourTitle = null;
  function title() {
    if (!top) return;
    if (document.title !== ourTitle) realTitle = document.title;
    if (!t.title) { if (ourTitle !== null && document.title === ourTitle) document.title = realTitle; ourTitle = null; return; }
    const want = t.title.replaceAll('{title}', realTitle);
    ourTitle = want.replace(/\s+/g, ' ').trim(); // what document.title will report
    if (document.title !== ourTitle) document.title = want;
  }

  const ICON = 'link[rel~="icon" i]:not(#retouch-icon)';
  function icon() {
    if (!top || !document.head) return;
    let mine = document.getElementById('retouch-icon');
    if (!t.icon) {
      if (!mine) return;
      mine.remove();
      for (const l of document.querySelectorAll('link[data-retouch-rel]')) { l.rel = l.dataset.retouchRel; delete l.dataset.retouchRel; }
      return;
    }
    // Chrome picks among all icons, so set the site's own aside while ours is in use.
    for (const l of document.querySelectorAll(ICON)) { l.dataset.retouchRel = l.rel; l.rel = 'retouch-aside'; }
    if (!mine) { mine = Object.assign(document.createElement('link'), { id: 'retouch-icon', rel: 'icon' }); document.head.append(mine); }
    if (mine.href !== t.icon) mine.href = t.icon;
  }

  const head = new MutationObserver(() => { title(); icon(); });
  let watching = false;
  function tab() {
    title();
    icon();
    const need = top && !!(t.title || t.icon);
    if (need && !watching && document.head) { head.observe(document.head, { subtree: true, childList: true, characterData: true, attributeFilter: ['rel', 'href'] }); watching = true; }
    if (!need && watching) { head.disconnect(); watching = false; }
  }

  // ---- Styles ----
  let sheet;
  function styles() {
    const css = [
      t.copy && '*,*::before,*::after{user-select:text!important;-webkit-user-select:text!important}button,button *,[role="button"]{user-select:none!important}',
      t.still && '*,*::before,*::after{animation-duration:.001s!important;animation-delay:0s!important;animation-iteration-count:1!important;transition-duration:.001s!important;transition-delay:0s!important;scroll-behavior:auto!important}',
      t.unstick && '[data-retouch-loose="sticky"]{position:static!important}[data-retouch-loose="fixed"]{position:absolute!important}',
    ].filter(Boolean).join('\n');
    if (!css) { sheet?.remove(); sheet = null; return; }
    sheet ||= Object.assign(document.createElement('style'), { id: 'retouch-tweaks' });
    if (sheet.textContent !== css) sheet.textContent = css;
    if (!sheet.isConnected) document.documentElement?.append(sheet);
  }

  // ---- Bars that follow the scroll ----
  // Only wide, short bars at an edge. Dialogs, side menus and chat buttons stay as they are.
  function loosen() {
    if (!t.unstick || !document.body) return;
    for (const y of [2, 60, innerHeight - 3]) {
      for (const el of document.elementsFromPoint(innerWidth / 2, y)) {
        if (el.dataset?.retouchLoose || el.localName === 'retouch-ui') continue;
        const pos = getComputedStyle(el).position;
        if (pos !== 'fixed' && pos !== 'sticky') continue;
        const b = el.getBoundingClientRect();
        if (b.width > innerWidth * 0.6 && b.height < innerHeight * 0.35) el.dataset.retouchLoose = pos;
      }
    }
  }
  const tighten = () => { for (const el of document.querySelectorAll('[data-retouch-loose]')) delete el.dataset.retouchLoose; };
  let frame = 0;
  addEventListener('scroll', () => { if (t.unstick) frame ||= requestAnimationFrame(() => { frame = 0; loosen(); }); }, { capture: true, passive: true });

  // ---- Events ----
  // Registered before the page's own scripts run, so a site can't cancel these first.
  for (const type of ['copy', 'cut', 'paste', 'contextmenu', 'selectstart', 'dragstart']) addEventListener(type, (e) => { if (t.copy) e.stopImmediatePropagation(); }, true);

  addEventListener('play', (e) => {
    if (t.quiet && e.target instanceof HTMLMediaElement && !navigator.userActivation?.isActive) e.target.pause();
  }, true);

  const linkOf = (e) => e.composedPath().find((n) => n instanceof HTMLAnchorElement && /^https?:/.test(n.href));
  for (const type of ['pointerdown', 'click', 'contextmenu', 'focusin']) {
    addEventListener(type, (e) => {
      const a = (t.clean || t.newTab) && linkOf(e);
      if (!a) return;
      if (t.clean) { const url = RG.cleanUrl(a.href); if (url !== a.href) a.href = url; }
      if (type !== 'click' || !t.newTab || e.button || a.hasAttribute('download')) return;
      const away = RG.siteKey(a.href) !== RG.siteKey(location.href);
      const jump = a.href.split('#')[0] === location.href.split('#')[0];
      if (jump || (t.newTab === 'away' && !away)) return;
      a.target = '_blank';
      a.rel = `${a.rel} noopener`.trim();
      e.stopImmediatePropagation(); // or the site might open it in this tab after all
    }, true);
  }

  function set(next) {
    const loose = t.unstick;
    t = next || {};
    tab();
    styles();
    if (t.unstick) loosen(); else if (loose) tighten();
  }
  for (const type of ['DOMContentLoaded', 'load']) addEventListener(type, () => { tab(); styles(); loosen(); });

  globalThis.RGTweaks = { set, realTitle: () => (ourTitle === null ? document.title : realTitle) };
})();
