/* === FINAL HISTORY MODAL + JSON SAFE + PDF TIMER BADGE v2.0 === */
(function () {
  'use strict';
  if (window.__FINAL_HT_FIX_V2__) return;
  window.__FINAL_HT_FIX_V2__ = true;
  console.log('[FINAL-FIX v2] actif');

  /* 1) Safe JSON.parse + Response.json */
  if (!window.__JSON_PARSE_SAFE_V2__) {
    var _origParse = JSON.parse;
    JSON.parse = function (text, reviver) {
      try { return _origParse(text, reviver); }
      catch (e1) {
        if (typeof text === 'string') {
          var cleaned = text.replace(/[\u0000-\u001F]/g, ' ');
          try { return _origParse(cleaned, reviver); } catch (e2) {}
        }
        throw e1;
      }
    };
    window.__JSON_PARSE_SAFE_V2__ = true;
  }

  if (window.Response && Response.prototype && !window.__RESP_JSON_SAFE_V2__) {
    Response.prototype.json = function () {
      return this.clone().text().then(function (txt) {
        try { return JSON.parse(txt); }
        catch (e1) {
          var cleaned = String(txt || '').replace(/[\u0000-\u001F]/g, ' ');
          try { return JSON.parse(cleaned); } catch (e2) { throw e1; }
        }
      });
    };
    window.__RESP_JSON_SAFE_V2__ = true;
  }

  /* 2) Helpers historique */
  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function cleanText(s) {
    return String(s == null ? '' : s).replace(/\r\n/g, '\n').replace(/[ \t]+\n/g, '\n').trim();
  }

  function pushItem(list, role, text) {
    var t = cleanText(text);
    if (!t) return;
    role = (role === 'user' || role === 'Vous' || role === 'Ø£Ù†Øª') ? 'user' : 'bot';
    list.push({ role: role, text: t });
  }

  function addFromObject(list, obj) {
    if (!obj) return;
    if (typeof obj === 'string') { pushItem(list, 'bot', obj); return; }
    if (Array.isArray(obj)) { for (var i = 0; i < obj.length; i++) addFromObject(list, obj[i]); return; }

    if (typeof obj.text === 'string' && (obj.role || obj.sender)) {
      var r = String(obj.role || obj.sender).toLowerCase();
      pushItem(list, r.indexOf('user') !== -1 ? 'user' : 'bot', obj.text);
      return;
    }
    var q = obj.question || obj.prompt || obj.user || obj.q || obj.query || '';
    var a = obj.answer || obj.response || obj.ai || obj.bot || obj.content || obj.reply || '';
    if (q) pushItem(list, 'user', q);
    if (a) pushItem(list, 'bot', a);
    if (!q && !a && typeof obj.message === 'string') pushItem(list, 'bot', obj.message);
  }

  function parseHistoryHtml(html, out) {
    if (!html || String(html).indexOf('<') === -1) return;
    try {
      var d = document.createElement('div');
      d.innerHTML = html;
      var blocks = d.querySelectorAll('.question-block');
      if (blocks && blocks.length) {
        for (var i = 0; i < blocks.length; i++) {
          var blk = blocks[i];
          var msgs = blk.querySelectorAll('.msg, .msg-user, .msg-ai');
          if (msgs && msgs.length) {
            for (var j = 0; j < msgs.length; j++) {
              var m = msgs[j];
              var tx = cleanText(m.textContent).replace(/^\s*(Vous|IA|Juge Claude \(IA\))\s*:\s*/i, '');
              var cls = String(m.className || '');
              pushItem(out, (cls.indexOf('user') !== -1 || /^vous\s*:/i.test(m.textContent)) ? 'user' : 'bot', tx);
            }
          } else {
            pushItem(out, 'bot', blk.textContent);
          }
        }
        return;
      }
      var plain = d.querySelectorAll('.msg, .msg-user, .msg-ai');
      for (var k = 0; k < plain.length; k++) {
        var el = plain[k];
        var t = cleanText(el.textContent).replace(/^\s*(Vous|IA|Juge Claude \(IA\))\s*:\s*/i, '');
        var c2 = String(el.className || '');
        pushItem(out, (c2.indexOf('user') !== -1 || /^vous\s*:/i.test(el.textContent)) ? 'user' : 'bot', t);
      }
    } catch (e) {}
  }

  function getLocalItems() {
    var out = [];
    try {
      var raw = localStorage.getItem('scholars_hist_v3');
      if (raw && raw.trim().charAt(0) === '[') {
        var arr = JSON.parse(raw);
        if (Array.isArray(arr)) arr.forEach(function (it) { addFromObject(out, it); });
      }
    } catch (e) {}

    if (!out.length) {
      try {
        var th = localStorage.getItem('titaniumChatHistory');
        if (th) parseHistoryHtml(th, out);
      } catch (e) {}
    }

    if (!out.length) {
      var jsonKeys = ['titaniumHistory', 'titanium_history', 'sc_titanium_history', 'chatHistory', 'chat_history', 'conversationHistory', 'qa_history', 'history'];
      for (var k = 0; k < jsonKeys.length; k++) {
        try {
          var r = localStorage.getItem(jsonKeys[k]);
          if (!r) continue;
          var tr = r.trim();
          if (tr.charAt(0) === '[' || tr.charAt(0) === '{') {
            var obj = JSON.parse(tr);
            addFromObject(out, obj);
          } else if (tr.indexOf('<') !== -1) {
            parseHistoryHtml(tr, out);
          }
          if (out.length) break;
        } catch (e) {}
      }
    }

    if (!out.length) {
      try {
        var cw = document.getElementById('chat-window') || document.querySelector('.chat-window');
        if (cw) parseHistoryHtml(cw.innerHTML, out);
      } catch (e) {}
    }

    return out;
  }

  function getToken() {
    try {
      return localStorage.getItem('token') || localStorage.getItem('authToken') || localStorage.getItem('jwt') || '';
    } catch (e) { return ''; }
  }

  function fetchJsonSafe(url, opts) {
    return fetch(url, opts).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.text();
    }).then(function (txt) {
      return JSON.parse(txt);
    });
  }

  function fetchServerItems() {
    var out = [];
    var token = getToken();
    var p = Promise.resolve();

    if (token) {
      p = fetchJsonSafe('/api/history', {
        headers: { 'Authorization': 'Bearer ' + token },
        credentials: 'same-origin'
      }).then(function (data) {
        var arr = data && (data.items || data.history || data);
        if (arr && !Array.isArray(arr) && Array.isArray(arr.items)) arr = arr.items;
        if (Array.isArray(arr)) arr.forEach(function (it) { addFromObject(out, it); });
      }).catch(function (e) {
        console.warn('[FINAL-FIX v2] /api/history:', e && e.message);
      });
    }

    return p.then(function () {
      if (out.length) return out;
      return fetchJsonSafe('/api/sync/state?room=default', { credentials: 'same-origin' })
        .then(function (data) {
          var h = data && data.state && data.state.history;
          if (Array.isArray(h)) h.forEach(function (it) { addFromObject(out, it); });
        }).catch(function () {});
    }).then(function () {
      if (out.length) return out;
      return fetchJsonSafe('/api/history', { credentials: 'same-origin' })
        .then(function (data) {
          var arr = data && (data.items || data);
          if (arr && !Array.isArray(arr) && Array.isArray(arr.items)) arr = arr.items;
          if (Array.isArray(arr)) arr.forEach(function (it) { addFromObject(out, it); });
        }).catch(function () {});
    }).then(function () {
      return out;
    });
  }

  function mergeItems(localItems, serverItems) {
    var seen = {};
    var out = [];
    function add(arr) {
      if (!Array.isArray(arr)) return;
      for (var i = 0; i < arr.length; i++) {
        var it = arr[i];
        if (!it || !it.text) continue;
        var key = (it.role || 'bot') + '|' + String(it.text).replace(/\s+/g, ' ').trim();
        if (!seen[key]) { seen[key] = true; out.push(it); }
      }
    }
    add(serverItems);
    add(localItems);
    return out;
  }

  /* 3) Modale historique custom 100% utilisateur */
  var _ourModalOpen = false;

  function ensureOurModal() {
    if (document.getElementById('final-history-overlay')) return;
    var ov = document.createElement('div');
    ov.id = 'final-history-overlay';
    ov.innerHTML =
      '<div id="final-history-modal" role="dialog" aria-modal="true">' +
        '<div class="fh-header">' +
          '<span class="fh-title">Historique</span>' +
          '<button type="button" class="fh-x" aria-label="Fermer">âœ•</button>' +
        '</div>' +
        '<div class="fh-body"></div>' +
        '<div class="fh-footer"><button type="button" class="fh-close">Fermer</button></div>' +
      '</div>';
    document.body.appendChild(ov);

    function closeModal(ev) {
      if (ev) { try { ev.preventDefault(); ev.stopPropagation(); } catch (e) {} }
      ov.style.display = 'none';
      _ourModalOpen = false;
      window.__USER_CLOSED_HISTORY__ = true;
    }
    ov.querySelector('.fh-x').addEventListener('click', closeModal);
    ov.querySelector('.fh-close').addEventListener('click', closeModal);

    ov.querySelector('#final-history-modal').addEventListener('click', function (ev) {
      ev.stopPropagation();
    }, false);
  }

  function renderModalItems(items) {
    var modal = document.getElementById('final-history-modal');
    if (!modal) return;
    var title = modal.querySelector('.fh-title');
    var body = modal.querySelector('.fh-body');
    if (!body) return;

    items = Array.isArray(items) ? items : [];
    if (title) title.textContent = 'Historique (' + items.length + ' messages)';

    if (!items.length) {
      body.innerHTML = '<div class="fh-empty">Aucun historique disponible. Posez une question pour commencer.</div>';
      return;
    }

    var html = '';
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var label = it.role === 'user' ? 'Vous' : 'IA';
      var txt = escHtml(it.text).replace(/\n/g, '<br>');
      html += '<div class="fh-item ' + (it.role === 'user' ? 'user' : 'bot') + '" dir="auto">' +
              '<strong>' + label + ' :</strong> ' + txt + '</div>';
    }
    body.innerHTML = html;
    body.scrollTop = 0;
  }

  function openOurHistoryModal() {
    ensureOurModal();
    var ov = document.getElementById('final-history-overlay');
    if (!ov) return;
    ov.style.display = 'flex';
    _ourModalOpen = true;

    var localItems = getLocalItems();
    renderModalItems(localItems);

    fetchServerItems().then(function (serverItems) {
      var merged = mergeItems(localItems, serverItems);
      if (merged.length && _ourModalOpen) {
        renderModalItems(merged);
      }
      if (serverItems && serverItems.length) {
        try {
          var hist = serverItems.map(function (it) {
            return { role: it.role, text: it.text, ts: Date.now() };
          });
          localStorage.setItem('scholars_hist_v3', JSON.stringify(hist));
        } catch (e) {}
      }
    }).catch(function (e) {
      console.warn('[FINAL-FIX v2] fetchServerItems:', e && e.message);
    });
  }

  /* 4) Interception clic bouton Historique */
  window.__USER_OPENED_HISTORY_AT__ = 0;
  window.__USER_CLOSED_HISTORY__ = false;

  window.addEventListener('click', function (ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    if (t.closest('#final-history-overlay')) return;

    var btn = t.closest('button, a, [role="button"], [onclick]');
    if (!btn) return;

    var txt = (btn.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
    var oc  = String(btn.getAttribute('onclick') || '').toLowerCase();
    var idc = ((btn.id || '') + ' ' + (btn.className || '')).toLowerCase();
    var isHist = txt.indexOf('histor') !== -1 || oc.indexOf('histor') !== -1 || idc.indexOf('histor') !== -1;
    if (!isHist) return;

    ev.preventDefault();
    ev.stopPropagation();
    ev.stopImmediatePropagation();

    window.__USER_OPENED_HISTORY_AT__ = Date.now();
    window.__USER_CLOSED_HISTORY__ = false;
    openOurHistoryModal();
  }, true);

  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' || ev.key === 'Esc') {
      var ov = document.getElementById('final-history-overlay');
      if (ov && ov.style.display !== 'none') {
        ov.style.display = 'none';
        _ourModalOpen = false;
        window.__USER_CLOSED_HISTORY__ = true;
      }
    }
  });

  /* 5) Badge minuteur apres PDF (meme largeur/hauteur) */
  function isArabicPage() {
    return /[\u0600-\u06FF]/.test(document.body.textContent || '');
  }

  function syncBadgeSize(badge, pdfBtn) {
    try {
      var rc = pdfBtn.getBoundingClientRect();
      var cs = window.getComputedStyle(pdfBtn);
      var w = rc.width > 20 ? Math.round(rc.width) : 68;
      var h = rc.height > 15 ? Math.round(rc.height) : 32;

      badge.style.setProperty('box-sizing', 'border-box', 'important');
      badge.style.setProperty('display', 'inline-flex', 'important');
      badge.style.setProperty('align-items', 'center', 'important');
      badge.style.setProperty('justify-content', 'center', 'important');
      badge.style.setProperty('width', w + 'px', 'important');
      badge.style.setProperty('min-width', w + 'px', 'important');
      badge.style.setProperty('height', h + 'px', 'important');
      badge.style.setProperty('padding', '0 2px', 'important');
      badge.style.setProperty('border-radius', cs.borderRadius || '6px', 'important');
      badge.style.setProperty('font-size', cs.fontSize || '12px', 'important');
      badge.style.setProperty('font-weight', '700', 'important');
      badge.style.setProperty('border', cs.border || '1px solid #cbd5e1', 'important');
      badge.style.setProperty('background', (cs.backgroundColor && cs.backgroundColor !== 'rgba(0, 0, 0, 0)') ? cs.backgroundColor : '#f8fafc', 'important');
      badge.style.setProperty('color', cs.color || '#0f172a', 'important');
      badge.style.setProperty('margin-left', '6px', 'important');
      badge.style.setProperty('margin-right', '6px', 'important');
      badge.style.setProperty('white-space', 'nowrap', 'important');
      badge.style.setProperty('direction', 'ltr', 'important');
      badge.style.setProperty('vertical-align', 'middle', 'important');
      badge.style.setProperty('visibility', 'visible', 'important');
      badge.style.setProperty('opacity', '1', 'important');
      badge.style.setProperty('overflow', 'hidden', 'important');
    } catch (e) {}
  }

  function fixTimerBadges() {
    var btns = document.querySelectorAll('button, a, [role="button"], .btn-block-tool, [onclick]');
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      if (!b || !b.parentNode) continue;
      if (b.closest && b.closest('#final-history-overlay')) continue;
      if (b.classList && b.classList.contains('pdf-timer-badge')) continue;

      var txt = (b.textContent || '').replace(/\s+/g, ' ').trim().toUpperCase();
      var oc  = String(b.getAttribute('onclick') || '');
      var isPdf = txt.indexOf('PDF') !== -1 || /pdf|print|export/i.test(oc);
      if (!isPdf) continue;

      var host = (b.closest && b.closest('.question-block, .msg, .msg-ai, .message, .card')) || b.parentElement;
      var hostTxt = host ? (host.textContent || '') : '';
      var m = 0;
      var match = hostTxt.match(/(\d{1,2}):(\d{2})\s*\/\s*(\d{1,2}):(\d{2})/);
      if (match) {
        var sec = parseInt(match[3], 10) * 60 + parseInt(match[4], 10);
        m = Math.max(1, Math.round(sec / 60));
      } else {
        var chars = hostTxt.replace(/\s+/g, ' ').trim().length;
        m = Math.max(1, Math.min(60, Math.round(chars / 600)));
      }

      var isAr = isArabicPage();
      var label = '\u23F1 ' + m + (isAr ? ' \u062F\u0642\u064A\u0642\u0629' : ' min');

      var next = b.nextElementSibling;
      var badge = null;
      if (next && next.classList && next.classList.contains('pdf-timer-badge')) {
        badge = next;
      } else {
        // supprimer doublons eventuels dans le meme parent
        var parent = b.parentNode;
        if (parent.querySelectorAll) {
          var olds = parent.querySelectorAll('.pdf-timer-badge');
          for (var o = 0; o < olds.length; o++) {
            if (olds[o].previousElementSibling !== b) {
              try { olds[o].remove(); } catch (e) {}
            }
          }
        }
        badge = document.createElement('span');
        badge.className = 'pdf-timer-badge btn-block-tool';
        badge.setAttribute('dir', 'ltr');
        b.parentNode.insertBefore(badge, b.nextSibling);
        console.log('[FINAL-FIX v2] badge timer apres PDF (' + m + ' min)');
      }

      var newLabel = label;
      if (badge.textContent !== newLabel) badge.textContent = newLabel;
      badge.title = 'DurÃ©e de lecture estimÃ©e : ' + m + ' min';
      syncBadgeSize(badge, b);
    }
  }

  /* 6) Boucle de maintien */
  function runAll() {
    try { fixTimerBadges(); } catch (e) {}
  }

  if (typeof MutationObserver !== 'undefined') {
    var mo = new MutationObserver(function () {
      clearTimeout(window.__FINAL_FIX_V2_T__);
      window.__FINAL_FIX_V2_T__ = setTimeout(runAll, 150);
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });
  }

  setInterval(runAll, 1000);

  function init() {
    runAll();
    setTimeout(runAll, 300);
    setTimeout(runAll, 1000);
    setTimeout(runAll, 2500);
    console.log('[FINAL-FIX v2] init termine');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  window.addEventListener('load', init);

})();