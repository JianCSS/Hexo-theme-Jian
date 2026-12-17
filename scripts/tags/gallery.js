/**
 * gallery tag
 * {% gallery %}
 * ![alt](url)
 * ![alt](url)
 * {% endgallery %}
 */
hexo.extend.tag.register('gallery', function(args, content) {
  var inner = hexo.render.renderSync({ text: content, engine: 'markdown' });
  // wrap images in a simple grid
  return '<div class="gallery-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin:16px 0;">' + inner + '</div>';
}, {ends: true});
