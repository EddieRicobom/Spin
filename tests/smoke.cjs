const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawn} = require('node:child_process');

const repo = path.resolve(__dirname, '..');
const parent = path.dirname(repo);
const mime = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon'};

function server() {
  return http.createServer((req, res) => {
    const url = decodeURIComponent((req.url || '/').split('?')[0]);
    const target = path.resolve(parent, '.' + url);
    if (!target.startsWith(parent + path.sep)) { res.writeHead(403); res.end(); return; }
    fs.stat(target, (error, stat) => {
      if (error) { res.writeHead(404); res.end('not found'); return; }
      const file = stat.isDirectory() ? path.join(target, 'index.html') : target;
      fs.readFile(file, (readError, data) => {
        if (readError) { res.writeHead(404); res.end('not found'); return; }
        res.writeHead(200, {'content-type': mime[path.extname(file)] || 'application/octet-stream'});
        res.end(data);
      });
    });
  });
}

function browserPath() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'
  ];
  return candidates.find(candidate => candidate && fs.existsSync(candidate)) || null;
}

function dump(browser, url) {
  return new Promise((resolve, reject) => {
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'spin-smoke-'));
    const child = spawn(browser, [
      '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check',
      '--user-data-dir=' + profile, '--virtual-time-budget=6000', '--dump-dom', url
    ], {stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true});
    let output = '';
    const timer = setTimeout(() => { child.kill(); reject(new Error('browser timeout')); }, 30000);
    child.stdout.on('data', chunk => { output += chunk.toString('utf8'); });
    child.on('error', error => { clearTimeout(timer); reject(error); });
    child.on('close', () => { clearTimeout(timer); try{fs.rmSync(profile, {recursive: true, force: true});}catch{} resolve(output); });
  });
}

(async () => {
  const browser = browserPath();
  if (!browser) {
    console.log('smoke test skipped: no Chrome/Edge executable found.');
    return;
  }
  const web = server();
  await new Promise(resolve => web.listen(0, '127.0.0.1', resolve));
  const port = web.address().port;
  try {
    for (const [route, marker] of [['inicio', 'Minha garagem'], ['oficina', 'Fera Bit'], ['arena', 'Preparar puxada']]) {
      const html = await dump(browser, `http://127.0.0.1:${port}/Spin/#${route}`);
      assert.ok(html.includes(marker), `${route}: missing "${marker}"`);
      if (route === 'arena') assert.match(html, /<option[^>]*\bselected\b[^>]*>Turbina<\/option>/, 'Turbina must be selected by default');
      assert.ok(!html.includes('Carregando Spin…'), `${route}: boot fallback was not replaced`);
      console.log(`${route}: rendered "${marker}"`);
    }
    console.log('browser smoke test passed.');
  } finally {
    await new Promise(resolve => web.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
