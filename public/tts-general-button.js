/* === TTS GENERAL BUTTON v1.0 === */
(function() {
  'use strict';
  if (window.__TTS_GENERAL_BTN_V1__) return;
  window.__TTS_GENERAL_BTN_V1__ = true;
  console.log('[TTS-BTN] actif');

  var AR = /[\u0600-\u06FF]/;
  function isAr(s) { return AR.test(String(s || '')); }

  if (!window.__TTS_LAST_POSITION__) window.__TTS_LAST_POSITION__ = null;

  function findResponseBlock(node) {
    if (!node) return null;
    var el = node.nodeType === 3 ? node.parentElement : node;
    if (!el || !el.closest) return null;
    return el.closest('.msg-ai, .msg-text, .msg.msg-ai, .msg.msg-text');
  }

  function getCaret(x, y) {
    try {
      if (document.caretRangeFromPoint) return document.caretRangeFromPoint(x, y);
      if (document.caretPositionFromPoint) {
        var pos = document.caretPositionFromPoint(x, y);
        if (pos) {
          var range = document.createRange();
          range.setStart(pos.offsetNode, pos.offset);
          range.collapse(true);
          return range;
        }
      }
    } catch (e) {}
    return null;
  }

  function extractFromCaret(block, range) {
    if (!block || !range) return '';
    try {
      var pre = document.createRange();
      pre.selectNodeContents(block);
      pre.setEnd(range.startContainer, range.startOffset);
      var full = block.textContent || '';
      var before = pre.toString().length;
      return full.slice(before).trim();
    } catch (e) { return ''; }
  }

  function cancelSpeech() {
    try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {}
    try { if (typeof window.stopSpeaking === 'function') window.stopSpeaking(); } catch (e) {}
  }

  function hasTTS() {
    if (typeof window.speakText === 'function') return true;
    if (window.speechSynthesis && window.SpeechSynthesisUtterance) return true;
    return false;
  }

  function speakFallback(text) {
    if (!text || text.length < 2) return;
    try {
      if (window.speechSynthesis && window.SpeechSynthesisUtterance) {
        var u = new SpeechSynthesisUtterance(text);
        u.lang = isAr(text) ? 'ar-SA' : 'fr-FR';
        u.rate = 1.0;
        try {
          var voices = speechSynthesis.getVoices() || [];
          for (var i = 0; i < voices.length; i++) {
            if (isAr(text) && /^ar([-_]|$)/i.test(voices[i].lang)) { u.voice = voices[i]; break; }
            if (!isAr(text) && /^fr([-_]|$)/i.test(voices[i].lang)) { u.voice = voices[i]; break; }
          }
        } catch (e) {}
        speechSynthesis.speak(u);
      }
    } catch (e) { console.warn('[TTS-BTN] speak err:', e); }
  }

  function toast(msg) {
    var el = document.getElementById('tts-general-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'tts-general-toast';
      el.style.cssText = 'position:fixed;bottom:190px;left:50%;transform:translateX(-50%);background:rgba(15,23,42,0.92);color:#fff;padding:8px 16px;border-radius:20px;font-size:13px;z-index:2147483647;box-shadow:0 4px 12px rgba(0,0,0,0.3);pointer-events:none;transition:opacity 0.3s;direction:auto;max-width:80vw;text-align:center;';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.style.opacity = '1';
    clearTimeout(window.__TTS_BTN_TOAST_T__);
    window.__TTS_BTN_TOAST_T__ = setTimeout(function() {
      el.style.opacity = '0';
    }, 1800);
  }

  /* Capture click position before other handlers */
  document.addEventListener('click', function(ev) {
    var t = ev.target;
    if (!t) return;
    if (t.closest && t.closest('button, a, .block-tools, .btn-block-tool, input, textarea, select, #tts-general-btn, #final-history-overlay, #tts-general-toast')) return;

    var block = findResponseBlock(t);
    if (!block) return;
    var range = getCaret(ev.clientX, ev.clientY);
    if (!range || !block.contains(range.startContainer)) return;
    var text = extractFromCaret(block, range);
    if (!text || text.length < 2) return;

    window.__TTS_LAST_POSITION__ = { text: text, timestamp: Date.now() };
    console.log('[TTS-BTN] position saved (' + text.length + ' chars)');
    updateButtonState();
  }, true);

  var _clickLock = false;

  function ensureButton() {
    if (document.getElementById('tts-general-btn')) return;
    if (!document.body) return;

    var btn = document.createElement('button');
    btn.id = 'tts-general-btn';
    btn.type = 'button';
    btn.className = 'tts-general-btn';
    btn.setAttribute('aria-label', 'Annuler la lecture et reprendre depuis le dernier clic');
    btn.title = 'Annuler et reprendre depuis le dernier clic';
    btn.innerHTML = '\u21BB';
    btn.tabIndex = 0;

    btn.addEventListener('click', function(ev) {
      ev.preventDefault();
      ev.stopPropagation();
      handleClick();
    });
    btn.addEventListener('keydown', function(ev) {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        handleClick();
      }
    });

    document.body.appendChild(btn);
    updateButtonState();
    console.log('[TTS-BTN] button created');
  }

  function handleClick() {
    if (_clickLock) return;
    _clickLock = true;
    setTimeout(function() { _clickLock = false; }, 300);

    var pos = window.__TTS_LAST_POSITION__;
    if (!pos || !pos.text) {
      toast(isAr(document.body.textContent || '')
        ? '\u0627\u0646\u0642\u0631 \u0623\u0648\u0644\u0627 \u0641\u064A \u0627\u0644\u0646\u0635'
        : 'Cliquez d\u2019abord dans le texte d\u2019une r\u00e9ponse');
      return;
    }

    if (!hasTTS()) {
      toast('TTS non disponible dans ce navigateur');
      return;
    }

    cancelSpeech();
    setTimeout(function() {
      var used = false;
      var fns = ['speakText', 'speak', 'speakAloud', 'readAloud', 'ttsSpeak'];
      for (var i = 0; i < fns.length && !used; i++) {
        if (typeof window[fns[i]] === 'function') {
          try {
            window[fns[i]].call(window, pos.text);
            used = true;
          } catch (e) {}
        }
      }
      if (!used) speakFallback(pos.text);

      toast(isAr(pos.text)
        ? '\u25B6 \u0627\u0644\u0642\u0631\u0627\u0621\u0629 \u0645\u0646 \u0622\u062E\u0631 \u0646\u0642\u0631\u0629'
        : '\u25B6 Reprise depuis le dernier clic');
      console.log('[TTS-BTN] resumed from position (' + pos.text.length + ' chars)');
      setTimeout(updateButtonState, 200);
    }, 100);
  }

  function updateButtonState() {
    var btn = document.getElementById('tts-general-btn');
    if (!btn) return;

    var hasPos = !!(window.__TTS_LAST_POSITION__ && window.__TTS_LAST_POSITION__.text);
    var isSpeaking = false;
    try {
      if (window.speechSynthesis) {
        isSpeaking = !!(speechSynthesis.speaking || speechSynthesis.pending);
      }
    } catch (e) {}

    btn.classList.toggle('has-position', hasPos);
    btn.classList.toggle('speaking', isSpeaking);

    if (hasPos) {
      var t = window.__TTS_LAST_POSITION__.text;
      var preview = t.substring(0, 60).replace(/\s+/g, ' ');
      if (t.length > 60) preview += '...';
      btn.title = 'Reprendre depuis : "' + preview + '"';
    } else {
      btn.title = 'Cliquez d\u2019abord dans le texte d\u2019une r\u00e9ponse';
    }
  }

  function runAll() {
    try { ensureButton(); } catch (e) {}
    try { updateButtonState(); } catch (e) {}
  }

  if (typeof MutationObserver !== 'undefined') {
    var mo = new MutationObserver(function() {
      clearTimeout(window.__TTS_BTN_MO_T__);
      window.__TTS_BTN_MO_T__ = setTimeout(runAll, 200);
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });
  }
  setInterval(runAll, 500);

  function init() {
    runAll();
    setTimeout(runAll, 400);
    setTimeout(runAll, 1200);
    console.log('[TTS-BTN] init termine');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  window.addEventListener('load', init);

  window.__TTS_GENERAL_BTN_API__ = {
    getPosition: function() { return window.__TTS_LAST_POSITION__; },
    clearPosition: function() { window.__TTS_LAST_POSITION__ = null; updateButtonState(); },
    click: handleClick
  };
})();