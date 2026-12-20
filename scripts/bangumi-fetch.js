'use strict';

const https = require('https');
const http = require('http');

let _accel;
function getAccel(){ if(_accel!==undefined) return _accel; try{_accel=require('./accelerator');}catch(e){_accel=null;} return _accel; }

function fetchJson(url, timeout = 10000, headers = {}) {
  return new Promise((resolve) => {
    try {
      const lib = url.startsWith('https:') ? https : http;
      const req = lib.get(url, { timeout, headers: Object.assign({ 'User-Agent': 'Hexo-Jian-Bangumi/1.0' }, headers) }, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          return resolve(fetchJson(res.headers.location, timeout, headers));
        }
        let data = '';
        res.setEncoding('utf8');
        res.on('data', c => { data += c; if (data.length > 2000000) { try { req.destroy(); } catch(e){} } });
        res.on('end', () => { try { resolve(JSON.parse(data)); } catch(e){ resolve(null); } });
      });
      req.on('error', () => resolve(null));
      req.on('timeout', () => { try { req.destroy(); } catch(e){} resolve(null); });
    } catch(e) { resolve(null); }
  });
}

async function fetchJsonCached(hexo, url, timeout, ttlMs, headers) {
  const acc = getAccel();
  if (acc && hexo) {
    const key = 'json:' + url;
    const store = acc.getStore && acc.getStore();
    if (store && store.mem && store.mem.has(key)) {
      const v = store.mem.get(key).value;
      try { return JSON.parse(v.toString('utf8')); } catch(e) { return v; }
    }
    const data = await fetchJson(url, timeout, headers);
    if (data && store) {
      const buf = Buffer.from(JSON.stringify(data));
      store.mem.set(key, { value: buf, ts: Date.now() });
    }
    return data;
  }
  return fetchJson(url, timeout, headers);
}

async function fetchBilibili(hexo, cfg) {
  const uid = String((cfg.bilibili && cfg.bilibili.uid) || cfg.uid || '').trim();
  if (!uid) return [];
  const type = (cfg.bilibili && cfg.bilibili.type) || cfg.type || 1; // 1 anime, 2 drama
  const statuses = [1, 2, 3]; // want, watching, watched
  const statusName = {1:'想看',2:'在看',3:'看过'};
  const items = [];
  for (const st of statuses) {
    let pn = 1;
    while (pn <= 5) {
      const url = `https://api.bilibili.com/x/space/bangumi/follow/list?type=${type}&follow_status=${st}&pn=${pn}&ps=30&vmid=${encodeURIComponent(uid)}`;
      const json = await fetchJsonCached(hexo, url, 10000, 6 * 3600 * 1000, { Referer: 'https://www.bilibili.com/' });
      const list = json && json.data && json.data.list ? json.data.list : [];
      for (const it of list) {
        items.push({
          title: it.title || '',
          cover: (it.cover || '').replace(/^http:/, 'https:'),
          desc: it.evaluate || it.summary || '',
          status: statusName[st] || '',
          progress: it.progress || '',
          score: it.rating && it.rating.score ? it.rating.score : '',
          url: it.url || (it.media_id ? `https://www.bilibili.com/bangumi/media/md${it.media_id}/` : ''),
          type: type === 1 ? '番剧' : '剧集',
          group: statusName[st] || '未分组',
          source: 'bilibili'
        });
      }
      const total = json && json.data && json.data.total ? json.data.total : 0;
      if (!list.length || pn * 30 >= total) break;
      pn++;
    }
  }
  return items;
}

function currentSeasonCode() {
  const d = new Date();
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  const mm = m >= 10 ? 10 : m >= 7 ? 7 : m >= 4 ? 4 : 1;
  return String(y) + String(mm).padStart(2, '0');
}

function normalizeYucSeason(input) {
  const s = String(input || '').trim();
  if (!s || s === 'current' || s === '本季度' || s === '本季') return currentSeasonCode();
  const m = s.match(/(\d{4})[\/\-年]?(\d{1,2})/);
  if (m) {
    const y = m[1];
    const month = parseInt(m[2], 10);
    const mm = month >= 10 ? 10 : month >= 7 ? 7 : month >= 4 ? 4 : 1;
    return String(y) + String(mm).padStart(2, '0');
  }
  return s.replace(/[^0-9]/g, '') || currentSeasonCode();
}

