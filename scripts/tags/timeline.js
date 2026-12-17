/**
 * timeline tag
 * {% timeline %}
 * - 2026-01: Did something
 * - 2026-02: Did another thing
 * {% endtimeline %}
 */
hexo.extend.tag.register('timeline', function(args, content) {
  var inner = hexo.render.renderSync({ text: content, engine: 'markdown' });
  return '<div class="timeline" style="margin:16px 0;padding-left:18px;border-left:2px solid var(--theme-color);">' + inner + '</div>';
}, {ends: true});
