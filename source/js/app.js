(function () {
  var root = window.Jian && typeof window.Jian === 'object' ? window.Jian : {};
  window.Jian = root;

  root.debug = !!root.debug;
  root.var = root.var || {};

  root.console = root.console || {
    success: function (m) { if (root.debug) console.log('%c' + m, 'border-left:5px solid green;padding:3px;'); },
    warning: function (m) { if (root.debug) console.log('%c' + m, 'border-left:5px solid #f59e0b;padding:3px;'); },
    info: function (m) { if (root.debug) console.log('%c' + m, 'border-left:5px solid dodgerblue;padding:3px;'); },
    error: function (m) { if (root.debug) console.log('%c' + m, 'border-left:5px solid red;padding:3px;'); },
    debug: function (m) { if (root.debug) console.log('%c' + m, 'border-left:5px solid gray;padding:3px;'); },
    logo: function () { if (root.debug) console.log('%cJian', 'color:white;background:#3b82f6;padding:4px 8px;border-radius:4px;'); }
  };

  // Simple onload queue
  root.onload = root.onload || (function () {
    var list = [];
    var state = false;
    function run() {
      if (state) return;
      state = true;
      list.forEach(function (item) {
        try { item.fn.apply(null, item.args); } catch (e) { console.error(e); }
      });
      list = [];
      document.dispatchEvent(new CustomEvent('Jian:onload'));
    }
    return {
      list: list,
      get state() { return state; },
      add: function (fn) {
        var args = Array.prototype.slice.call(arguments, 1);
        if (state) { try { fn.apply(null, args); } catch (e) { console.error(e); } }
        else { list.push({ fn: fn, args: args }); }
      },
      run: run
    };
  })();

  // Resource loader (load immediately, non-blocking, no onload queue dependency)
  root.load = root.load || {
    _seen: {},
    js: function (uri, fn) {
      if (!uri) return;
      if (this._seen[uri]) { if (fn) fn(); return; }
      this._seen[uri] = 1;
      var s = document.createElement('script');
      s.type = 'text/javascript';
      s.src = uri;
      s.defer = true;
      s.onload = function () { if (fn) fn(); document.dispatchEvent(new CustomEvent('Jian:onload_js', { detail: { url: uri } })); };
      s.onerror = function () { console.error('[Jian] load failed:', uri); };
      (document.head || document.documentElement).appendChild(s);
    },
    css: function (uri, fn) {
      if (!uri) return;
      if (this._seen[uri]) { if (fn) fn(); return; }
      this._seen[uri] = 1;
      var l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = uri;
      l.onload = function () { if (fn) fn(); document.dispatchEvent(new CustomEvent('Jian:onload_css', { detail: { url: uri } })); };
      l.onerror = function () { console.error('[Jian] load failed:', uri); };
      (document.head || document.documentElement).appendChild(l);
    }
  };

  // Dark mode (compatible with JianCSS Theme)
  root.dark = root.dark || {
    set: function (n) {
      var on = !!n;
      root.var.dark = on;
      localStorage.setItem('dark', on ? 'true' : 'false');
      document.body.classList.toggle('dark', on);
      document.dispatchEvent(new CustomEvent('Jian:dark_set', { detail: on }));
    },
    change: function () {
      if (root.Theme && typeof root.Theme.toggle === 'function') {
        root.Theme.toggle();
        root.var.dark = document.body.classList.contains('dark');
        localStorage.setItem('dark', root.var.dark ? 'true' : 'false');
        return;
      }
      this.set(!root.var.dark);
    }
  };

  // Message (optional)
  root.msg = root.msg || function (obj) {
    var box = document.getElementById('msg');
    if (!box) return;
    var id = 'msg-' + Date.now() + '-' + Math.random().toString(16).slice(2);
    var el = document.createElement('div');
    el.className = 'card w-full ' + (obj.color ? 'color-' + obj.color + '-full' : '');
    el.id = id;
    el.style.marginBottom = '8px';
    el.innerHTML = '<div class="card-body"><div style="font-weight:700;">' + (obj.title || '') + '</div><div>' + (obj.msg || obj.text || '') + '</div></div>';
    if (typeof obj.click === 'function') el.addEventListener('click', obj.click);
    box.prepend(el);
    setTimeout(function () { if (el && el.parentNode) el.parentNode.removeChild(el); }, obj.timeout || 3000);
  };

  // Lazyload plugin
  root.plugins = root.plugins || {};
  root.plugins.lazyload = root.plugins.lazyload || function () {
    var viewHeight = document.documentElement.clientHeight;
    var eles = document.querySelectorAll('img[lazyload]');
    Array.prototype.forEach.call(eles, function (item) {
      if (item.getAttribute('lazyload') === '') return;
      var rect = item.getBoundingClientRect();
      if (rect.bottom >= 0 && rect.top < viewHeight) {
        var img = new Image();
        var src = item.getAttribute('lazyload');
        img.onload = function () { item.src = src; item.removeAttribute('lazyload'); };
        img.onerror = function () { item.removeAttribute('lazyload'); };
        img.src = src;
      }
    });
  };
  root.plugins.read = root.plugins.read || function () {
    var on = !document.body.classList.contains('read');
    document.body.classList.toggle('read', on);
    document.dispatchEvent(new CustomEvent('Jian:read', { detail: on }));
  };

  function initDark() {
    var saved = localStorage.getItem('dark');
    if (saved === 'true') { root.dark.set(true); }
    else if (saved === 'false') { root.dark.set(false); }
  }

  function initBangumiFilter() {
    var page = document.querySelector('.bangumi-page');
    if (!page || page.__jianBangumiInit) return;
    page.__jianBangumiInit = true;
    var input = page.querySelector('.bangumi-search');
    var btns = page.querySelectorAll('.bangumi-filter-btn');
    var items = page.querySelectorAll('.bangumi-item');
    var groups = page.querySelectorAll('.bangumi-group');
    var empty = page.querySelector('.bangumi-empty');
    var state = { status: '', tag: '', q: '' };
    function apply() {
      var q = (state.q || '').toLowerCase().trim();
      var shown = 0;
      Array.prototype.forEach.call(items, function (el) {
        var ok = true;
        if (state.status && (el.getAttribute('data-status') || '') !== state.status) ok = false;
        if (ok && state.tag) {
          var tags = (el.getAttribute('data-tags') || '').split('|').filter(Boolean);
          if (tags.indexOf(state.tag) === -1) ok = false;
        }
        if (ok && q) {
          var hay = (el.getAttribute('data-search') || '').toLowerCase();
          if (hay.indexOf(q) === -1) ok = false;
        }
        el.style.display = ok ? '' : 'none';
        if (ok) shown++;
      });
      Array.prototype.forEach.call(groups, function (g) {
        var any = g.querySelectorAll('.bangumi-item:not([style*="display: none"])').length;
        g.style.display = any ? '' : 'none';
      });
      if (empty) empty.style.display = shown ? 'none' : '';
      var count = page.querySelector('.bangumi-count');
      if (count) count.textContent = shown + ' / ' + items.length;
    }
    Array.prototype.forEach.call(btns, function (btn) {
      btn.addEventListener('click', function () {
        var type = btn.getAttribute('data-filter');
        var val = btn.getAttribute('data-value') || '';
        state[type] = val;
        Array.prototype.forEach.call(btns, function (b) {
          if (b.getAttribute('data-filter') === type) b.classList.toggle('active', (b.getAttribute('data-value') || '') === val);
        });
        apply();
      });
    });
    if (input) input.addEventListener('input', function () { state.q = input.value || ''; apply(); });
  }
  root.initBangumiFilter = initBangumiFilter;

  document.addEventListener('DOMContentLoaded', function () {
    initDark();
    initBangumiFilter();
    root.onload.run();
    root.console.logo();
  });
  document.addEventListener('pjax:success', function () { initBangumiFilter(); });

  // Keep scroll listener for lazyload if used
  document.addEventListener('scroll', function () {
    if (root.plugins && typeof root.plugins.lazyload === 'function') {
      // cheap throttle
      clearTimeout(root._lazyTimer);
      root._lazyTimer = setTimeout(root.plugins.lazyload, 80);
    }
  });
})();
