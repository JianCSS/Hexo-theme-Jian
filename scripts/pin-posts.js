/**
 * Pin/sticky posts support.
 * Supports front-matter: top: true/number or sticky: true/number
 */
'use strict';

hexo.extend.filter.register('before_generate', function () {
  const posts = this.locals.get('posts');
  if (!posts || !posts.sort) return;
  // Hexo locals posts are already sorted by date desc by generator in many cases,
  // but we ensure sticky/top posts come first.
  posts.data.sort((a, b) => {
    const pa = Number((a && (a.sticky ?? a.top)) || 0);
    const pb = Number((b && (b.sticky ?? b.top)) || 0);
    if (pa !== pb) return pb - pa;
    return (b.date ? b.date.valueOf() : 0) - (a.date ? a.date.valueOf() : 0);
  });
});
