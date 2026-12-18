/* === CHAT LAYOUT FIX + TIMER COMPACT JS v1.0 === */
(function() {
  'use strict';
  if (window.__CHAT_LAYOUT_FIX_V1__) return;
  window.__CHAT_LAYOUT_FIX_V1__ = 1;
  console.log('[LAYOUT-FIX] demarrage');

  var AR = /[\u0600-\u06FF]/;

  function isAr(s) { return AR.test(String(s || '')); }

  function makeBadge(minutes) {
    var span = document.createElement('span');
    span.className = 'ar-timer-badge tts-minutes-badge';
    var txt = isAr(document.body.textContent || '') ? (minutes + ' دقيقة') : (minutes + ' min');
    span.textContent = '⏱ ' + txt;
    span.title = 'Durée de lecture : ' + minutes + ' minute' + (minutes > 1 ? 's' : '');
    return span;
  }

  function compactTimers() {
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: function(n) {
        if (!n.parentElement) return NodeFilter.FILTER_REJECT;
        if (n.parentElement.closest('script,style,code,pre,textarea,input')) return NodeFilter.FILTER_REJECT;
        return /\d{1,2}:\d{2}\s*\/\s*\d{1,2}:\d{2}/.test(n.nodeValue || '')
          ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    }, false);

    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);

    for (var i = 0; i < nodes.length; i++) {
      var tn = nodes[i];
      var val = tn.nodeValue || '';
      var m = val.match(/(\d{1,2}):(\d{2})\s*\/\s*(\d{1,2}):(\d{2})/);
      if (!m) continue;

      var totalSec = parseInt(m[3], 10) * 60 + parseInt(m[4], 10);
      var minutes = Math.max(1, Math.round(totalSec / 60));
      var badge = makeBadge(minutes);
      tn.nodeValue = ''; // vider l'ancien texte
      if (tn.parentNode) {
        tn.parentNode.insertBefore(badge, tn.nextSibling);
      }

      // Cacher le slider/timeline voisin
      var container = tn.parentElement ? tn.parentElement.parentElement : null;
      if (container) {
        var ranges = container.querySelectorAll('input[type="range"], .progress-bar, .timeline, .seek-bar, .scrubber');
        for (var r = 0; r < ranges.length; r++) {
          ranges[r].style.display = 'none';
        }
      }
      console.log('[LAYOUT-FIX] minuteur converti -> ' + minutes + ' min');
    }
  }

  function hideEmptyGaps() {
    var all = document.querySelectorAll('div, section, p, span');
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (el.closest('.question-block, .msg, .chat-window, #chat-window, footer, header, input')) continue;
      var txt = (el.textContent || '').trim();
      var hasMedia = el.querySelector('img, svg, canvas, video, audio, input, button, select, textarea');
      if (!txt && !hasMedia) {
        var h = el.offsetHeight || 0;
        if (h > 24 && h < 400) {
          // Ne rien casser si c'est le conteneur principal
          var cl = (el.className || '') + '';
          if (!/chat|window|container|app|main|body|wrapper/i.test(cl)) {
            el.style.setProperty('display', 'none', 'important');
            el.style.setProperty('height', '0', 'important');
            el.style.setProperty('min-height', '0', 'important');
            el.style.setProperty('margin', '0', 'important');
            el.style.setProperty('padding', '0', 'important');
          }
        }
      }
    }
  }

  function compactPlayerContainers() {
    // Chercher les éléments position fixed/absolute qui contiennent un bouton play/pause ou le badge
    var all = document.querySelectorAll('div, section, aside');
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (el === document.body) continue;
      var st;
      try { st = window.getComputedStyle(el); } catch (e) { continue; }
      if (st.position !== 'fixed' && st.position !== 'absolute') continue;
      var containsTimer = el.querySelector('.ar-timer-badge, input[type="range"]');
      var containsPlay = el.querySelector('button');
      if (containsTimer || (containsPlay && /player|tts|audio|voice|read/i.test(el.id + ' ' + el.className))) {
        // Si c'est un gros lecteur flottant en haut à droite qui chevauche l'en-tête
        var rect = el.getBoundingClientRect();
        if (rect.width > 180 || rect.height > 80) {
          el.classList.add('floating-player');
          el.style.setProperty('top', 'auto', 'important');
          el.style.setProperty('bottom', '86px', 'important');
          el.style.setProperty('right', '12px', 'important');
          el.style.setProperty('left', 'auto', 'important');
          el.style.setProperty('max-width', '200px', 'important');
          el.style.setProperty('padding', '6px 10px', 'important');
          el.style.setProperty('border-radius', '14px', 'important');
        }
      }
    }
  }

  function fixRTLBlocks() {
    var blocks = document.querySelectorAll('.question-block, .msg, .msg-text');
    for (var i = 0; i < blocks.length; i++) {
      var b = blocks[i];
      var txt = b.textContent || '';
      if (isAr(txt)) {
        b.setAttribute('dir', 'rtl');
        b.setAttribute('lang', 'ar');
      }
    }
  }

  function run() {
    try {
      compactTimers();
      hideEmptyGaps();
      compactPlayerContainers();
      fixRTLBlocks();
    } catch (e) {
      console.warn('[LAYOUT-FIX] erreur:', e);
    }
  }

  // Observer pour traiter les nouveaux éléments (nouvelles réponses, lecteur injecté plus tard)
  function startObserver() {
    if (typeof MutationObserver === 'undefined') return;
    var ob = new MutationObserver(function() {
      clearTimeout(window.__LAYOUT_FIX_TIMER__);
      window.__LAYOUT_FIX_TIMER__ = setTimeout(run, 200);
    });
    ob.observe(document.body, { childList: true, subtree: true });
  }

  function init() {
    run();
    startObserver();
    setTimeout(run, 800);
    setTimeout(run, 2000);
    setTimeout(run, 4000);
    console.log('[LAYOUT-FIX] actif');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
  window.addEventListener('load', init);
})();