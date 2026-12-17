/**
 * terminal replay tag
 * {% terminal "标题" %}
 * @0 $ npm install
 * @800 added 10 packages
 * @1200 $ npm run build
 * @2000 done
 * {% endterminal %}
 */
hexo.extend.tag.register('terminal', function(args, content) {
  var title = args.join(' ') || 'terminal';
  var lines = (content || '').replace(/^\n/,'').replace(/\n$/,'').split(/\r?\n/);
  var steps = lines.map(function(line){
    var m = line.match(/^@(\d+)\s?(.*)$/);
    var t = m ? parseInt(m[1], 10) : null;
    var text = m ? m[2] : line;
    return {t:t, text:text};
  });
  var hasTs = steps.some(function(s){ return s.t !== null; });
  if (!hasTs) steps = steps.map(function(s,i){ return {t:i*500, text:s.text}; });
  else { var last=0; steps = steps.map(function(s){ if(s.t===null) s.t=last; last=s.t; return s; }); }
  var id = 'term-' + Math.random().toString(36).slice(2,9);
  var data = JSON.stringify(steps).replace(/</g,'\\u003c');
  var total = steps.length ? (steps[steps.length-1].t || 0) : 0;
  return '<div class="terminal-block" id="'+id+'" data-total="'+total+'" style="margin:16px 0;border:var(--border);border-radius:5px;overflow:hidden;box-shadow:var(--box-shadow);background:#1e1e1e;">'
    + '<div style="display:flex;align-items:center;gap:8px;padding:10px 12px;background:#2d2d2d;border-bottom:1px solid #3a3a3a;">'
    + '<span style="width:10px;height:10px;border-radius:50%;background:#ff5f56;display:inline-block;"></span>'
    + '<span style="width:10px;height:10px;border-radius:50%;background:#ffbd2e;display:inline-block;"></span>'
    + '<span style="width:10px;height:10px;border-radius:50%;background:#27c93f;display:inline-block;"></span>'
    + '<span style="margin-left:8px;color:#bbb;font-size:12px;flex:1;">'+title+'</span>'
    + '<span data-term-time style="color:#888;font-size:12px;min-width:48px;text-align:right;">0%</span>'
    + '<button class="btn btn-xs" data-term-play="'+id+'" style="background:#444;color:#fff;border:none;">播放</button>'
    + '<button class="btn btn-xs" data-term-reset="'+id+'" style="background:#444;color:#fff;border:none;">重置</button>'
    + '</div>'
    + '<div data-term-track style="height:8px;background:#3a3a3a;cursor:pointer;position:relative;"><div data-term-progress style="height:100%;width:0%;background:var(--theme-color);transition:width .08s linear;"></div><div data-term-handle style="position:absolute;top:50%;left:0%;width:12px;height:12px;border-radius:50%;background:#fff;border:2px solid var(--theme-color);transform:translate(-50%,-50%);pointer-events:none;"></div></div>'
    + '<div data-term-screen style="padding:14px 16px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:0.9rem;line-height:1.7;overflow:auto;min-height:140px;max-height:360px;white-space:pre-wrap;"></div>'
    + '<script type="application/json" data-term-data>'+data+'</script>'
    + '</div>';
}, {ends: true});
