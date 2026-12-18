/* === ARABIC RTL ENGINE v1.0 === */
(function() {
  if (window.__ARABIC_RTL_V1__) return;
  window.__ARABIC_RTL_V1__ = 1;

  var W = "0123456789";
  var E = "٠١٢٣٤٥٦٧٨٩";
  var AR = /[\u0600-\u06FF\u0750-\u077F]/;
  var PUNCT = { ",": "،", ";": "؛", "?": "؟", "%": "٪" };

  function isAr(s) { return AR.test(String(s || "")); }
  function toArDigits(s) { return String(s || "").replace(/[0-9]/g, function(d) { return E[W.indexOf(d)]; }); }
  function toArPunct(s) { return String(s || "").replace(/[,;?%]/g, function(p) { return PUNCT[p] || p; }); }

  function fixSpacing(s) {
    return String(s || "")
      .replace(/([،؛؟])([^\s])/g, "$1 $2")
      .replace(/([^\s])([،؛؟])/g, "$1 $2")
      .replace(/\s+/g, " ")
      .trim();
  }

  function auditSpacing(s) {
    var f = [], m, pat;
    pat = /([،؛؟])([^\s])/g;
    while ((m = pat.exec(s)) !== null) { if (AR.test(m[2])) f.push({ type: "nospace-after", pos: m.index, char: m[1], hint: "Espace apres " + m[1] }); }
    pat = /([^\s])([،؛؟])/g;
    while ((m = pat.exec(s)) !== null) { if (AR.test(m[1])) f.push({ type: "nospace-before", pos: m.index, char: m[2], hint: "Espace avant " + m[2] }); }
    return f;
  }

  function fmt(s, opts) {
    opts = opts || {};
    if (!isAr(s)) return s;
    var out = toArPunct(toArDigits(s));
    if (opts.fixSpacing) out = fixSpacing(out);
    return out;
  }

  function isolateLatin(s) {
    if (!isAr(s)) return s;
    return String(s || "").replace(/([A-Za-z][A-Za-z0-9 .,-]{2,})/g, function(m) {
      return "<bdi dir=\"ltr\" data-latin>" + m + "</bdi>";
    });
  }

  function processNode(node) {
    if (!node || node.nodeType !== 1) return;
    if (node.matches && node.matches("code,pre,script,style,input,textarea,select,option,button,[data-rtl-skip]")) return;
    var cn = node.className || "";
    if (typeof cn === "string" && /\b(code|mathjax|mjx|katex)\b/.test(cn)) return;
    var txt = node.textContent || "";
    if (isAr(txt) && !(node.closest && node.closest("[data-rtl-done]"))) {
      node.setAttribute("dir", "rtl");
      node.setAttribute("lang", "ar");
      node.setAttribute("data-rtl-done", "1");
    }
    var walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, {
      acceptNode: function(n) {
        if (!n.parentElement) return NodeFilter.FILTER_REJECT;
        if (n.parentElement.closest("code,pre,script,style,textarea,input,[data-rtl-skip],.mjx-container,.katex")) return NodeFilter.FILTER_REJECT;
        return AR.test(n.nodeValue || "") ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    }, false);
    var textNodes = [];
    while (walker.nextNode()) textNodes.push(walker.currentNode);
    for (var i = 0; i < textNodes.length; i++) {
      var t = textNodes[i], v = t.nodeValue;
      if (!v || !isAr(v)) continue;
      var nv = fmt(v);
      if (nv !== v) t.nodeValue = nv;
    }
    var all = node.querySelectorAll ? node.querySelectorAll("div,p,li,td,th,h1,h2,h3,h4,h5,h6,blockquote,span.msg-text,.msg,.question-block,.pdf-content") : [];
    for (var j = 0; j < all.length; j++) {
      var el = all[j];
      if (el.matches && el.matches("[data-rtl-done]")) continue;
      var ct = el.textContent || "";
      if (isAr(ct)) {
        el.setAttribute("dir", "rtl");
        el.setAttribute("lang", "ar");
        el.setAttribute("data-rtl-done", "1");
      }
    }
  }

  function scanAll() { if (!document.body) return; processNode(document.body); }

  function init() {
    scanAll();
    if (typeof MutationObserver !== "undefined") {
      var ob = new MutationObserver(function(muts) {
        for (var i = 0; i < muts.length; i++) {
          var m = muts[i];
          if (m.type === "childList") {
            for (var j = 0; j < m.addedNodes.length; j++) {
              var n = m.addedNodes[j];
              if (n.nodeType === 1) processNode(n);
              else if (n.nodeType === 3 && AR.test(n.nodeValue || "")) {
                var p = n.parentElement;
                if (p && !p.closest("code,pre")) {
                  var f = fmt(n.nodeValue);
                  if (f !== n.nodeValue) n.nodeValue = f;
                  var q = p.closest("div,p,li,td,th");
                  if (q) { q.setAttribute("dir", "rtl"); q.setAttribute("lang", "ar"); }
                }
              }
            }
          }
        }
      });
      ob.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  window.ArabicRTL = {
    isArabic: isAr,
    toArabicDigits: toArDigits,
    toArabicPunctuation: toArPunct,
    format: fmt,
    isolateLatin: isolateLatin,
    fixSpacing: fixSpacing,
    audit: auditSpacing,
    scanAll: scanAll,
    processNode: processNode,
    version: "1.0"
  };
  console.log("[AR-RTL] Engine v1.0 loaded");
})();