/**
 * filetree tag
 * {% filetree %}
 * src/
 *   index.js::console.log('hi')
 *   style.css::body{color:red}
 * README.md::# Hello
 * {% endfiletree %}
 */
function esc(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
hexo.extend.tag.register('filetree', function(args, content) {
  var id = 'ft-' + Math.random().toString(36).slice(2,9);
  var lines = (content || '').replace(/\t/g,'  ').split(/\r?\n/).filter(function(l){ return l.trim().length; });
  var items = lines.map(function(line){
    var m = line.match(/^(\s*)(.*)$/);
    var indent = Math.floor(((m[1] || '').length) / 2);
    var rest = (m[2] || '').trim();
    var parts = rest.split('::');
    var name = parts[0].trim();
    var fileContent = parts.slice(1).join('::');
    var isDir = /\/$/.test(name);
    return {indent:indent, name:name.replace(/\/$/, ''), isDir:isDir, content:fileContent};
  });
  var json = JSON.stringify(items).replace(/</g,'\\u003c');
  return '<div class="filetree-box" id="'+id+'" style="margin:16px 0;border:var(--border);border-radius:5px;overflow:hidden;box-shadow:var(--box-shadow);background:var(--background);">'
    + '<div style="display:grid;grid-template-columns:minmax(180px,280px) 1fr;min-height:180px;">'
    + '<div data-ft-tree style="padding:10px 0;border-right:var(--border);background:var(--bg-secondary);overflow:auto;"></div>'
    + '<div style="min-width:0;">'
    + '<div data-ft-name style="padding:10px 12px;border-bottom:var(--border);font-size:12px;color:var(--gray);">选择文件查看内容</div>'
    + '<pre data-ft-preview style="margin:0;padding:14px;overflow:auto;min-height:140px;background:transparent;border:none;box-shadow:none;border-radius:0;"><code style="background:transparent;padding:0;"></code></pre>'
    + '</div></div>'
    + '<script type="application/json" data-ft-data>'+json+'</script>'
    + '</div>';
}, {ends: true});
