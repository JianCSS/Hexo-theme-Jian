'use strict';

function esc(s){ return String(s || '').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
function parseArgs(args){
  var out = { _: [] };
  (args || []).forEach(function(a){
    var m = String(a).match(/^([a-zA-Z0-9_-]+)=(.*)$/);
    if (m) out[m[1]] = m[2];
    else out._.push(a);
  });
  return out;
}
function wrapRatio(inner, ratio){
  ratio = ratio || 56.25;
  return '<div class="video-embed" style="margin:16px 0;position:relative;width:100%;padding-top:'+ratio+'%;border-radius:5px;overflow:hidden;box-shadow:var(--box-shadow);border:var(--border);background:#000;">'
    + '<div style="position:absolute;inset:0;">'+inner+'</div></div>';
}

hexo.extend.tag.register('youtube', function(args){
  var o = parseArgs(args);
  var id = o._[0] || '';
  if (!id) return '';
  var url = 'https://www.youtube.com/embed/' + encodeURIComponent(id) + '?rel=0';
  if (o.autoplay) url += '&autoplay=1';
  if (o.start) url += '&start=' + encodeURIComponent(o.start);
  return wrapRatio('<iframe src="'+esc(url)+'" title="YouTube video" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen style="width:100%;height:100%;border:0;"></iframe>');
});

hexo.extend.tag.register('bilibili', function(args){
  var o = parseArgs(args);
  var id = o._[0] || o.bvid || '';
  var aid = o.aid || '';
  var p = o.p || '1';
  var base = 'https://player.bilibili.com/player.html?';
  var q = [];
  if (id && /^BV/i.test(id)) q.push('bvid=' + encodeURIComponent(id));
  else if (id) q.push('aid=' + encodeURIComponent(id));
  if (aid) q.push('aid=' + encodeURIComponent(aid));
  q.push('p=' + encodeURIComponent(p));
  q.push('autoplay=0');
  return wrapRatio('<iframe src="'+esc(base + q.join('&'))+'" title="Bilibili video" loading="lazy" allowfullscreen scrolling="no" frameborder="0" style="width:100%;height:100%;border:0;"></iframe>');
});

hexo.extend.tag.register('iframe', function(args){
  var o = parseArgs(args);
  var url = o._[0] || o.src || '';
  if (!url) return '';
  var title = o.title || 'Embedded content';
  var ratio = o.ratio ? parseFloat(o.ratio) : 56.25;
  return wrapRatio('<iframe src="'+esc(url)+'" title="'+esc(title)+'" loading="lazy" allowfullscreen style="width:100%;height:100%;border:0;"></iframe>', ratio);
});

hexo.extend.tag.register('video', function(args){
  var o = parseArgs(args);
  var src = o._[0] || o.src || '';
  if (!src) return '';
  var poster = o.poster ? ' poster="'+esc(o.poster)+'"' : '';
  var controls = (o.controls === 'false') ? '' : ' controls';
  var autoplay = o.autoplay ? ' autoplay muted playsinline' : '';
  var loop = o.loop ? ' loop' : '';
  return '<div class="video-player" style="margin:16px 0;border:var(--border);border-radius:5px;overflow:hidden;box-shadow:var(--box-shadow);background:#000;">'
    + '<video src="'+esc(src)+'"'+poster+controls+autoplay+loop+' style="width:100%;display:block;max-height:70vh;"></video></div>';
});
