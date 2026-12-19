/* === TTS UNIVERSAL CLICK + GENERAL BUTTON + ARABIC RTL v3.0 === */
(function() {
  'use strict';
  if (window.__TTS_UNIVERSAL_V3__) return;
  window.__TTS_UNIVERSAL_V3__ = true;

  // Neutralise anciens scripts/buttons
  window.__TTS_CLICK_POSITION_V1__ = true;
  window.__TTS_GENERAL_BTN_V1__ = true;
  window.__TTS_GENERAL_BTN_V2__ = true;

  console.log('[TTS-V3] init');

  var AR_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
  function isArabic(s) { return AR_RE.test(String(s || '')); }

  function cleanOld() {
    var ids = ['tts-general-btn', 'tts-general-btn-v2', 'tts-general-toast', 'tts-click-toast'];
    for (var i = 0; i < ids.length; i++) {
      var e = document.getElementById(ids[i]);
      if (e && e.parentNode) e.parentNode.removeChild(e);
    }
  }

  var toastTimer = null;
  function showToast(msg) {
    var el = document.getElementById('tts-v3-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'tts-v3-toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function() { el.classList.remove('show'); }, 1900);
  }

  window.__TTS_LAST_POSITION__ = window.__TTS_LAST_POSITION__ || null;
  var isSpeakingNow = false;

  function stopAllSpeech() {
    try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {}
    var names = ['stopSpeaking', 'stopTTS', 'stopTts', 'stopReadAloud', 'stopLecture', 'stopVoice', 'cancelSpeech'];
    for (var i = 0; i < names.length; i++) {
      try { if (typeof window[names[i]] === 'function') window[names[i]](); } catch (e) {}
    }
    isSpeakingNow = false;
    updateBtn();
  }

  function doSpeak(text) {
    if (!text || text.trim().length < 2) return false;
    stopAllSpeech();
    text = text.trim();

    if (!window.SpeechSynthesisUtterance || !window.speechSynthesis) {
      showToast('TTS non supporte par ce navigateur');
      return false;
    }

    var u = new SpeechSynthesisUtterance(text);
    var ar = isArabic(text);
    u.lang = ar ? 'ar-SA' : 'fr-FR';
    u.rate = 1.0;
    u.pitch = 1.0;

    try {
      var voices = speechSynthesis.getVoices() || [];
      var chosen = null;
      for (var i = 0; i < voices.length; i++) {
        var v = voices[i];
        if (ar && /^ar([-_]|$)/i.test(v.lang)) { chosen = v; break; }
        if (!ar && /^fr([-_]|$)/i.test(v.lang)) { chosen = v; break; }
      }
      if (chosen) u.voice = chosen;
    } catch (e) {}

    u.onstart = function() { isSpeakingNow = true; updateBtn(); };
    u.onend = function() { isSpeakingNow = false; updateBtn(); };
    u.onerror = function() { isSpeakingNow = false; updateBtn(); };

    try {
      speechSynthesis.speak(u);
      isSpeakingNow = true;
      setTimeout(updateBtn, 150);
      console.log('[TTS-V3] speechSynthesis.speak -> lang=' + u.lang + ' len=' + text.length);
      return true;
    } catch (e) {
      console.warn('[TTS-V3] speak err', e);
      return false;
    }
  }

  function isExcluded(el) {
    if (!el || el.nodeType !== 1) return true;
    if (el.closest('button, a, input, textarea, select, .block-tools, .btn-block-tool, #final-history-overlay, #tts-general-btn-v3, #tts-v3-toast, header, nav, footer, script, style')) return true;
    if (el.closest('.msg-user, .user-message, [data-role="user"]')) return true;
    return false;
  }

  function getReadableContainer(el) {
    if (!el || el.nodeType !== 1) return null;
    if (isExcluded(el)) return null;

    var mt = el.closest('.msg-text');
    if (mt && !isExcluded(mt) && !mt.querySelector('button')) return mt;

    var ai = el.closest('.msg-ai, .bot, .ai, .answer, .response, .assistant-message, .bot-message, .message.bot, .message.ai');
    if (ai && !isExcluded(ai) && !ai.querySelector('.block-tools')) return ai;

    var cur = el;
    while (cur && cur !== document.body) {
      if (isExcluded(cur)) return null;
      if (cur.matches && cur.matches('#chat-window, .chat-window, #chatWindow, .chat-messages, .messages, .question-block')) {
        var inner = el;
        while (inner && inner.parentElement !== cur) inner = inner.parentElement;
        if (inner && !isExcluded(inner) && (inner.textContent || '').trim().length >= 5 && !inner.querySelector('.block-tools')) {
          return inner;
        }
        if (!cur.matches('.question-block')) return cur;
        break;
      }
      cur = cur.parentElement;
    }

    var anc = el.closest('div, p, span, li');
    while (anc && anc !== document.body) {
      if (isExcluded(anc)) return null;
      var txt = (anc.textContent || '').trim();
      if (txt.length >= 12 && !anc.querySelector('.block-tools') && anc.children.length < 15) return anc;
      anc = anc.parentElement;
    }
    return null;
  }

  function getCaretFromPoint(x, y) {
    try {
      if (document.caretRangeFromPoint) return document.caretRangeFromPoint(x, y);
      if (document.caretPositionFromPoint) {
        var pos = document.caretPositionFromPoint(x, y);
        if (pos) {
          var r = document.createRange();
          r.setStart(pos.offsetNode, pos.offset);
          r.collapse(true);
          return r;
        }
      }
    } catch (e) {}
    return null;
  }

  function cleanExtractedText(t) {
    if (!t) return '';
    t = String(t).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    t = t.replace(/^\s*(Vous|Juge Claude\s*\(IA\)|IA|Assistant|Bot)\s*:\s*/i, '');
    t = t.replace(/(?:^|\n)\s*(Lire|Pause|Arrêter|PDF|Traduire|Partager|Micro|Caméra|Copier|Historique)\s*(?=\n|$)/gi, '\n');
    t = t.replace(/\s+/g, ' ').trim();
    return t;
  }

  function extractTextFromClick(block, range) {
    if (!block) return '';
    var full = block.textContent || '';
    if (!range) return cleanExtractedText(full);
    var inside = false;
    try { inside = block.contains(range.startContainer); } catch (e) {}
    if (!inside) return cleanExtractedText(full);
    try {
      var pre = document.createRange();
      pre.selectNodeContents(block);
      pre.setEnd(range.startContainer, range.startOffset);
      var offset = pre.toString().length;
      return cleanExtractedText(full.slice(offset));
    } catch (e) {
      return cleanExtractedText(full);
    }
  }

  function ensureButton() {
    if (document.getElementById('tts-general-btn-v3')) return;
    if (!document.body) return;
    var btn = document.createElement('button');
    btn.id = 'tts-general-btn-v3';
    btn.type = 'button';
    btn.innerHTML = '<span class="tts-v3-icon">&#8635;</span><span class="tts-v3-label">Reprendre</span>';
    btn.setAttribute('aria-label', 'Annuler la lecture et reprendre depuis le dernier point clique');
    btn.addEventListener('click', function(ev) {
      ev.preventDefault();
      ev.stopPropagation();
      onGeneralButtonClick();
    });
    document.body.appendChild(btn);
    updateBtn();
    console.log('[TTS-V3] General button created (#tts-general-btn-v3)');
  }

  function onGeneralButtonClick() {
    stopAllSpeech();
    var pos = window.__TTS_LAST_POSITION__;
    if (!pos || !pos.text) {
      var msg = "Cliquez d'abord dans le texte d'une reponse pour choisir le point de depart.";
      showToast(isArabic(document.body.textContent || '') ? 'انقر أولاً في نص الإجابة لتحديد نقطة البداية.' : msg);
      console.log('[TTS-V3] button clicked but no position');
      return;
    }
    console.log('[TTS-V3] button clicked -> resume from pos len=' + pos.text.length);
    var ok = doSpeak(pos.text);
    if (ok) {
      showToast(isArabic(pos.text) ? '▶ القراءة من الموضع المحدد' : '▶ Reprise de la lecture depuis ce point');
    }
  }

  function updateBtn() {
    var btn = document.getElementById('tts-general-btn-v3');
    if (!btn) return;
    var has = !!(window.__TTS_LAST_POSITION__ && window.__TTS_LAST_POSITION__.text);
    var spk = isSpeakingNow || !!(window.speechSynthesis && speechSynthesis.speaking);
    btn.classList.toggle('has-pos', has);
    btn.classList.toggle('speaking', spk);
    btn.dataset.hasPosition = has ? 'true' : 'false';
    btn.dataset.speaking = spk ? 'true' : 'false';
    var lbl = btn.querySelector('.tts-v3-label');
    if (lbl) {
      var ar = isArabic(document.body.textContent || '');
      lbl.textContent = ar ? 'استئناف' : 'Reprendre';
    }
  }

  var lastHover = null;
  function onMove(ev) {
    var el = document.elementFromPoint(ev.clientX, ev.clientY);
    if (!el) return;
    var block = getReadableContainer(el);
    if (block) {
      if (lastHover !== block) {
        if (lastHover) {
          lastHover.classList.remove('tts-v3-hover');
          lastHover.style.removeProperty('cursor');
        }
        lastHover = block;
        block.classList.add('tts-v3-hover');
      }
      block.style.setProperty('cursor', 'pointer', 'important');
    } else if (lastHover) {
      lastHover.classList.remove('tts-v3-hover');
      lastHover.style.removeProperty('cursor');
      lastHover = null;
    }
  }

  document.addEventListener('click', function(ev) {
    var t = ev.target;
    if (!t || t.nodeType !== 1) return;
    if (t.closest('#tts-general-btn-v3, #final-history-overlay, #tts-v3-toast')) return;
    if (t.closest('button, a, input, textarea, select, .block-tools, .btn-block-tool')) return;

    var block = getReadableContainer(t);
    if (!block) return;

    var range = getCaretFromPoint(ev.clientX, ev.clientY);
    var text = extractTextFromClick(block, range);
    if (!text || text.length < 2) text = cleanExtractedText(block.textContent || '');
    if (!text || text.length < 2) return;

    ev.stopPropagation();

    window.__TTS_LAST_POSITION__ = { text: text, ts: Date.now() };
    updateBtn();
    console.log('[TTS-V3] text clicked -> saved position len=' + text.length);

    stopAllSpeech();
    setTimeout(function() { doSpeak(text); }, 60);

    showToast(isArabic(text) ? '▶ القراءة من هذا الموضع' : '▶ Lecture à partir de ce point');
  }, true);

  function enforceArabicRTL() {
    var count = 0;
    var selectors = '.msg-ai, .msg-text, .msg, .message, .answer, .response, .question-block, p, li, blockquote, div, span';
    var nodes = document.querySelectorAll(selectors);
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (!el || el.nodeType !== 1) continue;
      if (el.closest('button, a, input, textarea, select, script, style, code, pre, #tts-general-btn-v3')) continue;
      if (el.querySelector('button, input, select, textarea')) continue;
      var txt = el.textContent || '';
      if (!isArabic(txt)) continue;
      if (txt.trim().length < 2) continue;
      el.setAttribute('dir', 'rtl');
      el.setAttribute('lang', 'ar');
      el.style.setProperty('direction', 'rtl', 'important');
      el.style.setProperty('text-align', 'right', 'important');
      el.style.setProperty('unicode-bidi', 'isolate');
      count++;
    }
    var inputs = document.querySelectorAll('input[type="text"], textarea');
    for (var j = 0; j < inputs.length; j++) {
      var inp = inputs[j];
      if (isArabic(inp.value || '')) {
        inp.setAttribute('dir', 'rtl');
        inp.style.setProperty('direction', 'rtl', 'important');
        inp.style.setProperty('text-align', 'right', 'important');
      }
    }
    if (count > 0) console.log('[TTS-V3] Arabic RTL verified on ' + count + ' block(s)');
    return count;
  }

  function selfTest() {
    var btn = document.getElementById('tts-general-btn-v3');
    var rtlCount = enforceArabicRTL();
    var res = {
      buttonExists: !!btn,
      buttonId: btn ? btn.id : null,
      arabicRegexOk: isArabic('مرحبا') && !isArabic('Hello'),
      speechAvailable: !!(window.speechSynthesis && window.SpeechSynthesisUtterance),
      rtlBlocks: rtlCount
    };
    console.log('[TTS-V3] SELF TEST', res);
    if (res.buttonExists && res.arabicRegexOk && res.speechAvailable) {
      console.log('[TTS-V3] SELF TEST PASSED');
    } else {
      console.warn('[TTS-V3] SELF TEST WARNINGS', res);
    }
    return res;
  }
  window.__TTS_V3_SELF_TEST__ = selfTest;

  var moTimer = null;
  function runAll() {
    cleanOld();
    ensureButton();
    updateBtn();
    enforceArabicRTL();
  }

  if (typeof MutationObserver !== 'undefined') {
    var mo = new MutationObserver(function() {
      clearTimeout(moTimer);
      moTimer = setTimeout(runAll, 250);
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });
  }
  setInterval(runAll, 1500);

  function init() {
    runAll();
    setTimeout(runAll, 400);
    setTimeout(runAll, 1200);
    setTimeout(function() { runAll(); selfTest(); }, 2200);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  window.addEventListener('load', init);
  document.addEventListener('mousemove', onMove, { passive: true });
  document.addEventListener('mouseover', onMove, { passive: true });

  console.log('[TTS-V3] listeners registered (click, mousemove, mouseover)');
})();