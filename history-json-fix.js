/* === HISTORY JSON FIX v3 (fresh MongoDB query, bypass corrupt body) === */
'use strict';
(function() {
  try {
    var express = require('express');
    var proto = express.response;
    if (!proto || proto.__historyFixV3) {
      console.log('[HISTORY-JSON-FIX v3] deja patche ou express introuvable');
      return;
    }

    var mongoose = null, jwt = null;
    try { mongoose = require('mongoose'); } catch (e) {}
    try { jwt = require('jsonwebtoken'); } catch (e) {}

    function cleanItem(item) {
      if (!item || typeof item !== 'object') return item;
      var out = {};
      for (var k in item) {
        var v = item[k];
        if (typeof v === 'string') {
          out[k] = v.replace(/[\u0000-\u001F\u007F]/g, ' ');
        } else if (v instanceof Date) {
          out[k] = v;
        } else if (v && typeof v === 'object') {
          try { out[k] = JSON.parse(JSON.stringify(v)); } catch (e) { out[k] = null; }
        } else {
          out[k] = v;
        }
      }
      return out;
    }

    function getUserId(req) {
      try {
        if (req.user && (req.user.id || req.user._id || req.user.userId)) {
          return req.user.id || req.user._id || req.user.userId;
        }
        var token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
        if (!token || !jwt) return null;
        try {
          var v = jwt.verify(token, process.env.JWT_SECRET || '');
          if (v && (v.id || v._id || v.userId)) return v.id || v._id || v.userId;
        } catch (e) {}
        try {
          var d = jwt.decode(token);
          if (d && (d.id || d._id || d.userId)) return d.id || d._id || d.userId;
        } catch (e) {}
      } catch (e) {}
      return null;
    }

    function freshQuery(req) {
      return new Promise(function(resolve) {
        try {
          var userId = getUserId(req);
          if (!userId || !mongoose) return resolve([]);
          var QA;
          try { QA = mongoose.model('QA'); } catch (e) { return resolve([]); }
          if (!QA) return resolve([]);
          QA.find({ userId: userId }).sort({ createdAt: -1 }).limit(200).lean()
            .then(function(items) {
              resolve((items || []).map(cleanItem));
            })
            .catch(function(err) {
              console.error('[HISTORY-JSON-FIX v3] query err:', err.message);
              resolve([]);
            });
        } catch (e) { resolve([]); }
      });
    }

    var origSend = proto.send;
    proto.send = function(body) {
      var self = this;
      try {
        if (self.req && self.req.path === '/api/history') {
          if (typeof body === 'string') {
            try {
              JSON.parse(body);
              // valid JSON — pass through
              return origSend.call(self, body);
            } catch (e) {
              console.log('[HISTORY-JSON-FIX v3] invalid body, fresh query fallback');
            }
          }
          freshQuery(self.req).then(function(items) {
            try { self.setHeader('Content-Type', 'application/json; charset=utf-8'); } catch (e) {}
            origSend.call(self, JSON.stringify({ items: items }));
          }).catch(function(err) {
            console.error('[HISTORY-JSON-FIX v3] fresh err:', err && err.message);
            try { self.setHeader('Content-Type', 'application/json; charset=utf-8'); } catch (e) {}
            origSend.call(self, '{"items":[]}');
          });
          return;
        }
      } catch (e) {
        console.error('[HISTORY-JSON-FIX v3] err:', e.message);
      }
      return origSend.call(self, body);
    };

    proto.__historyFixV3 = true;
    console.log('[HISTORY-JSON-FIX v3] express.response.send patched (fresh query fallback)');
  } catch (e) {
    console.error('[HISTORY-JSON-FIX v3] load err:', e.message);
  }
})();

module.exports = {};