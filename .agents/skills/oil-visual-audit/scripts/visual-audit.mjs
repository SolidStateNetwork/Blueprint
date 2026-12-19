#!/usr/bin/env node
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { openCdpSession } from './chrome-cdp.mjs';
import { BROWSER_SEO_SNAPSHOT_EXPR, evaluateSeoSnapshot } from './seo-audit.mjs';

const VIEWPORTS = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } };
const RATIOS = { '16:9': [1600, 900], '4:3': [1440, 1080], '1:1': [1200, 1200] };
const THEMES = {
  'warm-paper': { bg: '#F7F4EC', fg: '#1A1916', card: '#FFFFFF', muted: '#5F5B53', accent: '#B45309', border: '#E4DFD3' },
  'dark-studio': { bg: '#0E1117', fg: '#F3F4F6', card: '#161B22', muted: '#9CA3AF', accent: '#38BDF8', border: '#30363D' },
  'cool-gallery': { bg: '#F1F5F9', fg: '#0F172A', card: '#FFFFFF', muted: '#475569', accent: '#2563EB', border: '#CBD5E1' },
  'blueprint-grid': { bg: '#0B172A', fg: '#F8FAFC', card: '#112240', muted: '#94A3B8', accent: '#38BDF8', border: '#1E3A5F' },
};
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
};

const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function sanitizeCardId(raw, fallback = 'card') {
  const str = String(raw || '').trim();
  if (!str) return fallback;
  const cleaned = str
    .replace(/[^a-zA-Z0-9._-]/g, '-')
    .replace(/\.{2,}/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .replace(/-+/g, '-');
  return cleaned || fallback;
}

function startStaticServer(rootDir) {
  const realRoot = fs.realpathSync(rootDir);
  const server = http.createServer((req, res) => {
    try {
      const url = new URL(req.url, 'http://127.0.0.1');
      const rel = decodeURIComponent(url.pathname).replace(/^\/+/, '');
      if (rel.split('/').some((p) => p.startsWith('.'))) return res.writeHead(404).end();
      if (rel === 'favicon.ico' && !fs.existsSync(path.resolve(realRoot, 'favicon.ico'))) {
        return res.writeHead(204).end();
      }
      const target = fs.realpathSync(path.resolve(realRoot, rel));
      const check = path.relative(realRoot, target);
      const mime = MIME[path.extname(target).toLowerCase()];
      if (check.startsWith('..') || path.isAbsolute(check) || !mime || !fs.statSync(target).isFile()) {
        return res.writeHead(404).end();
      }
      res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-store' });
      res.end(fs.readFileSync(target));
    } catch { res.writeHead(404).end(); }
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port })));
}

