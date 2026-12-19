/* === FINAL HISTORY + TIMER FIX v1.0 === */
(function () {
  'use strict';
  if (window.__FINAL_HT_FIX_V1__) return;
  window.__FINAL_HT_FIX_V1__ = true;
  console.log('[FINAL-FIX] actif');

  /* 1) Corriger Response.json pour les caracteres de controle invalides (/api/history) */
  if (window.Response && Response.prototype && !Response.prototype.__jsonSafePatched) {
    var origJson = Response.prototype.json;
    Response.prototype.json = function () {
      return this.clone().text().then(function (txt) {
        try { return JSON.parse(txt); }
        catch (e1) {
          var cleaned = txt.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ' ');
          try { return JSON.parse(cleaned); } catch (e2) { throw e1; }
        }
      });
    };
    Response.prototype.__jsonSafePatched = true;
  }

  /* 2) Historique : ouverture/fermeture 100% utilisateur */
  window.__USER_OPENED_HISTORY_AT__ = 0;
  window.__USER_CLOSED_HISTORY__ = false;
  window.__LAST_HIST_MODAL__ = null;

  function allHistoryModals() {
    var out = [];
    var cands = document.querySelectorAll('div, section, aside');
    for (var i = 0; i < cands.length; i++) {
      var el = cands[i];
      var txt = el.textContent || '';
      if (!/historique/i.test(txt)) continue;
      if (!/fermer|aucun historique|messages/i.test(txt)) continue;
      out.push(el);
    }
    return out;
  }

  function visibleHistoryModal() {
    var list = allHistoryModals();
    var best = null, bestArea = 0;
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      var cs; try { cs = getComputedStyle(el); } catch (e) { continue; }
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      var r = el.getBoundingClientRect();
      if (r.width < 120 || r.height < 60) continue;
      var area = r.width * r.height;
      if (area > bestArea) { bestArea = area; best = el; }
    }
    return best;
  }

  function getStoredHistoryItems() {
    var items = [];
    function pushMsg(role, text) {
      text = String(text || '').replace(/\s+/g, ' ').trim();
      if (text.length > 0) items.push({ role: role, text: text });
    }

    /* scholars_hist_v3 (chat) */
    try {
      var raw = localStorage.getItem('scholars_hist_v3');
      if (raw && raw.trim().charAt(0) === '[') {
        var arr = JSON.parse(raw);
        if (Array.isArray(arr) && arr.length) {
          for (var i = 0; i < arr.length; i++) {
            var it = arr[i] || {};
            if (it.text) pushMsg(it.role || 'bot', it.text);
            else if (it.question) pushMsg('user', it.question);
            else if (it.answer) pushMsg('bot', it.answer);
          }
        }
      }
    } catch (e) {}

    /* Titanium HTML brut */
    if (!items.length) {
      try {
        var rawHtml = localStorage.getItem('titaniumChatHistory');
        if (rawHtml && rawHtml.indexOf('<') !== -1) {
          var d = document.createElement('div');
          d.innerHTML = rawHtml;
          var blocks = d.querySelectorAll('.msg-user, .msg-ai, .msg');
          for (var b = 0; b < blocks.length; b++) {
            var el = blocks[b];
            var t = (el.textContent || '').replace(/\s+/g, ' ').trim();
            if (!t) continue;
            var isUser = /vous|user|أنت/i.test(t.slice(0, 30)) || (el.className || '').indexOf('user') !== -1;
            pushMsg(isUser ? 'user' : 'bot', t);
          }
        }
      } catch (e) {}
    }

    /* JSON titaniumHistory / chatHistory */
    if (!items.length) {
      var keys = ['titaniumHistory', 'titanium_history', 'chatHistory', 'chat_history', 'conversationHistory'];
      for (var k = 0; k < keys.length; k++) {
        try {
          var r = localStorage.getItem(keys[k]);
          if (!r) continue;
          var a = JSON.parse(r);
          if (Array.isArray(a) && a.length) {
            for (var j = 0; j < a.length; j++) {
              var x = a[j] || {};
              var q = x.question || x.text || x.user || '';
              var ans = x.answer || x.ai || x.response || '';
              if (q) pushMsg('user', q);
              if (ans) pushMsg('bot', ans);
            }
            break;
          }
        } catch (e) {}
      }
    }

    /* DOM #chat-window en dernier recours */
    if (!items.length) {
      var cw = document.getElementById('chat-window') || document.querySelector('.chat-window');
      if (cw) {
        var kids = cw.querySelectorAll('.question-block, .msg-user, .msg-ai');
        for (var z = 0; z < kids.length; z++) {
          var kt = (kids[z].textContent || '').replace(/\s+/g, ' ').trim();
          if (!kt) continue;
          var isU = (kids[z].className || '').indexOf('user') !== -1 || /^vous\s*:/i.test(kt);
          pushMsg(isU ? 'user' : 'bot', kt);
        }
      }
    }

    return items;
  }

  function populateHistoryModal(modal) {
    if (!modal) return;
    var items = getStoredHistoryItems();

    /* Titre Historique (N messages) */
    var hs = modal.querySelectorAll('h1,h2,h3,h4,div,span,p,strong');
    for (var i = 0; i < hs.length; i++) {
      var tx = (hs[i].textContent || '').trim();
      if (/^historique(\s*\(\d+\s*messages?\))?$/i.test(tx)) {
        if (items.length) hs[i].textContent = 'Historique (' + items.length + ' messages)';
        break;
      }
    }

    if (!items.length) return;

    var existingList = modal.querySelector('.final-hist-list');
    if (existingList && existingList.children.length >= items.length) return;

    /* Cacher "Aucun historique disponible" */
    var all = modal.querySelectorAll('div,p,span');
    for (var m = 0; m < all.length; m++) {
      if (/aucun historique|0 message|aucune conversation/i.test(all[m].textContent || '')) {
        try { all[m].style.display = 'none'; } catch (e) {}
      }
    }

    if (existingList) existingList.remove();

    var list = document.createElement('div');
    list.className = 'final-hist-list';
    for (var n = 0; n < items.length; n++) {
      var it = items[n];
      var row = document.createElement('div');
      row.className = 'final-hist-item';
      var label = it.role === 'user' ? 'Vous' : 'IA';
      row.innerHTML = '<strong>' + label + ' :</strong> ' +
        String(it.text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      list.appendChild(row);
    }

    var closeBtn = modal.querySelector('button');
    if (closeBtn && closeBtn.parentElement) {
      closeBtn.parentElement.insertBefore(list, closeBtn);
    } else {
      modal.appendChild(list);
    }
  }

  function keepHistoryModalOpen() {
    var openedAt = window.__USER_OPENED_HISTORY_AT__ || 0;
    if (!openedAt || window.__USER_CLOSED_HISTORY__) return;
    if (Date.now() - openedAt > 8000) return;

    var modal = visibleHistoryModal();
    if (modal) {
      window.__LAST_HIST_MODAL__ = modal;
      populateHistoryModal(modal);
      return;
    }

    /* Si le modal a ete masque automatiquement juste apres ouverture, le reafficher */
    var last = window.__LAST_HIST_MODAL__;
    if (last && document.body.contains(last)) {
      try {
        last.style.setProperty('display', 'block', 'important');
        last.style.setProperty('visibility', 'visible', 'important');
        last.style.setProperty('opacity', '1', 'important');
        last.style.setProperty('z-index', '2147483647', 'important');
        window.__LAST_HIST_MODAL__ = last;
        populateHistoryModal(last);
        console.log('[FINAL-FIX] modal historique maintenu ouvert');
      } catch (e) {}
    }
  }

  /* Detection clic sur bouton Historique */
  document.addEventListener('click', function (ev) {
    var t = ev.target;
    if (!t || !t.closest) return;

    var btn = t.closest('button, a, [onclick]');
    if (btn) {
      var txt = (btn.textContent || '').toLowerCase();
      var oc = btn.getAttribute('onclick') || '';
      if (/histor/i.test(txt) || /histor/i.test(oc) || btn.id === 'history-btn' || (btn.className || '').indexOf('history') !== -1) {
        window.__USER_OPENED_HISTORY_AT__ = Date.now();
        window.__USER_CLOSED_HISTORY__ = false;
        window.__LAST_HIST_MODAL__ = null;
        setTimeout(keepHistoryModalOpen, 30);
        setTimeout(keepHistoryModalOpen, 150);
        setTimeout(keepHistoryModalOpen, 400);
        setTimeout(keepHistoryModalOpen, 900);
        setTimeout(keepHistoryModalOpen, 1500);
      }
    }

    /* Fermer uniquement si clic explicite sur Fermer / X / backdrop */
    var modal = visibleHistoryModal();
    if (modal) {
      var closer = t.closest('button, a, span');
      var ctxt = closer ? (closer.textContent || '').toLowerCase() : '';
      if (closer && (/fermer|close|×|✕/.test(ctxt))) {
        window.__USER_CLOSED_HISTORY__ = true;
        return;
      }
      if (!modal.contains(t)) {
        var isHistBtn = btn && (/histor/i.test((btn.textContent || '').toLowerCase()) || /histor/i.test(btn.getAttribute('onclick') || ''));
        if (!isHistBtn) window.__USER_CLOSED_HISTORY__ = true;
      }
    }
  }, true);

  /* Empecher les clics dans le modal de fermer le modal par propagation */
  document.addEventListener('click', function (ev) {
    var modal = visibleHistoryModal();
    if (modal && modal.contains(ev.target)) {
      ev.stopPropagation();
    }
  }, false);

  /* 3) Badge minuteur apres bouton PDF */
  function syncBadgeSize(badge, pdfBtn) {
    try {
      var rc = pdfBtn.getBoundingClientRect();
      var cs = getComputedStyle(pdfBtn);
      badge.style.boxSizing = 'border-box';
      badge.style.display = 'inline-flex';
      badge.style.alignItems = 'center';
      badge.style.justifyContent = 'center';
      badge.style.width = (rc.width > 20 ? rc.width : 70) + 'px';
      badge.style.minWidth = (rc.width > 20 ? rc.width : 70) + 'px';
      badge.style.height = (rc.height > 15 ? rc.height : 34) + 'px';
      badge.style.padding = '0 4px';
      badge.style.borderRadius = cs.borderRadius || '6px';
      badge.style.fontSize = cs.fontSize || '12px';
      badge.style.fontWeight = '700';
      badge.style.border = cs.border || '1px solid #cbd5e1';
      badge.style.background = (cs.backgroundColor && cs.backgroundColor !== 'rgba(0, 0, 0, 0)') ? cs.backgroundColor : '#f8fafc';
      badge.style.color = cs.color || '#0f172a';
      badge.style.marginLeft = '6px';
      badge.style.whiteSpace = 'nowrap';
      badge.style.direction = 'ltr';
    } catch (e) {}
  }

  function fixTimerBadges() {
    var btns = document.querySelectorAll('button, a, .btn-block-tool, [onclick*="pdf" i]');
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      var txt = (b.textContent || '').replace(/\s+/g, ' ').trim().toUpperCase();
      var oc = b.getAttribute('onclick') || '';
      if (txt !== 'PDF' && txt.indexOf('PDF') === -1 && !/pdf/i.test(oc)) continue;

      var host = b.closest ? b.closest('.question-block, .msg, .block-tools') : null;
      if (!host && !/pdf/i.test(b.className || '')) continue;

      var m = 5;
      var hostTxt = (host ? host.textContent : (b.parentElement ? b.parentElement.textContent : '')) || '';
      var match = hostTxt.match(/(\d{1,2}):(\d{2})\s*\/\s*(\d{1,2}):(\d{2})/);
      if (match) {
        var sec = parseInt(match[3], 10) * 60 + parseInt(match[4], 10);
        m = Math.max(1, Math.round(sec / 60));
      } else if (hostTxt.replace(/\s+/g, ' ').length > 200) {
        m = 5;
      }

      var isAr = /[\u0600-\u06FF]/.test(document.body.textContent || '');
      var label = '⏱ ' + m + (isAr ? ' دقيقة' : ' min');

      var existing = b.nextElementSibling;
      if (existing && existing.classList && existing.classList.contains('pdf-timer-badge')) {
        existing.textContent = label;
        syncBadgeSize(existing, b);
        continue;
      }

      var badge = document.createElement('span');
      badge.className = 'pdf-timer-badge btn-block-tool';
      badge.setAttribute('dir', 'ltr');
      badge.textContent = label;
      badge.title = 'Durée de lecture estimée : ' + m + ' min';
      b.parentNode.insertBefore(badge, b.nextSibling);
      syncBadgeSize(badge, b);
      console.log('[FINAL-FIX] badge minuteur insere apres PDF (' + m + ' min)');
    }
  }

  /* 4) Empecher restoreHistory / loadTitaniumHistory de fermer le modal */
  function wrapRestore() {
    if (typeof window.restoreHistory === 'function' && !window.restoreHistory.__finalWrapped) {
      var orig = window.restoreHistory;
      window.restoreHistory = function () {
        var wasOpen = !!visibleHistoryModal();
        var res = orig.apply(this, arguments);
        if (wasOpen) setTimeout(keepHistoryModalOpen, 100);
        setTimeout(fixTimerBadges, 100);
        return res;
      };
      window.restoreHistory.__finalWrapped = true;
    }
    if (typeof window.loadTitaniumHistory === 'function' && !window.loadTitaniumHistory.__finalWrapped) {
      var origT = window.loadTitaniumHistory;
      window.loadTitaniumHistory = function () {
        var wasOpen = !!visibleHistoryModal();
        var res = origT.apply(this, arguments);
        if (wasOpen) setTimeout(keepHistoryModalOpen, 100);
        setTimeout(fixTimerBadges, 100);
        return res;
      };
      window.loadTitaniumHistory.__finalWrapped = true;
    }
  }

  function runAll() {
    try { wrapRestore(); } catch (e) {}
    try { fixTimerBadges(); } catch (e) {}
    try {
      var modal = visibleHistoryModal();
      if (modal) {
        window.__LAST_HIST_MODAL__ = modal;
        populateHistoryModal(modal);
      }
      keepHistoryModalOpen();
    } catch (e) {}
  }

  if (typeof MutationObserver !== 'undefined') {
    var mo = new MutationObserver(function () {
      clearTimeout(window.__FINAL_FIX_T__);
      window.__FINAL_FIX_T__ = setTimeout(runAll, 150);
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });
  }

  setInterval(runAll, 800);

  function init() {
    runAll();
    setTimeout(runAll, 300);
    setTimeout(runAll, 1000);
    setTimeout(runAll, 2500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  window.addEventListener('load', init);
})();