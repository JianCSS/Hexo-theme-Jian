/**
 * note tag (inline, compatible with old Jian syntax)
 * {% note info::content %}
 * {% note info Title text %}
 */
hexo.extend.tag.register('note', function(args) {
  const joined = args.join(' ');
  let type = 'info';
  let body = '';
  let title = '';
  if (joined.includes('::')) {
    const parts = joined.split('::');
    type = (parts[0] || 'info').trim();
    body = parts.slice(1).join('::').trim();
  } else {
    type = (args[0] || 'info').trim();
    body = args.slice(1).join(' ');
  }
  const colors = {info:'#3b82f6', success:'#31c48d', warning:'#ffbf00', danger:'#f05252', tip:'#39C5BB', error:'#f05252'};
  const color = colors[type] || 'var(--theme-color)';
  const inner = hexo.render.renderSync({ text: body, engine: 'markdown' });
  return '<div class="note-block note-' + type + '" style="margin:16px 0;padding:14px 16px 14px 18px;border:var(--border);border-radius:5px;background:var(--bg-secondary);position:relative;overflow:hidden;">'
    + '<span style="position:absolute;left:0;top:0;bottom:0;width:4px;background:' + color + ';border-radius:5px 0 0 5px;"></span>'
    + (title ? '<div style="font-weight:700;margin-bottom:6px;color:var(--text);">' + title + '</div>' : '')
    + '<div style="line-height:1.8;">' + inner + '</div></div>';
});
