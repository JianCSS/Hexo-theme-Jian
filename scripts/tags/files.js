/**
 * files tag
 * {% files %}
 * name|url|type
 * report.pdf|/files/report.pdf|pdf
 * demo.zip|/files/demo.zip|zip
 * {% endfiles %}
 */
hexo.extend.tag.register('files', function(args, content) {
  var id = 'files-' + Math.random().toString(36).slice(2,8);
  var lines = (content || '').split(/\r?\n/).map(function(l){return l.trim();}).filter(Boolean);
  var items = lines.map(function(line){
    var p = line.split('|');
    return {name:(p[0]||'').trim(), url:(p[1]||'#').trim(), type:(p[2]||'file').trim()};
  });
  var types = Array.from(new Set(items.map(function(i){return i.type;})));
  var html = '<div id="'+id+'" style="margin:16px 0;border:var(--border);border-radius:5px;background:var(--background);box-shadow:var(--box-shadow);overflow:hidden;">';
  html += '<div style="padding:12px 14px;border-bottom:var(--border);display:flex;gap:8px;flex-wrap:wrap;align-items:center;">';
  html += '<strong style="margin-right:8px;">文件</strong>';
  html += '<button class="btn btn-xs bg-theme" data-filter="all" onclick="(function(btn){var r=btn.closest(\'#'+id+'\');r.querySelectorAll(\'[data-filter]\').forEach(function(x){x.classList.remove(\'bg-theme\')});btn.classList.add(\'bg-theme\');r.querySelectorAll(\'[data-file-type]\').forEach(function(it){it.style.display=\'flex\';});})(this)">全部</button>';
  types.forEach(function(t){
    html += '<button class="btn btn-xs" data-filter="'+t+'" onclick="(function(btn){var t=btn.getAttribute(\'data-filter\');var r=btn.closest(\'#'+id+'\');r.querySelectorAll(\'[data-filter]\').forEach(function(x){x.classList.remove(\'bg-theme\')});btn.classList.add(\'bg-theme\');r.querySelectorAll(\'[data-file-type]\').forEach(function(it){it.style.display=(it.getAttribute(\'data-file-type\')===t)?\'flex\':\'none\';});})(this)">'+t+'</button>';
  });
  html += '</div><div>';
  items.forEach(function(it){
    html += '<a data-file-type="'+it.type+'" href="'+it.url+'" style="display:flex;justify-content:space-between;gap:12px;padding:10px 14px;border-bottom:var(--border);text-decoration:none;color:var(--text);">'
      + '<span>'+it.name+'</span><span style="color:var(--gray);font-size:12px;">'+it.type+'</span></a>';
  });
  html += '</div></div>';
  return html;
}, {ends: true});