function yucUrl(cfg) {
  const y = cfg.yuc || {};
  if (y.url) return y.url;
  const season = normalizeYucSeason(y.season || y.date || cfg.season || 'current');
  return `https://yuc.wiki/${season}/`;
}

function stripTags(html) {
  return String(html || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/\s+/g,' ').trim();
}

function parseYucHtml(html, pageUrl) {
  const items = [];
  if (!html) return items;
  const dayNames = ['周一','周二','周三','周四','周五','周六','周日','星期一','星期二','星期三','星期四','星期五','星期六','星期日'];
  // detect day markers
  const markers = [];
  const markerRe = /<(h[1-6]|div|p|td|th|span)[^>]*>([\s\S]*?)<\/\1>/gi;
  let m;
  while ((m = markerRe.exec(html))) {
    const text = stripTags(m[2]).replace(/\s+/g,'');
    const day = dayNames.find(d => text === d || text === d.replace('周','星期') || (text.indexOf(d) !== -1 && text.length < 12));
    if (day && text.length < 20) markers.push({ idx: m.index, day: day.replace('星期','周') });
  }
  function dayForIndex(idx) {
    let found = '';
    for (const mk of markers) { if (mk.idx <= idx) found = mk.day; else break; }
    return found;
  }
  const seen = new Set();
  function pushItem(it) {
    const title = String(it.title || '').trim();
    const cover = String(it.cover || '').trim();
    if (!title || title.length < 2 || title.length > 100) return;
    if (/^(周|星期)[一二三四五六日]$/.test(title)) return;
    const key = title;
    if (seen.has(key)) return;
    seen.add(key);
    const day = it.weekday || dayForIndex(it.idx || 0);
    const time = it.time || '';
    items.push({
      title,
      cover: cover.startsWith('//') ? 'https:' + cover : (cover.startsWith('http:') ? cover.replace(/^http:/,'https:') : cover),
      desc: it.desc || '',
      status: it.status || '本季度',
      type: it.type || '番剧',
      weekday: day || '',
      broadcast: time ? ((day ? day + ' ' : '') + time) : (day || ''),
      group: day || '本季度',
      url: it.url || pageUrl,
      source: 'yuc'
    });
  }

  // Pattern A: yuc blocks with image + title_cn/title_jp + broadcast
  const blockRe = /<div[^>]*class="[^"]*(?:anime|item|card|post)[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<\/div>|<li[^>]*>([\s\S]*?<(?:img)[\s\S]*?)<\/li>/gi;
  // Pattern B: image then nearby title text
  const imgBlockRe = /<img[^>]+(?:src|data-src|data-original)=["']([^"']+)["'][^>]*>([\s\S]{0,900}?)(?=<img[^>]+(?:src|data-src|data-original)=["']|$)/gi;
  while ((m = imgBlockRe.exec(html))) {
    const cover = (m[1] || '').trim();
    if (!cover || cover.startsWith('data:') || /logo|icon|avatar|\.svg/i.test(cover)) continue;
    const block = m[2] || '';
    let title = '';
    const t1 = block.match(/class="[^"]*(?:title_cn|title_zh|name_cn)[^"]*"[^>]*>([\s\S]*?)<\//i);
    const t2 = block.match(/class="[^"]*(?:title|name)[^"]*"[^>]*>([\s\S]*?)<\//i);
    const t3 = block.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
    const t4 = block.match(/<a[^>]*title=["']([^"']+)["']/i);
    title = stripTags((t1 && t1[1]) || (t4 && t4[1]) || (t2 && t2[1]) || (t3 && t3[1]) || '');
    if (!title) continue;
    const timeM = stripTags(block).match(/((?:周|星期)[一二三四五六日])?\s*(\d{1,2}[:：]\d{2})/);
    const weekday = timeM && timeM[1] ? timeM[1].replace('星期','周') : dayForIndex(m.index);
    const time = timeM && timeM[2] ? timeM[2].replace('：',':') : '';
    pushItem({ title, cover, idx: m.index, weekday, time, desc: '' });
  }

  // Fallback C: alt text
  if (!items.length) {
    const altRe = /<img[^>]+(?:src|data-src)=["']([^"']+)["'][^>]*alt=["']([^"']+)["'][^>]*>/gi;
    while ((m = altRe.exec(html))) {
      pushItem({ cover: m[1], title: stripTags(m[2]), idx: m.index });
    }
  }
  return items;
}

async function fetchYuc(hexo, cfg) {
  const url = yucUrl(cfg);
  const acc = getAccel();
  let html = '';
  if (acc && hexo && typeof acc.fetchTextCached === 'function') {
    html = await acc.fetchTextCached(hexo, url, 15000, { disk: false, key: 'text:' + url });
  } else {
    const buf = await new Promise((resolve) => {
      const lib = url.startsWith('https:') ? https : http;
      const req = lib.get(url, { timeout: 15000, headers: { 'User-Agent': 'Hexo-Jian-Bangumi/1.0' } }, (res) => {
        let data=''; res.setEncoding('utf8');
        res.on('data', c => data += c);
        res.on('end', () => resolve(data));
      });
      req.on('error', () => resolve(''));
      req.on('timeout', () => { try{req.destroy();}catch(e){} resolve(''); });
    });
    html = buf || '';
  }
  return parseYucHtml(html, url);
}

async function fetchMoegirl(hexo, cfg) {
  const titles = ((cfg.moegirl && cfg.moegirl.titles) || cfg.titles || []).filter(Boolean);
  if (!titles.length) return [];
  const items = [];
  for (let i = 0; i < titles.length; i += 20) {
    const batch = titles.slice(i, i + 20);
    const url = 'https://zh.moegirl.org.cn/api.php?action=query&prop=pageimages|extracts&exintro=1&explaintext=1&exchars=160&piprop=thumbnail&pithumbsize=300&format=json&titles=' + encodeURIComponent(batch.join('|'));
    const json = await fetchJsonCached(hexo, url, 10000, 24 * 3600 * 1000, { 'Accept-Language': 'zh-CN,zh;q=0.9' });
    const pages = json && json.query && json.query.pages ? json.query.pages : {};
    for (const k of Object.keys(pages)) {
      const p = pages[k];
      if (!p || p.missing !== undefined) continue;
      items.push({
        title: p.title || '',
        cover: (p.thumbnail && p.thumbnail.source) || '',
        desc: (p.extract || '').trim(),
        url: 'https://zh.moegirl.org.cn/' + encodeURIComponent((p.title || '').replace(/ /g, '_')),
        type: '萌娘百科',
        group: '萌娘百科',
        source: 'moegirl'
      });
    }
  }
  return items;
}

hexo.extend.filter.register('before_generate', async function () {
  const pages = this.locals.get('pages').toArray ? this.locals.get('pages').toArray() : [];
  for (const page of pages) {
    const t = page.layout || page.type || '';
    if (['bangumi','anime','movies','movie','book','books'].indexOf(t) === -1) continue;
    if (page.items && page.items.length) continue; // explicit items win
    const cfg = Object.assign({}, page.bangumi || {});
    // allow top-level shortcuts on page
    if (page.source && !cfg.source) cfg.source = page.source;
    if (page.bilibili && !cfg.bilibili) cfg.bilibili = page.bilibili;
    if (page.moegirl && !cfg.moegirl) cfg.moegirl = page.moegirl;
    if (page.yuc && !cfg.yuc) cfg.yuc = page.yuc;
    if (page.season && !cfg.season) cfg.season = page.season;
    // Only fetch explicitly selected sources.
    let sources = [];
    if (cfg.source) sources = Array.isArray(cfg.source) ? cfg.source : [cfg.source];
    else {
      if (cfg.bilibili) sources.push('bilibili');
      if (cfg.moegirl) sources.push('moegirl');
      if (cfg.yuc || cfg.season || cfg.yuc_url) sources.push('yuc');
    }
    sources = sources.filter(Boolean);
    if (!sources.length) continue;
    let items = [];
    for (const src of sources) {
      try {
        if (src === 'bilibili') items = items.concat(await fetchBilibili(this, cfg));
        if (src === 'moegirl') items = items.concat(await fetchMoegirl(this, cfg));
        if (src === 'yuc' || src === 'yucwiki') items = items.concat(await fetchYuc(this, cfg));
      } catch (e) {
        this.log && this.log.warn && this.log.warn('[bangumi] fetch failed: ' + src + ' ' + e.message);
      }
    }
    if (items.length) page.items = items;
  }
});
