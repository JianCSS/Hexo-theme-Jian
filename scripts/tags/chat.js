/**
 * chat tag (interactive / branching)
 * {% chat %}
 * [
 *  {"id":"start","name":"Guide","bot":"Hello","choices":[{"text":"A","next":"a"}]},
 *  {"id":"a","name":"Guide","bot":"You chose A"}
 * ]
 * {% endchat %}
 *
 * also supports simple format:
 * left|Alice|Hi
 * right|Bob|Hello
 */
hexo.extend.tag.register('chat', function(args, content) {
  var raw = (content || '').trim();
  // JSON interactive mode
  if (raw.startsWith('[') || raw.startsWith('{')) {
    var id = 'chat-' + Math.random().toString(36).slice(2,9);
    var json = raw.replace(/</g,'\\u003c');
    var start = args[0] || 'start';
    return '<div class="chat-interactive" id="'+id+'" data-chat-start="'+start+'" style="margin:16px 0;border:var(--border);border-radius:5px;background:var(--background);box-shadow:var(--box-shadow);overflow:hidden;">'
      + '<div data-chat-log style="padding:14px;max-height:360px;overflow:auto;min-height:80px;"></div>'
      + '<div data-chat-choices style="padding:10px 14px;border-top:var(--border);background:var(--bg-secondary);"></div>'
      + '<script type="application/json" data-chat-data>'+json+'</script>'
      + '</div>';
  }
  // simple static mode
  var lines = raw.split(/\r?\n/).map(function(l){ return l.trim(); }).filter(Boolean);
  var html = '<div class="chat-box" style="margin:16px 0;padding:14px;border:var(--border);border-radius:5px;background:var(--background);box-shadow:var(--box-shadow);">';
  lines.forEach(function(line){
    var parts = line.split('|');
    var side = (parts[0] || 'left').trim();
    var name = (parts[1] || '').trim();
    var msg = parts.slice(2).join('|').trim();
    var isRight = side === 'right';
    html += '<div style="display:flex;flex-direction:column;align-items:' + (isRight ? 'flex-end' : 'flex-start') + ';margin:10px 0;">'
      + (name ? '<div style="font-size:12px;color:var(--gray);margin:0 4px 4px;">' + name + '</div>' : '')
      + '<div style="max-width:80%;padding:10px 12px;border-radius:5px;background:' + (isRight ? 'var(--theme-color)' : 'var(--bg-secondary)') + ';color:' + (isRight ? '#fff' : 'var(--text)') + ';line-height:1.7;">' + msg + '</div>'
      + '</div>';
  });
  html += '</div>';
  return html;
}, {ends: true});
