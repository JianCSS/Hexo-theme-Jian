'use strict';

const crypto = require('crypto');

function getCfg(hexo) {
  const theme = (hexo.theme && hexo.theme.config) || {};
  return (theme.plugins && theme.plugins.sw) || {};
}

function buildVersion(hexo) {
  const posts = hexo.locals.get('posts').toArray()
    .sort((a, b) => (b.updated || b.date) - (a.updated || a.date));
  const pages = hexo.locals.get('pages').toArray();
  const payload = JSON.stringify({
    posts: posts.map(p => ({ p: p.path, u: +(p.updated || p.date || 0) })),
    pages: pages.map(p => ({ p: p.path, u: +(p.updated || p.date || 0) })),
  });
  const hash = crypto.createHash('sha1').update(payload).digest('hex').slice(0, 12);
  const latest = posts.slice(0, 10).map(p => ({
    title: p.title || '',
    path: '/' + String(p.path || '').replace(/^\/+/, ''),
    updated: +(p.updated || p.date || 0)
  }));
  return { version: hash, builtAt: new Date().toISOString(), posts: latest };
}

function swSource(cfg) {
  cfg = cfg || {};
  var offlineUrl = String(cfg.offline_url || '/offline/').trim() || '/offline/';
  if (offlineUrl.charAt(0) !== '/') offlineUrl = '/' + offlineUrl;
  return `/* Jian SW plugin - update-safe */
const CACHE_NAME = 'jian-site-cache';
const META_CACHE = 'jian-site-meta';
const VERSION_KEY = '/__sw_version__';
const POSTS_KEY = '/__sw_posts__';
const OFFLINE_URL = ${JSON.stringify(offlineUrl)};

async function readMeta(key) {
  try { const c = await caches.open(META_CACHE); const r = await c.match(key); return r ? r.json() : null; } catch (e) { return null; }
}
async function writeMeta(key, value) {
  try { const c = await caches.open(META_CACHE); await c.put(key, new Response(JSON.stringify(value), { headers: { 'Content-Type': 'application/json; charset=utf-8' } })); } catch (e) {}
}

function offlineHTML() {
  return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>离线中</title>' +
  '<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:#f6f7f9;color:#1f2937;padding:24px;box-sizing:border-box}' +
  '.box{max-width:520px;width:100%;background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:28px;box-shadow:0 8px 24px rgba(0,0,0,.06);text-align:center}' +
  'h1{margin:0 0 10px;font-size:1.6rem}.muted{color:#6b7280;line-height:1.8;margin:0 0 20px}.actions{display:flex;gap:12px;justify-content:center;flex-wrap:wrap}' +
  'button,a{appearance:none;border:1px solid #d1d5db;background:#fff;color:#1f2937;padding:10px 14px;border-radius:8px;text-decoration:none;cursor:pointer;font-size:14px}' +
  '.primary{background:#3b82f6;border-color:#3b82f6;color:#fff}</style></head>' +
  '<body><div class="box"><h1>你当前处于离线状态</h1><p class="muted">网络连接不可用，且该页面尚未缓存。请检查网络后重试。</p>' +
  '<div class="actions"><button class="primary" onclick="location.reload()">重新加载</button><a href="/">返回首页</a></div></div></body></html>';
}

async function checkHashTable() {
  try {
    const res = await fetch('/sw-hash.json?t=' + Date.now(), { cache: 'no-store' });
    if (!res || !res.ok) return;
    const data = await res.json();
    const next = data && data.version;
    if (!next) return;
    const prev = await readMeta(VERSION_KEY);
    const prevVersion = prev && prev.version;
    const prevPosts = (await readMeta(POSTS_KEY)) || { paths: [] };
    const nextPosts = Array.isArray(data.posts) ? data.posts : [];
    const prevPathSet = new Set(Array.isArray(prevPosts.paths) ? prevPosts.paths : []);
    const newPosts = nextPosts.filter(p => p && p.path && !prevPathSet.has(p.path));

    if (!prevVersion) {
      await writeMeta(VERSION_KEY, { version: next, ts: Date.now() });
      await writeMeta(POSTS_KEY, { paths: nextPosts.map(p => p.path) });
      return;
    }

    if (prevVersion !== next) {
      const keys = await caches.keys();
      await Promise.all(keys.map(k => caches.delete(k)));
      await writeMeta(VERSION_KEY, { version: next, ts: Date.now() });
      await writeMeta(POSTS_KEY, { paths: nextPosts.map(p => p.path) });
      const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      clients.forEach(c => { try { c.postMessage({ type: 'SW_SITE_UPDATED', version: next, newPosts }); } catch (e) {} });
    }
  } catch (e) {}
}

self.addEventListener('install', (e) => { self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    await self.clients.claim();
    try { const c = await caches.open(CACHE_NAME); const r = await fetch(OFFLINE_URL, { cache: 'no-store' }); if (r && r.ok) await c.put(OFFLINE_URL, r.clone ? r.clone() : r); } catch (e) {}
    checkHashTable();
  })());
});
self.addEventListener('message', (e) => {
  if (e && e.data && e.data.type === 'CHECK_HASH') e.waitUntil(checkHashTable());
});
self.addEventListener('push', (e) => {
  // reserved for future server push
  try {
    const data = e.data ? e.data.json() : {};
    const title = data.title || '站点更新';
    e.waitUntil(self.registration.showNotification(title, { body: data.body || '有新内容', data: { url: data.url || '/' } }));
  } catch (err) {}
});
self.addEventListener('notificationclick', (e) => {
  e.notification && e.notification.close();
  const url = (e.notification && e.notification.data && e.notification.data.url) || '/';
  e.waitUntil((async () => {
    const all = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) { if ('focus' in c) { try { await c.focus(); c.navigate && c.navigate(url); return; } catch (err) {} } }
    if (clients.openWindow) return clients.openWindow(url);
  })());
});
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  if (url.origin === self.location.origin && url.pathname === '/sw-hash.json') {
    event.respondWith(fetch(new Request(req, { cache: 'no-store' })).catch(() => new Response('{}', { headers: { 'Content-Type': 'application/json' } })));
    return;
  }

  if (req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html')) {
    event.respondWith((async () => {
      try { event.waitUntil(checkHashTable()); } catch (e) {}
      try {
        const fresh = await fetch(req);
        if (fresh && fresh.ok) { const c = await caches.open(CACHE_NAME); c.put(req, fresh.clone()); }
        return fresh;
      } catch (err) {
        const c = await caches.open(CACHE_NAME);
        const cached = await c.match(req) || await c.match(OFFLINE_URL) || await c.match('/');
        return cached || new Response(offlineHTML(), { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      }
    })());
    return;
  }

  if (url.origin === self.location.origin) {
    event.respondWith((async () => {
      const c = await caches.open(CACHE_NAME);
      const cached = await c.match(req);
      const network = fetch(req).then(res => { if (res && res.ok) c.put(req, res.clone()); return res; }).catch(() => null);
      return cached || (await network) || new Response('', { status: 504 });
    })());
  }
});
`;
}

