'use strict';

function stripNonText(str) {
  return String(str || '')
    .replace(/<pre[\s\S]*?<\/pre>/gi, ' ')
    .replace(/<code[\s\S]*?<\/code>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<img[^>]*>/gi, ' ')
    .replace(/<(iframe|video|audio|canvas|object|embed)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getSegmenter(hexo) {
  const cfg = (((hexo.theme && hexo.theme.config) || {}).search || {});
  if (!cfg.presegment) return null;
  const names = ['nodejieba', '@node-rs/jieba', 'jieba-wasm'];
  for (const name of names) {
    try {
      const mod = require(name);
      // @node-rs/jieba v2 exports Jieba class
      if (mod && typeof mod.Jieba === 'function') {
        const inst = new mod.Jieba();
        if (typeof inst.cutForSearch === 'function') return (text) => inst.cutForSearch(String(text || ''), true);
        if (typeof inst.cut === 'function') return (text) => inst.cut(String(text || ''), true);
      }
      if (mod && typeof mod.cutForSearch === 'function') return (text) => mod.cutForSearch(String(text || ''));
      if (mod && typeof mod.cut === 'function') return (text) => mod.cut(String(text || ''), true);
      if (mod && mod.default && typeof mod.default.cutForSearch === 'function') return (text) => mod.default.cutForSearch(String(text || ''));
      if (mod && mod.default && typeof mod.default.cut === 'function') return (text) => mod.default.cut(String(text || ''), true);
      if (mod && mod.default && typeof mod.default.Jieba === 'function') {
        const inst = new mod.default.Jieba();
        if (typeof inst.cutForSearch === 'function') return (text) => inst.cutForSearch(String(text || ''), true);
      }
    } catch (e) {}
  }
  hexo.log && hexo.log.warn && hexo.log.warn('[Jian search] presegment enabled but no jieba segmenter found (install nodejieba / @node-rs/jieba). Falling back to static search.');
  return null;
}

const STOPWORDS = new Set([
  // zh
  '的','了','和','是','就','都','而','及','与','着','或','一个','没有','我们','你们','他们','她们','它们','这个','那个','这些','那些','在','有','也','被','让','给','到','把','从','对','为','以','上','下','中','再','更','很','但','却','并','如果','因为','所以','而且','但是','或者','以及','不是','就是','还是','还有','什么','怎么','如何','为什么','吗','呢','啊','呀','吧','么','之','其','我','你','他','她','它',
  // en
  'a','an','the','is','are','was','were','be','been','being','to','of','and','or','in','on','at','for','by','with','as','it','its','this','that','these','those','from','into','about','but','not','no','so','if','then','than','too','very','can','will','just'
]);

function isStopword(t){ return STOPWORDS.has(String(t||'').toLowerCase()); }

function tokenize(text, segmenter) {
  text = String(text || '').toLowerCase();
  const out = [];
  const raw = [];
  if (segmenter) {
    try {
      const parts = segmenter(text) || [];
      for (const p of parts) {
        const t = String(p || '').trim().toLowerCase();
        if (!t || /^\s+$/.test(t)) continue;
        if (/^[\p{P}\p{S}]+$/u.test(t)) continue;
        raw.push(t);
        if (isStopword(t)) continue;
        // keep segmented word
        out.push(t);
        // also keep latin tokens inside mixed token
        const latin = t.match(/[a-z0-9]+/g) || [];
        for (const w of latin) { if (w !== t && w.length > 1 && !isStopword(w)) out.push(w); }
        // CJK bigram supplement for recall (no unigrams)
        if (/^[\u4e00-\u9fff\u3400-\u4dbf]+$/.test(t) && t.length > 2) {
          for (let i=0;i<t.length-1;i++) out.push(t.slice(i,i+2));
        }
      }
      return out.length ? out : raw;
    } catch (e) {}
  }
  // fallback (no segmenter): latin words + CJK bigrams only (no unigrams)
  const latin = text.match(/[a-z0-9]+/g) || [];
  for (const w of latin) { if (w.length > 1) { raw.push(w); if (!isStopword(w)) out.push(w); } }
  const cjkRuns = text.match(/[\u4e00-\u9fff\u3400-\u4dbf]+/g) || [];
  for (const run of cjkRuns) {
    if (run.length === 1) { raw.push(run); if (!isStopword(run)) out.push(run); continue; }
    for (let i = 0; i < run.length - 1; i++) { const bg=run.slice(i,i+2); raw.push(bg); out.push(bg); }
  }
  return out.length ? out : raw;
}

hexo.extend.generator.register('jian_search', function (locals) {
  const cfg = ((this.theme && this.theme.config && this.theme.config.search) || {});
  if (!cfg.enable) return [];
  const field = cfg.field || 'post';
  const indexMode = cfg.index_mode || 'text'; // text | full
  const posts = field === 'all' ? locals.posts.toArray().concat((locals.pages || []).toArray()) : locals.posts.toArray();
  const segmenter = getSegmenter(this);

  const docs = posts.map(p => {
    const rawContent = indexMode === 'full' ? String(p.content || '') : stripNonText(p.content);
    return {
      title: String(p.title || ''),
      path: this.config.root.replace(/\/$/, '') + '/' + (p.path || '').replace(/^\//, ''),
      content: cfg.content === false ? '' : rawContent.slice(0, 8000),
      tags: (p.tags || []).map ? p.tags.map(t => t.name) : [],
      categories: (p.categories || []).map ? p.categories.map(c => c.name) : [],
      date: p.date ? p.date.format('YYYY-MM-DD') : ''
    };
  });

  // Precomputed inverted index (default)
  const inverted = Object.create(null); // term -> [[docId, tf]]
  const docLens = [];
  let totalLen = 0;
  docs.forEach((doc, docId) => {
    const text = [doc.title, (doc.tags||[]).join(' '), (doc.categories||[]).join(' '), doc.content].join(' ');
    const tokens = tokenize(text, segmenter);
    docLens[docId] = tokens.length;
    totalLen += tokens.length;
    const tf = Object.create(null);
    for (const t of tokens) { if (!t) continue; tf[t] = (tf[t] || 0) + 1; }
    for (const term of Object.keys(tf)) {
      if (!inverted[term]) inverted[term] = [];
      inverted[term].push([docId, tf[term]]);
    }
  });

  const meta = {
    version: 2,
    avgdl: docs.length ? totalLen / docs.length : 0,
    docCount: docs.length,
    presegment: !!segmenter,
    index_mode: indexMode,
    engine: segmenter ? 'bm25' : 'static'
  };

  return [
    { path: 'search.json', data: JSON.stringify(docs) },
    { path: 'search-index.json', data: JSON.stringify({ meta, docLens, inverted, docs: docs.map(d => ({title:d.title,path:d.path,date:d.date,tags:d.tags,categories:d.categories,content:d.content.slice(0,240)})) }) }
  ];
});