const BROWSER_AUDIT_EXPR = `(() => {
  const issues = [];
  const doc = document.documentElement;
  if (doc.scrollWidth > innerWidth + 2 && ['html', 'body'].every((_, i) => !['hidden','clip'].includes(getComputedStyle(i ? document.body : doc).overflowX))) {
    issues.push({ rule: 'horizontalOverflow', detail: doc.scrollWidth + 'px > ' + innerWidth + 'px' });
  }
  for (const img of document.images) {
    if (img.complete && img.naturalWidth === 0) issues.push({ rule: 'brokenImage', detail: img.getAttribute('src') || 'img' });
  }
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgba = (v) => { c.clearRect(0,0,1,1); c.fillStyle = 'rgba(0,0,0,0)'; c.fillStyle = v; c.fillRect(0,0,1,1); const d = c.getImageData(0,0,1,1).data; return { r:d[0], g:d[1], b:d[2], a:d[3]/255 }; };
  const lum = ({r,g,b}) => { const f = (v) => { v/=255; return v<=0.03928 ? v/12.92 : ((v+0.055)/1.055)**2.4; }; return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b); };
  const ratio = (a,b) => { const x=lum(a), y=lum(b); return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05); };
  const blend = (fg, bg) => {
    const a = fg.a + bg.a * (1 - fg.a);
    if (!a) return { r: 255, g: 255, b: 255, a: 1 };
    return { r: (fg.r * fg.a + bg.r * bg.a * (1 - fg.a)) / a, g: (fg.g * fg.a + bg.g * bg.a * (1 - fg.a)) / a, b: (fg.b * fg.a + bg.b * bg.a * (1 - fg.a)) / a, a };
  };
  const bgInfo = (el) => {
    const layers = [];
    for (let p = el; p; p = p.parentElement) {
      const pst = getComputedStyle(p);
      if (pst.backgroundImage && pst.backgroundImage !== 'none') return { skipContrast: true };
      const col = rgba(pst.backgroundColor);
      if (col.a > 0) layers.push(col);
      if (col.a >= 0.99) break;
    }
    let cur = { r: 255, g: 255, b: 255, a: 1 };
    for (let i = layers.length - 1; i >= 0; i--) cur = blend(layers[i], cur);
    return { skipContrast: false, color: cur };
  };
  for (const el of document.body.querySelectorAll('*')) {
    const st = getComputedStyle(el), r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0 || st.display === 'none' || st.visibility === 'hidden') continue;
    const text = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
    const fs = parseFloat(st.fontSize);
    if (text.length >= 2 && fs > 0) {
      if (fs < 11) issues.push({ rule: 'smallText', detail: el.tagName.toLowerCase() + ' ' + fs + 'px' });
      const bg = bgInfo(el);
      if (!bg.skipContrast) {
        const cr = ratio(rgba(st.color), bg.color);
        const floor = fs < 14 ? 4.5 : 3.0;
        if (cr < floor) issues.push({ rule: 'contrastLow', detail: el.tagName.toLowerCase() + ' ' + cr.toFixed(2) + ':1' });
      }
    }
    if (el.matches('input:not([type=hidden]),textarea,select') && innerWidth <= 480 && fs < 16) {
      issues.push({ rule: 'mobileInputZoom', detail: el.tagName.toLowerCase() + ' ' + fs + 'px' });
    }
    const isInlineProseLink = el.tagName === 'A' && st.display === 'inline' && el.closest('p,li,blockquote,dd,td,figcaption');
    if (innerWidth <= 480 && el.matches('a,button,input:not([type=hidden]),select') && !isInlineProseLink && (r.width < 44 || r.height < 44)) {
      issues.push({ rule: 'smallTapTarget', detail: el.tagName.toLowerCase() + ' ' + Math.round(r.width) + 'x' + Math.round(r.height) });
    }
    if (r.top < innerHeight && r.bottom > 0 && r.width >= 40 && parseFloat(st.opacity) <= 0.05 && (text.length >= 4 || el.tagName === 'IMG')) {
      issues.push({ rule: 'stuckOpacityZero', detail: el.tagName.toLowerCase() });
    }
  }
  return issues;
})()`;