hexo.extend.generator.register('jian_sw_hash', function () {
  const cfg = getCfg(this);
  if (!cfg.enable) return [];
  const data = buildVersion(this);
  return { path: 'sw-hash.json', data: JSON.stringify(data) };
});

hexo.extend.generator.register('jian_sw_file', function () {
  const cfg = getCfg(this);
  if (!cfg.enable) return [];
  return { path: 'sw.js', data: swSource(cfg) };
});

hexo.extend.generator.register('jian_sw_offline_page', function () {
  const cfg = getCfg(this);
  if (!cfg.enable) return [];
  if (cfg.offline_page === false) return [];
  var offlineUrl = String(cfg.offline_url || '/offline/').trim() || '/offline/';
  if (offlineUrl.charAt(0) !== '/') offlineUrl = '/' + offlineUrl;
  // Only generate a default offline page when using the default-like path.
  // Users can create source/offline/index.md (layout: offline) to customize.
  var path = offlineUrl.replace(/^\//, '').replace(/\/$/, '') + '/index.html';
  var normalized = path.replace(/index\.html$/, '').replace(/\/$/, '');
  var pages = this.locals.get('pages').toArray();
  var has = pages.some(function (p) {
    var pp = String(p.path || '').replace(/index\.html$/, '').replace(/\/$/, '');
    return pp === normalized;
  });
  if (has) return [];
  return {
    path: path,
    layout: ['offline', 'page'],
    data: {
      title: 'Offline',
      description: '网络连接不可用，且该页面尚未缓存。请检查网络后重试。',
      layout: 'offline'
    }
  };
});

hexo.extend.generator.register('jian_sw_manage_page', function () {
  const cfg = getCfg(this);
  if (!cfg.enable) return [];
  if (cfg.manage_page === false) return [];
  var manageUrl = String(cfg.manage_url || '/sw-manage/').trim() || '/sw-manage/';
  if (manageUrl.charAt(0) !== '/') manageUrl = '/' + manageUrl;
  var path = manageUrl.replace(/^\//, '').replace(/\/$/, '') + '/index.html';
  var normalized = path.replace(/index\.html$/, '').replace(/\/$/, '');
  var pages = this.locals.get('pages').toArray();
  var has = pages.some(function (p) {
    var pp = String(p.path || '').replace(/index\.html$/, '').replace(/\/$/, '');
    return pp === normalized;
  });
  if (has) return [];
  return {
    path: path,
    layout: ['sw-manage', 'page'],
    data: {
      title: 'SW 管理',
      description: '管理本站 Service Worker、离线缓存与更新通知。',
      layout: 'sw-manage',
      side: []
    }
  };
});

hexo.extend.filter.register('after_render:html', function (str) {
  if (!str || str.indexOf('</body>') === -1) return str;
  const cfg = getCfg(this);
  if (!cfg.enable) return str;
  if (str.indexOf("navigator.serviceWorker.register('/sw.js'") !== -1) return str;
  const notify = Object.assign({ enable: true, title: '站点更新', new_post: '发现新文章', updated: '站点内容已更新' }, cfg.notify || {});
  const snippet = "\n<script>\n(function(){\n" +
"  if (!('serviceWorker' in navigator)) return;\n" +
"  var hadController = !!navigator.serviceWorker.controller;\n" +
"  var reloading = false;\n" +
"  function reloadOnce(){ if (reloading) return; try { if (sessionStorage.getItem('sw-reloaded') === '1') { sessionStorage.removeItem('sw-reloaded'); return; } sessionStorage.setItem('sw-reloaded','1'); } catch(e) {} reloading = true; location.reload(); }\n" +
"  function notifyNewPosts(payload){\n" +
"    try {\n" +
"      var prefs = JSON.parse(localStorage.getItem('jian-sw-notify') || '{}');\n" +
"      if (!prefs.enabled) return;\n" +
"      if (!('Notification' in window) || Notification.permission !== 'granted') return;\n" +
"      var list = (payload && payload.newPosts) || [];\n" +
"      if (!list.length) { new Notification(" + JSON.stringify(notify.updated) + ", { body: " + JSON.stringify(notify.title) + " }); return; }\n" +
"      list.slice(0,2).forEach(function(p){\n" +
"        var n = new Notification(" + JSON.stringify(notify.new_post) + ", { body: p.title || '新文章', data: { url: p.path || '/' } });\n" +
"        n.onclick = function(){ try { window.focus(); location.href = (p.path || '/'); } catch(e) {} };\n" +
"      });\n" +
"    } catch(e) {}\n" +
"  }\n" +
"  navigator.serviceWorker.addEventListener('controllerchange', function(){ if (hadController) reloadOnce(); });\n" +
"  navigator.serviceWorker.addEventListener('message', function(e){ if (e && e.data && e.data.type === 'SW_SITE_UPDATED') { notifyNewPosts(e.data); if (hadController) reloadOnce(); } });\n" +
"  window.addEventListener('load', function(){\n" +
"    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then(function(reg){\n" +
"      try { reg.update(); } catch(e) {}\n" +
"      setInterval(function(){ try { reg.update(); } catch(e) {} }, 30 * 60 * 1000);\n" +
"      document.addEventListener('visibilitychange', function(){ if (!document.hidden) { try { reg.update(); } catch(e) {} try { if (navigator.serviceWorker.controller) navigator.serviceWorker.controller.postMessage({type:'CHECK_HASH'}); } catch(e) {} } });\n" +
"      try { if (navigator.serviceWorker.controller) navigator.serviceWorker.controller.postMessage({type:'CHECK_HASH'}); } catch(e) {}\n" +
"      window.Jian = window.Jian || {};\n" +
"      window.Jian.swSubscribe = async function(){\n" +
"        try {\n" +
"          if (!('Notification' in window)) return {ok:false, reason:'unsupported'};\n" +
"          var perm = await Notification.requestPermission();\n" +
"          localStorage.setItem('jian-sw-notify', JSON.stringify({ enabled: perm === 'granted', ts: Date.now() }));\n" +
"          try { document.dispatchEvent(new CustomEvent('sw:notify-changed', {detail:{enabled: perm === 'granted'}})); } catch(e) {}\n" +
"          return {ok: perm === 'granted', permission: perm};\n" +
"        } catch(e) { return {ok:false, reason:String(e)}; }\n" +
"      };\n" +
"      window.Jian.swUnsubscribe = function(){ try { localStorage.setItem('jian-sw-notify', JSON.stringify({ enabled:false, ts: Date.now() })); } catch(e) {} try { document.dispatchEvent(new CustomEvent('sw:notify-changed', {detail:{enabled:false}})); } catch(e) {} return {ok:true}; };\n" +
"      window.Jian.swNotifyStatus = function(){ try { return JSON.parse(localStorage.getItem('jian-sw-notify')||'{}'); } catch(e) { return {}; } };\n" +
"    }).catch(function(){});\n" +
"  });\n" +
"})();\n</script>\n";
  return str.replace('</body>', snippet + '</body>');
});
