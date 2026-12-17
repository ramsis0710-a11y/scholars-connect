/* === PDF-PRO ENGINE v1.0 (universal, additive) === */
(function() {
  'use strict';

  var PDFPro = {
    version: '1.0.0',
    printDelayMs: 400,
    mathjaxTimeoutMs: 10000,

    escapeHtml: function(s) {
      return String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    },

    detectDir: function(html) {
      if (!html) return 'ltr';
      var arabic = (html.match(/[\u0600-\u06FF]/g) || []).length;
      var latin = (html.match(/[A-Za-z\u00C0-\u017F]/g) || []).length;
      return arabic > latin ? 'rtl' : 'ltr';
    },

    wrapContent: function(contentHtml, options) {
      options = options || {};
      var title = options.title || 'Document';
      var brand = options.brand || 'Scholars Connect';
      var date = options.date || new Date().toLocaleDateString('fr-FR', { year: 'numeric', month: 'long', day: 'numeric' });
      var dir = options.dir || this.detectDir(contentHtml);

      return '<!DOCTYPE html>' +
        '<html lang="fr" dir="' + dir + '">' +
        '<head>' +
        '<meta charset="UTF-8">' +
        '<title>' + this.escapeHtml(title) + '</title>' +
        '<link rel="stylesheet" href="/pdf-pro.css">' +
        '<script>' +
        'window.MathJax = {' +
        '  tex: { inlineMath: [["$","$"],["\\\\(","\\\\)"]], displayMath: [["$$","$$"],["\\\\[","\\\\]"]] },' +
        '  svg: { fontCache: "global" },' +
        '  startup: { ready: function() { MathJax.startup.defaultReady(); MathJax.startup.promise.then(function() { window.__mathjaxReady = true; }); } }' +
        '};' +
        '<\/script>' +
        '<script src="https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-svg.js"><\/script>' +
        '</head>' +
        '<body><div class="pdf-content">' + contentHtml + '</div>' +
        '<div class="pdf-footer"><span>' + this.escapeHtml(brand) + '</span><span>' + this.escapeHtml(date) + '</span></div>' +
        '</body></html>';
    },

    waitForMathJax: function(iframe, timeoutMs) {
      var self = this;
      return new Promise(function(resolve) {
        var start = Date.now();
        function check() {
          try {
            if (iframe.contentWindow && iframe.contentWindow.__mathjaxReady) return resolve();
          } catch (e) {}
          if (Date.now() - start > timeoutMs) return resolve();
          setTimeout(check, 100);
        }
        check();
      });
    },

    waitForImages: function(doc) {
      return new Promise(function(resolve) {
        var imgs = doc.querySelectorAll('img');
        if (!imgs.length) return resolve();
        var pending = imgs.length;
        function done() { if (--pending <= 0) resolve(); }
        for (var i = 0; i < imgs.length; i++) {
          if (imgs[i].complete) done();
          else { imgs[i].addEventListener('load', done); imgs[i].addEventListener('error', done); }
        }
      });
    },

    render: function(contentHtml, options) {
      options = options || {};
      var self = this;
      return new Promise(function(resolve, reject) {
        try {
          var iframe = document.createElement('iframe');
          iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none;';
          iframe.setAttribute('aria-hidden', 'true');
          document.body.appendChild(iframe);

          var doc = iframe.contentDocument || iframe.contentWindow.document;
          doc.open();
          doc.write(self.wrapContent(contentHtml, options));
          doc.close();

          Promise.resolve()
            .then(function() { return self.waitForMathJax(iframe, self.mathjaxTimeoutMs); })
            .then(function() { return self.waitForImages(doc); })
            .then(function() { return new Promise(function(r) { setTimeout(r, self.printDelayMs); }); })
            .then(function() {
              try {
                iframe.contentWindow.focus();
                iframe.contentWindow.print();
              } catch (e) { console.error('[PDF-PRO] print error:', e); }
              setTimeout(function() { try { iframe.remove(); } catch(e) {} }, 5000);
              resolve(true);
            })
            .catch(function(err) {
              console.error('[PDF-PRO] render error:', err);
              try { iframe.remove(); } catch(e) {}
              reject(err);
            });
        } catch (err) {
          reject(err);
        }
      });
    },

    exportBlock: function(blockId, options) {
      var block = document.getElementById(blockId);
      if (!block) { console.error('[PDF-PRO] block not found:', blockId); return Promise.reject(new Error('block not found')); }
      var clone = block.cloneNode(true);
      var removables = clone.querySelectorAll('.block-tools, .btn-block-tool, button, .no-print');
      for (var i = 0; i < removables.length; i++) removables[i].remove();

      var scholar = (typeof window.currentScholar !== 'undefined' && window.currentScholar) ? window.currentScholar : { name: 'Scholar' };
      var subject = (typeof window.currentSubject !== 'undefined' && window.currentSubject) ? window.currentSubject : '';

      return this.render(clone.innerHTML, Object.assign({
        title: 'Question - ' + scholar.name,
        subtitle: subject,
        brand: 'Scholars Connect - ' + scholar.name,
        date: new Date().toLocaleString('fr-FR')
      }, options || {}));
    },

    exportHtml: function(html, options) {
      return this.render(html, options || {});
    },

    exportPage: function(options) {
      var content = document.querySelector('#chat-window, .chat-window, main, .container, .content');
      if (!content) return Promise.reject(new Error('no content'));
      var clone = content.cloneNode(true);
      var removables = clone.querySelectorAll('.block-tools, .btn-block-tool, button, .no-print, .scroll-btn');
      for (var i = 0; i < removables.length; i++) removables[i].remove();
      return this.render(clone.innerHTML, Object.assign({
        title: document.title || 'Document',
        brand: 'Scholars Connect'
      }, options || {}));
    }
  };

  window.PDFPro = PDFPro;

  // --- OVERRIDE RUNTIME (sans modifier le code source) ---
  function installOverride() {
    if (window.__PDF_PRO_USE_ORIGINAL) return;
    if (!window.downloadBlockPDF || window.downloadBlockPDF.__pdfProOverridden) return;

    var orig = window.downloadBlockPDF;
    var wrapped = function(blockId) {
      if (window.__PDF_PRO_USE_ORIGINAL) {
        return orig && orig.apply(this, arguments);
      }
      try {
        return PDFPro.exportBlock(blockId);
      } catch (e) {
        console.error('[PDF-PRO] fallback to original:', e);
        if (typeof orig === 'function') return orig.apply(this, arguments);
        throw e;
      }
    };
    wrapped.__pdfProOverridden = true;
    wrapped.__pdfProOriginal = orig;
    window.downloadBlockPDF = wrapped;
    window.downloadBlockPDFPro = wrapped;
    console.log('[PDF-PRO] downloadBlockPDF override actif');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', installOverride);
  } else {
    installOverride();
  }
  // Fallback si le script original se charge apres nous
  setTimeout(installOverride, 1500);
  window.addEventListener('load', installOverride);

  console.log('[PDF-PRO] Engine v' + PDFPro.version + ' loaded');
})();