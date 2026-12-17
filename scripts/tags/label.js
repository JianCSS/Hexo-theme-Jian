/**
 * label tag
 * {% label text color %}
 */
hexo.extend.tag.register('label', function(args) {
  var text = args[0] || '';
  var color = args[1] || 'blue';
  return '<span class="badge bg-'+color+'" style="margin:0 4px;">'+text+'</span>';
});
