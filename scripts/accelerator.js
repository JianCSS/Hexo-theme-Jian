'use strict';
function load() {
  try {
    const pkg = require('hexo-optimizer-resource');
    return (pkg && (pkg.accelerator || pkg)) || require('hexo-optimizer-resource/accelerator');
  } catch (e) {}
  try { return require('hexo-optimizer-resource/accelerator'); } catch (e) {}
  return null;
}
const mod = load();
if (mod && typeof mod.register === 'function' && typeof hexo !== 'undefined') mod.register(hexo);
module.exports = mod || {};
