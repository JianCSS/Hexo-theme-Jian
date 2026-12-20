'use strict';
function load() {
  const path = require('path');
  const tries = [
    () => require('hexo-optimizer-resource/optimizer'),
    () => require(path.resolve(__dirname, '../../../../hexo-optimizer-resource/optimizer')),
    () => require(path.resolve(__dirname, '../../../hexo-optimizer-resource/optimizer')),
    () => require(path.resolve(__dirname, '../../hexo-optimizer-resource/optimizer')),
  ];
  for (const t of tries) { try { return t(); } catch (e) {} }
  return null;
}
const mod = load();
if (mod && typeof mod.register === 'function' && typeof hexo !== 'undefined') mod.register(hexo);
module.exports = mod || {};
