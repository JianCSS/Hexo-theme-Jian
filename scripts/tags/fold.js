/**
 * fold tag (alias of collapse)
 * {% fold Title %}
 * content
 * {% endfold %}
 */
hexo.extend.tag.register('fold', function(args, content) {
  var title = args.join(' ') || 'Details';
  var inner = hexo.render.renderSync({ text: content, engine: 'markdown' });
  return '<details style="margin:12px 0;padding:10px 0;border-bottom:1px dashed var(--border-color,#e5e7eb);"><summary style="cursor:pointer;font-weight:600;color:var(--text);">' + title + '</summary><div style="margin-top:10px;line-height:1.8;">' + inner + '</div></details>';
}, {ends: true});
