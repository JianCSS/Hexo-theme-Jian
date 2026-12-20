'use strict';
function load() {
  const path = require('path');
  const tries = [
    () => require('hexo-optimizer-resource/accelerator'),
    () => require(path.resolve(__dirname, '../../../../hexo-optimizer-resource/accelerator')),
    () => require(path.resolve(__dirname, '../../../hexo-optimizer-resource/accelerator')),
    () => require(path.resolve(__dirname, '../../hexo-optimizer-resource/accelerator')),
  ];
  for (const t of tries) { try { return t(); } catch (e) {} }
  return null;
}
const mod = load();
if (mod && typeof mod.register === 'function' && typeof hexo !== 'undefined') mod.register(hexo);
module.exports = mod || {};
