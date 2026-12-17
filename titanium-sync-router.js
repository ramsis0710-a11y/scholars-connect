/* === TITANIUM SYNC ROUTER v20261217 === */
'use strict';
var fs = require('fs');
var path = require('path');
module.exports = function mountTitaniumSync(app) {
  if (!app) return;
  if (app.__titaniumSyncRouterMounted) return;
  app.__titaniumSyncRouterMounted = true;
  var publicDir = path.join(__dirname, 'public');
  var dataDir = path.join(__dirname, 'data');
  var stateFile = path.join(dataDir, 'titanium-sync-state.json');
  try { if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true }); } catch (e) {}
  var memoryStore = {};
  try { if (fs.existsSync(stateFile)) memoryStore = JSON.parse(fs.readFileSync(stateFile, 'utf8')) || {}; } catch (e) { memoryStore = {}; }
  var saveTimer = null;
  function persistStore() {
    if (saveTimer) return;
    saveTimer = setTimeout(function() {
      saveTimer = null;
      try { fs.writeFileSync(stateFile, JSON.stringify(memoryStore, null, 2), 'utf8'); } catch (e) {}
    }, 300);
  }
  var sseClients = {};
  function broadcastRoom(room, payload) {
    var list = sseClients[room] || [];
    var data = 'data: ' + JSON.stringify(payload) + '\n\n';
    for (var i = list.length - 1; i >= 0; i--) {
      try { list[i].write(data); } catch (e) { try { list[i].end(); } catch (e2) {} list.splice(i, 1); }
    }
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
  function readJsonBody(req) {
    return new Promise(function(resolve) {
      if (req.body && typeof req.body === 'object' && Object.keys(req.body).length > 0) return resolve(req.body);
      if (req.readableEnded) return resolve(req.body || {});
      var raw = '';
      req.on('data', function(chunk) { raw += chunk; if (raw.length > 2e6) { try { req.destroy(); } catch (e) {} } });
      req.on('end', function() {
        if (!raw) return resolve(req.body || {});
        try { resolve(Object.assign({}, req.body || {}, JSON.parse(raw))); } catch (e) { resolve(req.body || {}); }
      });
      req.on('error', function() { resolve(req.body || {}); });
    });
  }
  function setCors(res) {
    try {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,X-Requested-With');
    } catch (e) {}
  }
  function json(res, status, obj) {
    setCors(res); res.statusCode = status || 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify(obj));
  }
  var SYNC_VERSION = '20261217';
  var INJECT_TAGS = '\n<meta name="viewport" content="width=device-width, initial-scale=1.0">\n' + '<link rel="stylesheet" href="/pdf-pro.css?v=' + SYNC_VERSION + '">\n' + '<script src="/titanium-sync-client.js?v=' + SYNC_VERSION + '" defer><\/script>\n';
  function injectHtml(html) {
    if (typeof html !== 'string') return html;
    if (html.indexOf('titanium-sync-client.js') !== -1) return html;
    if (/<\/body\s*>/i.test(html)) return html.replace(/<\/body\s*>/i, INJECT_TAGS + '</body>');
    if (/<\/html\s*>/i.test(html)) return html.replace(/<\/html\s*>/i, INJECT_TAGS + '</html>');
    return html;
  }
  function cacheAndInjectMiddleware(req, res, next) {
    try {
      res.setHeader('X-Titanium-Sync', SYNC_VERSION);
      if (/\.(html|js|css)$/i.test(req.path) || /^\/(titanium|chat|hub)?$/i.test(req.path)) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
      }
      if (!res.__syncSendWrapped) {
        res.__syncSendWrapped = true;
        var origSend = res.send.bind(res);
        res.send = function(body) { if (typeof body === 'string') return origSend(injectHtml(body)); return origSend(body); };
        var origSendFile = res.sendFile ? res.sendFile.bind(res) : null;
        if (origSendFile) {
          res.sendFile = function(filePath, options, callback) {
            if (typeof filePath === 'string' && /\.html$/i.test(filePath) && fs.existsSync(filePath)) {
              try {
                var data = fs.readFileSync(filePath, 'utf8');
                res.setHeader('Content-Type', 'text/html; charset=utf-8');
                res.setHeader('Cache-Control', 'no-store');
                return res.send(injectHtml(data));
              } catch (e) { return origSendFile(filePath, options, callback); }
            }
            return origSendFile(filePath, options, callback);
          };
        }
      }
    } catch (e) {}
    next();
  }
  function makeStaticHandler(filename, mime) {
    return function(req, res) {
      var fp = path.join(publicDir, filename);
      if (!fs.existsSync(fp)) { res.statusCode = 404; res.end('Not found'); return; }
      res.setHeader('Content-Type', mime);
      res.setHeader('Cache-Control', 'no-store');
      fs.createReadStream(fp).pipe(res);
    };
  }
  var PEDAGOGY_SYSTEM = ["Tu es un professeur agrege de Sciences de la Vie et de la Terre (SVT) et de Mathematiques.", "Contexte : exercice scolaire de niveau Baccalaureat (terminale).", "Si la question mentionne 'reproduction humaine', 'coeur', 'oeil', 'sciences naturelles',", "il s'agit STRICTEMENT de biologie/anatomie/physiologie a but pedagogique (programme officiel de SVT).", "Reponds toujours dans la langue de la question (francais si la question est en francais).", "Structure la reponse en Markdown clair : titres ##, listes, tableaux, et formules LaTeX entre $...$ ou $$...$$.", "Ne refuse jamais une question de biologie scolaire (coeur, reproduction humaine, oeil, cycle cardiaque, fecondation, vision)."].join(" ");
  function isRefusal(txt) {
    if (!txt) return true;
    return /I'?m sorry|I cannot comply|can'?t comply|I can'?t help with that|je ne peux pas|d[eé]sol[eé]/i.test(String(txt));
  }
  async function fetchWithTimeoutServer(url, options, timeoutMs) {
    if (typeof AbortController !== 'undefined') {
      var controller = new AbortController();
      var timer = setTimeout(function() { try { controller.abort(); } catch (e) {} }, timeoutMs || 28000);
      try { return await fetch(url, Object.assign({}, options, { signal: controller.signal })); } finally { clearTimeout(timer); }
    }
    return Promise.race([ fetch(url, options), new Promise(function(_, reject) { setTimeout(function() { reject(new Error('TIMEOUT')); }, timeoutMs || 28000); }) ]);
  }
  async function handleTitaniumAsk(req, res) {
    setCors(res);
    if (req.method === 'OPTIONS') { res.statusCode = 204; res.end(); return; }
    console.log('[TITANIUM ASK][SYNC-ROUTER] Requete recue');
    try {
      var body = await readJsonBody(req);
      var prompt = (body && (body.question || body.prompt || body.message || body.text || body.query)) || '';
      if (!prompt) return json(res, 400, { error: 'Prompt vide' });
      console.log('[TITANIUM ASK][SYNC-ROUTER] Prompt length:', String(prompt).length);
      var apiKey = process.env.GROQ_API_KEY || process.env.GROQ_KEY || process.env.GROQ_API_TOKEN || process.env.GROQ_API;
      if (!apiKey) {
        var envKeys = Object.keys(process.env);
        for (var i = 0; i < envKeys.length; i++) {
          var k = envKeys[i];
          if (/groq/i.test(k) && process.env[k] && String(process.env[k]).length > 10) { apiKey = process.env[k]; break; }
        }
      }
      if (!apiKey) return json(res, 500, { error: 'Cle Groq manquante' });
      async function groqChat(model, userPrompt) {
        var r = await fetchWithTimeoutServer('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + apiKey },
          body: JSON.stringify({ model: model, messages: [{ role: 'system', content: PEDAGOGY_SYSTEM }, { role: 'user', content: userPrompt }], temperature: 0.25, max_tokens: 4096 })
        }, 28000);
        var data = await r.json().catch(function() { return {}; });
        var content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
        return { ok: r.ok, status: r.status, content: content || '', raw: data };
      }
      var models = [];
      try {
        var mr = await fetchWithTimeoutServer('https://api.groq.com/openai/v1/models', { headers: { 'Authorization': 'Bearer ' + apiKey } }, 15000);
        if (mr.ok) {
          var md = await mr.json();
          if (md.data && Array.isArray(md.data)) {
            var all = md.data.map(function(m) { return m.id; });
            var preferred = ['openai/gpt-oss-120b','openai/gpt-oss-20b','qwen/qwen3.8-27b','llama-3.3-70b-versatile','llama-3.1-70b-versatile','mixtral-8x7b-32768'];
            models = preferred.filter(function(p) { return all.indexOf(p) !== -1; });
            all.forEach(function(id) { if (models.indexOf(id) === -1 && !/whisper|guard|tts|orpheus|allam/i.test(id)) models.push(id); });
            console.log('[TITANIUM ASK][SYNC-ROUTER] Modeles dynamiques:', models.length, models.slice(0, 5).join(', '));
          }
        }
      } catch (e) { console.log('[TITANIUM ASK][SYNC-ROUTER] Decouverte echouee:', e.message); }
      if (!models.length) models = ['openai/gpt-oss-120b','openai/gpt-oss-20b','qwen/qwen3.8-27b','llama-3.3-70b-versatile'];
      var lastErr = null;
      for (var mi = 0; mi < models.length; mi++) {
        var model = models[mi];
        try {
          var res1 = await groqChat(model, prompt);
          if (res1.ok && res1.content && !isRefusal(res1.content)) {
            console.log('[TITANIUM ASK][SYNC-ROUTER] Groq OK avec', model);
            return json(res, 200, { answer: res1.content, model: model });
          }
          if (res1.ok && isRefusal(res1.content)) {
            console.log('[TITANIUM ASK][SYNC-ROUTER] Refus detecte sur', model, '- relance');
            var safePrompt = "Question de SVT niveau Bac (anatomie/physiologie, but strictement scolaire et pedagogique) :\n" + prompt;
            var res2 = await groqChat(model, safePrompt);
            if (res2.ok && res2.content && !isRefusal(res2.content)) {
              console.log('[TITANIUM ASK][SYNC-ROUTER] Groq OK apres relance avec', model);
              return json(res, 200, { answer: res2.content, model: model });
            }
          }
          lastErr = (res1.raw && res1.raw.error) || ('HTTP ' + res1.status);
          console.log('[TITANIUM ASK][SYNC-ROUTER] Echec', model, res1.status);
        } catch (e) { lastErr = e.message; }
      }
      return json(res, 502, { error: 'Groq indisponible', details: lastErr });
    } catch (e) {
      console.error('[TITANIUM ASK][SYNC-ROUTER] Erreur:', e);
      return json(res, 500, { error: e.message });
    }
  }
  async function handleSyncState(req, res) {
    setCors(res);
    if (req.method === 'OPTIONS') { res.statusCode = 204; res.end(); return; }
    if (req.method === 'GET') {
      var urlObj;
      try { urlObj = new URL(req.url, 'http://localhost'); } catch (e) { urlObj = { searchParams: { get: function() { return null; } } }; }
      var room = (urlObj.searchParams.get('room') || 'default').replace(/[^a-zA-Z0-9_\-]/g, '');
      var since = Number(urlObj.searchParams.get('since') || 0);
      var entry = memoryStore[room] || { room: room, updatedAt: 0, version: 0, state: {} };
      return json(res, 200, { ok: true, room: room, updatedAt: entry.updatedAt || 0, version: entry.version || 0, changed: (entry.updatedAt || 0) > since, state: entry.state || {} });
    }
    if (req.method === 'POST') {
      var body = await readJsonBody(req);
      var roomPost = String((body && body.room) || 'default').replace(/[^a-zA-Z0-9_\-]/g, '');
      var incoming = (body && body.state) || {};
      var prev = memoryStore[roomPost] || { room: roomPost, updatedAt: 0, version: 0, state: {} };
      var mergedState = Object.assign({}, prev.state || {}, incoming);
      if (incoming.history || (prev.state && prev.state.history)) mergedState.history = mergeHistory(prev.state && prev.state.history, incoming.history);
      var nextEntry = { room: roomPost, updatedAt: Date.now(), version: (prev.version || 0) + 1, deviceId: (body && body.deviceId) || 'unknown', state: mergedState };
      memoryStore[roomPost] = nextEntry;
      persistStore();
      broadcastRoom(roomPost, { type: 'state-update', room: roomPost, updatedAt: nextEntry.updatedAt, version: nextEntry.version, state: nextEntry.state });
      return json(res, 200, { ok: true, room: roomPost, updatedAt: nextEntry.updatedAt, version: nextEntry.version, state: nextEntry.state });
    }
    return json(res, 405, { error: 'Method not allowed' });
  }
  function handleSyncEvents(req, res) {
    setCors(res);
    var urlObj;
    try { urlObj = new URL(req.url, 'http://localhost'); } catch (e) { urlObj = { searchParams: { get: function() { return null; } } }; }
    var room = (urlObj.searchParams.get('room') || 'default').replace(/[^a-zA-Z0-9_\-]/g, '');
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', 'Connection': 'keep-alive', 'Access-Control-Allow-Origin': '*' });
    res.write(': connected room=' + room + '\n\n');
    if (!sseClients[room]) sseClients[room] = [];
    sseClients[room].push(res);
    var heartbeat = setInterval(function() { try { res.write(': ping\n\n'); } catch (e) { clearInterval(heartbeat); } }, 20000);
    req.on('close', function() {
      clearInterval(heartbeat);
      var list = sseClients[room] || [];
      var idx = list.indexOf(res);
      if (idx !== -1) list.splice(idx, 1);
    });
  }
  function registerAndPromote() {
    try {
      app.use(cacheAndInjectMiddleware);
      app.get('/titanium-sync-client.js', makeStaticHandler('titanium-sync-client.js', 'application/javascript; charset=utf-8'));
      app.get('/pdf-pro.js', makeStaticHandler('pdf-pro.js', 'application/javascript; charset=utf-8'));
      app.get('/pdf-pro.css', makeStaticHandler('pdf-pro.css', 'text/css; charset=utf-8'));
      app.post('/api/titanium-ask', handleTitaniumAsk);
      app.options('/api/titanium-ask', handleTitaniumAsk);
      app.post('/api/sync/ask', handleTitaniumAsk);
      app.options('/api/sync/ask', handleTitaniumAsk);
      app.get('/api/sync/state', handleSyncState);
      app.post('/api/sync/state', handleSyncState);
      app.options('/api/sync/state', handleSyncState);
      app.get('/api/sync/events', handleSyncEvents);
      var router = app._router || app.router;
      if (router && Array.isArray(router.stack)) {
        var stack = router.stack;
        for (var i = stack.length - 1; i >= 0; i--) {
          if (stack[i] && stack[i].handle === cacheAndInjectMiddleware) { var layerMid = stack.splice(i, 1)[0]; stack.unshift(layerMid); break; }
        }
        var priorityPaths = ['/titanium-sync-client.js','/pdf-pro.js','/pdf-pro.css','/api/titanium-ask','/api/sync/ask','/api/sync/state','/api/sync/events'];
        var promoted = [];
        for (var j = stack.length - 1; j >= 1; j--) {
          var layer = stack[j];
          if (layer && layer.route && priorityPaths.indexOf(layer.route.path) !== -1) promoted.push(stack.splice(j, 1)[0]);
        }
        for (var k = promoted.length - 1; k >= 0; k--) stack.splice(1, 0, promoted[k]);
        console.log('[TITANIUM SYNC ROUTER] Routes promues en priorite (' + promoted.length + ').');
      }
      console.log('[TITANIUM SYNC ROUTER] Middleware + Sync + IA actifs.');
    } catch (e) { console.error('[TITANIUM SYNC ROUTER] Erreur:', e.message); }
  }
  registerAndPromote();
};