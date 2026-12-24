/* BimboRich API client. All data (users, balances, settings) lives on the server (Render + Supabase). */
(function (g) {
  'use strict';
  var qs = new URLSearchParams(location.search), base = '';
  var fromUrl = qs.get('api');
  if (fromUrl && /^(https:\/\/|http:\/\/(localhost|127\.0\.0\.1)[:\/])\S+$/.test(fromUrl)) { base = fromUrl.replace(/\/$/, ''); try { localStorage.setItem('bimbo_api', base); } catch (e) {} }
  if (!base) { try { base = localStorage.getItem('bimbo_api') || ''; } catch (e) {} }
  if (!base) base = String(g.BIMBO_API || '').replace(/\/$/, '');
  var tg = g.Telegram && g.Telegram.WebApp;

  function call(action, body, opt) {
    if (!base) return Promise.resolve({ ok: false, err: 'noserver' });
    if (!tg || !tg.initData) return Promise.resolve({ ok: false, err: 'auth' });
    var ctl = new AbortController(), tm = setTimeout(function () { ctl.abort(); }, (opt && opt.timeout) || 30000);
    return fetch(base + '/api/' + action, { method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json', 'x-init': tg.initData }, body: JSON.stringify(body || {}) })
      .then(function (r) { clearTimeout(tm); return r.json().catch(function () { return { ok: false, err: 'server' }; }); })
      .catch(function () { clearTimeout(tm); return { ok: false, err: 'net' }; });
  }
  g.API = { call: call, base: function () { return base; } };
})(window);

