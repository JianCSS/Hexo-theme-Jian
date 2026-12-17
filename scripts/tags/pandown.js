'use strict';

// {% pandown type, url, pwd, fname %}
// Compatible with Volantis pandown tag
hexo.extend.tag.register('pandown', function(args) {
  if (/::/g.test(args)) args = args.join(' ').split('::');
  else args = args.join(' ').split(',');

  if (args.length < 4) return '';
  if ((args[0] || '').trim() === 'yun') {
    return '<p>对不起，pandown-tags不支持自定义</p><p>Sorry, pandown-tags does not support customization</p>';
  }

  const type = (args[0] || '').trim();
  const url = (args[1] || '').trim();
  const pwd = (args[2] || '').trim();
  const fname = (args[3] || '').trim();

  return ''
    + '<div class="tag pandown-tags">'
    + '<script type="text/javascript">window.__jianPandownLoading=window.__jianPandownLoading||null;'
    + 'function __jianRunPandown(){try{if(typeof pandown==="function") pandown();}catch(e){}}'
    + 'if(window.__jianPandownLoaded){__jianRunPandown();}'
    + 'else if(window.__jianPandownLoading){window.__jianPandownLoading.push(__jianRunPandown);}'
    + 'else{window.__jianPandownLoading=[__jianRunPandown];var s=document.createElement("script");s.src="https://unpkg.com/pandown@latest";s.onload=function(){window.__jianPandownLoaded=true;var q=window.__jianPandownLoading||[];window.__jianPandownLoading=null;q.forEach(function(fn){fn();});};document.head.appendChild(s);}'
    + '</script>'
    + '<pandown type="' + type.replace(/"/g,'&quot;') + '" url="' + url.replace(/"/g,'&quot;') + '" pwd="' + pwd.replace(/"/g,'&quot;') + '" fname="' + fname.replace(/"/g,'&quot;') + '"></pandown>'
    + '</div>';
});
