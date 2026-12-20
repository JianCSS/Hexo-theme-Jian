/**
 * Localize jsDelivr assets during generation.
 * Config:
 * plugins:
 *   jsd_localize:
 *     enable: true
 *     hosts:
 *       - cdn.jsdelivr.net
 *       - gcore.jsdelivr.net
 *       - testingcf.jsdelivr.net
 */
'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');
const crypto = require('crypto');
let _accel; function getAccel(){ if(_accel!==undefined) return _accel; try{_accel=require('./accelerator');}catch(e){_accel=null;} return _accel; }
let _hexo = null;

function fetchBufferRaw(url, timeout = 15000, redirects = 0) {
  return new Promise((resolve) => {
    try {
      if (redirects > 5) return resolve(null);
      const lib = url.startsWith('https:') ? https : http;
      const req = lib.get(url, { timeout, headers: { 'User-Agent': 'Hexo-jsd-localize' } }, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          const next = new URL(res.headers.location, url).toString();
          return resolve(fetchBufferRaw(next, timeout, redirects + 1));
        }
        if (res.statusCode !== 200) { res.resume(); return resolve(null); }
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => resolve(Buffer.concat(chunks)));
      });
      req.on('error', () => resolve(null));
      req.on('timeout', () => { try { req.destroy(); } catch(e) {} resolve(null); });
    } catch (e) { resolve(null); }
  });
}

function fetchBuffer(url, timeout = 15000, redirects = 0, hexo = null) {
  const h = hexo || _hexo;
  const acc = getAccel();
  if (acc && h && typeof acc.fetchBufferCached === 'function') return acc.fetchBufferCached(h, url, timeout, { disk: false, key: 'buf:' + url });
  return fetchBufferRaw(url, timeout, redirects);
}

function extFromUrl(u) {
  try {
    const p = new URL(u).pathname;
    const ext = path.extname(p);
    if (ext) return ext;
  } catch (e) {}
  return '';
}

function safeName(url) {
  const ext = extFromUrl(url) || '.bin';
  const base = crypto.createHash('md5').update(url).digest('hex').slice(0, 12);
  let name = '';
  try {
    const p = new URL(uSafe(url)).pathname.split('/').filter(Boolean).pop() || 'asset';
    name = p.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 60);
  } catch (e) { name = 'asset'; }
  if (!path.extname(name)) name += ext;
  return base + '-' + name;
}
function uSafe(url){ try { return new URL(url).toString(); } catch(e){ return url; } }

async function readRoute(route, r) {
  const data = route.get(r);
  if (data == null) return null;
  if (typeof data === 'string') return data;
  return await new Promise((resolve) => { let d=''; data.on('data', c=>d+=c); data.on('end', ()=>resolve(d)); data.on('error', ()=>resolve('')); });
}

function isTextAsset(urlOrPath) {
  return /\.(css|js|mjs|map|svg|json|txt)$/i.test((urlOrPath || '').split('?')[0]);
}

function collectCssUrls(css) {
  const out = [];
  const re = /url\(\s*(['"]?)([^'"\)]+)\1\s*\)/gi;
  let m;
  while ((m = re.exec(css))) {
    const raw = (m[2] || '').trim();
    if (!raw || raw.startsWith('data:') || raw.startsWith('blob:') || raw.startsWith('#')) continue;
    out.push(raw);
  }
  // @import url(...)
  const re2 = /@import\s+(?:url\()?['"]?([^'"\);\s]+)['"]?\)?/gi;
  while ((m = re2.exec(css))) {
    const raw = (m[1] || '').trim();
    if (!raw || raw.startsWith('data:') || raw.startsWith('blob:')) continue;
    out.push(raw);
  }
  return out;
}

hexo.extend.filter.register('after_generate', async function () {
  _hexo = this;
  const cfg = (this.theme && this.theme.config && this.theme.config.plugins && this.theme.config.plugins.jsd_localize) || {};
  if (!cfg.enable) return;
  const hosts = cfg.hosts || ['cdn.jsdelivr.net'];
  const hostRe = new RegExp('https?:\\/\\/(?:' + hosts.map(h => h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')\\/[^\\s"\'\\)<>]+', 'g');

  const route = this.route;
  const routes = route.list();
  const textFiles = routes.filter(r => /\.(html|css|js)$/i.test(r));
  const cache = new Map(); // url -> localRoute (without leading slash)

  async function localizeUrl(url, baseUrl) {
    let abs = url;
    try { abs = new URL(url, baseUrl || undefined).toString(); } catch (e) { return null; }
    if (cache.has(abs)) return cache.get(abs);
    cache.set(abs, null); // placeholder to avoid cycles
    const buf = await fetchBuffer(abs);
    if (!buf || !buf.length) { cache.set(abs, null); return null; }
    const localRoute = 'assets/jsd/' + safeName(abs);
    let finalBuf = buf;
    // recursively rewrite css content
    if (isTextAsset(abs) || /\.css(\?|$)/i.test(abs)) {
      let text = buf.toString('utf8');
      const refs = collectCssUrls(text);
      for (const ref of refs) {
        // skip absolute data urls etc
        if (/^(data:|blob:|#)/i.test(ref)) continue;
        let refAbs;
        try { refAbs = new URL(ref, abs).toString(); } catch (e) { continue; }
        // localize same-host or relative resources referenced by a localized CSS
        const shouldLocalize = hosts.some(h => refAbs.indexOf('://' + h + '/') !== -1) || !/^https?:/i.test(ref);
        if (!shouldLocalize) continue;
        // For relative refs (non-http), refAbs is resolved against abs; localize it
        const localRef = await localizeUrl(refAbs, abs);
        if (!localRef) continue;
        // Use absolute path so optimizer/merge does not break relative resolution
        const absPath = '/' + localRef;
        text = text.split(ref).join(absPath);
      }
      finalBuf = Buffer.from(text, 'utf8');
    }
    route.set(localRoute, finalBuf);
    cache.set(abs, localRoute);
    return localRoute;
  }

  // First pass: localize URLs found in generated text routes
  for (const r of textFiles) {
    let content = await readRoute(route, r);
    if (content == null || typeof content !== 'string') continue;
    const matches = content.match(hostRe);
    if (!matches) continue;
    const unique = [...new Set(matches)];
    for (const url of unique) {
      await localizeUrl(url, url);
    }
    let replaced = content;
    for (const url of unique) {
      const localRoute = cache.get(url);
      if (!localRoute) continue;
      replaced = replaced.split(url).join('/' + localRoute);
    }
    if (replaced !== content) route.set(r, replaced);
  }
});
