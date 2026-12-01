import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.wav': 'audio/wav',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function resolveFile(urlPath) {
  const clean = decodeURIComponent(urlPath.split('?')[0]);

  if (clean === '/' || clean === '') {
    return path.join(__dirname, 'public', 'index.html');
  }

  if (clean.startsWith('/swaram/')) {
    return path.join(__dirname, clean.slice(1));
  }

  return path.join(__dirname, 'public', clean.slice(1));
}

const server = http.createServer((req, res) => {
  const filePath = resolveFile(req.url ?? '/');
  const rootPublic = path.join(__dirname, 'public');
  const rootSwaram = path.join(__dirname, 'swaram');

  const resolved = path.resolve(filePath);
  const allowed =
    resolved.startsWith(rootPublic + path.sep) ||
    resolved === path.join(rootPublic, 'index.html') ||
    resolved.startsWith(rootSwaram + path.sep);

  if (!allowed) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(resolved, (err, data) => {
    if (err) {
      res.writeHead(err.code === 'ENOENT' ? 404 : 500);
      res.end(err.code === 'ENOENT' ? 'Not found' : 'Server error');
      return;
    }

    const ext = path.extname(resolved).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
});

server.listen(PORT, () => {
  console.log(`Swaram keyboard at http://localhost:${PORT}`);
});
