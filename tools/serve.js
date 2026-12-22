// Runs the site on this computer the way Vercel would: node tools/serve.js, then open http://localhost:3000
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import * as wallpaper from '../api/wallpaper.js';
import * as sky from '../api/sky.js';
const routes = { '/api/wallpaper': wallpaper.GET, '/api/sky': sky.GET };
const port = process.env.PORT ?? 3000;
http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`);
  try {
    if (routes[url.pathname]) { const r = await routes[url.pathname](new Request(url, { headers: req.headers })); res.writeHead(r.status, Object.fromEntries(r.headers)); return res.end(Buffer.from(await r.arrayBuffer())); }
    if (url.pathname === '/') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return res.end(await readFile(new URL('../public/index.html', import.meta.url))); }
    res.writeHead(404).end('Not found');
  } catch (e) { console.error(e); res.writeHead(500).end('Error'); }
}).listen(port, () => console.log(`http://localhost:${port}`));
