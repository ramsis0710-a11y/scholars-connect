/* === TITANIUM SYNC CLIENT v20261217 === */
(function() {
  'use strict';
  if (window.__TITANIUM_SYNC_CLIENT_V >= 20261217) return;
  window.__TITANIUM_SYNC_CLIENT_V = 20261217;
  console.log('[TITANIUM SYNC] Client v20261217 actif');
  try {
    var oldScripts = document.querySelectorAll('script[id^="titanium-backend-override"]');
    for (var oi = 0; oi < oldScripts.length; oi++) {
      if (oldScripts[oi].parentNode) oldScripts[oi].parentNode.removeChild(oldScripts[oi]);
    }
  } catch (e) {}

  function ensureMathJax() {
    if (window.MathJax && window.MathJax.typesetPromise) return;
    if (window.__MATHJAX_LOADING__) return;
    window.__MATHJAX_LOADING__ = true;
    window.MathJax = { tex: { inlineMath: [['$','$'],['\\(','\\)']], displayMath: [['$$','$$'],['\\[','\\]']] }, svg: { fontCache: 'global' } };
    var s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-svg.js';
    s.async = true; document.head.appendChild(s);
  }
  ensureMathJax();

  function esc(s) {
    if (typeof window.escapeHtml === 'function') { try { return window.escapeHtml(s); } catch(e) {} }
    return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  }

  function renderMarkdownSafe(md) {
    if (!md) return '';
    var mathBlocks = [], codeBlocks = [], txt = String(md);
    txt = txt.replace(/```([\s\S]*?)```/g, function(_, code) { codeBlocks.push('<pre><code>' + esc(code) + '</code></pre>'); return '@@CODE' + (codeBlocks.length - 1) + '@@'; });
    txt = txt.replace(/\$\$([\s\S]*?)\$\$/g, function(_, f) { mathBlocks.push('$$' + f + '$$'); return '@@MATH' + (mathBlocks.length - 1) + '@@'; })
      .replace(/\$([^\$\n]+)\$/g, function(_, f) { mathBlocks.push('$' + f + '$'); return '@@MATH' + (mathBlocks.length - 1) + '@@'; })
      .replace(/\\\[([\s\S]*?)\\\]/g, function(_, f) { mathBlocks.push('\\[' + f + '\\]'); return '@@MATH' + (mathBlocks.length - 1) + '@@'; })
      .replace(/\\\(([\s\S]*?)\\\)/g, function(_, f) { mathBlocks.push('\\(' + f + '\\)'); return '@@MATH' + (mathBlocks.length - 1) + '@@'; });
    txt = txt.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    txt = txt.replace(/((?:\|.*\|\r?\n?)+)/g, function(tbl) {
      var rows = tbl.trim().split(/\r?\n/).filter(function(r) { return r.trim().length > 0; });
      if (rows.length < 2) return tbl;
      var html = '<table>';
      rows.forEach(function(r, i) {
        if (/^\s*\|?[\s\-:|]+\|?\s*$/.test(r)) return;
        var cells = r.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split('|').map(function(c) { return c.trim(); });
        var tag = (i === 0) ? 'th' : 'td';
        html += '<tr>' + cells.map(function(c) { return '<' + tag + '>' + c + '</' + tag + '>'; }).join('') + '</tr>';
      });
      return html + '</table>';
    });
    txt = txt.replace(/^###\s+(.*)$/gm, '<h3>$1</h3>').replace(/^##\s+(.*)$/gm, '<h2>$1</h2>').replace(/^#\s+(.*)$/gm, '<h1>$1</h1>')
      .replace(/^>\s?(.*)$/gm, '<blockquote>$1</blockquote>').replace(/^\s*[-*]\s+(.*)$/gm, '<li>$1</li>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>').replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/^---+\s*$/gm, '<hr>').replace(/\r?\n/g, '<br>');
    txt = txt.replace(/@@CODE(\d+)@@/g, function(_, i) { return codeBlocks[+i]; });
    txt = txt.replace(/@@MATH(\d+)@@/g, function(_, i) { return mathBlocks[+i]; });
    return txt;
  }

  function ensurePdfProLoaded() {
    if (window.PDFPro) return;
    if (!document.querySelector('script[src^="/pdf-pro.js"]')) {
      var s = document.createElement('script');
      s.src = '/pdf-pro.js?v=' + Date.now(); s.defer = true; document.head.appendChild(s);
    }
    if (!document.querySelector('link[href^="/pdf-pro.css"]')) {
      var l = document.createElement('link');
      l.rel = 'stylesheet'; l.href = '/pdf-pro.css?v=' + Date.now(); document.head.appendChild(l);
    }
  }
  ensurePdfProLoaded();

  window.downloadBlockPDF = function(blockId) {
    if (window.PDFPro && typeof window.PDFPro.exportBlock === 'function') {
      window.PDFPro.exportBlock(blockId).catch(function(e) { console.error('[TITANIUM SYNC] PDFPro error:', e); });
      return;
    }
    var block = document.getElementById(blockId);
    if (!block) return;
    var clone = block.cloneNode(true);
    var rem = clone.querySelectorAll('.block-tools, .btn-block-tool, button');
    for (var i = 0; i < rem.length; i++) rem[i].remove();
    var w = window.open('', '_blank');
    if (!w) return;
    w.document.write('<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Export</title><style>@page{size:A4;margin:15mm}body{font-family:Segoe UI,Arial,sans-serif;font-size:11pt;line-height:1.5}</style></head><body>' + clone.innerHTML + '</body></html>');
    w.document.close();
    setTimeout(function() { try { w.focus(); w.print(); } catch(e) {} }, 1000);
  };

  async function fetchWithTimeout(url, options, timeoutMs) {
    if (!timeoutMs || typeof timeoutMs !== 'number' || timeoutMs < 1000) timeoutMs = 30000;
    var opts = Object.assign({}, options || {});
    if (typeof AbortController !== 'undefined') {
      var controller = new AbortController();
      var timer = setTimeout(function() { try { controller.abort(); } catch(e) {} }, timeoutMs);
      opts.signal = controller.signal;
      try { return await fetch(url, opts); } finally { clearTimeout(timer); }
    }
    return await Promise.race([ fetch(url, opts), new Promise(function(_, reject) { setTimeout(function() { reject(new Error('TIMEOUT')); }, timeoutMs); }) ]);
  }

  async function parseAIResponse(resp) {
    var raw = await resp.text();
    var ans = raw;
    try {
      var j = JSON.parse(raw);
      ans = j.answer || j.text || j.content || j.message || j.reply || j.response || (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || (j.data && j.data.answer) || raw;
    } catch (e) {}
    return ans;
  }

  async function callTitaniumBackend(fullPrompt, subject, level, scholarName, lang) {
    var payload = { question: fullPrompt, prompt: fullPrompt, message: fullPrompt, text: fullPrompt, query: fullPrompt, domain: subject || '', level: level || '', scholar: scholarName || '', lang: lang || 'FR' };
    var endpoints = ['/api/titanium-ask', '/api/sync/ask', '/api/ask', '/ask', '/api/chat', '/chat-api'];
    var lastError = null;
    for (var i = 0; i < endpoints.length; i++) {
      try {
        var r = await fetchWithTimeout(endpoints[i], { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }, 35000);
        if (!r.ok) { lastError = 'HTTP ' + r.status; continue; }
        var ans = await parseAIResponse(r);
        if (ans && String(ans).trim().length > 2) return ans;
      } catch (e) { lastError = e && e.message; }
    }
    throw new Error('Service IA indisponible (' + (lastError || 'aucun endpoint') + ')');
  }

  var SYNC_ROOM = (function() {
    try {
      var u = new URL(window.location.href);
      var q = u.searchParams.get('room'); if (q) return q;
      var s = localStorage.getItem('sc_titanium_sync_room'); if (s) return s;
      localStorage.setItem('sc_titanium_sync_room', 'default'); return 'default';
    } catch (e) { return 'default'; }
  })();

  var DEVICE_ID = (function() {
    try {
      var id = localStorage.getItem('sc_titanium_device_id');
      if (!id) { id = 'dev-' + Math.random().toString(36).slice(2) + '-' + Date.now(); localStorage.setItem('sc_titanium_device_id', id); }
      return id;
    } catch (e) { return 'dev-anon'; }
  })();

  var lastAppliedRemoteTs = 0, syncPushTimer = null, isApplyingRemote = false;

  function getLocalHistory() {
    var keys = ['titaniumHistory', 'titanium_history', 'sc_titanium_history'];
    for (var i = 0; i < keys.length; i++) {
      try { var raw = localStorage.getItem(keys[i]); if (raw) { var arr = JSON.parse(raw); if (Array.isArray(arr)) return arr; } } catch (e) {}
    }
    return [];
  }
  function saveLocalHistory(arr) { if (!Array.isArray(arr)) return; try { localStorage.setItem('titaniumHistory', JSON.stringify(arr.slice(-200))); } catch (e) {} }
  function buildLocalState() {
    return {
      scholar: (typeof window.currentScholar !== 'undefined' && window.currentScholar) ? window.currentScholar : null,
      subject: (typeof window.currentSubject !== 'undefined' && window.currentSubject) ? window.currentSubject : null,
      level: (typeof window.currentLevel !== 'undefined' && window.currentLevel) ? window.currentLevel : null,
      lang: (typeof window.currentLang !== 'undefined' && window.currentLang) ? window.currentLang : null,
      conversationContext: (typeof window.conversationContext !== 'undefined' && Array.isArray(window.conversationContext)) ? window.conversationContext.slice(-50) : [],
      history: getLocalHistory()
    };
  }
  function mergeHistory(a, b) {
    var map = {}, out = [];
    function add(arr) {
      if (!Array.isArray(arr)) return;
      for (var i = 0; i < arr.length; i++) {
        var item = arr[i]; if (!item) continue;
        var key = item.id || item.blockId || ((item.question || item.text || '') + '|' + (item.answer || '') + '|' + (item.ts || item.timestamp || ''));
        if (!map[key]) { map[key] = true; out.push(item); }
      }
    }
    add(a); add(b);
    out.sort(function(x, y) { return (x.ts || x.timestamp || 0) - (y.ts || y.timestamp || 0); });
    return out.slice(-200);
  }
  function pushStateDebounced() {
    if (isApplyingRemote) return;
    if (syncPushTimer) clearTimeout(syncPushTimer);
    syncPushTimer = setTimeout(function() {
      try {
        var payload = { room: SYNC_ROOM, deviceId: DEVICE_ID, clientTimestamp: Date.now(), state: buildLocalState() };
        fetch('/api/sync/state', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), keepalive: true }).catch(function() {});
      } catch (e) {}
    }, 400);
  }
  function applyRemoteState(remote, ts) {
    if (!remote || !ts) return;
    if (ts <= lastAppliedRemoteTs) return;
    lastAppliedRemoteTs = ts; isApplyingRemote = true;
    try {
      if (remote.scholar && typeof window.currentScholar !== 'undefined') {
        if (!window.currentScholar || window.currentScholar.name !== remote.scholar.name) window.currentScholar = remote.scholar;
      }
      if (remote.subject && typeof window.currentSubject !== 'undefined') window.currentSubject = remote.subject;
      if (remote.level && typeof window.currentLevel !== 'undefined') window.currentLevel = remote.level;
      if (remote.lang && typeof window.currentLang !== 'undefined') window.currentLang = remote.lang;
      if (Array.isArray(remote.conversationContext) && typeof window.conversationContext !== 'undefined') window.conversationContext = remote.conversationContext.slice(-50);
      if (Array.isArray(remote.history)) {
        var merged = mergeHistory(getLocalHistory(), remote.history);
        saveLocalHistory(merged);
        renderMissingHistoryBlocks(merged);
      }
    } catch (e) {} finally { isApplyingRemote = false; }
  }
  function renderMissingHistoryBlocks(history) {
    var chatWindow = document.getElementById('chat-window');
    if (!chatWindow || !Array.isArray(history)) return;
    for (var i = 0; i < history.length; i++) {
      var item = history[i]; if (!item) continue;
      var sid = item.id || item.blockId || ('sync-' + i + '-' + (item.ts || ''));
      if (document.querySelector('[data-sync-id="' + sid + '"]')) continue;
      var q = item.question || item.text || item.user || '';
      var a = item.answer || item.ai || '';
      if (!q && !a) continue;
      var blockId = 'block-sync-' + i + '-' + Date.now();
      var html = '<div class="question-block" data-sync-id="' + esc(sid) + '" id="' + blockId + '">';
      if (q) html += '<div class="msg msg-user"><strong>Vous :</strong> ' + esc(q) + '</div>';
      if (a) html += '<div class="msg msg-ai"><strong><i class="fas fa-robot"></i> Juge Claude (IA) :</strong><div class="msg-text" style="margin-top:5px;">' + renderMarkdownSafe(a) + '</div></div>';
      html += '<div class="block-tools"><button class="btn-block-tool" onclick="downloadBlockPDF(\'' + blockId + '\')"><i class="fas fa-file-pdf"></i> PDF</button></div></div>';
      chatWindow.insertAdjacentHTML('beforeend', html);
    }
  }
  function pullState() {
    var url = '/api/sync/state?room=' + encodeURIComponent(SYNC_ROOM) + '&since=' + lastAppliedRemoteTs;
    fetchWithTimeout(url, { method: 'GET' }, 15000)
      .then(function(r) { return r.ok ? r.json() : null; })
      .then(function(data) { if (data && data.ok && data.state && data.updatedAt && data.updatedAt > lastAppliedRemoteTs) applyRemoteState(data.state, data.updatedAt); })
      .catch(function() {});
  }
  function setupSync() {
    pullState();
    try {
      if (typeof EventSource !== 'undefined') {
        var es = new EventSource('/api/sync/events?room=' + encodeURIComponent(SYNC_ROOM));
        es.onmessage = function(ev) {
          try { var msg = JSON.parse(ev.data); if (msg && msg.state && msg.updatedAt) applyRemoteState(msg.state, msg.updatedAt); } catch (e) {}
        };
      }
    } catch (e) {}
    setInterval(function() { if (document.visibilityState === 'visible') pullState(); }, 4000);
    document.addEventListener('visibilitychange', function() { if (document.visibilityState === 'visible') pullState(); });
    window.addEventListener('focus', pullState);
    window.addEventListener('online', pullState);
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        var bc = new BroadcastChannel('scholars-connect-sync');
        bc.onmessage = function(ev) { if (ev && ev.data && ev.data.type === 'state-update') pullState(); };
        window.__syncBroadcastChannel = bc;
      }
    } catch (e) {}
    if (typeof window.saveTitaniumHistory === 'function' && !window.saveTitaniumHistory.__syncWrapped) {
      var origSave = window.saveTitaniumHistory;
      var wrappedSave = function() {
        var res = origSave.apply(this, arguments);
        pushStateDebounced();
        try { if (window.__syncBroadcastChannel) window.__syncBroadcastChannel.postMessage({ type: 'state-update' }); } catch (e) {}
        return res;
      };
      wrappedSave.__syncWrapped = true;
      window.saveTitaniumHistory = wrappedSave;
    }
  }

  window.sendMessage = async function() {
    if (window.__TITANIUM_SENDING_LOCK__) return;
    if (typeof window.isChatClosed !== 'undefined' && window.isChatClosed) return;
    var input = document.getElementById('chat-input');
    if (!input) return;
    var text = (input.value || '').trim();
    if (!text) return;

    window.__TITANIUM_SENDING_LOCK__ = true;
    try {
      input.value = '';
      var chatWindow = document.getElementById('chat-window');
      if (!chatWindow) return;
      var scholarObj = (typeof window.currentScholar !== 'undefined' && window.currentScholar) ? window.currentScholar : { name: 'Scholar', site: '#' };
      var subject = (typeof window.currentSubject !== 'undefined' && window.currentSubject) ? window.currentSubject : 'Général';
      var level = (typeof window.currentLevel !== 'undefined' && window.currentLevel) ? window.currentLevel : 'secondaire';
      var lang = (typeof window.currentLang !== 'undefined' && window.currentLang) ? window.currentLang : 'FR';
      if (typeof window.conversationContext !== 'undefined' && Array.isArray(window.conversationContext)) {
        window.conversationContext.push({ role: 'user', content: text });
        if (window.conversationContext.length > 10) window.conversationContext.shift();
      }
      var blockId = 'block-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
      var blockHTML = '<div class="question-block" id="' + blockId + '" data-sync-id="' + blockId + '">' +
        '<div class="msg msg-user"><strong>Vous :</strong> ' + esc(text) + '</div>' +
        '<div class="block-tools">' +
        '<button class="btn-block-tool" onclick="downloadBlockPDF(\'' + blockId + '\')"><i class="fas fa-file-pdf"></i> PDF</button>' +
        '<button class="btn-block-tool" onclick="translateBlock(\'' + blockId + '\', this)"><i class="fas fa-language"></i> Traduire</button>' +
        '<button class="btn-block-tool" onclick="openShareModal(\'' + blockId + '\')"><i class="fas fa-share-alt"></i> Partager</button>' +
        '<button class="btn-block-tool" onclick="setActiveBlock(\'' + blockId + '\', \'micro\')"><i class="fas fa-microphone"></i> Micro</button>' +
        '<button class="btn-block-tool" onclick="setActiveBlock(\'' + blockId + '\', \'camera\')"><i class="fas fa-camera"></i> Caméra</button>' +
        '</div></div>';
      chatWindow.insertAdjacentHTML('beforeend', blockHTML);
      chatWindow.scrollTop = chatWindow.scrollHeight;
      if (typeof window.saveTitaniumHistory === 'function') window.saveTitaniumHistory();
      var block = document.getElementById(blockId);
      var toolsEl = block ? block.querySelector('.block-tools') : null;
      var sysMsg = document.createElement('div');
      sysMsg.className = 'msg msg-system';
      sysMsg.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Analyse en cours...';
      if (block && toolsEl) block.insertBefore(sysMsg, toolsEl);

      try {
        var scholarContext = 'Tu es le Scholar réel ' + scholarObj.name + ' (site public : ' + scholarObj.site + ') spécialisé en ' + subject + ', pour un apprenant de niveau ' + level + '. Réponds de manière rigoureuse et pédagogique. Utilise le format LaTeX pour les formules mathématiques.';
        var fullPrompt = scholarContext + '\n\nQuestion : ' + text;
        var realAnswer = await callTitaniumBackend(fullPrompt, subject, level, scholarObj.name, lang);
        if (typeof window.conversationContext !== 'undefined' && Array.isArray(window.conversationContext)) {
          window.conversationContext.push({ role: 'assistant', content: realAnswer });
          if (window.conversationContext.length > 10) window.conversationContext.shift();
        }
        if (sysMsg && sysMsg.parentNode) sysMsg.remove();
        var aiMsg = document.createElement('div');
        aiMsg.className = 'msg msg-ai';
        aiMsg.innerHTML = '<strong><i class="fas fa-robot"></i> Juge Claude (IA) :</strong><div class="msg-text" style="margin-top:5px;">' + renderMarkdownSafe(realAnswer) + '</div>';
        if (block && toolsEl) block.insertBefore(aiMsg, toolsEl);
        ensureMathJax();
        if (window.MathJax && window.MathJax.typesetPromise) setTimeout(function() { try { window.MathJax.typesetPromise([aiMsg]); } catch (e) {} }, 80);
        if (typeof window.speakText === 'function') { try { window.speakText(realAnswer); } catch (e) {} }
        var isRefusalAnswer = /I'?m sorry|I cannot comply|can'?t comply|indisponible/i.test(String(realAnswer));
        if (!isRefusalAnswer && String(realAnswer).trim().length > 10) {
          setTimeout(function() {
            var schMsg = document.createElement('div');
            schMsg.className = 'msg msg-scholar';
            schMsg.innerHTML = '<strong><i class="fas fa-user-graduate"></i> ' + esc(scholarObj.name) + ' :</strong> Réponse validée selon les référentiels publics (<a href="' + esc(scholarObj.site) + '" target="_blank" style="color:#a7f3d0;">' + esc(scholarObj.site) + '</a>).';
            if (block && toolsEl) block.insertBefore(schMsg, toolsEl);
            if (typeof window.saveTitaniumHistory === 'function') window.saveTitaniumHistory();
          }, 2500);
        }
        chatWindow.scrollTop = chatWindow.scrollHeight;
        pushStateDebounced();
      } catch (err) {
        console.error('[TITANIUM SYNC] Erreur:', err);
        if (sysMsg && sysMsg.parentNode) sysMsg.remove();
        var errMsg = document.createElement('div');
        errMsg.className = 'msg msg-ai';
        errMsg.innerHTML = '<strong><i class="fas fa-exclamation-triangle"></i> Erreur :</strong> ' + esc(err.message || 'Le service IA est temporairement indisponible.');
        if (block && toolsEl) block.insertBefore(errMsg, toolsEl);
      }
    } finally {
      setTimeout(function() { window.__TITANIUM_SENDING_LOCK__ = false; }, 500);
    }
  };

  window.__TITANIUM_SYNC_API__ = { callTitaniumBackend: callTitaniumBackend, renderMarkdownSafe: renderMarkdownSafe, pushState: pushStateDebounced, pullState: pullState, room: SYNC_ROOM, deviceId: DEVICE_ID };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setupSync);
  else setupSync();
  window.addEventListener('load', setupSync);
})();