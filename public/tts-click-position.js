/* === TTS CLICK POSITION v1.0 === */
(function() {
  'use strict';
  if (window.__TTS_CLICK_POSITION_V1__) return;
  window.__TTS_CLICK_POSITION_V1__ = true;
  console.log('[TTS-CLICK] actif');

  var AR = /[\u0600-\u06FF]/;
  function isAr(s) { return AR.test(String(s || '')); }

  function toast(msg, duration) {
    var el = document.getElementById('tts-click-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'tts-click-toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(window.__TTS_CLICK_TOAST_T__);
    window.__TTS_CLICK_TOAST_T__ = setTimeout(function() {
      el.classList.remove('show');
    }, duration || 1800);
  }

  function getCaretFromPoint(x, y) {
    var range = null;
    try {
      if (document.caretRangeFromPoint) {
        range = document.caretRangeFromPoint(x, y);
      } else if (document.caretPositionFromPoint) {
        var pos = document.caretPositionFromPoint(x, y);
        if (pos) {
          range = document.createRange();
          range.setStart(pos.offsetNode, pos.offset);
          range.collapse(true);
        }
      }
    } catch (e) {}
    return range;
  }

  function findResponseBlock(node) {
    if (!node) return null;
    var el = node.nodeType === 3 ? node.parentElement : node;
    if (!el || !el.closest) return null;
    return el.closest('.msg-ai, .msg-text, .msg.msg-ai, .msg.msg-text');
  }

  function extractTextFromRange(block, range) {
    if (!block || !range) return '';
    try {
      var pre = document.createRange();
      pre.selectNodeContents(block);
      pre.setEnd(range.startContainer, range.startOffset);
      var fullText = block.textContent || '';
      var beforeLen = pre.toString().length;
      return fullText.slice(beforeLen).trim();
    } catch (e) { return ''; }
  }

  function stopSpeaking() {
    try {
      if (window.speechSynthesis && speechSynthesis.cancel) speechSynthesis.cancel();
    } catch (e) {}
    try {
      if (typeof window.stopSpeaking === 'function') window.stopSpeaking();
      if (typeof window.stopReadAloud === 'function') window.stopReadAloud();
    } catch (e) {}
  }

  function speakTextAt(text) {
    if (!text || text.length < 2) return;
    stopSpeaking();
    try {
      if (typeof window.speakText === 'function') {
        window.speakText(text);
        return;
      }
    } catch (e) {}
    try {
      if (window.speechSynthesis && window.SpeechSynthesisUtterance) {
        var u = new SpeechSynthesisUtterance(text);
        var isArabic = isAr(text);
        u.lang = isArabic ? 'ar-SA' : 'fr-FR';
        u.rate = 1.0;
        var voices = speechSynthesis.getVoices() || [];
        for (var i = 0; i < voices.length; i++) {
          var v = voices[i];
          if (isArabic && /^ar([-_]|$)/i.test(v.lang)) { u.voice = v; break; }
          if (!isArabic && /^fr([-_]|$)/i.test(v.lang)) { u.voice = v; break; }
        }
        speechSynthesis.speak(u);
      }
    } catch (e) {
      console.warn('[TTS-CLICK] speak err:', e);
    }
  }

  function markClickable() {
    var blocks = document.querySelectorAll('.msg-ai, .msg-text, .msg.msg-ai');
    for (var i = 0; i < blocks.length; i++) {
      var b = blocks[i];
      if (b.classList.contains('tts-clickable')) continue;
      var txt = (b.textContent || '').trim();
      if (!txt || txt.length < 5) continue;
      b.classList.add('tts-clickable');
      b.setAttribute('title', 'Cliquez dans le texte pour lire à partir de cet endroit');
    }
  }

  document.addEventListener('click', function(ev) {
    var t = ev.target;
    if (!t) return;
    if (t.closest && (t.closest('button, a, .block-tools, .btn-block-tool, input, textarea, select'))) return;
    if (t.closest && t.closest('#final-history-overlay')) return;

    var block = findResponseBlock(t);
    if (!block) return;

    var range = getCaretFromPoint(ev.clientX, ev.clientY);
    if (!range) return;
    if (!block.contains(range.startContainer)) return;

    var text = extractTextFromRange(block, range);
    if (!text || text.length < 2) {
      toast('Position invalide, cliquez dans le texte');
      return;
    }

    var isArText = isAr(text);
    toast(isArText ? '\u25B6 \u0627\u0644\u0642\u0631\u0627\u0621\u0629 \u0645\u0646 \u0647\u0630\u0627 \u0627\u0644\u0645\u0648\u0636\u0639' : '\u25B6 Lecture \u00e0 partir d\u2019ici', 1500);

    speakTextAt(text);
    console.log('[TTS-CLICK] lecture depuis offset, longueur=' + text.length);
  }, false);

  function runAll() {
    try { markClickable(); } catch (e) {}
  }

  if (typeof MutationObserver !== 'undefined') {
    var mo = new MutationObserver(function() {
      clearTimeout(window.__TTS_CLICK_T__);
      window.__TTS_CLICK_T__ = setTimeout(runAll, 200);
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });
  }
  setInterval(runAll, 1500);

  function init() {
    runAll();
    setTimeout(runAll, 500);
    setTimeout(runAll, 1500);
    console.log('[TTS-CLICK] init termine');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  window.addEventListener('load', init);
})();