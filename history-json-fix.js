/* === HISTORY JSON FIX v1 (middleware serveur) === */
'use strict';
(function() {
  try {
    var express = require('express');
    var proto = express.response;
    if (!proto || proto.__historyFixV1) {
      console.log('[HISTORY-JSON-FIX] deja patche ou express introuvable');
      return;
    }

    function repairJson(str) {
      // Etape 1 : escape des controles UNIQUEMENT dans les chaines JSON
      var escaped = '';
      var inString = false;
      var esc = false;
      for (var i = 0; i < str.length; i++) {
        var ch = str.charAt(i);
        var code = str.charCodeAt(i);
        if (esc) { escaped += ch; esc = false; continue; }
        if (ch === '\\') { escaped += ch; esc = true; continue; }
        if (ch === '"') { inString = !inString; escaped += ch; continue; }
        if (inString) {
          if (code < 0x20) {
            escaped += '\\u' + code.toString(16).padStart(4, '0');
          } else {
            escaped += ch;
          }
        } else {
          if (code < 0x20 && code !== 0x09 && code !== 0x0A && code !== 0x0D) {
            escaped += ' ';
          } else {
            escaped += ch;
          }
        }
      }
      try { JSON.parse(escaped); return escaped; } catch (e) {}
      // Etape 2 : remplacer C0 + C1 + DEL par espace
      var replaced = str.replace(/[\u0000-\u001F\u007F-\u009F]/g, ' ');
      try { JSON.parse(replaced); return replaced; } catch (e) {}
      // Etape 3 : agressif (U+2028/U+2029/BOM)
      var aggressive = replaced.replace(/[\u2028\u2029\uFEFF]/g, ' ');
      try { JSON.parse(aggressive); return aggressive; } catch (e) {}
      return null;
    }

    var origSend = proto.send;
    proto.send = function(body) {
      try {
        if (this.req && this.req.path === '/api/history' && typeof body === 'string') {
          var trimmed = body.trim();
          if (trimmed && (trimmed.charAt(0) === '{' || trimmed.charAt(0) === '[')) {
            try {
              JSON.parse(body);
            } catch (e) {
              var repaired = repairJson(body);
              if (repaired) {
                body = repaired;
                console.log('[HISTORY-JSON-FIX] JSON repare pour /api/history');
              } else {
                console.error('[HISTORY-JSON-FIX] reparation impossible:', e.message);
              }
            }
          }
        }
      } catch (e) {
        console.error('[HISTORY-JSON-FIX] err:', e.message);
      }
      return origSend.call(this, body);
    };

    proto.__historyFixV1 = true;
    console.log('[HISTORY-JSON-FIX] express.response.send patched pour /api/history');
  } catch (e) {
    console.error('[HISTORY-JSON-FIX] load error:', e.message);
  }
})();

module.exports = {};