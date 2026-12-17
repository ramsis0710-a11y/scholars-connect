'use strict';
const http = require('http');
const path = require('path');

(async () => {
  let express;
  try { express = require('express'); }
  catch (e) {
    console.error('[TEST] express introuvable:', e.message);
    process.exit(1);
  }

  const app = express();

  // Simuler une route legacy concurrente pour prouver la priorite de notre routeur
  app.post('/api/titanium-ask', (req, res) => {
    res.status(200).json({ legacy: true, message: 'legacy route should not win' });
  });

  app.get('/titanium', (req, res) => {
    res.send('<!DOCTYPE html><html><head><title>Test</title></head><body><div id="chat-window"></div><input id="chat-input"><button onclick="sendMessage()">Send</button></body></html>');
  });

  // Monter notre routeur APRES la route legacy
  const mount = require(path.join(process.cwd(), 'titanium-sync-router.js'));
  mount(app);

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = server.address().port;
  const base = 'http://127.0.0.1:' + port;

  function assert(cond, msg) {
    if (!cond) { console.error('[TEST FAIL]', msg); throw new Error(msg); }
    console.log('[TEST OK]', msg);
  }

  try {
    // 1. HTML injection + no-store
    let r1 = await fetch(base + '/titanium');
    let html1 = await r1.text();
    assert(r1.status === 200, 'GET /titanium status 200');
    assert((r1.headers.get('cache-control') || '').includes('no-store'), 'Cache-Control no-store present');
    assert(html1.includes('titanium-sync-client.js'), 'HTML injecte titanium-sync-client.js');
    assert(html1.includes('pdf-pro.css'), 'HTML injecte pdf-pro.css');

    // 2. Client JS servi
    let r2 = await fetch(base + '/titanium-sync-client.js');
    let js2 = await r2.text();
    assert(r2.status === 200, 'GET /titanium-sync-client.js 200');
    assert(js2.includes('__TITANIUM_SYNC_CLIENT_V'), 'Client JS contient marqueur version');

    // 3. Priorite /api/titanium-ask sur route legacy + parsing body brut
    let r3 = await fetch(base + '/api/titanium-ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    let j3 = await r3.json();
    assert(r3.status === 400 && j3.error === 'Prompt vide', 'Route prioritaire gagne sur legacy + body parse -> Prompt vide');

    // 4. Sync POST/GET
    let r4 = await fetch(base + '/api/sync/state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        room: 'testroom',
        deviceId: 'unit-test-device',
        state: { lang: 'FR', level: 'secondaire', history: [{ id: 'h1', question: 'q1', answer: 'a1', ts: 1000 }] }
      })
    });
    let j4 = await r4.json();
    assert(r4.status === 200 && j4.ok === true, 'POST /api/sync/state 200 ok');

    let r5 = await fetch(base + '/api/sync/state?room=testroom&since=0');
    let j5 = await r5.json();
    assert(r5.status === 200 && j5.ok === true, 'GET /api/sync/state 200');
    assert(j5.state && j5.state.lang === 'FR', 'Sync state contient lang FR');
    assert(Array.isArray(j5.state.history) && j5.state.history.length === 1, 'Sync history contient 1 item');

    // 5. PDF-Pro static fallback
    let r6 = await fetch(base + '/pdf-pro.css');
    assert(r6.status === 200, 'GET /pdf-pro.css 200');

    console.log('[TEST SUCCESS] Tous les tests sont passes.');
    server.close(() => process.exit(0));
  } catch (err) {
    console.error('[TEST ERROR]', err && err.stack || err);
    server.close(() => process.exit(1));
  }
})();