export function renderShowcaseHtml(card, specDir) {
  const theme = THEMES[card.theme] || THEMES['warm-paper'];
  const [w, h] = RATIOS[card.ratio] || RATIOS['16:9'];
  let imgSrc = card.image || '';
  if (imgSrc && !/^https?:|^data:/i.test(imgSrc)) {
    const abs = path.resolve(specDir, imgSrc);
    if (fs.existsSync(abs)) {
      const ext = path.extname(abs).toLowerCase().slice(1) || 'png';
      imgSrc = `data:image/${ext === 'svg' ? 'svg+xml' : ext};base64,${fs.readFileSync(abs).toString('base64')}`;
    }
  }
  const bullets = (card.bullets || []).slice(0, 4).map((b) => `<li>${esc(b)}</li>`).join('');
  const twoCol = card.layout === 'split-compare' || card.layout === 'before-after';
  const body = twoCol
    ? `<div class="cols"><div class="panel"><h3>${esc(card.leftTitle || 'Before')}</h3><p>${esc(card.leftBody || '')}</p></div><div class="panel accent"><h3>${esc(card.rightTitle || 'After')}</h3><p>${esc(card.rightBody || '')}</p></div></div>`
    : `<div class="hero"><div>${bullets ? `<ul>${bullets}</ul>` : ''}</div>${imgSrc ? `<img src="${imgSrc}" alt="${esc(card.title)}">` : ''}</div>`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    *{box-sizing:border-box;margin:0;padding:0}
    body{width:${w}px;height:${h}px;background:${theme.bg};color:${theme.fg};font-family:Inter,system-ui,-apple-system,sans-serif;padding:64px;display:flex;flex-direction:column;justify-content:space-between;background-image:${card.theme === 'blueprint-grid' ? 'radial-gradient(rgba(56,189,248,0.16) 1px, transparent 1px)' : 'none'};background-size:24px 24px}
    .eyebrow{font-size:16px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:${theme.accent};margin-bottom:14px}
    h1{font-size:52px;line-height:1.12;letter-spacing:-.02em;margin-bottom:16px}
    .sub{font-size:22px;line-height:1.45;color:${theme.muted};max-width:72ch}
    .hero,.cols{display:grid;grid-template-columns:${imgSrc || twoCol ? '1fr 1fr' : '1fr'};gap:32px;align-items:center;margin-top:32px;flex:1}
    ul{list-style:none;display:grid;gap:14px;font-size:22px} li::before{content:"→ ";color:${theme.accent};font-weight:700}
    .panel{background:${theme.card};border:1px solid ${theme.border};border-radius:16px;padding:32px;height:100%}
    .panel.accent{border-color:${theme.accent}} .panel h3{font-size:22px;margin-bottom:12px} .panel p{font-size:18px;line-height:1.5;color:${theme.muted}}
    img{width:100%;max-height:${h - 320}px;object-fit:contain;border-radius:12px;border:1px solid ${theme.border}}
  </style></head><body><div><div class="eyebrow">${esc(card.eyebrow || card.layout || 'Showcase')}</div><h1>${esc(card.title)}</h1><p class="sub">${esc(card.subtitle)}</p></div>${body}</body></html>`;
}

async function capturePage(cdp, url, { width, height, dpr = 1, full = false, outFile, waitMs = 300, audit = true, seo = false }) {
  const { targetId } = await cdp.call('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.call('Target.attachToTarget', { targetId, flatten: true });
  const consoleErrors = [];
  const off = cdp.onEvent((msg) => {
    if (msg.sessionId !== sessionId) return;
    if (msg.method === 'Runtime.exceptionThrown') consoleErrors.push(msg.params.exceptionDetails?.text || 'Uncaught exception');
    if (msg.method === 'Log.entryAdded' && msg.params.entry?.level === 'error') {
      const isFavicon = /\/favicon\.ico$/i.test(msg.params.entry.url || '') && /404/.test(msg.params.entry.text || '');
      if (!isFavicon) consoleErrors.push(msg.params.entry.text);
    }
  });
  try {
    await cdp.call('Page.enable', {}, sessionId);
    await cdp.call('Runtime.enable', {}, sessionId);
    await cdp.call('Log.enable', {}, sessionId);
    await cdp.call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile: width <= 480 }, sessionId);
    let loadTimer;
    let stopLoad = () => {};
    const loaded = new Promise((res) => {
      stopLoad = cdp.onEvent((m) => {
        if (m.sessionId === sessionId && m.method === 'Page.loadEventFired') {
          clearTimeout(loadTimer); stopLoad(); res();
        }
      });
    });
    const timed = new Promise((res) => { loadTimer = setTimeout(() => { stopLoad(); res(); }, 10000); });
    await cdp.call('Page.navigate', { url }, sessionId);
    await Promise.race([loaded, timed]);
    clearTimeout(loadTimer);
    stopLoad();
    await cdp.call('Runtime.evaluate', { expression: 'document.fonts ? document.fonts.ready : Promise.resolve()', awaitPromise: true }, sessionId);
    await new Promise((r) => setTimeout(r, waitMs));
    let captureHeight = height;
    if (full) {
      const metrics = await cdp.call('Page.getLayoutMetrics', {}, sessionId);
      captureHeight = Math.min(16384, Math.ceil(metrics.contentSize?.height || height));
      await cdp.call('Emulation.setDeviceMetricsOverride', { width, height: captureHeight, deviceScaleFactor: dpr, mobile: width <= 480 }, sessionId);
    }
    let issues = [];
    if (audit) {
      const evalRes = await cdp.call('Runtime.evaluate', { expression: BROWSER_AUDIT_EXPR, returnByValue: true }, sessionId);
      issues = evalRes.result?.value || [];
    }
    let seoReport = null;
    if (seo) {
      const seoRes = await cdp.call('Runtime.evaluate', { expression: BROWSER_SEO_SNAPSHOT_EXPR, returnByValue: true }, sessionId);
      seoReport = evaluateSeoSnapshot(seoRes.result?.value || {});
    }
    const { data } = await cdp.call('Page.captureScreenshot', { format: 'png', fromSurface: true }, sessionId);
    fs.writeFileSync(outFile, Buffer.from(data, 'base64'));
    return { outFile: outFile.replace(/\\/g, '/'), width, height: captureHeight, dpr, consoleErrors, issues, ...(seoReport ? { seoReport } : {}) };
  } finally {
    off();
    try { await cdp.call('Target.closeTarget', { targetId }); } catch {}
  }
}

function parseArgs(argv) {
  const opts = { sizes: ['desktop'], dpr: 1, full: false, out: './shots', strict: false, asJson: false, dryRun: false, seo: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--size') opts.sizes = argv[++i].split(',').map((s) => s.trim()).filter(Boolean);
    else if (a === '--dpr') opts.dpr = Number(argv[++i]);
    else if (a === '--full') opts.full = true;
    else if (a === '--out') opts.out = argv[++i];
    else if (a === '--showcase') opts.showcase = argv[++i];
    else if (a === '--seo') opts.seo = true;
    else if (a === '--strict') opts.strict = true;
    else if (a === '--json') opts.asJson = true;
    else if (a === '--dry-run') opts.dryRun = true;
    else if (!a.startsWith('-')) opts.target = a;
  }
  return opts;
}

async function main() {
  const argv = process.argv.slice(2);
  if (!argv.length || argv.includes('--help') || argv.includes('-h')) {
    console.log('Usage:\n  node visual-audit.mjs <url|file.html> [--size desktop,mobile] [--dpr 2] [--full] [--seo] [--out ./shots] [--strict] [--json] [--dry-run]\n  node visual-audit.mjs --showcase <spec.json> [--out ./shots] [--json]');
    process.exit(argv.length ? 0 : 2);
  }
  const opts = parseArgs(argv);
  const outDir = path.resolve(opts.out);
  if (!opts.dryRun) fs.mkdirSync(outDir, { recursive: true });
  if (opts.dryRun) {
    console.log(JSON.stringify({ mode: opts.showcase ? 'showcase' : 'audit', opts }, null, 2));
    return;
  }

  let serverInfo = null;
  const cdp = await openCdpSession();
  try {
    const results = [];
    let seo = null;
    if (opts.showcase) {
      const specPath = path.resolve(opts.showcase);
      const raw = JSON.parse(fs.readFileSync(specPath, 'utf8').replace(/^\uFEFF/, ''));
      const cards = Array.isArray(raw) ? raw : [raw];
      for (let i = 0; i < cards.length; i++) {
        const card = cards[i];
        const [width, height] = RATIOS[card.ratio] || RATIOS['16:9'];
        const html = renderShowcaseHtml(card, path.dirname(specPath));
        const url = `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
        const safeId = sanitizeCardId(card.id, `card-${i + 1}`);
        const outFile = path.join(outDir, `${safeId}.png`);
        results.push(await capturePage(cdp, url, { width, height, dpr: 2, outFile, audit: false }));
      }
    } else {
      if (!opts.target) throw new Error('Provide a URL or HTML file path.');
      let pageUrl = opts.target;
      if (!/^https?:\/\//i.test(pageUrl)) {
        const localFile = path.resolve(pageUrl);
        if (!fs.existsSync(localFile)) throw new Error(`File not found: ${opts.target}`);
        serverInfo = await startStaticServer(path.dirname(localFile));
        pageUrl = `http://127.0.0.1:${serverInfo.port}/${encodeURIComponent(path.basename(localFile))}`;
      }
      for (const sizeKey of opts.sizes) {
        const dim = VIEWPORTS[sizeKey] || (() => {
          const [w, h] = sizeKey.split('x').map(Number);
          if (!w || !h) throw new Error(`Invalid viewport size: ${sizeKey}`);
          return { width: w, height: h };
        })();
        const outFile = path.join(outDir, `${sizeKey}.png`);
        const { seoReport, ...cap } = await capturePage(cdp, pageUrl, { ...dim, dpr: opts.dpr, full: opts.full, outFile, audit: true, seo: opts.seo && !seo });
        if (seoReport) seo = seoReport;
        results.push({ size: sizeKey, ...cap });
      }
    }
    const reportPath = path.join(outDir, 'audit-report.json');
    const totalIssues = results.reduce((n, r) => n + r.issues.length + r.consoleErrors.length, 0) + (seo ? seo.issues.length : 0);
    const summary = { total_issues: totalIssues, ...(seo ? { seo } : {}), captures: results };
    fs.writeFileSync(reportPath, JSON.stringify(summary, null, 2));
    if (opts.asJson) console.log(JSON.stringify(summary, null, 2));
    else console.log(`Captured ${results.length} PNG(s) in ${outDir} (issues: ${summary.total_issues})`);
    if (opts.strict && summary.total_issues > 0) process.exitCode = 1;
  } finally {
    await cdp.close();
    serverInfo?.server.closeAllConnections?.();
    serverInfo?.server.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => { console.error(err.message); process.exit(1); });
}
