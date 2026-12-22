// Dependency-free local preview. Only serve the game's public assets.
import { createServer } from 'node:http';
import { createReadStream, statSync, readdirSync } from 'node:fs';
import { extname } from 'node:path';

const assets = new Set([
  'index.html',
  'styles.css',
  'audio/polar-circuit.mp3',
  ...readdirSync(new URL('./js/', import.meta.url))
    .filter((name) => name.endsWith('.js'))
    .map((name) => 'js/' + name),
]);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.mp3': 'audio/mpeg',
};
const server = createServer((req, res) => {
  const path = req.url.split('?')[0].slice(1) || 'index.html';
  if (!assets.has(path)) return res.writeHead(404).end();
  const file = new URL(path, import.meta.url);
  const size = statSync(file, { throwIfNoEntry: false })?.size;
  if (!size) return res.writeHead(404).end();
  const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range);
  const start = Number(range?.[1] || 0);
  const end = Math.min(size - 1, Number(range?.[2] || size - 1));
  if (start > end) return res.writeHead(416, { 'Content-Range': 'bytes */' + size }).end();
  if (range) res.setHeader('Content-Range', 'bytes ' + start + '-' + end + '/' + size);
  res.writeHead(range ? 206 : 200, {
    'Accept-Ranges': 'bytes',
    'Content-Length': end - start + 1,
    'Content-Type': types[extname(path)],
  });
  if (req.method === 'HEAD') return res.end();
  const stream = createReadStream(file, { start, end });
  stream.on('error', () => res.destroy());
  res.on('close', () => stream.destroy());
  stream.pipe(res);
});
server.listen(8000, '127.0.0.1', () => console.log('Xeno Beat • http://127.0.0.1:8000'));
