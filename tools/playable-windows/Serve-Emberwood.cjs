const { createServer } = require('node:http');
const { createReadStream } = require('node:fs');
const { stat } = require('node:fs/promises');
const { extname, resolve, sep } = require('node:path');
const { spawn } = require('node:child_process');

const address = 'http://127.0.0.1:4173/';
const root = resolve(__dirname, 'game');
const types = {
  '.css':'text/css; charset=utf-8', '.html':'text/html; charset=utf-8',
  '.ico':'image/x-icon', '.js':'text/javascript; charset=utf-8',
  '.json':'application/json; charset=utf-8', '.ogg':'audio/ogg',
  '.png':'image/png', '.svg':'image/svg+xml', '.txt':'text/plain; charset=utf-8',
  '.webp':'image/webp', '.woff2':'font/woff2',
};

const server = createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  let requested;
  try {
    requested = decodeURIComponent(new URL(req.url, address).pathname);
  } catch {
    res.writeHead(400).end();
    return;
  }
  if (requested.includes('\\') || requested.includes('\0')) {
    res.writeHead(400).end();
    return;
  }
  const file = resolve(root, requested === '/' ? 'index.html' : '.' + requested);
  if (!file.startsWith(root + sep)) {
    res.writeHead(404).end();
    return;
  }
  let info;
  try {
    info = await stat(file);
  } catch {
    res.writeHead(404).end();
    return;
  }
  if (!info.isFile()) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, {
    'Content-Type': types[extname(file)] || 'application/octet-stream',
    'Content-Length': info.size,
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  const stream = createReadStream(file);
  stream.on('error', () => res.destroy());
  stream.pipe(res);
});
server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error('Port 4173 is already in use. Close the previous Emberwood launcher and retry.');
  } else console.error(error.message);
  process.exitCode = 1;
});
server.listen(4173, '127.0.0.1', () => {
  console.log('Emberwood listening at ' + address + ' (PID ' + process.pid + ')');
  console.log('Keep this window open during play. Press Ctrl+C to stop.');
  if (process.platform === 'win32' && !process.argv.includes('--no-browser')) {
    const open = spawn(process.env.ComSpec || 'cmd.exe',
      ['/d', '/c', 'start', '', address], { stdio: 'ignore', windowsHide: true });
    open.on('error', () => console.log('Open the address above in your browser.'));
  }
});
