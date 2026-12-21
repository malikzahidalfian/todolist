// To Do List & Target Kerja - Web & Mobile Local Server
// Memberikan akses penuh dari HP (Smartphone) via Wi-Fi lokal / Hotspot
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const qr = require('./src/qr.js');
const jsonStore = require('./lib/json-store.js');

const SRC_DIR = path.resolve(__dirname, 'src');
const MAX_BODY_BYTES = 5 * 1024 * 1024; // 5 MB max JSON payload

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json; charset=utf-8'
};

function getLocalIpAddress() {
  const interfaces = os.networkInterfaces();
  let candidate = '127.0.0.1';

  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        // Prioritas interface Wi-Fi atau IP lokal standar
        if (/wi-fi|wlan|wireless/i.test(name)) {
          return iface.address;
        }
        if (iface.address.startsWith('192.168.') || iface.address.startsWith('10.') || iface.address.startsWith('172.')) {
          candidate = iface.address;
        }
      }
    }
  }
  return candidate;
}

function sendSecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
}

function sendCors(res) {
  sendSecurityHeaders(res);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function sendJson(res, statusCode, data) {
  sendCors(res);
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function handleApiRequest(req, res, urlPath, query) {
  const method = req.method.toUpperCase();

  if (method === 'OPTIONS') {
    sendCors(res);
    res.writeHead(204);
    res.end();
    return;
  }

  // Server Info & QR Code
  if (urlPath === '/api/server-info' && method === 'GET') {
    const isCloud = Boolean(process.env.PORT || process.env.RENDER || process.env.VERCEL || process.env.RAILWAY_STATIC_URL);
    const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost';
    const proto = req.headers['x-forwarded-proto'] || (req.socket.encrypted ? 'https' : 'http');
    const ip = getLocalIpAddress();
    const port = serverInstance ? serverInstance.address().port : 3000;
    const fullUrl = isCloud ? `${proto}://${host}` : `http://${ip}:${port}`;
    const svg = qr.generateSVG(fullUrl);
    return sendJson(res, 200, {
      ip,
      port,
      url: fullUrl,
      qrSvg: svg,
      active: true,
      online: isCloud
    });
  }

  // Routes map for JSON database files
  const fileRoutes = {
    '/api/todos': 'todos.json',
    '/api/categories': 'categories.json',
    '/api/goals': 'goals.json',
    '/api/agendas': 'agendas.json',
    '/api/history': 'history.json'
  };

  const targetFile = fileRoutes[urlPath];
  if (targetFile) {
    if (method === 'GET') {
      const data = jsonStore.readJsonFile(targetFile);
      return sendJson(res, 200, data);
    }

    if (method === 'POST') {
      let body = '';
      let bodyBytes = 0;
      let aborted = false;

      req.on('data', chunk => {
        if (aborted) return;
        bodyBytes += Buffer.byteLength(chunk);
        if (bodyBytes > MAX_BODY_BYTES) {
          aborted = true;
          sendJson(res, 413, { success: false, error: 'Ukuran payload melebihi batas maksimum (5MB)' });
          req.destroy();
          return;
        }
        body += chunk;
      });
      req.on('end', () => {
        if (aborted) return;
        try {
          const parsed = JSON.parse(body);
          const validation = jsonStore.validatePayload(targetFile, parsed);
          if (!validation.valid) {
            return sendJson(res, 400, { success: false, error: validation.error });
          }
          const result = jsonStore.writeJsonFile(targetFile, parsed);
          return sendJson(res, result.success ? 200 : 500, result);
        } catch (err) {
          return sendJson(res, 400, { success: false, error: 'Invalid JSON payload' });
        }
      });
      return;
    }
  }

  sendJson(res, 404, { error: 'Endpoint API tidak ditemukan' });
}

function handleStaticRequest(req, res, urlPath) {
  let relativePath = urlPath === '/' ? '/index.html' : urlPath;
  // Decode URL percent-encoding & cegah null byte
  try {
    relativePath = decodeURIComponent(relativePath);
  } catch (e) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Permintaan tidak valid');
    return;
  }

  if (relativePath.includes('\0')) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Akses ditolak');
    return;
  }

  const normalizedRel = relativePath.replace(/^\/+/, '');
  const filePath = path.resolve(SRC_DIR, normalizedRel);

  // Security check ketat: cegah path traversal keluar dari SRC_DIR (termasuk prefix sibling dir)
  if (filePath !== SRC_DIR && !filePath.startsWith(SRC_DIR + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Akses ditolak');
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      // Fallback ke index.html untuk Single Page Application routing jika diperlukan
      if (path.extname(filePath) === '') {
        const fallback = path.join(SRC_DIR, 'index.html');
        if (fs.existsSync(fallback)) {
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          fs.createReadStream(fallback).pipe(res);
          return;
        }
      }
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('File tidak ditemukan: ' + urlPath);
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME_TYPES[ext] || 'application/octet-stream';
    sendCors(res);
    res.writeHead(200, {
      'Content-Type': mime,
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600'
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

let serverInstance = null;
let currentPort = 3000;

function createServer() {
  return http.createServer((req, res) => {
    const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = parsedUrl.pathname;

    if (pathname.startsWith('/api/')) {
      handleApiRequest(req, res, pathname, parsedUrl.searchParams);
    } else {
      handleStaticRequest(req, res, pathname);
    }
  });
}

function startServer(preferredPort = 3000) {
  return new Promise((resolve, reject) => {
    if (serverInstance && serverInstance.listening) {
      const ip = getLocalIpAddress();
      const port = serverInstance.address().port;
      resolve({ server: serverInstance, port, ip, url: `http://${ip}:${port}` });
      return;
    }

    const srv = createServer();
    let port = process.env.PORT ? parseInt(process.env.PORT, 10) : preferredPort;

    srv.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.warn(`[Server HP] Port ${port} sedang digunakan, mencoba port ${port + 1}...`);
        port++;
        srv.listen(port, '0.0.0.0');
      } else {
        reject(err);
      }
    });

    srv.listen(port, '0.0.0.0', () => {
      serverInstance = srv;
      currentPort = srv.address().port;
      const ip = getLocalIpAddress();
      const url = `http://${ip}:${currentPort}`;
      console.log('=====================================================');
      console.log('📱 TO DO LIST - SERVER AKSES HP & WEB DIAKTIFKAN');
      console.log(`🌐 Alamat di HP   : ${url}`);
      console.log(`💻 Alamat di Laptop: http://localhost:${currentPort}`);
      console.log('=====================================================');
      resolve({ server: srv, port: currentPort, ip, url });
    });
  });
}

function stopServer() {
  return new Promise((resolve) => {
    if (serverInstance) {
      if (typeof serverInstance.closeAllConnections === 'function') {
        serverInstance.closeAllConnections();
      }
      serverInstance.close(() => {
        serverInstance = null;
        resolve();
      });
      serverInstance.unref();
    } else {
      resolve();
    }
  });
}

function getServerInfo() {
  const ip = getLocalIpAddress();
  const port = (serverInstance && serverInstance.listening) ? serverInstance.address().port : currentPort;
  const url = `http://${ip}:${port}`;
  const qrSvg = qr.generateSVG(url);
  return {
    ip,
    port,
    url,
    qrSvg,
    running: !!(serverInstance && serverInstance.listening)
  };
}

module.exports = {
  startServer,
  stopServer,
  getServerInfo,
  getLocalIpAddress
};

// Jika dijalankan langsung via node server.js
if (require.main === module) {
  const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
  startServer(port).catch(err => {
    console.error('Gagal menjalankan server:', err);
    process.exit(1);
  });
}
