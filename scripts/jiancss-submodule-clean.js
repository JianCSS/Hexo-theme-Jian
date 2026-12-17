/**
 * JianCSS submodule cleanup
 * - source/css/jian is tracked as a git submodule (https://github.com/JianCSS/JianCSS)
 * - remove extra upstream files from Hexo routes so only theme-needed assets are published
 */
'use strict';

hexo.extend.filter.register('after_generate', function () {
  var route = this.route;
  var keepExt = {
    '.css': true,
    '.map': true,
    '.woff': true,
    '.woff2': true,
    '.ttf': true,
    '.otf': true,
    '.eot': true
  };

  route.list().forEach(function (path) {
    if (!path || path.indexOf('css/jian/') !== 0) return;
    var lower = path.toLowerCase();
    var dot = lower.lastIndexOf('.');
    var ext = dot >= 0 ? lower.slice(dot) : '';
    if (keepExt[ext]) return;
    route.remove(path);
  });
});
