// Local preview that behaves like a real host: compressed, with browser caching. http://127.0.0.1:5173
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
const root = path.resolve('site'), port = +process.env.PORT || 5173;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.map': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
http.createServer((q, s) => {
  let name; const url = new URL(q.url, 'http://x');
  try { name = decodeURIComponent(url.pathname); } catch { s.writeHead(400).end(); return; }
  const f = path.join(root, name.endsWith('/') ? name + 'index.html' : name), ext = path.extname(f);
  if (!f.startsWith(root + path.sep) || !types[ext] || !fs.existsSync(f)) { s.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found'); return; }
  const head = { 'Content-Type': types[ext], 'Cache-Control': ext === '.html' ? 'no-cache' : url.searchParams.has('v') || ext === '.woff2' ? 'public, max-age=31536000, immutable' : 'public, max-age=2592000' };
  let body = fs.readFileSync(f);
  if (/text/.test(types[ext])) {
    head.Vary = 'Accept-Encoding'; const a = q.headers['accept-encoding'] || '';
    if (/\bbr\b/.test(a)) { body = zlib.brotliCompressSync(body, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } }); head['Content-Encoding'] = 'br'; }
    else if (/gzip/.test(a)) { body = zlib.gzipSync(body); head['Content-Encoding'] = 'gzip'; }
  }
  s.writeHead(200, { ...head, 'Content-Length': body.length }).end(q.method === 'HEAD' ? undefined : body);
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}`));
