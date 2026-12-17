/**
 * linkcard tag
 * {% linkcard title url description %}
 */
hexo.extend.tag.register('linkcard', function(args) {
  var title = args[0] || 'Link';
  var url = args[1] || '#';
  var desc = args.slice(2).join(' ') || url;
  return '<a href="' + url + '" target="_blank" rel="noopener" style="display:block;padding:14px 0;border-bottom:1px solid var(--border-color,#e5e7eb);text-decoration:none;color:inherit;">'
    + '<div style="font-weight:700;color:var(--text);">' + title + '</div>'
    + '<div style="color:var(--gray);font-size:0.875rem;margin-top:4px;">' + desc + '</div>'
    + '</a>';
});
