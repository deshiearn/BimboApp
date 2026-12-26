(function () {
'use strict';
var root = document.getElementById('root');
var view = 'dash', q = '', payFilter = 'pending', cfg = null, badge = 0, usersOff = 0, seq = 0, qT;
var LS = function (k, v) { try { if (v === undefined) return localStorage.getItem(k) || ''; localStorage.setItem(k, v); } catch (e) {} return ''; };
var SS = function (k, v) { try { if (v === undefined) return sessionStorage.getItem(k) || ''; if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) {} return ''; };
var base = (LS('bimbo_admin_api') || String(window.BIMBO_API || '')).replace(/\/$/, '');
var token = SS('bimbo_admin_token');
window.ADM = { base: function () { return base; }, token: function () { return token; } };
var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
var ICO = {
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  close: '<path d="M18 6L6 18M6 6l12 12"/>',
  dash: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
  control: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
  mega: '<path d="M3 11l18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  tv: '<rect x="2" y="7" width="20" height="15" rx="2"/><path d="M17 2l-5 5-5-5"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>',
  tasks: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  cog: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/>',
  gem: '<path d="M6 3h12l4 6-10 13L2 9z"/><path d="M11 3L8 9l4 13 4-13-3-6"/><path d="M2 9h20"/>'
};
var ic = function (n) { return '<svg class="ai" viewBox="0 0 24 24" aria-hidden="true">' + ICO[n] + '</svg>'; };
var trim = function (x) { return (+x).toFixed(8).replace(/0+$/, '').replace(/\.$/, '') || '0'; };
var rid = function () { return Math.random().toString(36).slice(2, 9); };
var toastT;
function toast(m) { var el = document.getElementById('toast'); el.textContent = m; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(function () { el.classList.remove('show'); }, 2400); }
function rowVals(el) {
  var o = {};
  el.querySelectorAll('[name]').forEach(function (i) { o[i.name] = i.type === 'checkbox' ? i.checked : i.type === 'number' ? (parseFloat(i.value) || 0) : i.value; });
  return o;
}
function sw(on, a, extra) { return '<button class="sw ' + (on ? 'on' : '') + '" data-a="' + a + '" ' + (extra || '') + '></button>'; }
function field(label, name, val, type, step) {
  return '<label class="f"><span>' + label + '</span><input name="' + name + '" type="' + (type || 'text') + '"' + (step ? ' step="' + step + '"' : '') + ' value="' + esc(val) + '"></label>';
}
var ERR = { wrong_password: 'Wrong password', too_many: 'Too many tries. Wait a few minutes.', auth: 'Session expired. Sign in again.', no_admin_key: 'ADMIN_KEY is not set on the server', none: 'Not found', done: 'Already processed', bad: 'Invalid input', insuff: 'Not enough balance', server: 'Server error' };

/* ---------- server calls ---------- */
function api(path, body) {
  var ctl = new AbortController(), tm = setTimeout(function () { ctl.abort(); }, 90000); // a sleeping free Render server needs up to a minute
  return fetch(base + path, { method: body ? 'POST' : 'GET', signal: ctl.signal, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token }, body: body ? JSON.stringify(body) : undefined })
    .then(function (r) { clearTimeout(tm); return r.json(); })
    .catch(function () { clearTimeout(tm); return { ok: false, err: 'net' }; })
    .then(function (j) {
      if (j && j.err === 'auth' && token) { token = ''; SS('bimbo_admin_token', null); render(); }
      return j;
    });
}
function fail(j) { toast(ERR[j && j.err] || (j && j.err === 'net' ? 'Cannot reach the server' : 'Request failed')); }
async function saveCfg(key, value) {
  var j = await api('/admin/config/save', { key: key, value: value });
  if (!j.ok) { fail(j); return false; }
  cfg[key] = j.value; return true;
}

/* ---------- login ---------- */
function login() {
  root.innerHTML = '<div class="login"><div class="box"><div class="logo">' + ic('gem') + '</div><h1>BimboRich Admin</h1><p>Sign in to control the app</p>' +
    '<input id="srv" placeholder="Server URL (https://...onrender.com)" value="' + esc(base) + '" style="margin-bottom:10px" autocomplete="url">' +
    '<input id="pw" type="password" placeholder="Admin password (ADMIN_KEY)" style="margin-bottom:12px" autocomplete="current-password"><button class="btn" style="width:100%" data-a="login">Sign in</button>' +
    '<p style="margin:14px 0 0;font-size:12px">The password is the <b>ADMIN_KEY</b> you set on Render. The first sign-in can take up to a minute while the free server wakes up.</p></div></div>';
  var pw = document.getElementById('pw'); pw.focus();
  pw.addEventListener('keydown', function (e) { if (e.key === 'Enter') doLogin(); });
}
async function doLogin() {
  var u = document.getElementById('srv').value.trim().replace(/\/$/, ''), p = document.getElementById('pw').value;
  if (!/^https?:\/\/\S+$/.test(u)) return toast('Enter the server URL');
  if (!p) return toast('Enter the password');
  var btn = document.querySelector('[data-a=login]'); btn.disabled = true; btn.textContent = 'Signing in...';
  var j;
  try { var r = await fetch(u + '/admin/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: p }), signal: AbortSignal.timeout(90000) }); j = await r.json(); } catch (e) { j = { ok: false, err: 'net' }; }
  if (!j.ok) { btn.disabled = false; btn.textContent = 'Sign in'; return fail(j); }
  base = u; token = j.token; LS('bimbo_admin_api', base); SS('bimbo_admin_token', token); cfg = null; render();
}

/* ---------- layout ---------- */
var NAV = [['dash', 'dash', 'Dashboard'], ['control', 'control', 'Control'], ['broadcast', 'mega', 'Broadcast'], ['ads', 'tv', 'Ads'], ['users', 'users', 'Users'], ['payouts', 'cash', 'Payouts'], ['tasks', 'tasks', 'Tasks'], ['settings', 'cog', 'Settings']];
function navBtn(n, cls) { return '<button class="' + cls + ' ' + (view === n[0] ? 'on' : '') + '" data-a="nav" data-v="' + n[0] + '">' + ic(n[1]) + '<span>' + n[2] + '</span>' + (n[0] === 'payouts' && badge ? '<i class="n">' + badge + '</i>' : '') + '</button>'; }
function shell() {
  var items = NAV.map(function (n) { return navBtn(n, 'nav'); }).join('');
  root.innerHTML = '<div class="layout"><aside><div class="brand"><i>' + ic('gem') + '</i>BimboRich Admin</div>' + items +
    '<div class="sp"></div><button class="nav" data-a="logout">' + ic('out') + '<span>Sign out</span></button></aside>' +
    '<header class="topbar"><button class="ib" data-a="menu" aria-label="Menu">' + ic('menu') + '</button><div class="brand"><i>' + ic('gem') + '</i>BimboRich Admin</div><button class="ib" data-a="logout" aria-label="Sign out">' + ic('out') + '</button></header>' +
    '<div class="drawer" id="drawer"><div class="dback" data-a="menuClose"></div><nav class="dpanel"><div class="dhead"><div class="brand"><i>' + ic('gem') + '</i>BimboRich Admin</div><button class="ib" data-a="menuClose" aria-label="Close">' + ic('close') + '</button></div>' + items +
    '<div class="sp"></div><button class="nav" data-a="logout">' + ic('out') + '<span>Sign out</span></button></nav></div>' +
    '<main id="main"><p class="hint">Loading...</p></main></div>';
}
function setBadge(n) {
  if (n === badge) return; badge = n;
  document.querySelectorAll('[data-v=payouts]').forEach(function (b) { var i = b.querySelector('.n'); if (i) i.remove(); if (n) b.insertAdjacentHTML('beforeend', '<i class="n">' + n + '</i>'); });
}
async function render() {
  if (!token) return login();
  shell();
  var my = ++seq;
  if (!cfg) {
    var c = await api('/admin/config');
    if (my !== seq) return;
    if (!c.ok) { if (token) document.getElementById('main').innerHTML = '<div class="warn">Cannot reach the server (' + esc(base) + '). If it is a free Render server it may be waking up. <button class="btn sm" data-a="retry">Try again</button></div>'; return; }
    cfg = c;
  }
  var html = await { dash: vDash, control: vControl, broadcast: vBroadcast, ads: vAds, users: vUsers, payouts: vPayouts, tasks: vTasks, settings: vSettings }[view]();
  if (my !== seq) return;
  var m = document.getElementById('main'); if (m) m.innerHTML = html;
}

/* ---------- views ---------- */
async function vDash() {
  var j = await api('/admin/overview');
  if (!j.ok) return '<div class="warn">Could not load the dashboard.</div>';
  var s = j.stats, c = esc(j.currency);
  setBadge((s.pendingPayouts || 0) + (s.pendingDeposits || 0));
  function st(v, l) { return '<div class="stat"><b>' + v + '</b><span>' + l + '</span></div>'; }
  return '<h2>Dashboard</h2><p class="hint">Live overview. Storage: <b>' + esc(j.storage) + '</b>' + (j.storage === 'memory' ? ' (data is lost on restart: connect Supabase)' : '') + '</p><div class="grid">' +
    st(s.users, 'App users') + st(s.botUsers, 'Bot users (can receive broadcasts)') + st(s.miners, 'Miners with an open session') + st(trim(s.balance) + ' ' + c, 'Total user balance') +
    st(s.pendingPayouts + ' &middot; ' + trim(s.pendingPayoutAmt) + ' ' + c, 'Pending payouts') + st(trim(s.paidTotal) + ' ' + c, 'Total paid out') + st(s.pendingDeposits, 'Pending add-fund requests') + st(s.invites, 'Total invites') + '</div>';
}

function vControl() {
  var s = cfg.settings, F = s.features;
  function t(label, sub, on, k) { return '<div class="trow"><div><b>' + label + '</b><small>' + sub + '</small></div>' + sw(on, 'tog', 'data-k="' + k + '"') + '</div>'; }
  return '<h2>App Control</h2><p class="hint">Switch features and the whole app on or off instantly</p>' +
    '<div class="panel"><h3>Global</h3>' + t('Maintenance mode', 'Blocks every user with a maintenance screen', s.maintenance, 'maintenance') + t('Force channel join', 'Users must join all channels on first launch', s.forceJoin, 'forceJoin') + '</div>' +
    '<div class="panel"><h3>Sections</h3>' + t('Mining', 'Home mining card', F.mining, 'f.mining') + t('Game card', 'Coming-soon game card on Home', F.game, 'f.game') + t('Tasks', 'Tasks tab', F.tasks, 'f.tasks') + t('Invite', 'Invite and leaderboard tab', F.invite, 'f.invite') + '</div>' +
    '<div class="panel"><h3>Required channels</h3><p class="hint" style="margin-bottom:8px">Make the bot an admin of a public channel (link like https://t.me/name) and the join check is verified for real. Private invite links cannot be verified.</p>' + cfg.channels.map(function (c) {
      return '<div class="rowf chs" data-id="' + esc(c.id) + '">' + field('Name', 'name', c.name) + field('Link', 'link', c.link) + '<button class="btn sm" data-a="saveCh">Save</button><button class="btn sm bad" data-a="delCh">Delete</button></div>';
    }).join('') + '<button class="btn sec" style="margin-top:12px" data-a="addCh">+ Add channel</button></div>';
}

function vBroadcast() {
  var list = cfg.inapp.slice().reverse().map(function (b) {
    return '<div class="trow"><div><b>' + esc(b.title) + '</b><small>' + esc(b.body) + '</small><small>' + new Date(b.time).toLocaleString() + '</small></div><button class="btn sm bad" data-a="delBc" data-id="' + esc(b.id) + '">Delete</button></div>';
  }).join('');
  return '<h2>Broadcast System</h2><p class="hint">Send to every Telegram user of the bot, or show an in-app popup.</p>' + (window.TGB ? window.TGB.html() : '') +
    '<h3 class="sub">In-app popup</h3><p class="hint">Users see it as a popup (if notifications are on) and in the bell inbox.</p>' +
    '<div class="panel"><div id="bcForm"><label class="f"><span>Title</span><input id="bc_t" placeholder="New task available!"></label><label class="f" style="display:block;margin-top:12px"><span>Message</span><textarea id="bc_b"></textarea></label></div><button class="btn" style="margin-top:12px" data-a="send">Send to all users</button></div>' +
    '<div class="panel"><h3>History</h3>' + (list || '<p class="hint">Nothing sent yet</p>') + '</div>';
}

function vAds() {
  return '<h2>Ads System</h2><p class="hint">The first active ad is shown as a banner on the Home screen</p><div class="panel">' +
    cfg.ads.map(function (a) {
      return '<div class="rowf ads" data-id="' + esc(a.id) + '">' + field('Title', 'title', a.title) + field('Text', 'text', a.text) + field('Link', 'link', a.link) +
        '<label class="tg"><input type="checkbox" name="active" style="width:auto" ' + (a.active ? 'checked' : '') + '>Active</label><button class="btn sm" data-a="saveAd">Save</button><button class="btn sm bad" data-a="delAd">Delete</button></div>';
    }).join('') + '<button class="btn sec" style="margin-top:12px" data-a="addAd">+ New ad</button></div>';
}

function userRows(list, c) {
  return list.map(function (u) {
    return '<tr><td><b>' + esc(u.name) + '</b><div class="mono">' + esc(u.id) + (u.username ? ' &middot; @' + esc(u.username) : '') + '</div></td><td>' + trim(u.balance) + ' ' + c + '</td><td>' + trim(u.pending) + '</td><td>' + u.invites + '</td><td class="mono">' + esc(u.wallet || '-') + '</td>' +
      '<td>' + (u.banned ? '<span class="tag ban">banned</span>' : '<span class="tag ok">active</span>') + '</td><td><div class="acts"><button class="btn sm sec" data-a="ban" data-id="' + esc(u.id) + '" data-v="' + (u.banned ? 'unban' : 'ban') + '">' + (u.banned ? 'Unban' : 'Ban') + '</button><button class="btn sm sec" data-a="setbal" data-id="' + esc(u.id) + '" data-b="' + u.balance + '">Balance</button><button class="btn sm bad" data-a="delUser" data-id="' + esc(u.id) + '">Delete</button></div></td></tr>';
  }).join('');
}
async function loadUsers(append) {
  if (!append) usersOff = 0;
  var j = await api('/admin/users?q=' + encodeURIComponent(q) + '&offset=' + usersOff);
  var tb = document.getElementById('utbl'); if (!tb) return;
  if (!j.ok) return fail(j);
  var rows = userRows(j.users, esc(cfg.settings.currency));
  if (append) tb.insertAdjacentHTML('beforeend', rows); else tb.innerHTML = rows || '<tr><td colspan="7" class="hint">No users</td></tr>';
  usersOff += j.users.length;
  var more = document.getElementById('umore'); if (more) more.style.display = j.users.length === 50 ? '' : 'none';
}
function vUsers() {
  setTimeout(function () { loadUsers(false); }, 0);
  return '<h2>User Manage</h2><p class="hint">Search, ban, edit balances or remove users (50 per page)</p><div class="panel"><input id="q" placeholder="Search by name, username or ID" value="' + esc(q) + '" style="margin-bottom:14px"><div class="scroll"><table class="tbl"><thead><tr><th>User</th><th>Balance</th><th>Mining</th><th>Invites</th><th>Wallet</th><th>Status</th><th></th></tr></thead><tbody id="utbl"><tr><td colspan="7" class="hint">Loading...</td></tr></tbody></table></div><button class="btn sec" id="umore" style="margin-top:12px;display:none" data-a="moreUsers">Load more</button></div>';
}

async function vPayouts() {
  var c = esc(cfg.settings.currency), f = encodeURIComponent(payFilter);
  var r = await Promise.all([api('/admin/payouts?status=' + f), api('/admin/deposits?status=' + f), api('/admin/funds')]);
  if (!r[0].ok) return '<div class="warn">Could not load payouts.</div>';
  var rows = r[0].rows.map(function (p) {
    return '<tr><td>' + new Date(p.time).toLocaleString() + '</td><td><b>' + esc(p.name) + '</b><div class="mono">' + esc(p.uid) + '</div></td><td><b>' + trim(p.amount) + ' ' + c + '</b></td><td>' + esc(p.network) + '<div class="mono">' + esc(p.address) + '</div></td><td><span class="tag ' + esc(p.status) + '">' + esc(p.status) + '</span></td><td>' +
      (p.status === 'pending' ? '<div class="acts"><button class="btn sm ok" data-a="payout" data-v="paid" data-id="' + esc(p.id) + '">Mark paid</button><button class="btn sm bad" data-a="payout" data-v="reject" data-id="' + esc(p.id) + '">Reject</button></div>' : '') + '</td></tr>';
  }).join('') || '<tr><td colspan="6" class="hint">No payouts</td></tr>';
  var dep = (r[1].rows || []).map(function (d) {
    return '<tr><td>' + new Date(d.time).toLocaleString() + '</td><td><b>' + esc(d.name) + '</b><div class="mono">' + esc(d.uid) + '</div></td><td><b>' + trim(d.amount) + ' ' + c + '</b></td><td>' + esc(d.network) + '<div class="mono">' + esc(d.txid) + '</div></td><td><span class="tag ' + esc(d.status) + '">' + esc(d.status) + '</span></td><td>' +
      (d.status === 'pending' ? '<div class="acts"><button class="btn sm ok" data-a="deposit" data-v="approve" data-id="' + esc(d.id) + '">Approve</button><button class="btn sm bad" data-a="deposit" data-v="reject" data-id="' + esc(d.id) + '">Reject</button></div>' : '') + '</td></tr>';
  }).join('') || '<tr><td colspan="6" class="hint">No add-fund requests</td></tr>';
  var funds = (r[2].rows || []).map(function (x) { return '<div class="trow"><div><b>' + esc(x.name) + '</b><small>' + esc(x.note || '') + ' &middot; ' + new Date(x.time).toLocaleString() + '</small></div><b>' + (x.amount >= 0 ? '+' : '') + trim(x.amount) + ' ' + c + '</b></div>'; }).join('');
  return '<h2>Payout &amp; Add Fund</h2><p class="hint">Approve withdrawals and credit balances manually</p>' +
    '<div class="warn">Marking a payout as paid only updates the record here. Send the real USDT yourself from your wallet first. Rejecting a payout refunds the user.</div>' +
    '<div class="panel"><div class="acts">' + ['pending', 'paid', 'rejected', 'all'].map(function (x) { return '<button class="btn sm ' + (payFilter === x ? '' : 'sec') + '" data-a="pf" data-v="' + x + '">' + x + '</button>'; }).join('') + '</div></div>' +
    '<div class="panel"><h3>Add fund requests</h3><div class="scroll"><table class="tbl"><thead><tr><th>Time</th><th>User</th><th>Amount</th><th>Network / TXID</th><th>Status</th><th></th></tr></thead><tbody>' + dep + '</tbody></table></div></div>' +
    '<div class="panel"><h3>Payout requests</h3><div class="scroll"><table class="tbl"><thead><tr><th>Time</th><th>User</th><th>Amount</th><th>Address</th><th>Status</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div></div>' +
    '<div class="panel"><h3>Add fund to a user</h3><div class="form" id="fundForm">' + field('User ID (for example tg123456789)', 'uid', '') + field('Amount (' + cfg.settings.currency + ')', 'amount', '', 'number', 'any') + field('Note', 'note', '') + '</div><button class="btn" style="margin-top:12px" data-a="addFund">Add fund</button></div>' +
    '<div class="panel"><h3>Recent fund log</h3>' + (funds || '<p class="hint">Nothing yet</p>') + '</div>';
}

async function loadUT() {
  var j = await api('/admin/utasks?status=open'), el = document.getElementById('utasks'); if (!el) return;
  if (!j.ok) return fail(j);
  var cur = esc(cfg.settings.currency);
  el.innerHTML = j.rows.length ? j.rows.map(function (r) {
    var left = (Number(r.remaining) * Number(r.reward)).toFixed(4);
    return '<div class="rowf" style="align-items:center"><div><b>' + esc(r.title) + '</b><div class="hint">' + esc(r.owner_name) + ' (' + esc(r.owner) + ') &middot; ' + esc(r.status) + ' &middot; ' + r.done + '/' + r.slots + ' done &middot; ' + r.reward + ' ' + cur + ' each &middot; ' + left + ' ' + cur + ' left</div><a href="' + esc(r.link) + '" target="_blank" rel="noopener noreferrer" class="hint">' + esc(r.link) + '</a></div>' +
      (r.status === 'pending' ? '<button class="btn sm" data-a="utOp" data-v="approve" data-id="' + esc(r.id) + '">Approve</button>' : '<span></span>') +
      '<button class="btn sm bad" data-a="utOp" data-v="reject" data-id="' + esc(r.id) + '">' + (r.status === 'pending' ? 'Reject' : 'Stop') + '</button></div>';
  }).join('') : '<p class="hint">No pending or active user tasks</p>';
}
function vTasks() {
  setTimeout(loadUT, 0);
  return '<h2>Tasks Manage</h2><p class="hint">Users open the link, wait 6 seconds, then claim the reward</p><div class="panel">' +
    cfg.tasks.map(function (k) {
      return '<div class="rowf" data-id="' + esc(k.id) + '">' + field('Title', 'title', k.title) + field('Reward', 'reward', k.reward, 'number', 'any') + field('Link', 'link', k.link) +
        '<label class="tg"><input type="checkbox" name="active" style="width:auto" ' + (k.active ? 'checked' : '') + '>Active</label><button class="btn sm" data-a="saveTask">Save</button><button class="btn sm bad" data-a="delTask">Delete</button></div>';
    }).join('') + '<button class="btn sec" style="margin-top:12px" data-a="addTask">+ New task</button></div>' +
    '<h2 style="margin-top:26px">User tasks</h2><p class="hint">Tasks created by users with their own balance. Stopping a task refunds the unused budget to its owner.</p><div class="panel" id="utasks"><p class="hint">Loading...</p></div>';
}

function vSettings() {
  var s = cfg.settings;
  return '<h2>Settings</h2><p class="hint">Rewards, mining rate and app currency</p><div class="panel"><div class="form" id="setForm">' +
    field('App name', 'appName', s.appName) + field('App currency', 'currency', s.currency) +
    field('Reward per minute (mining)', 'perMinute', s.perMinute, 'number', 'any') + field('Reward per invite', 'perInvite', s.perInvite, 'number', 'any') +
    field('Start Earning every (hours) - session length', 'sessionHours', s.sessionHours, 'number', 'any') + field('Min. amount to convert', 'minConvert', s.minConvert, 'number', 'any') +
    field('Game: reward per second (USDT)', 'gameRate', s.gameRate, 'number', 'any') + field('Game: max rewarded seconds per user per day (0 = unlimited)', 'gameDailyCap', s.gameDailyCap, 'number', '1') + field('Referrals needed per level (max level 5)', 'levelStep', s.levelStep, 'number', '1') + field('Min. withdrawal', 'minWithdraw', s.minWithdraw, 'number', 'any') + field('Lose mining balance if not started for (days in a row, 0 = never)', 'expireDays', s.expireDays, 'number', 'any') + field('Monetag Zone ID (ad before Start Earning; empty = no ad)', 'monetagZone', s.monetagZone) + field('Create Task: minimum balance and budget (' + s.currency + ')', 'taskMinBalance', s.taskMinBalance, 'number', 'any') + field('Create Task: minimum reward per completion', 'taskMinReward', s.taskMinReward, 'number', 'any') + '<label class="tg"><input type="checkbox" name="taskReview" style="width:auto" ' + (s.taskReview ? 'checked' : '') + '>Admin must approve user tasks before they go live</label>' + field('Bot link (https://t.me/BimboRichBot)', 'botLink', s.botLink) + field('Deposit address (shown in Add Fund)', 'depositAddress', s.depositAddress) + field('Deposit network label', 'depositNetwork', s.depositNetwork) +
    '</div><button class="btn" style="margin-top:14px" data-a="saveSet">Save settings</button></div>' +
    '<div class="warn">The admin password is the ADMIN_KEY variable on Render. To change it, edit it there and redeploy.</div>';
}

/* ---------- actions ---------- */
function replaceItem(list, id, patch) { return list.map(function (x) { return x.id === id ? Object.assign({}, x, patch) : x; }); }
document.addEventListener('click', async function (e) {
  var b = e.target.closest('[data-a]'); if (!b) return;
  var a = b.dataset.a, id = b.dataset.id || (b.closest('[data-id]') && b.closest('[data-id]').dataset.id), row = b.closest('[data-id]'), j;
  switch (a) {
    case 'login': doLogin(); break;
    case 'retry': cfg = null; render(); break;
    case 'logout': token = ''; SS('bimbo_admin_token', null); cfg = null; render(); break;
    case 'nav': view = b.dataset.v; render(); break;
    case 'menu': document.getElementById('drawer').classList.add('open'); break;
    case 'menuClose': document.getElementById('drawer').classList.remove('open'); break;
    case 'utOp': var ju = await api('/admin/utask', { id: b.dataset.id, op: b.dataset.v }); if (ju.ok) { toast(b.dataset.v === 'approve' ? 'Approved' : 'Stopped and refunded'); loadUT(); } else fail(ju); break;
    case 'tog':
      var k = b.dataset.k, v = {};
      if (k.indexOf('f.') === 0) { v.features = {}; v.features[k.slice(2)] = !cfg.settings.features[k.slice(2)]; } else v[k] = !cfg.settings[k];
      if (await saveCfg('settings', v)) { toast('Updated'); render(); } break;
    case 'addCh': if (await saveCfg('channels', cfg.channels.concat([{ id: rid(), name: 'New channel', link: 'https://t.me/yourchannel' }]))) render(); break;
    case 'saveCh': var v1 = rowVals(row); if (await saveCfg('channels', replaceItem(cfg.channels, id, { name: v1.name, link: v1.link }))) { toast('Saved'); render(); } break;
    case 'delCh': if (await saveCfg('channels', cfg.channels.filter(function (x) { return x.id !== id; }))) { toast('Deleted'); render(); } break;
    case 'addTask': if (await saveCfg('tasks', cfg.tasks.concat([{ id: rid(), title: 'New task', reward: 0.01, link: 'https://t.me/telegram', active: true }]))) render(); break;
    case 'saveTask': var v2 = rowVals(row); if (await saveCfg('tasks', replaceItem(cfg.tasks, id, { title: v2.title, reward: v2.reward, link: v2.link, active: v2.active }))) { toast('Saved'); render(); } break;
    case 'delTask': if (await saveCfg('tasks', cfg.tasks.filter(function (x) { return x.id !== id; }))) { toast('Deleted'); render(); } break;
    case 'addAd': if (await saveCfg('ads', cfg.ads.concat([{ id: rid(), title: 'New ad', text: 'Ad text', link: 'https://t.me/telegram', active: true }]))) render(); break;
    case 'saveAd': var v3 = rowVals(row); if (await saveCfg('ads', replaceItem(cfg.ads, id, { title: v3.title, text: v3.text, link: v3.link, active: v3.active }))) { toast('Saved'); render(); } break;
    case 'delAd': if (await saveCfg('ads', cfg.ads.filter(function (x) { return x.id !== id; }))) { toast('Deleted'); render(); } break;
    case 'send':
      var ti = document.getElementById('bc_t').value.trim(), bo = document.getElementById('bc_b').value.trim();
      if (!ti || !bo) return toast('Title and message are required');
      if (await saveCfg('inapp', cfg.inapp.concat([{ id: rid(), title: ti, body: bo, time: Date.now() }]))) { toast('Broadcast sent'); render(); } break;
    case 'delBc': if (await saveCfg('inapp', cfg.inapp.filter(function (x) { return x.id !== id; }))) { toast('Deleted'); render(); } break;
    case 'moreUsers': loadUsers(true); break;
    case 'ban': j = await api('/admin/user', { id: id, op: b.dataset.v }); if (j.ok) { toast('Updated'); loadUsers(false); } else fail(j); break;
    case 'setbal':
      var nv = prompt('New balance for this user:', b.dataset.b); if (nv === null) return;
      nv = parseFloat(nv); if (isNaN(nv) || nv < 0) return toast('Invalid number');
      j = await api('/admin/user', { id: id, op: 'balance', value: nv }); if (j.ok) { toast('Balance updated'); loadUsers(false); } else fail(j); break;
    case 'delUser': if (confirm('Delete this user permanently?')) { j = await api('/admin/user', { id: id, op: 'delete' }); if (j.ok) { toast('User deleted'); loadUsers(false); } else fail(j); } break;
    case 'pf': payFilter = b.dataset.v; render(); break;
    case 'payout': j = await api('/admin/payout', { id: id, op: b.dataset.v }); if (j.ok) { toast(b.dataset.v === 'paid' ? 'Marked as paid' : 'Rejected and refunded'); render(); } else fail(j); break;
    case 'deposit': j = await api('/admin/deposit', { id: id, op: b.dataset.v }); if (j.ok) { toast(b.dataset.v === 'approve' ? 'Deposit approved and credited' : 'Deposit rejected'); render(); } else fail(j); break;
    case 'addFund':
      var f = rowVals(document.getElementById('fundForm'));
      if (!f.uid || !f.amount) return toast('Enter a user ID and an amount');
      j = await api('/admin/fund', { uid: f.uid.trim(), amount: f.amount, note: f.note }); if (j.ok) { toast('Fund added'); render(); } else fail(j); break;
    case 'saveSet':
      if (await saveCfg('settings', rowVals(document.getElementById('setForm')))) { toast('Settings saved'); render(); } break;
  }
});
document.addEventListener('input', function (e) {
  if (e.target.id === 'q') { q = e.target.value; clearTimeout(qT); qT = setTimeout(function () { loadUsers(false); }, 350); }
});
render();
})();

