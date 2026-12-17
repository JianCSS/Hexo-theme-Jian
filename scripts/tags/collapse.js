/**
 * collapse tag
 * {% collapse Title %}
 * content
 * {% endcollapse %}
 */
hexo.extend.tag.register('collapse', function(args, content) {
  var title = args.join(' ') || 'Details';
  var inner = hexo.render.renderSync({ text: content, engine: 'markdown' });
  return '<details class="collapse" style="margin:12px 0;"><summary style="cursor:pointer;font-weight:600;">' + title + '</summary><div style="margin-top:10px;">' + inner + '</div></details>';
}, {ends: true});
