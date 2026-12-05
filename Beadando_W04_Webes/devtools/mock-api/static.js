#!/usr/bin/env node
/*
 * Egyszerű statikus fájlkiszolgáló a HTML5 klienshez (node:http, külső csomag nélkül).
 * Használat: node static.js [mappa] [port]
 *   mappa: alapértelmezés ../../MeetingNotes_HTML5 (ehhez a fájlhoz képest: a tároló kliense)
 *   port:  alapértelmezés 5500 (vagy STATIC_PORT)
 * A kliens így a http://localhost:5500 eredetről fut, és a js/config.js szerint
 * a http://localhost:5200 API-t (fejlesztéskor a mock-api/server.js) hívja.
 */
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..', '..', 'MeetingNotes_HTML5'));
const PORT = Number(process.argv[3] || process.env.STATIC_PORT || 5500);
const HOSTS = (process.env.STATIC_HOSTS || '127.0.0.1,::1').split(',').map(x => x.trim()).filter(Boolean);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8', '.woff2': 'font/woff2', '.map': 'application/json; charset=utf-8',
};

if (!fs.existsSync(path.join(ROOT, 'index.html'))) {
  console.error(`[static] Nem található index.html itt: ${ROOT}`);
  process.exit(2);
}

function handler(req, res) {
  if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405, { Allow: 'GET, HEAD' }); return res.end(); }
  let rel;
  try { rel = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
  catch { res.writeHead(400); return res.end(); }
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.resolve(ROOT, '.' + rel);
  // Útvonal-kitörés (../) tiltása.
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) { res.writeHead(403); return res.end(); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('404 – nem található'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Content-Length': st.size, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  });
}

let listening = 0;
const servers = HOSTS.map(host => {
  const server = http.createServer(handler);
  server.on('error', err => {
    console.error(`[static] nem sikerült figyelni: ${host}:${PORT} (${err.code})`);
    if (err.code === 'EADDRINUSE') process.exit(1);
  });
  server.listen(PORT, host, () => {
    if (++listening === 1) console.log(`[static] ${ROOT} kiszolgálása: http://localhost:${PORT}/`);
  });
  return server;
});
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { servers.forEach(s => s.close()); process.exit(0); });
