(function() {
  'use strict';
  if (window.__SCHOLARS_NAV_V1__) return;
  window.__SCHOLARS_NAV_V1__ = true;

  var ITEMS = [
    { label: 'Accueil', labelAr: 'الرئيسية', icon: '🏠', url: '/' },
    { label: 'Hub', labelAr: 'المحور', icon: '📚', url: '/hub' },
    { label: 'Chat', labelAr: 'المحادثة', icon: '💬', url: '/chat' },
    { label: 'Titanium', labelAr: 'تيتانيوم', icon: '⚡', url: '/titanium' }
  ];

  function isAr() {
    try { return /[\u0600-\u06FF]/.test(document.body ? document.body.textContent || '' : ''); }
    catch(e) { return false; }
  }

  function isActivePath(path) {
    for (var i = 0; i < ITEMS.length; i++) {
      var u = ITEMS[i].url;
      if (u === '/' && (path === '/' || path === '' || path === '/index.html')) return i;
      if (u !== '/' && (path === u || path.indexOf(u + '/') === 0 || path === u + '.html')) return i;
    }
    return -1;
  }

  var isExpanded = false;

  function build() {
    if (document.getElementById('scholars-fab-nav')) return;
    if (!document.body) return;

    var ar = isAr();
    var activeIdx = isActivePath(window.location.pathname);

    var container = document.createElement('div');
    container.id = 'scholars-fab-nav';
    container.style.cssText = 'position:fixed;bottom:80px;right:20px;z-index:2147483647;font-family:Inter,system-ui,-apple-system,sans-serif;';

    var menu = document.createElement('div');
    menu.id = 'scholars-fab-menu';
    menu.style.cssText = 'display:none;flex-direction:column;gap:8px;margin-bottom:12px;padding:8px;background:rgba(13,38,30,0.95);border:2px solid #d5b975;border-radius:16px;box-shadow:0 8px 24px rgba(0,0,0,.45);backdrop-filter:blur(8px);min-width:180px;';

    ITEMS.forEach(function(it, i) {
      var a = document.createElement('a');
      a.href = it.url;
      var isActive = (i === activeIdx);
      var bg = isActive ? '#d5b975' : 'transparent';
      var fg = isActive ? '#0d261e' : '#f8f8f2';
      a.style.cssText = 'display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:10px;text-decoration:none;font-weight:600;font-size:0.9rem;color:' + fg + ';background:' + bg + ';transition:all .15s;white-space:nowrap;';
      a.innerHTML = '<span style="font-size:1.2rem;line-height:1;">' + it.icon + '</span><span>' + (ar ? it.labelAr : it.label) + '</span>';
      if (isActive) a.setAttribute('aria-current', 'page');
      a.addEventListener('mouseenter', function() {
        if (!this.hasAttribute('aria-current')) { this.style.background = 'rgba(213,185,117,0.25)'; }
      });
      a.addEventListener('mouseleave', function() {
        if (!this.hasAttribute('aria-current')) { this.style.background = 'transparent'; }
      });
      menu.appendChild(a);
    });

    var fab = document.createElement('button');
    fab.type = 'button';
    fab.id = 'scholars-fab-btn';
    fab.setAttribute('aria-label', 'Ouvrir la navigation');
    fab.title = 'Navigation Scholars Connect';
    fab.style.cssText = 'width:48px;height:48px;border-radius:50%;border:2px solid #d5b975;background:#0d261e;color:#d5b975;font-size:20px;font-weight:700;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;padding:0;line-height:1;transition:all .2s;';
    fab.innerHTML = '☰';

    function toggleMenu() {
      isExpanded = !isExpanded;
      menu.style.display = isExpanded ? 'flex' : 'none';
      fab.innerHTML = isExpanded ? '✕' : '☰';
    }

    fab.addEventListener('click', function(ev) {
      ev.stopPropagation();
      toggleMenu();
    });

    document.addEventListener('click', function(ev) {
      if (!isExpanded) return;
      if (container.contains(ev.target)) return;
      toggleMenu();
    });

    document.addEventListener('keydown', function(ev) {
      if (ev.key === 'Escape' && isExpanded) toggleMenu();
    });

    container.appendChild(menu);
    container.appendChild(fab);
    document.body.appendChild(container);

    console.log('[UNIFIED-NAV] FAB cree (' + (ar ? 'ar' : 'fr') + '), page active: ' + (activeIdx >= 0 ? ITEMS[activeIdx].label : 'aucune'));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', build);
  } else {
    build();
  }
})();