#!/usr/bin/env node
/**
 * Runs tests/spritevault.tests.js inside the real app page in headless Chromium.
 *
 *   npm test                         run every test (each one in a freshly loaded page)
 *   npm test -- --grep knife         run tests whose name contains "knife"
 *   npm run serve                    just serve the app at http://127.0.0.1:8765 for manual testing
 *
 * Set CHROMIUM_PATH to use an already-installed Chrome/Chromium instead of Playwright's download.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.gif': 'image/gif',
  '.mp4': 'video/mp4', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.svg': 'image/svg+xml',
};

function serve(port = 0) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let p = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      if (p.endsWith('/')) p += 'index.html';
      const file = path.normalize(path.join(root, p));
      if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404);
        res.end('not found');
        return;
      }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}

const args = process.argv.slice(2);
if (args.includes('--serve')) {
  const server = await serve(8765);
  console.log(`SpriteVault at http://127.0.0.1:${server.address().port}/  (Ctrl+C to stop)`);
} else {
  const grepAt = args.indexOf('--grep');
  const grep = grepAt !== -1 ? (args[grepAt + 1] || '').toLowerCase() : '';
  const { chromium } = await import('playwright');
  const server = await serve();
  const url = `http://127.0.0.1:${server.address().port}/index.html`;
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e)));
  const src = fs.readFileSync(path.join(root, 'tests', 'spritevault.tests.js'), 'utf8');

  const fresh = async () => {
    await page.goto(url);
    // `state` is a top-level const in app.js, so it is a global binding but not a window property.
    await page.waitForFunction(() => typeof state !== 'undefined' && Array.isArray(state.sprites) && state.sprites.length > 0, null, { timeout: 30000 });
  };

  await fresh();
  const names = (await page.evaluate((s) => { (0, eval)(s); return SV_TESTS.map((t) => t.name); }, src)).filter((n) => n.toLowerCase().includes(grep));
  let failed = 0;
  for (const name of names) {
    await fresh();
    pageErrors.length = 0;
    const started = Date.now();
    const res = await page.evaluate(async ({ s, n }) => {
      (0, eval)(s);
      const t = SV_TESTS.find((x) => x.name === n);
      try {
        const note = await t.run();
        return { ok: true, note: note || '' };
      } catch (e) {
        return { ok: false, error: String((e && e.message) || e) };
      }
    }, { s: src, n: name });
    if (res.ok && pageErrors.length) {
      res.ok = false;
      res.error = `uncaught page error: ${pageErrors[0]}`;
    }
    const ms = Date.now() - started;
    if (res.ok) console.log(`  ✓ ${name} (${ms} ms)${res.note ? ` — ${res.note}` : ''}`);
    else {
      failed++;
      console.log(`  ✗ ${name}\n      ${res.error}`);
    }
  }
  await browser.close();
  server.close();
  console.log(`\n${names.length - failed}/${names.length} tests passed`);
  process.exit(failed ? 1 : 0);
}
