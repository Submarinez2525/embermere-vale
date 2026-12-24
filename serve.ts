// Embermere Vale — local static server for game/ (Node 22+, no dependencies).
// Run: node serve.ts  ->  http://localhost:8080
import { createServer } from 'node:http';
import { readFile } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('.', import.meta.url)), 'game');
const mime: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
};
const port = Number(process.env.PORT || 8080);
createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  const rel = normalize(urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, ''));
  if (rel.startsWith('..')) { res.writeHead(403); res.end('forbidden'); return; }
  readFile(join(root, rel), (err, data) => {
    if (err) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': mime[extname(rel)] || 'application/octet-stream' });
    res.end(data);
  });
}).listen(port, () => console.log('Embermere Vale at http://localhost:' + port));
