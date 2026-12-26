/* BimboRich admin: Broadcast Center (iOS-style composer, live Telegram preview, audience, schedule, history).
   Talks to the Render server (bot/server.js) with the admin session. */
(function () {
'use strict';
var LS = function (k, v) { try { if (v === undefined) return localStorage.getItem(k) || ''; localStorage.setItem(k, v); } catch (e) {} return ''; };
var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
var LANGS = { en: 'English', bn: 'বাংলা', hi: 'हिन्दी', ur: 'اردو', ru: 'Русский', zh: '中文', ja: '日本語', ne: 'नेपाली' };
var TPL = [
  { n: 'Welcome', t: '<b>Welcome, {name}!</b>\nStart earning USDT today: mine, play, finish tasks and invite friends.', b: [{ text: 'Open app', app: true }] },
  { n: 'New tasks', t: '<b>New tasks are live</b>\n{name}, fresh tasks just arrived. Complete them and claim your reward.', b: [{ text: 'See tasks', app: true }] },
  { n: 'Restart earning', t: '<b>Your earning is off</b>\n{name}, start earning again so you do not lose your mining balance.', b: [{ text: 'Start Earning', app: true }] },
  { n: 'Dino game', t: '<b>Play Dino Run</b>\nEvery second you survive pays USDT. Beat your best score, {name}!', b: [{ text: 'Play now', app: true }] },
  { n: 'Maintenance', t: '<b>Short maintenance</b>\nThe app will be back soon. Your balance is safe.', b: [] }
];
var DEF = { aud: 'all', langs: [], mode: 'message', text: '', photo: '', source: '', copy: true, pin: false, silent: false, protect: false, inapp: false, title: '', buttons: [], when: 'now', at: '' };
var st = { tab: 'compose', f: JSON.parse(JSON.stringify(DEF)), testId: LS('bimbo_test_id'), stats: null, statsErr: '', hist: null, job: null, busy: false, msg: '', msgOk: true, confirm: false };
try { var d = JSON.parse(LS('bimbo_bc_draft') || 'null'); if (d) st.f = Object.assign({}, DEF, d); } catch (e) {}
var poll = null;
function save() { LS('bimbo_bc_draft', JSON.stringify(st.f)); }

var css = document.createElement('style');
css.textContent = [
  '.bcx{--r:14px;--sep:rgba(255,255,255,.08);max-width:1060px}.bcx *{-webkit-tap-highlight-color:transparent}',
  '.bcx .seg{display:flex;background:var(--pn2);border-radius:11px;padding:3px;gap:2px}.bcx .seg button{flex:1;padding:8px 10px;border-radius:9px;font-weight:600;font-size:14px;color:var(--sub);transition:.18s}.bcx .seg button.on{background:#3a3f55;color:#fff;box-shadow:0 2px 8px rgba(0,0,0,.35)}',
  '.bcx .main{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:24px;align-items:start;margin-top:18px}',
  '.bcx .cap{margin:22px 4px 8px;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--sub)}.bcx .cap:first-child{margin-top:0}',
  '.bcx .foot{margin:7px 6px 0;font-size:12.5px;color:var(--sub)}',
  '.bcx .grp{background:var(--pn);border:1px solid var(--bd);border-radius:var(--r);overflow:hidden}.bcx .row{display:flex;align-items:center;gap:12px;padding:12px 14px;min-height:48px}.bcx .row+.row{border-top:1px solid var(--sep)}',
  '.bcx .row b{font-weight:600}.bcx .row .sub{color:var(--sub);font-size:13px;display:block;margin-top:1px}.bcx .row .grow{flex:1;min-width:0}',
  '.bcx .row input,.bcx .row textarea{background:transparent;border:0;border-radius:0;padding:0;font-size:16px}.bcx .row input:focus,.bcx .row textarea:focus{border:0}',
  '.bcx .ed textarea{min-height:170px;line-height:1.5;resize:vertical;width:100%;display:block;padding:14px;background:transparent;border:0;border-radius:0;font-size:16px}',
  '.bcx .tb{display:flex;gap:4px;flex-wrap:wrap;padding:8px 10px;border-bottom:1px solid var(--sep);background:var(--pn2);align-items:center}.bcx .tb button{min-width:34px;height:32px;padding:0 9px;border-radius:8px;background:var(--bg);border:1px solid var(--bd);font-weight:700;font-size:13px}.bcx .tb button:hover{border-color:var(--acc)}.bcx .tb .cnt{margin-inline-start:auto;font-size:12px;color:var(--sub);font-variant-numeric:tabular-nums}.bcx .tb .cnt.over{color:var(--bad)}',
  '.bcx .chips{display:flex;gap:8px;flex-wrap:wrap}.bcx .chip{padding:7px 13px;border-radius:99px;background:var(--pn2);border:1px solid var(--bd);font-size:13.5px;font-weight:600;color:var(--tx);transition:.15s}.bcx .chip.on{background:linear-gradient(135deg,var(--acc),var(--acc2));border-color:transparent;color:#fff}.bcx .chip small{opacity:.7;font-weight:500;margin-inline-start:4px}',
  '.bcx .btnc{padding:12px 14px}.bcx .btnc+.btnc{border-top:1px solid var(--sep)}.bcx .btnc .l{display:flex;gap:8px;align-items:center;margin-bottom:8px}.bcx .btnc input{flex:1;background:var(--bg);border:1px solid var(--bd);border-radius:10px;padding:9px 11px;font-size:15px;min-width:0}.bcx .btnc .ib{width:32px;height:32px;border-radius:9px;background:var(--pn2);display:grid;place-items:center;color:var(--sub);flex:none}.bcx .btnc .ib:hover{color:var(--tx)}.bcx .btnc .ib.bad:hover{color:var(--bad)}',
  '.bcx .add{display:flex;gap:8px;padding:12px 14px;border-top:1px solid var(--sep);flex-wrap:wrap}',
  '.bcx .ph{width:100%;display:flex;gap:12px;align-items:center}.bcx .thumb{width:54px;height:54px;border-radius:10px;background:var(--bg) center/cover;flex:none;border:1px solid var(--bd)}',
  '.bcx .bar{height:10px;border-radius:99px;background:var(--bg);overflow:hidden;margin:12px 0}.bcx .bar i{display:block;height:100%;background:linear-gradient(90deg,var(--acc),var(--acc2));transition:width .4s}',
  '.bcx .cta{display:flex;gap:10px;margin-top:22px;flex-wrap:wrap}.bcx .cta .btn{flex:1;min-width:150px;padding:14px;font-size:16px;border-radius:14px}.bcx .btn.ghost{background:var(--pn2);border:1px solid var(--bd)}.bcx .btn[disabled]{opacity:.5}',
  '.bcx .test{display:flex;gap:8px;align-items:center;margin-top:12px}.bcx .test input{flex:1;background:var(--pn);border:1px solid var(--bd);border-radius:11px;padding:10px 12px}',
  '.bcx .msg{margin:10px 4px 0;font-size:13px;color:var(--bad)}.bcx .msg.ok{color:var(--ok)}',
  /* phone */
  '.bcx .phone{position:sticky;top:18px;background:#0e1621;border:1px solid var(--bd);border-radius:34px;padding:10px;box-shadow:0 20px 50px rgba(0,0,0,.4)}.bcx .phone .scr{background:#0e1621 url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'40\' height=\'40\'%3E%3Ccircle cx=\'5\' cy=\'5\' r=\'1\' fill=\'%23ffffff10\'/%3E%3C/svg%3E");border-radius:26px;min-height:420px;display:flex;flex-direction:column;overflow:hidden}',
  '.bcx .phone .hd{display:flex;gap:10px;align-items:center;padding:12px 14px;background:#17212b;color:#fff}.bcx .phone .av{width:34px;height:34px;border-radius:50%;background:linear-gradient(135deg,#ff5fa8,#7b61ff);display:grid;place-items:center;font-weight:800;font-size:14px}.bcx .phone .hd small{display:block;color:#7f91a4;font-size:11px}',
  '.bcx .phone .chat{padding:16px 12px;flex:1;display:flex;flex-direction:column;justify-content:flex-end}.bcx .bub{background:#182533;color:#fff;border-radius:16px 16px 16px 4px;overflow:hidden;max-width:92%;font-size:14px;line-height:1.45;word-break:break-word}.bcx .bub img{width:100%;display:block;max-height:220px;object-fit:cover}.bcx .bub .tx{padding:9px 12px 20px;white-space:pre-wrap;position:relative}.bcx .bub .tx a{color:#6ab3f3}.bcx .bub .tx code{background:#0e1621;padding:1px 5px;border-radius:5px}.bcx .bub .tm{position:absolute;right:10px;bottom:5px;font-size:11px;color:#7f91a4}',
  '.bcx .kbd{display:flex;gap:4px;margin-top:4px;max-width:92%}.bcx .kbd span{flex:1;text-align:center;background:#2b3a4d;border-radius:9px;padding:8px 4px;font-size:13px;color:#8cc8ff;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
  '.bcx .hc{background:var(--pn);border:1px solid var(--bd);border-radius:var(--r);padding:14px;margin-bottom:10px}.bcx .hc .t{font-weight:600;margin-bottom:4px;word-break:break-word}.bcx .hc .m{font-size:12.5px;color:var(--sub);display:flex;gap:10px;flex-wrap:wrap;align-items:center}.bcx .pill{padding:2px 9px;border-radius:99px;font-size:11.5px;font-weight:700;background:var(--pn2)}.bcx .pill.done{background:rgba(48,209,88,.16);color:var(--ok)}.bcx .pill.error{background:rgba(255,69,58,.16);color:var(--bad)}.bcx .pill.sch{background:rgba(255,159,10,.16);color:var(--warn)}.bcx .pill.running{background:rgba(42,171,238,.16);color:var(--acc)}',
  '.bcx .sheetbg{position:fixed;inset:0;background:rgba(0,0,0,.55);backdrop-filter:blur(6px);z-index:80;display:flex;align-items:flex-end;justify-content:center;padding:16px;animation:bcf .2s}.bcx .sheet{background:var(--pn);border:1px solid var(--bd);border-radius:22px;padding:22px;width:100%;max-width:420px;animation:bcu .28s cubic-bezier(.2,.9,.3,1.1)}.bcx .sheet h3{margin:0 0 6px;font-size:19px}.bcx .sheet p{margin:0 0 4px;color:var(--sub)}@keyframes bcf{from{opacity:0}}@keyframes bcu{from{transform:translateY(40px);opacity:0}}',
  '@media(max-width:900px){.bcx .main{grid-template-columns:1fr}.bcx .phone{position:static;order:-1}.bcx .phone .scr{min-height:300px}}'
].join('');
document.head.appendChild(css);

/* ---------- helpers ---------- */
function total() { if (!st.stats) return null; if (st.f.aud === 'all' || !st.f.langs.length) return st.stats.users; return st.f.langs.reduce(function (n, l) { return n + ((st.stats.langs || {})[l] || 0); }, 0); }
function fmtHtml(t, name) {
  var e = esc(t).replace(/\{name\}/gi, esc(name || 'Alex'));
  ['b', 'i', 'u', 's', 'code', 'pre'].forEach(function (tag) { e = e.split('&lt;' + tag + '&gt;').join('<' + tag + '>').split('&lt;/' + tag + '&gt;').join('</' + tag + '>'); });
  return e.replace(/&lt;a href=&quot;(https?:\/\/[^&"]+)&quot;&gt;/g, '<a href="#">').replace(/&lt;\/a&gt;/g, '</a>');
}
function rows() { var kb = []; st.f.buttons.forEach(function (b) { if (!b.text) return; if (b.sameRow && kb.length) kb[kb.length - 1].push(b); else kb.push([b]); }); return kb; }
function previewInner() {
  var f = st.f, body;
  if (f.mode === 'forward') body = '<div class="tx">' + (f.source ? 'Channel post: ' + esc(f.source) : '<i style="opacity:.55">Paste a channel post link</i>') + '<span class="tm">12:00</span></div>';
  else body = (f.mode === 'photo' && f.photo ? '<img src="' + esc(f.photo) + '" alt="" onerror="this.style.display=\'none\'">' : '') + '<div class="tx">' + (fmtHtml(f.text) || '<i style="opacity:.55">Your message appears here</i>') + '<span class="tm">12:00</span></div>';
  return '<div class="bub">' + body + '</div>' + rows().map(function (r) { return '<div class="kbd">' + r.map(function (b) { return '<span>' + esc(b.text) + '</span>'; }).join('') + '</div>'; }).join('');
}
function chip(on, a, v, label, extra) { return '<button class="chip ' + (on ? 'on' : '') + '" data-bc="' + a + '" data-v="' + esc(v) + '">' + esc(label) + (extra != null ? '<small>' + extra + '</small>' : '') + '</button>'; }
function sw(on, k) { return '<button class="sw ' + (on ? 'on' : '') + '" data-bc="tog" data-v="' + k + '" aria-label="' + k + '"></button>'; }
function limit() { return st.f.mode === 'photo' ? 1024 : 4096; }

/* ---------- views ---------- */
function compose() {
  var f = st.f, n = total(), over = f.text.length > limit();
  var langChips = Object.keys(LANGS).map(function (l) { return chip(f.langs.indexOf(l) >= 0, 'lang', l, LANGS[l], st.stats && st.stats.langs ? (st.stats.langs[l] || 0) : null); }).join('');
  var buttons = f.buttons.map(function (b, i) {
    return '<div class="btnc"><div class="l"><input data-bc-b="' + i + '" data-k="text" placeholder="Button text" value="' + esc(b.text) + '">' +
      '<button class="ib" data-bc="up" data-v="' + i + '" title="Move up">&uarr;</button><button class="ib bad" data-bc="del" data-v="' + i + '" title="Remove">&times;</button></div>' +
      '<div class="l"><div class="seg" style="flex:none"><button class="' + (b.app ? 'on' : '') + '" data-bc="btnType" data-v="' + i + ':app">Open app</button><button class="' + (b.app ? '' : 'on') + '" data-bc="btnType" data-v="' + i + ':url">Link</button></div>' +
      (b.app ? '<span class="sub" style="flex:1;color:var(--sub);font-size:13px">Opens the mini app directly</span>' : '<input data-bc-b="' + i + '" data-k="url" placeholder="https://t.me/..." value="' + esc(b.url || '') + '">') + '</div>' +
      '<div class="l" style="margin:8px 0 0;font-size:13px;color:var(--sub)">Same row as the button above ' + sw(b.sameRow, 'row:' + i) + '</div></div>';
  }).join('');
  return '<div class="main"><div>' +
    '<div class="cap">Audience</div><div class="grp"><div class="row"><div class="grow"><b>Who receives it</b><span class="sub">' + (n == null ? (st.statsErr ? esc(st.statsErr) : 'Loading users...') : n + ' can receive bot messages' + (st.stats && st.stats.appUsers ? ' &middot; ' + st.stats.appUsers + ' app users' : '')) + '</span></div>' +
    '<div class="seg" style="width:190px"><button class="' + (f.aud === 'all' ? 'on' : '') + '" data-bc="aud" data-v="all">Everyone</button><button class="' + (f.aud === 'lang' ? 'on' : '') + '" data-bc="aud" data-v="lang">By language</button></div></div>' +
    (f.aud === 'lang' ? '<div class="row"><div class="chips">' + langChips + '</div></div>' : '') + '</div>' +
    (st.stats && st.stats.appUsers > st.stats.users ? '<div class="foot" style="margin:8px 4px 0">' + (st.stats.appUsers - st.stats.users) + ' app users are not in the bot list yet. <button class="chip" data-bc="sync">' + (st.syncing ? 'Syncing...' : 'Sync now') + '</button> Users who blocked the bot are skipped automatically.</div>' : '') +
    '<div class="cap">Message</div><div class="grp"><div class="row"><div class="seg" style="width:100%"><button class="' + (f.mode === 'message' ? 'on' : '') + '" data-bc="mode" data-v="message">Text</button><button class="' + (f.mode === 'photo' ? 'on' : '') + '" data-bc="mode" data-v="photo">Photo</button><button class="' + (f.mode === 'forward' ? 'on' : '') + '" data-bc="mode" data-v="forward">Channel post</button></div></div>' +
    (f.mode === 'forward'
      ? '<div class="row"><div class="grow"><b>Post link</b><input data-bc-in="source" placeholder="https://t.me/yourchannel/123" value="' + esc(f.source) + '"></div></div><div class="row"><div class="grow"><b>Send as copy</b><span class="sub">Hides "Forwarded from" and keeps your buttons</span></div>' + sw(f.copy, 'copy') + '</div>'
      : (f.mode === 'photo' ? '<div class="row"><div class="ph"><div class="thumb" id="bcThumb" style="background-image:url(\'' + esc(f.photo) + '\')"></div><div class="grow"><b>Photo link</b><input data-bc-in="photo" placeholder="https://.../banner.jpg" value="' + esc(f.photo) + '"></div></div></div>' : '') +
        '<div class="row" style="padding:0"><div class="ed" style="width:100%"><div class="tb"><button data-bc="fmt" data-v="b"><b>B</b></button><button data-bc="fmt" data-v="i"><i>I</i></button><button data-bc="fmt" data-v="u"><u>U</u></button><button data-bc="fmt" data-v="s"><s>S</s></button><button data-bc="fmt" data-v="code">&lt;/&gt;</button><button data-bc="fmt" data-v="a">Link</button><button data-bc="fmt" data-v="name" title="User first name">{name}</button><span class="cnt ' + (over ? 'over' : '') + '" id="bcCnt">' + f.text.length + ' / ' + limit() + '</span></div>' +
        '<textarea id="bcText" data-bc-in="text" placeholder="Write your message...">' + esc(f.text) + '</textarea></div></div>' +
        '<div class="row"><div class="chips"><span class="sub" style="align-self:center">Templates</span>' + TPL.map(function (t, i) { return chip(false, 'tpl', i, t.n); }).join('') + '</div></div>') + '</div>' +
    '<div class="foot">' + (f.mode === 'forward' ? 'The bot must be an admin of the channel.' : 'Use {name} to greet each user by first name.') + '</div>' +
    '<div class="cap">Inline buttons</div><div class="grp">' + buttons + '<div class="add"><button class="chip" data-bc="add" data-v="app">+ Open app</button><button class="chip" data-bc="add" data-v="url">+ Link</button></div></div>' +
    '<div class="cap">Options</div><div class="grp">' +
    '<div class="row"><div class="grow"><b>Pin in chat</b><span class="sub">Pinned at the top of every user chat</span></div>' + sw(f.pin, 'pin') + '</div>' +
    '<div class="row"><div class="grow"><b>Silent</b><span class="sub">No notification sound</span></div>' + sw(f.silent, 'silent') + '</div>' +
    '<div class="row"><div class="grow"><b>Protect content</b><span class="sub">Block forwarding and saving</span></div>' + sw(f.protect, 'protect') + '</div>' +
    '<div class="row"><div class="grow"><b>Also show inside the app</b><span class="sub">Popup and bell inbox for all users</span></div>' + sw(f.inapp, 'inapp') + '</div>' +
    (f.inapp ? '<div class="row"><div class="grow"><b>App popup title</b><input data-bc-in="title" placeholder="New task available!" value="' + esc(f.title) + '"></div></div>' : '') + '</div>' +
    '<div class="cap">Delivery</div><div class="grp"><div class="row"><div class="seg" style="width:100%"><button class="' + (f.when === 'now' ? 'on' : '') + '" data-bc="when" data-v="now">Send now</button><button class="' + (f.when === 'later' ? 'on' : '') + '" data-bc="when" data-v="later">Schedule</button></div></div>' +
    (f.when === 'later' ? '<div class="row"><div class="grow"><b>Date and time</b><span class="sub">Your device time zone</span></div><input type="datetime-local" data-bc-in="at" value="' + esc(f.at) + '" style="width:auto;background:var(--bg);border:1px solid var(--bd);border-radius:10px;padding:8px 10px"></div>' : '') + '</div>' +
    '<div class="test"><input data-bc-in="testId" inputmode="numeric" placeholder="Your Telegram ID (for a test message)" value="' + esc(st.testId) + '"><button class="btn ghost" data-bc="test"' + (st.busy ? ' disabled' : '') + '>Send test</button></div>' +
    (st.msg ? '<div class="msg ' + (st.msgOk ? 'ok' : '') + '" id="bcMsg">' + esc(st.msg) + '</div>' : '') +
    '<div class="cta"><button class="btn" data-bc="review"' + (st.busy ? ' disabled' : '') + '>' + (f.when === 'later' ? 'Schedule broadcast' : 'Send to ' + (n == null ? 'users' : n + ' users')) + '</button><button class="btn ghost" data-bc="clear">Clear</button></div>' + jobCard() +
    '</div><div><div class="phone"><div class="scr"><div class="hd"><div class="av">B</div><div><b>BimboRich</b><small>bot</small></div></div><div class="chat" id="bcPrev">' + previewInner() + '</div></div></div></div></div>' +
    (st.confirm ? confirmSheet(n) : '');
}
function jobCard() {
  var j = st.job; if (!j) return '';
  var pct = j.total ? Math.round((j.sent + j.failed) / j.total * 100) : 0;
  return '<div class="grp" style="margin-top:18px;padding:16px"><b>Delivery</b><div class="bar"><i style="width:' + (j.status === 'done' ? 100 : pct) + '%"></i></div><span class="sub" style="color:var(--sub)">' + esc(j.status) + ' &middot; sent ' + j.sent + ' of ' + j.total + (j.failed ? ' &middot; failed ' + j.failed : '') + (j.blocked ? ' &middot; blocked the bot ' + j.blocked : '') + (j.lastError ? ' &middot; ' + esc(j.lastError) : '') + '</span></div>';
}
function confirmSheet(n) {
  var f = st.f, who = f.aud === 'lang' && f.langs.length ? f.langs.map(function (l) { return LANGS[l]; }).join(', ') : 'Everyone';
  return '<div class="sheetbg" data-bc="cancel"><div class="sheet"><h3>' + (f.when === 'later' ? 'Schedule this broadcast?' : 'Send to ' + (n == null ? 'all users' : n + ' users') + '?') + '</h3>' +
    '<p>Audience: <b style="color:var(--tx)">' + esc(who) + '</b></p>' + (f.when === 'later' ? '<p>Time: <b style="color:var(--tx)">' + esc(new Date(f.at).toLocaleString()) + '</b></p>' : '') + (f.inapp ? '<p>Also shown inside the app.</p>' : '') + '<p style="margin-top:8px">This cannot be undone.</p>' +
    '<div class="cta" style="margin-top:18px"><button class="btn ghost" data-bc="cancel">Cancel</button><button class="btn" data-bc="send">' + (f.when === 'later' ? 'Schedule' : 'Send now') + '</button></div></div></div>';
}
function history() {
  var h = st.hist;
  if (!h) return '<p class="hint" style="margin-top:18px">Loading...</p>';
  var f = function (ts) { return new Date(ts).toLocaleString(); };
  var sch = (h.scheduled || []).map(function (x) { return '<div class="hc"><div class="t">' + esc(x.text) + '</div><div class="m"><span class="pill sch">scheduled</span><span>' + f(x.at) + '</span><span>' + (x.langs && x.langs.length ? x.langs.join(', ') : 'everyone') + '</span><button class="chip" data-bc="cancelSched" data-v="' + esc(x.id) + '">Cancel</button></div></div>'; }).join('');
  var run = (h.running || []).map(function (j) { return '<div class="hc"><div class="t">Sending now...</div><div class="m"><span class="pill running">' + esc(j.status) + '</span><span>' + j.sent + ' / ' + j.total + '</span></div></div>'; }).join('');
  var his = (h.history || []).map(function (x, i) { return '<div class="hc"><div class="t">' + esc(x.text || '(no text)') + '</div><div class="m"><span class="pill ' + esc(x.status) + '">' + esc(x.status) + '</span><span>' + f(x.time) + '</span><span>sent ' + x.sent + ' / ' + x.total + '</span>' + (x.failed ? '<span>failed ' + x.failed + '</span>' : '') + (x.blocked ? '<span>blocked ' + x.blocked + '</span>' : '') + '<button class="chip" data-bc="reuse" data-v="' + i + '">Reuse</button></div></div>'; }).join('');
  return '<div style="margin-top:18px">' + (sch ? '<div class="cap">Scheduled</div>' + sch : '') + (run ? '<div class="cap">Running</div>' + run : '') + '<div class="cap">Sent</div>' + (his || '<p class="hint">Nothing sent yet</p>') + '</div>';
}
function inner() {
  return '<div class="bcx"><div class="seg" style="max-width:340px"><button class="' + (st.tab === 'compose' ? 'on' : '') + '" data-bc="tab" data-v="compose">Compose</button><button class="' + (st.tab === 'history' ? 'on' : '') + '" data-bc="tab" data-v="history">History</button></div>' +
    (st.tab === 'compose' ? compose() : history()) + '</div>';
}
function redraw() { var el = document.getElementById('tgb'); if (!el) return; var y = scrollY; el.innerHTML = inner(); scrollTo(0, y); }

/* ---------- server ---------- */
function api(path, method, body) {
  if (!window.ADM || !ADM.base() || !ADM.token()) return Promise.reject(new Error('Please sign in again'));
  var ctl = new AbortController(), tm = setTimeout(function () { ctl.abort(); }, 90000);
  return fetch(ADM.base() + path, { method: method, signal: ctl.signal, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + ADM.token() }, body: body ? JSON.stringify(body) : undefined })
    .then(function (r) { return r.json(); }).then(function (j) { clearTimeout(tm); if (!j.ok) throw new Error(j.error || 'Request failed'); return j; })
    .catch(function (e) { clearTimeout(tm); throw new Error(e.name === 'AbortError' ? 'Server did not answer (it may be waking up, try again)' : e.message); });
}
function loadStats() { st.statsT = Date.now(); api('/stats', 'GET').then(function (r) { st.stats = r; st.statsErr = ''; redraw(); }).catch(function (e) { st.statsErr = e.message; redraw(); }); }
function loadHist() { api('/broadcast/history', 'GET').then(function (r) { st.hist = r; redraw(); }).catch(function (e) { st.hist = { history: [], scheduled: [], running: [] }; note(e.message, false); }); }
function note(t, ok) { st.msg = t; st.msgOk = !!ok; var el = document.getElementById('bcMsg'); if (el) { el.textContent = t; el.className = 'msg ' + (ok ? 'ok' : ''); } else redraw(); }
function payload() {
  var f = st.f, p = { mode: f.mode === 'forward' ? 'forward' : 'message', pin: f.pin, silent: f.silent, protect: f.protect, buttons: f.buttons.filter(function (b) { return b.text && (b.app || b.url); }) };
  if (f.aud === 'lang' && f.langs.length) p.langs = f.langs;
  if (f.mode === 'forward') { p.source = f.source.trim(); p.copy = f.copy; } else { p.text = f.text; if (f.mode === 'photo' && f.photo.trim()) p.photo = f.photo.trim(); }
  if (f.when === 'later') p.at = new Date(f.at).getTime();
  return p;
}
function check() {
  var f = st.f;
  if (f.mode === 'forward') { if (!/t\.me\//.test(f.source)) return 'Paste a valid channel post link'; }
  else { if (!f.text.trim() && !(f.mode === 'photo' && f.photo.trim())) return 'Write a message first'; if (f.mode === 'photo' && !f.photo.trim()) return 'Add a photo link'; if (f.text.length > limit()) return 'Text is too long'; }
  if (f.aud === 'lang' && !f.langs.length) return 'Pick at least one language';
  if (f.when === 'later' && !(new Date(f.at).getTime() > Date.now() + 60000)) return 'Pick a time at least a minute from now';
  if (f.inapp && !f.title.trim()) return 'Add the app popup title';
  return '';
}
function watch(id) {
  clearInterval(poll);
  poll = setInterval(function () {
    api('/broadcast/status?id=' + id, 'GET').then(function (r) {
      st.job = r.job; if (r.job.status === 'done' || r.job.status === 'error') { clearInterval(poll); st.busy = false; if (r.job.status === 'done') note('Broadcast finished.', true); }
      if (st.tab === 'compose') redraw();
    }).catch(function () {});
  }, 2000);
}
function doSend() {
  var f = st.f; st.confirm = false; st.busy = true; st.msg = ''; redraw();
  var p = payload();
  api('/broadcast', 'POST', p).then(function (r) {
    if (f.inapp && window.ADM && ADM.inapp) ADM.inapp(f.title.trim(), f.text.replace(/<[^>]+>/g, '').replace(/\{name\}/gi, '').trim() || f.title.trim());
    if (r.scheduled) { st.busy = false; note('Scheduled for ' + new Date(f.at).toLocaleString(), true); st.hist = null; return; }
    st.job = { status: 'queued', total: 0, sent: 0, failed: 0, blocked: 0 }; redraw(); watch(r.id);
  }).catch(function (e) { st.busy = false; note(e.message, false); });
}

/* ---------- events ---------- */
function wrap(tag, ta) {
  var a = ta.selectionStart, b = ta.selectionEnd, v = ta.value, sel = v.slice(a, b), ins;
  if (tag === 'name') ins = '{name}';
  else if (tag === 'a') { var u = prompt('Link address (https://...)', 'https://'); if (!u) return; ins = '<a href="' + u.replace(/"/g, '') + '">' + (sel || 'link') + '</a>'; }
  else ins = '<' + tag + '>' + (sel || 'text') + '</' + tag + '>';
  ta.value = v.slice(0, a) + ins + v.slice(b); ta.focus(); ta.selectionStart = ta.selectionEnd = a + ins.length;
  st.f.text = ta.value; save(); live();
}
function live() {
  var p = document.getElementById('bcPrev'); if (p) p.innerHTML = previewInner();
  var c = document.getElementById('bcCnt'); if (c) { c.textContent = st.f.text.length + ' / ' + limit(); c.className = 'cnt ' + (st.f.text.length > limit() ? 'over' : ''); }
  var t = document.getElementById('bcThumb'); if (t) t.style.backgroundImage = 'url(\'' + st.f.photo.replace(/'/g, '') + '\')';
}
document.addEventListener('input', function (e) {
  var t = e.target, k = t.dataset && t.dataset.bcIn;
  if (k) { st.f[k] = t.value; if (k === 'testId') { st.testId = t.value; LS('bimbo_test_id', t.value.trim()); } else save(); live(); return; }
  if (t.dataset && t.dataset.bcB !== undefined) { var b = st.f.buttons[+t.dataset.bcB]; if (b) { b[t.dataset.k] = t.value; save(); live(); } }
});
document.addEventListener('click', function (e) {
  var el = e.target.closest('[data-bc]'); if (!el) return;
  var a = el.dataset.bc, v = el.dataset.v, f = st.f;
  if (a === 'cancel' && el.classList.contains('sheetbg') && e.target !== el) return;
  switch (a) {
    case 'tab': st.tab = v; if (v === 'history') { st.hist = null; loadHist(); } redraw(); return;
    case 'aud': f.aud = v; break;
    case 'lang': { var i = f.langs.indexOf(v); if (i >= 0) f.langs.splice(i, 1); else f.langs.push(v); break; }
    case 'mode': f.mode = v; break;
    case 'fmt': wrap(v, document.getElementById('bcText')); return;
    case 'tpl': { var tp = TPL[+v]; f.text = tp.t; f.mode = f.mode === 'forward' ? 'message' : f.mode; f.buttons = tp.b.map(function (b) { return { text: b.text, url: '', app: !!b.app, sameRow: false }; }); break; }
    case 'add': f.buttons.push({ text: '', url: '', app: v === 'app', sameRow: false }); if (v === 'app') f.buttons[f.buttons.length - 1].text = 'Open app'; break;
    case 'del': f.buttons.splice(+v, 1); break;
    case 'up': { var j = +v; if (j > 0) { var tmp = f.buttons[j]; f.buttons[j] = f.buttons[j - 1]; f.buttons[j - 1] = tmp; } break; }
    case 'btnType': { var q = v.split(':'), bb = f.buttons[+q[0]]; bb.app = q[1] === 'app'; break; }
    case 'tog': { if (v.indexOf('row:') === 0) { var bt = f.buttons[+v.slice(4)]; bt.sameRow = !bt.sameRow; } else f[v] = !f[v]; break; }
    case 'when': f.when = v; if (v === 'later' && !f.at) { var d = new Date(Date.now() + 3600e3); d.setMinutes(0, 0, 0); f.at = new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); } break;
    case 'clear': if (!confirm('Clear the whole draft?')) return; st.f = JSON.parse(JSON.stringify(DEF)); st.job = null; st.msg = ''; break;
    case 'review': { var er = check(); if (er) return note(er, false); st.msg = ''; st.confirm = true; redraw(); return; }
    case 'cancel': st.confirm = false; redraw(); return;
    case 'send': doSend(); return;
    case 'test': {
      var er2 = check(); if (er2) return note(er2, false);
      if (!/^\d+$/.test(String(st.testId).trim())) return note('Enter your numeric Telegram ID (press Start in the bot first)', false);
      var p = payload(); delete p.at; delete p.langs; p.test_chat_id = Number(st.testId); st.busy = true; note('Sending test...', true);
      api('/broadcast', 'POST', p).then(function () { st.busy = false; note('Test sent. Check your Telegram.', true); redraw(); }).catch(function (er3) { st.busy = false; note(er3.message, false); redraw(); }); return;
    }
    case 'sync': st.syncing = true; redraw(); api('/broadcast/sync', 'POST', {}).then(function (r) { st.syncing = false; st.stats = null; note('Added ' + r.added + ' app users to the broadcast list.', true); loadStats(); }).catch(function (er5) { st.syncing = false; note(er5.message, false); redraw(); }); return;
    case 'reuse': { var h = st.hist.history[+v]; if (!h) return; var pl = h.payload || {}; st.f = Object.assign({}, DEF, { mode: pl.mode === 'forward' ? 'forward' : (pl.photo ? 'photo' : 'message'), text: pl.text || '', photo: pl.photo || '', source: pl.source || '', copy: pl.copy !== false, pin: !!pl.pin, silent: !!pl.silent, protect: !!pl.protect, buttons: pl.buttons || [], aud: pl.langs && pl.langs.length ? 'lang' : 'all', langs: pl.langs || [] }); st.tab = 'compose'; break; }
    case 'cancelSched': api('/broadcast/cancel', 'POST', { id: v }).then(function () { loadHist(); }).catch(function (er4) { note(er4.message, false); }); return;
    default: return;
  }
  save(); redraw();
});

window.TGB = { html: function () { if (!st.stats || st.statsErr || Date.now() - (st.statsT || 0) > 60000) { st.statsErr = ''; loadStats(); } return '<div id="tgb">' + inner() + '</div>'; } };
})();
