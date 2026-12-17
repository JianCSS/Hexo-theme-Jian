/**
 * btn tag
 * {% btn url text icon %}
 */
hexo.extend.tag.register('btn', function(args) {
  var url = args[0] || '#';
  var text = args[1] || 'Button';
  var icon = args[2] || '';
  return '<a class="btn bg-theme" href="'+url+'" style="text-decoration:none;display:inline-flex;align-items:center;gap:8px;margin:4px 8px 4px 0;">'
    + (icon ? '<i class="'+icon+'"></i>' : '') + '<span>'+text+'</span></a>';
});
