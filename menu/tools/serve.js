// سيرفر محلي بسيط للتجربة: npm start ثم http://localhost:4173
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const ROOT = new URL('..', import.meta.url).pathname;
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
createServer(async (q, r) => {
  try {
    const u = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    const f = join(ROOT, normalize(u.endsWith('/') ? u + 'index.html' : u));
    if (!f.startsWith(ROOT) || !T[extname(f)]) throw 0;
    r.writeHead(200, { 'content-type': T[extname(f)], 'cache-control': 'no-cache' }).end(await readFile(f));
  } catch { r.writeHead(404).end('404'); }
}).listen(process.env.PORT || 4173, () => console.log('http://localhost:' + (process.env.PORT || 4173)));
