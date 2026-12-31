#!/usr/bin/env node
// Mandatory visual QA gate for adhdkidspack.com. Run after EVERY change, before push,
// and again against live after deploy:
//   node qa/visual-qa.mjs                 # local files (serves this repo)
//   node qa/visual-qa.mjs https://adhdkidspack.com   # live
// Exit 1 on any failure. Screenshots -> qa/screenshots/, report -> qa/report.json
// Checks, logged-out, mobile (390x844) + desktop (1280x800), all pages,
// landing in every location (any/us/on/ca):
//   - visible text contrast vs effective background (WCAG AA: 4.5, large text 3)
//   - empty / invisible buttons and links (no accessible text, or contrast ~1)
//   - horizontal overflow / elements wider than viewport
//   - location paths show only their own insert cards
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import net from 'node:net';
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'qa', 'screenshots');
const PAGES = ['/', '/adhd-test/', '/iep-request-letter-adhd/', '/504-accommodations-adhd/',
  '/iprc-request-letter-ontario/', '/school-help-letter/', '/meeting-prep-checklist/', '/thanks/'];
const VIEWPORTS = [{ name: 'mobile', w: 390, h: 844 }, { name: 'desktop', w: 1280, h: 800 }];
const LOCS = ['any', 'us', 'on', 'ca'];

function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const home = process.env.HOME;
  const cands = ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome'];
  return cands.find(existsSync) ||
    `${home}/.cache/ms-playwright/chromium-1260/chrome-linux64/chrome`;
}

