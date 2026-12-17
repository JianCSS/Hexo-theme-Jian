'use strict';

// {% link title, url %}
// {% link title, url, img %}
// {% link title::url::img %}
hexo.extend.tag.register('link', function(args) {
  let parts;
  const joined = args.join(' ');
  if (/::/.test(joined)) parts = joined.split('::');
  else parts = joined.split(',');
  parts = (parts || []).map(s => (s || '').trim()).filter(Boolean);
  if (parts.length < 2) return '';
  const text = parts[0];
  const url = parts[1];
  const img = parts[2] || ((hexo.theme && hexo.theme.config && hexo.theme.config.tag_plugins && hexo.theme.config.tag_plugins.link && hexo.theme.config.tag_plugins.link.placeholder) || '');
  return '<div class="tag-link">'
    + '<a class="link-card link-card-flex" href="' + url + '" target="_blank" rel="noopener">'
    + (img ? '<img class="link-card-icon" src="' + img + '" alt="">' : '')
    + '<div class="link-card-body">'
    + '<div class="link-card-title">' + text + '</div>'
    + '<div class="link-card-url">' + url + '</div>'
    + '</div></a></div>';
});

hexo.extend.tag.register('linkgroup', function(args, content) {
  return '<div class="link-group" style="display:grid;gap:12px;">' + content + '</div>';
}, {ends: true});
