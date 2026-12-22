/* Telegram broadcast composer for the A2Z admin panel. Talks to the bot server on Render (bot/server.js). */
(function () {
'use strict';
var LS = function (k, v) { try { if (v === undefined) return localStorage.getItem(k) || ''; localStorage.setItem(k, v); } catch (e) {} return ''; };
var SS = function (k, v) { try { if (v === undefined) return sessionStorage.getItem(k) || ''; sessionStorage.setItem(k, v); } catch (e) {} return ''; };
var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
var st = {
  url: LS('a2z_bot_url'), key: SS('a2z_bot_key'), testId: LS('a2z_test_id'),
  mode: 'message', text: '', photo: '', source: '', copy: true, pin: false, silent: false, protect: false,
  buttons: [], job: null, busy: false, msg: ''
};
var poll = null;

var css = document.createElement('style');
css.textContent = '.tgb .g2{display:grid;grid-template-columns:1fr 1fr;gap:12px}.tgb .seg2{display:flex;gap:8px;margin-bottom:14px}.tgb .seg2 button{flex:1;padding:10px;border-radius:11px;background:var(--pn2);border:1px solid var(--bd);font-weight:700;color:var(--sub)}.tgb .seg2 button.on{background:linear-gradient(135deg,var(--acc),var(--acc2));color:#fff;border-color:transparent}' +
  '.tgb .chk{display:flex;gap:8px;align-items:center;margin:6px 16px 6px 0;color:var(--sub);font-size:14px}.tgb .chk input{width:auto}.tgb .opts{display:flex;flex-wrap:wrap;margin:10px 0}' +
  '.tgb .bt{display:grid;grid-template-columns:1.2fr 2fr auto auto auto;gap:8px;align-items:center;margin-bottom:8px}.tgb .bt label.chk{margin:0}' +
  '.tgb .prev{background:#0e1621;border:1px solid var(--bd);border-radius:16px;padding:14px;max-width:380px}.tgb .bub{background:#182533;border-radius:14px;overflow:hidden;color:#fff;font-size:14px;line-height:1.4}.tgb .bub img{width:100%;display:block;max-height:240px;object-fit:cover}.tgb .bub .tx{padding:9px 12px;white-space:pre-wrap;word-break:break-word}' +
  '.tgb .kb{display:flex;gap:6px;margin-top:6px}.tgb .kb span{flex:1;text-align:center;background:#2b3a4d;border-radius:9px;padding:7px 4px;font-size:13px;color:#8cc8ff}' +
  '.tgb .bar{height:10px;border-radius:99px;background:var(--bg);overflow:hidden;margin:10px 0}.tgb .bar i{display:block;height:100%;background:linear-gradient(90deg,var(--acc),var(--acc2));transition:width .4s}' +
  '.tgb .note{color:var(--sub);font-size:13px;margin:6px 0 0}.tgb .okm{color:var(--ok)}.tgb .badm{color:var(--bad)}h3.sub{margin:22px 0 4px;font-size:18px}' +
  '@media(max-width:720px){.tgb .g2,.tgb .bt{grid-template-columns:1fr}}';
document.head.appendChild(css);

function fmtHtml(t) {
  var e = esc(t);
  ['b', 'i', 'u', 's', 'code', 'pre'].forEach(function (tag) { e = e.split('&lt;' + tag + '&gt;').join('<' + tag + '>').split('&lt;/' + tag + '&gt;').join('</' + tag + '>'); });
  return e;
}
function previewHtml() {
  var kb = [];
  st.buttons.forEach(function (b) { if (!b.text) return; if (b.sameRow && kb.length) kb[kb.length - 1].push(b); else kb.push([b]); });
  var body = st.mode === 'forward'
    ? '<div class="tx">Channel post <b>' + esc(st.source || '(paste a post link)') + '</b>' + (st.copy ? ' will be copied to every user.' : ' will be forwarded to every user.') + '</div>'
    : (st.photo ? '<img src="' + esc(st.photo) + '" alt="" onerror="this.style.display=\'none\'">' : '') + '<div class="tx">' + (fmtHtml(st.text) || '<span style="opacity:.5">Your message...</span>') + '</div>';
  return '<div class="prev"><div class="bub">' + body + '</div>' +
    kb.map(function (r) { return '<div class="kb">' + r.map(function (b) { return '<span>' + esc(b.text) + '</span>'; }).join('') + '</div>'; }).join('') + '</div>';
}
function jobHtml() {
  var j = st.job; if (!j) return '';
  var pct = j.total ? Math.round((j.sent + j.failed) / j.total * 100) : 0;
  return '<div class="panel"><h3>Delivery</h3><div class="bar"><i style="width:' + (j.status === 'done' ? 100 : pct) + '%"></i></div><p class="note">Status: <b>' + esc(j.status) + '</b> &middot; Sent ' + j.sent + ' / ' + j.total + ' &middot; Failed ' + j.failed + ' (blocked the bot: ' + j.blocked + ')' + (j.lastError ? '<br><span class="badm">' + esc(j.lastError) + '</span>' : '') + '</p></div>';
}
function inner() {
  var f = st.mode === 'forward';
  return '<div class="panel"><h3>Server</h3><div class="g2">' +
    '<label class="f"><span>Bot server URL (Render)</span><input data-tg-in="url" placeholder="https://a2z-bot.onrender.com" value="' + esc(st.url) + '"></label>' +
    '<label class="f"><span>Admin key (ADMIN_KEY on Render, kept only for this session)</span><input data-tg-in="key" type="password" value="' + esc(st.key) + '"></label></div>' +
    '<button class="btn sec sm" style="margin-top:10px" data-tg="stats">Check connection</button> <span class="note" id="tgStats">' + esc(st.msg) + '</span></div>' +
    '<div class="panel"><h3>Telegram message</h3><div class="seg2"><button data-tg="mode" data-v="message" class="' + (f ? '' : 'on') + '">Text / Photo</button><button data-tg="mode" data-v="forward" class="' + (f ? 'on' : '') + '">Channel post</button></div>' +
    (f ? '<label class="f"><span>Channel post link (the bot must be an admin of the channel)</span><input data-tg-in="source" placeholder="https://t.me/yourchannel/123" value="' + esc(st.source) + '"></label>' +
      '<div class="opts"><label class="chk"><input type="checkbox" data-tg-in="copy" ' + (st.copy ? 'checked' : '') + '>Send as a copy (hide "Forwarded from"; inline buttons work)</label></div>'
      : '<label class="f" style="display:block"><span>Photo URL or Telegram file_id (optional)</span><input data-tg-in="photo" placeholder="https://.../banner.jpg" value="' + esc(st.photo) + '"></label>' +
      '<label class="f" style="display:block;margin-top:12px"><span>Text (HTML allowed: &lt;b&gt; &lt;i&gt; &lt;u&gt; &lt;s&gt; &lt;code&gt; &lt;a href=""&gt;). Max 4096, or 1024 with a photo</span><textarea data-tg-in="text" style="min-height:130px">' + esc(st.text) + '</textarea></label>') +
    '<h3 style="margin-top:16px">Inline buttons</h3>' +
    st.buttons.map(function (b, i) {
      return '<div class="bt"><input data-tg-btn="' + i + '" data-k="text" placeholder="Button text" value="' + esc(b.text) + '">' +
        (b.app ? '<input disabled value="Opens the mini app">' : '<input data-tg-btn="' + i + '" data-k="url" placeholder="https://t.me/..." value="' + esc(b.url) + '">') +
        '<label class="chk"><input type="checkbox" data-tg-btn="' + i + '" data-k="app" ' + (b.app ? 'checked' : '') + '>Open app</label>' +
        '<label class="chk"><input type="checkbox" data-tg-btn="' + i + '" data-k="sameRow" ' + (b.sameRow ? 'checked' : '') + '>Same row</label>' +
        '<button class="btn sm bad" data-tg="delBtn" data-v="' + i + '">Remove</button></div>';
    }).join('') + '<button class="btn sec sm" data-tg="addBtn">+ Add button</button>' +
    '<div class="opts"><label class="chk"><input type="checkbox" data-tg-in="pin" ' + (st.pin ? 'checked' : '') + '>Pin in every user chat</label><label class="chk"><input type="checkbox" data-tg-in="silent" ' + (st.silent ? 'checked' : '') + '>Silent (no sound)</label><label class="chk"><input type="checkbox" data-tg-in="protect" ' + (st.protect ? 'checked' : '') + '>Protect from forwarding</label></div></div>' +
    '<div class="panel"><h3>Preview</h3><div id="tgPrev">' + previewHtml() + '</div></div>' +
    '<div class="panel"><h3>Send</h3><div class="g2"><label class="f"><span>Your Telegram ID (for a test message; press Start in the bot first)</span><input data-tg-in="testId" placeholder="123456789" value="' + esc(st.testId) + '"></label></div>' +
    '<div style="display:flex;gap:10px;margin-top:12px;flex-wrap:wrap"><button class="btn sec" data-tg="test"' + (st.busy ? ' disabled' : '') + '>Send test to me</button><button class="btn" data-tg="all"' + (st.busy ? ' disabled' : '') + '>Send to all users</button></div>' +
    '<p class="note">Only people who have pressed Start in the bot can receive messages. Users who block the bot are skipped automatically.</p></div>' + jobHtml();
}
function redraw() { var el = document.getElementById('tgb'); if (el) el.innerHTML = inner(); }
function payload() {
  var p = { mode: st.mode, pin: st.pin, silent: st.silent, protect: st.protect, buttons: st.buttons.filter(function (b) { return b.text && (b.app || b.url); }) };
  if (st.mode === 'forward') { p.source = st.source.trim(); p.copy = st.copy; } else { p.text = st.text; p.photo = st.photo.trim() || undefined; }
  return p;
}
function api(path, method, body) {
  if (!st.url || !st.key) return Promise.reject(new Error('Enter the bot server URL and admin key first'));
  var ctl = new AbortController(), tm = setTimeout(function () { ctl.abort(); }, 90000); // Render free servers need up to a minute to wake up
  return fetch(st.url.replace(/\/$/, '') + path, { method: method, signal: ctl.signal, headers: { 'content-type': 'application/json', 'x-admin-key': st.key }, body: body ? JSON.stringify(body) : undefined })
    .then(function (r) { return r.json(); }).then(function (j) { clearTimeout(tm); if (!j.ok) throw new Error(j.error || 'Request failed'); return j; })
    .catch(function (e) { clearTimeout(tm); throw new Error(e.name === 'AbortError' ? 'Server did not answer (it may be waking up, try again)' : e.message); });
}
function note(t, ok) { var el = document.getElementById('tgStats'); st.msg = t; if (el) { el.textContent = t; el.className = 'note ' + (ok ? 'okm' : 'badm'); } }
function watch(id) {
  clearInterval(poll);
  poll = setInterval(function () {
    api('/broadcast/status?id=' + id, 'GET').then(function (r) { st.job = r.job; if (r.job.status === 'done' || r.job.status === 'error') { clearInterval(poll); st.busy = false; } redraw(); }).catch(function () {});
  }, 2000);
}

document.addEventListener('input', function (e) {
  var t = e.target, k = t.dataset && t.dataset.tgIn;
  if (k) {
    var v = t.type === 'checkbox' ? t.checked : t.value;
    st[k] = v;
    if (k === 'url') LS('a2z_bot_url', v.trim()); if (k === 'key') SS('a2z_bot_key', v); if (k === 'testId') LS('a2z_test_id', v.trim());
    var pv = document.getElementById('tgPrev'); if (pv) pv.innerHTML = previewHtml();
    if (k === 'copy') redraw();
    return;
  }
  if (t.dataset && t.dataset.tgBtn !== undefined) {
    var b = st.buttons[+t.dataset.tgBtn], kk = t.dataset.k; if (!b) return;
    b[kk] = t.type === 'checkbox' ? t.checked : t.value;
    if (kk === 'app') redraw(); else { var pv2 = document.getElementById('tgPrev'); if (pv2) pv2.innerHTML = previewHtml(); }
  }
});
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-tg]'); if (!b) return;
  var a = b.dataset.tg, v = b.dataset.v;
  if (a === 'mode') { st.mode = v; redraw(); }
  else if (a === 'addBtn') { st.buttons.push({ text: '', url: '', app: false, sameRow: false }); redraw(); }
  else if (a === 'delBtn') { st.buttons.splice(+v, 1); redraw(); }
  else if (a === 'stats') { note('Connecting... (the server may need up to a minute to wake up)', true); api('/stats', 'GET').then(function (r) { note('Connected. ' + r.users + ' active users. Storage: ' + r.storage, true); }).catch(function (er) { note(er.message, false); }); }
  else if (a === 'test') {
    if (!/^\d+$/.test(String(st.testId).trim())) return alert('Enter your numeric Telegram ID');
    var p = payload(); p.test_chat_id = Number(st.testId); st.busy = true; redraw();
    api('/broadcast', 'POST', p).then(function () { st.busy = false; redraw(); note('Test message sent. Check your Telegram.', true); }).catch(function (er) { st.busy = false; redraw(); note(er.message, false); });
  } else if (a === 'all') {
    if (!confirm('Send this message to ALL bot users now? This cannot be undone.')) return;
    st.busy = true; st.job = { status: 'queued', total: 0, sent: 0, failed: 0, blocked: 0 }; redraw();
    api('/broadcast', 'POST', payload()).then(function (r) { watch(r.id); }).catch(function (er) { st.busy = false; st.job = null; redraw(); note(er.message, false); });
  }
});
window.TGB = { html: function () { return '<div class="tgb" id="tgb">' + inner() + '</div>'; } };
})();