async function serveLocal() {
  const types = { '.html': 'text/html', '.xml': 'text/xml', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.md': 'text/plain' };
  const srv = createServer(async (req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    try {
      const body = await readFile(join(ROOT, p));
      res.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream' });
      res.end(body);
    } catch { res.writeHead(404); res.end('not found'); }
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  return { srv, base: `http://127.0.0.1:${srv.address().port}` };
}

// In-page audit. Returns list of failure strings.
const AUDIT = `(() => {
  const fails = [];
  // 0. Page identity: an error page must never pass as a clean page.
  if (!/ADHD|IPRC/.test(document.title) || !/ADHD Kids\\s+Pack/.test(document.body.innerText || '')) fails.push('WRONG PAGE title="' + document.title + '" url=' + location.href);
  if ((document.body.innerText || '').length < 200) fails.push('WRONG PAGE body too short (' + (document.body.innerText || '').length + ' chars): ' + (document.body.innerText || '').slice(0, 120));
  if (/ERR_[A-Z_]+|This site can.t be reached/.test(document.body.innerText || '')) fails.push('LOAD ERROR page: ' + (document.body.innerText || '').slice(0, 160));
  const parse = s => { const m = s.match(/rgba?\\(([^)]+)\\)/); if (!m) return null;
    const p = m[1].split(',').map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] === undefined ? 1 : p[3] }; };
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const effBg = el => { let n = el;
    while (n && n !== document.documentElement) { const bg = parse(getComputedStyle(n).backgroundColor);
      if (bg && bg.a > 0.05) return bg; n = n.parentElement; }
    return { r: 255, g: 255, b: 255, a: 1 }; };
  const visible = el => { const s = getComputedStyle(el), r = el.getBoundingClientRect();
    return s.display !== 'none' && s.visibility !== 'hidden' && Number(s.opacity) > 0 && r.width > 0 && r.height > 0; };
  const label = el => el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\\s+/).join('.') : '') +
    ' "' + (el.innerText || el.value || el.placeholder || '').trim().slice(0, 40) + '"';

  // 1. Buttons/links/inputs: accessible text + contrast
  document.querySelectorAll('a, button, input, select, textarea').forEach(el => {
    if (!visible(el)) return;
    const labelled = el.id && document.querySelector('label[for="' + el.id + '"]');
    const text = (el.innerText || el.value || el.placeholder || el.getAttribute('aria-label') || (labelled ? labelled.innerText : '') || '').trim();
    if (!text) fails.push('EMPTY/unlabelled control: ' + label(el));
    if (el.type === 'hidden') return;
    const cs = getComputedStyle(el), fg = parse(cs.color), bg = effBg(el);
    if (fg && text) { const r = ratio(fg, bg);
      if (r < 4.5) fails.push('CONTRAST ' + r.toFixed(2) + ':1 control: ' + label(el) + ' color=' + cs.color + ' bg=rgb(' + bg.r + ',' + bg.g + ',' + bg.b + ')'); }
  });

  // 2. Visible leaf text contrast
  document.querySelectorAll('h1,h2,h3,h4,p,li,label,summary,span,strong,td,th').forEach(el => {
    if (!visible(el)) return;
    const own = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    if (!own) return;
    const cs = getComputedStyle(el), fg = parse(cs.color), bg = effBg(el);
    if (!fg) return;
    const size = parseFloat(cs.fontSize), bold = Number(cs.fontWeight) >= 700;
    const need = (size >= 24 || (bold && size >= 18.66)) ? 3 : 4.5;
    const r = ratio(fg, bg);
    if (r < need) fails.push('CONTRAST ' + r.toFixed(2) + ':1 (need ' + need + ') text: ' + label(el) + ' color=' + cs.color);
  });

  // 3. Horizontal overflow
  if (document.documentElement.scrollWidth > innerWidth + 1)
    fails.push('OVERFLOW page scrollWidth=' + document.documentElement.scrollWidth + ' innerWidth=' + innerWidth);
  document.querySelectorAll('body *').forEach(el => {
    if (!visible(el)) return;
    const r = el.getBoundingClientRect();
    if (r.right > innerWidth + 2 && getComputedStyle(el).position !== 'fixed')
      fails.push('OVERFLOW element past right edge (' + Math.round(r.right) + ' > ' + innerWidth + '): ' + label(el));
  });

  // 4. Internal language must never reach parents
  const banned = ['insert','dead end','wrong-province','trap','universal core','core pack','core tools','funnel','module','agnostic','kill test','whole system','generic letter','location-free'];
  const bodyText = (document.body.innerText || '').toLowerCase();
  banned.forEach(w => { if (bodyText.includes(w)) fails.push('INTERNAL LANGUAGE in copy: "' + w + '"'); });
  const raw = document.documentElement.innerHTML.toLowerCase();
  ['letter insert','generic school','universal pack','dead end','wrong-province'].forEach(w => {
    if (raw.includes(w)) fails.push('INTERNAL LANGUAGE in page source/dynamic copy: "' + w + '"'); });
  if (location.pathname === '/' || location.pathname.endsWith('/adhdkidspack/')) {
    const bc = document.getElementById('buy-confirm');
    if (!bc || !bc.textContent.trim()) fails.push('BUY: place confirmation missing/empty');
    if (!document.getElementById('buy-place-select')) fails.push('BUY: place select missing');
  }

  // 5. Location: only own cards visible
  const loc = (document.body.className.match(/loc-(any|us|on|ca)/) || [])[1];
  if (loc) document.querySelectorAll('[data-loc]').forEach(el => {
    if (visible(el) && el.dataset.loc !== loc && el.dataset.loc !== 'any')
      fails.push('LOCATION loc=' + loc + ' shows data-loc=' + el.dataset.loc + ': ' + label(el));
  });
  return fails;
})()`;

async function main() {
  const argBase = process.argv[2];
  const local = argBase ? null : await serveLocal();
  const base = (argBase || local.base).replace(/\/$/, '');
  await mkdir(OUT, { recursive: true });

  let proxyUrl = null, authProxy = null;
  try { proxyUrl = new URL(process.env.https_proxy || process.env.HTTPS_PROXY || ''); } catch {}
  if (argBase && proxyUrl?.username) {
    // Chrome cannot take proxy credentials in --proxy-server. Relay CONNECT
    // through a local proxy that adds auth to the upstream. Never logged.
    const auth = Buffer.from(decodeURIComponent(proxyUrl.username) + ':' +
      decodeURIComponent(proxyUrl.password)).toString('base64');
    authProxy = net.createServer(client => {
      client.once('data', first => {
        const head = first.toString('latin1');
        const m = head.match(/^CONNECT ([^\s]+) HTTP/);
        const upstream = net.connect(Number(proxyUrl.port), proxyUrl.hostname, () => {
          if (m) upstream.write(`CONNECT ${m[1]} HTTP/1.1\r\nHost: ${m[1]}\r\nProxy-Authorization: Basic ${auth}\r\n\r\n`);
          else upstream.write(head.replace(/\r\n\r\n/, `\r\nProxy-Authorization: Basic ${auth}\r\n\r\n`));
        });
        let buf = Buffer.alloc(0), established = !m;
        upstream.on('data', d => {
          if (established) return; // pipe below forwards from here
          buf = Buffer.concat([buf, d]);
          const end = buf.indexOf('\r\n\r\n');
          if (end === -1) return;
          if (!/^HTTP\/1\.[01] 200/.test(buf.toString('latin1'))) { client.end(); upstream.end(); return; }
          established = true;
          client.write('HTTP/1.1 200 Connection Established\r\n\r\n');
          const rest = buf.subarray(end + 4);
          if (rest.length) client.write(rest);
          client.pipe(upstream); upstream.pipe(client);
        });
        upstream.on('error', () => client.end());
        client.on('error', () => upstream.end());
      });
    });
    await new Promise(r => authProxy.listen(0, '127.0.0.1', r));
  }
  const proxyArg = authProxy ? 'http://127.0.0.1:' + authProxy.address().port
    : (argBase && proxyUrl?.hostname ? proxyUrl.protocol + '//' + proxyUrl.hostname + ':' + proxyUrl.port : null);
  const chrome = spawn(findChrome(), ['--headless=new', '--disable-gpu', '--no-sandbox',
    // Sandbox egress proxy MITMs TLS with a CA Chrome does not trust. Visual
    // QA only; cert validity is verified separately with curl/system CA.
    ...(authProxy ? ['--ignore-certificate-errors'] : []),
    ...(proxyArg ? ['--proxy-server=' + proxyArg] : []),
    '--remote-debugging-port=0', '--user-data-dir=/tmp/akp-qa-chrome-' + process.pid, 'about:blank'],
    { stdio: ['ignore', 'pipe', 'pipe'] });
  const wsUrl = await new Promise((resolve, reject) => {
    let buf = '';
    chrome.stderr.on('data', d => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) resolve(m[1]); });
    chrome.on('exit', () => reject(new Error('chrome exited: ' + buf.slice(-500))));
    setTimeout(() => reject(new Error('chrome start timeout')), 20000);
  });

  const ws = new WebSocket(wsUrl);
  await new Promise(r => ws.addEventListener('open', r, { once: true }));
  let id = 0; const pending = new Map(); const events = [];
  ws.addEventListener('message', e => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    else events.push(m);
  });
  const send = (method, params = {}, sessionId) => new Promise(resolve => {
    const i = ++id; pending.set(i, resolve);
    ws.send(JSON.stringify({ id: i, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
  const waitEvent = (method, sessionId, timeout = 15000) => new Promise((resolve, reject) => {
    const t0 = Date.now();
    const check = () => {
      const i = events.findIndex(m => m.method === method && m.sessionId === sessionId);
      if (i > -1) return resolve(events.splice(i, 1)[0]);
      if (Date.now() - t0 > timeout) return reject(new Error('timeout ' + method));
      setTimeout(check, 50);
    }; check();
  });

  const { result: { targetId } } = await send('Target.createTarget', { url: 'about:blank' });
  const { result: { sessionId } } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Page.enable', {}, sessionId);
  await send('Network.enable', {}, sessionId);
  await send('Network.setCacheDisabled', { cacheDisabled: true }, sessionId);
  await send('Runtime.enable', {}, sessionId);
  const runs = [];
  const jobs = [];
  for (const vp of VIEWPORTS) for (const page of PAGES) jobs.push({ vp, page, loc: null });
  for (const loc of LOCS) jobs.push({ vp: VIEWPORTS[0], page: '/', loc });
  jobs.push({ vp: VIEWPORTS[0], page: '/iep-request-letter-adhd/', loc: 'on', expectBanner: true });
  jobs.push({ vp: VIEWPORTS[0], page: '/iprc-request-letter-ontario/', loc: 'us', expectBanner: true });
  jobs.push({ vp: VIEWPORTS[0], page: '/iep-request-letter-adhd/', loc: 'us', expectBanner: false });

  for (const job of jobs) {
    await send('Emulation.setDeviceMetricsOverride',
      { width: job.vp.w, height: job.vp.h, deviceScaleFactor: 1, mobile: job.vp.name === 'mobile' }, sessionId);
    if (job.loc) await send('Page.addScriptToEvaluateOnNewDocument',
      { source: `try{localStorage.setItem('akp_loc_v2','${job.loc}')}catch(e){}` }, sessionId);
    events.length = 0;
    await send('Page.navigate', { url: base + job.page }, sessionId);
    await waitEvent('Page.loadEventFired', sessionId).catch(() => {});
    await new Promise(r => setTimeout(r, 600));
    const { result } = await send('Runtime.evaluate',
      { expression: AUDIT, returnByValue: true }, sessionId);
    const fails = result?.result?.value || ['AUDIT ERROR ' + JSON.stringify(result).slice(0, 300)];
    if (job.expectBanner !== undefined) {
      const b = await send('Runtime.evaluate', { expression: `document.body.innerText.includes('Quick check:')`, returnByValue: true }, sessionId);
      const has = !!b.result?.result?.value;
      if (has !== job.expectBanner) fails.push('MISMATCH BANNER expected=' + job.expectBanner + ' got=' + has);
    }
    // Every internal link/anchor must land somewhere real
    const lr = await send('Runtime.evaluate', { expression: `[...document.querySelectorAll('a[href]')].map(a=>a.getAttribute('href'))`, returnByValue: true }, sessionId);
    for (const href of (lr.result?.result?.value || [])) {
      if (!href || /^(https?:|mailto:|tel:)/.test(href)) continue;
      const u = new URL(href, base + job.page);
      try {
        const r = await fetch(u.origin + u.pathname);
        if (!r.ok) { fails.push('DEAD LINK ' + href + ' -> HTTP ' + r.status); continue; }
        if (u.hash) { const html = await r.text();
          if (!html.includes('id="' + u.hash.slice(1) + '"')) fails.push('DEAD ANCHOR ' + href); }
      } catch (e) { fails.push('DEAD LINK ' + href + ' fetch failed'); }
    }
    const slug = (job.page === '/' ? 'home' : job.page.replace(/\//g, '')) +
      '-' + job.vp.name + (job.loc ? '-loc-' + job.loc : '');
    const shot = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
    if (shot.result?.data) await writeFile(join(OUT, slug + '.png'), Buffer.from(shot.result.data, 'base64'));
    if (job.page === '/' && !job.loc) { // full-page evidence for the landing page
      const full = await send('Page.captureScreenshot',
        { format: 'png', captureBeyondViewport: true }, sessionId);
      if (full.result?.data) await writeFile(join(OUT, slug + '-full.png'), Buffer.from(full.result.data, 'base64'));
    }
    runs.push({ page: job.page, viewport: job.vp.name, loc: job.loc, screenshot: 'qa/screenshots/' + slug + '.png', fails });
    console.log(`${fails.length ? 'FAIL' : 'ok  '} ${job.vp.name} ${job.page}${job.loc ? ' loc=' + job.loc : ''}`);
    fails.forEach(f => console.log('     ' + f));
    if (job.loc) { // clear preset for next job
      await send('Runtime.evaluate', { expression: `try{localStorage.removeItem('akp_loc_v2')}catch(e){}` }, sessionId);
    }
  }

  const totalFails = runs.reduce((n, r) => n + r.fails.length, 0);
  await writeFile(join(ROOT, 'qa', 'report.json'),
    JSON.stringify({ base, at: new Date().toISOString(), totalFails, runs }, null, 2));
  console.log(`\n${runs.length} runs, ${totalFails} failures. Screenshots in qa/screenshots/, report qa/report.json`);
  ws.close(); chrome.kill(); local?.srv.close(); authProxy?.close();
  process.exit(totalFails ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(2); });
