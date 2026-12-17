/**
 * media tag
 * {% media title cover rating description %}
 * {% media "电影名" "https://img..." "8.5" "一句话介绍" %}
 */
hexo.extend.tag.register('media', function(args) {
  var title = args[0] || '';
  var cover = args[1] || '';
  var rating = args[2] || '';
  var desc = args.slice(3).join(' ') || '';
  return '<div style="display:flex;gap:14px;margin:16px 0;padding:14px 0;border-top:var(--border);border-bottom:var(--border);align-items:flex-start;">'
    + (cover ? '<img src="'+cover+'" alt="'+title+'" style="width:96px;height:136px;object-fit:cover;border-radius:5px;flex:0 0 auto;margin:0;" loading="lazy">' : '')
    + '<div style="min-width:0;">'
    + '<div style="font-weight:700;font-size:1.05rem;color:var(--text);">'+title+'</div>'
    + (rating ? '<div style="margin-top:6px;color:var(--theme-color);font-size:0.9rem;">评分：'+rating+'</div>' : '')
    + (desc ? '<div style="margin-top:8px;color:var(--gray);line-height:1.75;">'+desc+'</div>' : '')
    + '</div></div>';
});
