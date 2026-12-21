(function () {
'use strict';
var D = DB, root = document.getElementById('root');
var db = D.reload(), view = 'dash', q = '', payFilter = 'pending';
var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
var r8 = function (x) { return +(+x).toFixed(8); };
var trim = function (x) { return (+x).toFixed(8).replace(/0+$/, '').replace(/\.$/, '') || '0'; };
var authed = function () { try { return sessionStorage.getItem('a2z_admin') === '1'; } catch (e) { return false; } };
var toastT;
function toast(m) { var el = document.getElementById('toast'); el.textContent = m; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(function () { el.classList.remove('show'); }, 2000); }
function mut(fn, msg) { db = D.reload(); fn(db); D.save(); render(); if (msg) toast(msg); }
function users() { return Object.keys(db.users).map(function (k) { return db.users[k]; }); }
function rowVals(el) {
  var o = {};
  el.querySelectorAll('[name]').forEach(function (i) { o[i.name] = i.type === 'checkbox' ? i.checked : i.type === 'number' ? (parseFloat(i.value) || 0) : i.value; });
  return o;
}
function sw(on, a, extra) { return '<button class="sw ' + (on ? 'on' : '') + '" data-a="' + a + '" ' + (extra || '') + '></button>'; }
function field(label, name, val, type, step) {
  return '<label class="f"><span>' + label + '</span><input name="' + name + '" type="' + (type || 'text') + '"' + (step ? ' step="' + step + '"' : '') + ' value="' + esc(val) + '"></label>';
}

/* ---------- login ---------- */
function login() {
  root.innerHTML = '<div class="login"><div class="box"><div class="logo">₮</div><h1>A2Z Admin Panel</h1><p>Sign in to control the app</p>' +
    '<input id="pw" type="password" placeholder="Password" style="margin-bottom:12px" autocomplete="current-password"><button class="btn" style="width:100%" data-a="login">Sign in</button>' +
    '<p style="margin:14px 0 0;font-size:12px">Demo password: <b>admin123</b> (change it in Settings)</p></div></div>';
  var pw = document.getElementById('pw'); pw.focus();
  pw.addEventListener('keydown', function (e) { if (e.key === 'Enter') doLogin(); });
}
function doLogin() {
  db = D.reload();
  if (document.getElementById('pw').value === db.settings.adminPass) { try { sessionStorage.setItem('a2z_admin', '1'); } catch (e) {} render(); }
  else toast('Wrong password');
}

/* ---------- views ---------- */
var NAV = [['dash', '📊', 'Dashboard'], ['control', '🎛', 'App Control'], ['broadcast', '📣', 'Broadcast'], ['ads', '📺', 'Ads'], ['users', '👥', 'Users'], ['payouts', '💸', 'Payout & Add Fund'], ['tasks', '✅', 'Tasks'], ['settings', '⚙️', 'Settings']];
function render() {
  if (!authed()) return login();
  db = D.reload();
  var pend = db.payouts.filter(function (p) { return p.status === 'pending'; }).length;
  var body = { dash: vDash, control: vControl, broadcast: vBroadcast, ads: vAds, users: vUsers, payouts: vPayouts, tasks: vTasks, settings: vSettings }[view]();
  root.innerHTML = '<div class="layout"><aside><div class="brand"><i>₮</i>A2Z Admin</div>' +
    NAV.map(function (n) { return '<button class="nav ' + (view === n[0] ? 'on' : '') + '" data-a="nav" data-v="' + n[0] + '">' + n[1] + ' ' + n[2] + (n[0] === 'payouts' && pend ? '<span class="n">' + pend + '</span>' : '') + '</button>'; }).join('') +
    '<div class="sp"></div><button class="nav" data-a="logout">🚪 Sign out</button></aside><main>' + body + '</main></div>';
}

function vDash() {
  var us = users().filter(function (u) { return !u.demo; }), all = users();
  var miners = all.filter(function (u) { return u.mining && u.mining.active; }).length;
  var bal = all.reduce(function (a, u) { return a + u.balance; }, 0);
  var pend = db.payouts.filter(function (p) { return p.status === 'pending'; });
  var pendAmt = pend.reduce(function (a, p) { return a + p.amount; }, 0);
  var paid = db.payouts.filter(function (p) { return p.status === 'paid'; }).reduce(function (a, p) { return a + p.amount; }, 0);
  var c = esc(db.settings.currency);
  function st(v, l) { return '<div class="stat"><b>' + v + '</b><span>' + l + '</span></div>'; }
  var recent = all.slice().sort(function (a, b) { return b.created - a.created; }).slice(0, 6).map(function (u) { return '<div class="trow"><div><b>' + esc(u.name) + '</b><small class="mono">' + esc(u.id) + '</small></div><span>' + trim(u.balance) + ' ' + c + '</span></div>'; }).join('');
  return '<h2>Dashboard</h2><p class="hint">Live overview of your app</p><div class="grid">' +
    st(us.length, 'Real users (' + all.length + ' incl. demo)') + st(miners, 'Active miners') + st(trim(bal) + ' ' + c, 'Total user balance') +
    st(pend.length, 'Pending payouts · ' + trim(pendAmt) + ' ' + c) + st(trim(paid) + ' ' + c, 'Total paid out') +
    st(all.reduce(function (a, u) { return a + u.invites; }, 0), 'Total invites') + '</div><div class="panel"><h3>Newest users</h3>' + (recent || '<p class="hint">No users yet</p>') + '</div>';
}

function vControl() {
  var s = db.settings, F = s.features;
  function t(label, sub, on, a, k) { return '<div class="trow"><div><b>' + label + '</b><small>' + sub + '</small></div>' + sw(on, a, 'data-k="' + k + '"') + '</div>'; }
  return '<h2>App Control</h2><p class="hint">Switch features and the whole app on or off instantly</p>' +
    '<div class="panel"><h3>Global</h3>' + t('Maintenance mode', 'Blocks every user with a maintenance screen', s.maintenance, 'tog', 'maintenance') +
    t('Force channel join', 'Users must open all channels on first launch', s.forceJoin, 'tog', 'forceJoin') + '</div>' +
    '<div class="panel"><h3>Sections</h3>' + t('Mining', 'Home mining card', F.mining, 'tog', 'f.mining') + t('Game card', 'Coming-soon game card on Home', F.game, 'tog', 'f.game') +
    t('Tasks', 'Tasks tab', F.tasks, 'tog', 'f.tasks') + t('Invite', 'Invite & leaderboard tab', F.invite, 'tog', 'f.invite') + '</div>' +
    '<div class="panel"><h3>Required channels</h3>' + db.channels.map(function (c) {
      return '<div class="rowf chs" data-id="' + c.id + '">' + field('Name', 'name', c.name).replace('<label class="f">', '<label class="f" style="margin:0">') + field('Link', 'link', c.link) + '<button class="btn sm" data-a="saveCh">Save</button><button class="btn sm bad" data-a="delCh">Delete</button></div>';
    }).join('') + '<button class="btn sec" style="margin-top:12px" data-a="addCh">+ Add channel</button></div>' +
    '<div class="panel"><h3>Danger zone</h3><button class="btn bad" data-a="reset">Reset all demo data</button></div>';
}

function vBroadcast() {
  var list = db.broadcasts.slice().reverse().map(function (b) {
    return '<div class="trow"><div><b>' + esc(b.title) + '</b><small>' + esc(b.body) + '</small><small>' + new Date(b.time).toLocaleString() + '</small></div><button class="btn sm bad" data-a="delBc" data-id="' + b.id + '">Delete</button></div>';
  }).join('');
  return '<h2>Broadcast System</h2><p class="hint">Send an in-app message. Users see it as a popup (if notifications are on) and in the bell inbox.</p>' +
    '<div class="panel"><div id="bcForm"><label class="f"><span>Title</span><input id="bc_t" placeholder="New task available!"></label><label class="f" style="display:block;margin-top:12px"><span>Message</span><textarea id="bc_b"></textarea></label></div><button class="btn" style="margin-top:12px" data-a="send">Send to all users</button></div>' +
    '<div class="panel"><h3>History</h3>' + (list || '<p class="hint">Nothing sent yet</p>') + '</div>';
}

function vAds() {
  return '<h2>Ads System</h2><p class="hint">The first active ad is shown as a banner on the Home screen</p><div class="panel">' +
    db.ads.map(function (a) {
      return '<div class="rowf ads" data-id="' + a.id + '">' + field('Title', 'title', a.title) + field('Text', 'text', a.text) + field('Link', 'link', a.link) +
        '<label class="tg"><input type="checkbox" name="active" style="width:auto" ' + (a.active ? 'checked' : '') + '>Active</label><button class="btn sm" data-a="saveAd">Save</button><button class="btn sm bad" data-a="delAd">Delete</button></div>';
    }).join('') + '<button class="btn sec" style="margin-top:12px" data-a="addAd">+ New ad</button></div>';
}

function userRows() {
  var s = q.toLowerCase(), c = esc(db.settings.currency);
  var rows = users().filter(function (u) { return !s || (u.id + ' ' + u.name + ' ' + u.username).toLowerCase().indexOf(s) >= 0; }).sort(function (a, b) { return b.created - a.created; }).slice(0, 200);
  return rows.map(function (u) {
    return '<tr><td><b>' + esc(u.name) + '</b>' + (u.demo ? ' <span class="tag pending">demo</span>' : '') + '<div class="mono">' + esc(u.id) + '</div></td><td>' + trim(u.balance) + ' ' + c + '</td><td>' + trim(u.pending) + '</td><td>' + u.invites + '</td><td class="mono">' + esc(u.wallet && u.wallet.address || '—') + '</td>' +
      '<td>' + (u.banned ? '<span class="tag ban">banned</span>' : '<span class="tag ok">active</span>') + '</td><td><div class="acts"><button class="btn sm sec" data-a="ban" data-id="' + esc(u.id) + '">' + (u.banned ? 'Unban' : 'Ban') + '</button><button class="btn sm sec" data-a="setbal" data-id="' + esc(u.id) + '">Balance</button><button class="btn sm bad" data-a="delUser" data-id="' + esc(u.id) + '">Delete</button></div></td></tr>';
  }).join('') || '<tr><td colspan="7" class="hint">No users</td></tr>';
}
function vUsers() {
  return '<h2>User Manage</h2><p class="hint">Search, ban, edit balances or remove users</p><div class="panel"><input id="q" placeholder="Search by name, username or ID" value="' + esc(q) + '" style="margin-bottom:14px"><div class="scroll"><table class="tbl"><thead><tr><th>User</th><th>Balance</th><th>Mining</th><th>Invites</th><th>Wallet</th><th>Status</th><th></th></tr></thead><tbody id="utbl">' + userRows() + '</tbody></table></div></div>';
}

function vPayouts() {
  var c = esc(db.settings.currency);
  var list = db.payouts.filter(function (p) { return payFilter === 'all' || p.status === payFilter; });
  var rows = list.map(function (p) {
    return '<tr><td>' + new Date(p.time).toLocaleString() + '</td><td><b>' + esc(p.name) + '</b><div class="mono">' + esc(p.uid) + '</div></td><td><b>' + trim(p.amount) + ' ' + c + '</b></td><td>' + esc(p.network) + '<div class="mono">' + esc(p.address) + '</div></td><td><span class="tag ' + p.status + '">' + p.status + '</span></td><td>' +
      (p.status === 'pending' ? '<div class="acts"><button class="btn sm ok" data-a="approve" data-id="' + p.id + '">Mark paid</button><button class="btn sm bad" data-a="reject" data-id="' + p.id + '">Reject</button></div>' : '') + '</td></tr>';
  }).join('') || '<tr><td colspan="6" class="hint">No payouts</td></tr>';
  var funds = db.funds.slice(0, 10).map(function (f) { return '<div class="trow"><div><b>' + esc(f.name) + '</b><small>' + esc(f.note || '') + ' · ' + new Date(f.time).toLocaleString() + '</small></div><b>' + (f.amount >= 0 ? '+' : '') + trim(f.amount) + ' ' + c + '</b></div>'; }).join('');
  return '<h2>Payout &amp; Add Fund</h2><p class="hint">Approve withdrawals and credit balances manually</p>' +
    '<div class="warn">Marking a payout as paid only updates the record here. Send the real USDT yourself from your wallet first.</div>' +
    '<div class="panel"><div class="acts" style="margin-bottom:12px">' + ['pending', 'paid', 'rejected', 'all'].map(function (f) { return '<button class="btn sm ' + (payFilter === f ? '' : 'sec') + '" data-a="pf" data-v="' + f + '">' + f + '</button>'; }).join('') + '</div><div class="scroll"><table class="tbl"><thead><tr><th>Time</th><th>User</th><th>Amount</th><th>Address</th><th>Status</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div></div>' +
    '<div class="panel"><h3>Add fund to a user</h3><div class="form" id="fundForm"><label class="f"><span>User ID</span><input name="uid" list="ul" placeholder="start typing a name or id"></label><datalist id="ul">' + users().map(function (u) { return '<option value="' + esc(u.id) + '">' + esc(u.name) + '</option>'; }).join('') + '</datalist>' +
    field('Amount (' + db.settings.currency + ')', 'amount', '', 'number', 'any') + field('Note', 'note', '') + '</div><button class="btn" style="margin-top:12px" data-a="addFund">Add fund</button></div>' +
    '<div class="panel"><h3>Recent fund log</h3>' + (funds || '<p class="hint">Nothing yet</p>') + '</div>';
}

function vTasks() {
  return '<h2>Tasks Manage</h2><p class="hint">Users open the link, wait 6 seconds, then claim the reward</p><div class="panel">' +
    db.tasks.map(function (k) {
      return '<div class="rowf" data-id="' + k.id + '">' + field('Title', 'title', k.title) + field('Reward', 'reward', k.reward, 'number', 'any') + field('Link', 'link', k.link) +
        '<label class="tg"><input type="checkbox" name="active" style="width:auto" ' + (k.active ? 'checked' : '') + '>Active</label><button class="btn sm" data-a="saveTask">Save</button><button class="btn sm bad" data-a="delTask">Delete</button></div>';
    }).join('') + '<button class="btn sec" style="margin-top:12px" data-a="addTask">+ New task</button></div>';
}

function vSettings() {
  var s = db.settings;
  return '<h2>Settings</h2><p class="hint">Rewards, mining rate and app currency</p><div class="panel"><div class="form" id="setForm">' +
    field('App name', 'appName', s.appName) + field('App currency', 'currency', s.currency) +
    field('Reward per minute (mining)', 'perMinute', s.perMinute, 'number', 'any') + field('Reward per invite', 'perInvite', s.perInvite, 'number', 'any') +
    field('Mining session (hours)', 'sessionHours', s.sessionHours, 'number', 'any') + field('Min. amount to convert', 'minConvert', s.minConvert, 'number', 'any') +
    field('Min. withdrawal', 'minWithdraw', s.minWithdraw, 'number', 'any') + field('Bot / Mini App link', 'botLink', s.botLink) + field('Admin password', 'adminPass', s.adminPass) +
    '</div><button class="btn" style="margin-top:14px" data-a="saveSet">Save settings</button></div>' +
    '<div class="warn">Demo mode stores data in this browser only. Before launch, connect Supabase (see README) and replace this password with real admin authentication.</div>';
}

/* ---------- actions ---------- */
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-a]'); if (!b) return;
  var a = b.dataset.a, id = b.dataset.id || (b.closest('[data-id]') && b.closest('[data-id]').dataset.id), row = b.closest('[data-id]');
  switch (a) {
    case 'login': doLogin(); break;
    case 'logout': try { sessionStorage.removeItem('a2z_admin'); } catch (er) {} render(); break;
    case 'nav': view = b.dataset.v; render(); break;
    case 'tog': var k = b.dataset.k; mut(function (d) { if (k.indexOf('f.') === 0) d.settings.features[k.slice(2)] = !d.settings.features[k.slice(2)]; else d.settings[k] = !d.settings[k]; }, 'Updated'); break;
    case 'addCh': mut(function (d) { d.channels.push({ id: D.uid(), name: 'New channel', link: 'https://t.me/' }); }); break;
    case 'saveCh': var v1 = rowVals(row); mut(function (d) { var c = d.channels.filter(function (x) { return x.id === id; })[0]; if (c) { c.name = v1.name; c.link = v1.link; } }, 'Saved'); break;
    case 'delCh': mut(function (d) { d.channels = d.channels.filter(function (x) { return x.id !== id; }); }, 'Deleted'); break;
    case 'addTask': mut(function (d) { d.tasks.push({ id: D.uid(), title: 'New task', reward: 0.01, link: 'https://t.me/', active: true }); }); break;
    case 'saveTask': var v2 = rowVals(row); mut(function (d) { var t = d.tasks.filter(function (x) { return x.id === id; })[0]; if (t) { t.title = v2.title; t.reward = v2.reward; t.link = v2.link; t.active = v2.active; } }, 'Saved'); break;
    case 'delTask': mut(function (d) { d.tasks = d.tasks.filter(function (x) { return x.id !== id; }); }, 'Deleted'); break;
    case 'addAd': mut(function (d) { d.ads.push({ id: D.uid(), title: 'New ad', text: 'Ad text', link: 'https://t.me/', active: true }); }); break;
    case 'saveAd': var v3 = rowVals(row); mut(function (d) { var x = d.ads.filter(function (y) { return y.id === id; })[0]; if (x) { x.title = v3.title; x.text = v3.text; x.link = v3.link; x.active = v3.active; } }, 'Saved'); break;
    case 'delAd': mut(function (d) { d.ads = d.ads.filter(function (x) { return x.id !== id; }); }, 'Deleted'); break;
    case 'send':
      var ti = document.getElementById('bc_t').value.trim(), bo = document.getElementById('bc_b').value.trim();
      if (!ti || !bo) return toast('Title and message are required');
      mut(function (d) { d.broadcasts.push({ id: D.uid(), title: ti, body: bo, time: Date.now() }); }, 'Broadcast sent'); break;
    case 'delBc': mut(function (d) { d.broadcasts = d.broadcasts.filter(function (x) { return x.id !== id; }); }, 'Deleted'); break;
    case 'ban': mut(function (d) { var u = d.users[id]; if (u) u.banned = !u.banned; }, 'Updated'); break;
    case 'setbal':
      var cur = db.users[id] ? db.users[id].balance : 0, nv = prompt('New balance for this user:', cur);
      if (nv === null) return; nv = parseFloat(nv); if (isNaN(nv) || nv < 0) return toast('Invalid number');
      mut(function (d) { d.users[id].balance = r8(nv); }, 'Balance updated'); break;
    case 'delUser': if (confirm('Delete this user permanently?')) mut(function (d) { delete d.users[id]; }, 'User deleted'); break;
    case 'pf': payFilter = b.dataset.v; render(); break;
    case 'approve': mut(function (d) { var p = d.payouts.filter(function (x) { return x.id === id; })[0]; if (p) p.status = 'paid'; }, 'Marked as paid'); break;
    case 'reject': mut(function (d) { var p = d.payouts.filter(function (x) { return x.id === id; })[0]; if (p && p.status === 'pending') { p.status = 'rejected'; if (d.users[p.uid]) d.users[p.uid].balance = r8(d.users[p.uid].balance + p.amount); } }, 'Rejected & refunded'); break;
    case 'addFund':
      var f = rowVals(document.getElementById('fundForm'));
      if (!db.users[f.uid]) return toast('User ID not found'); if (!f.amount) return toast('Enter an amount');
      mut(function (d) { var u = d.users[f.uid]; u.balance = r8(u.balance + f.amount); d.funds.unshift({ id: D.uid(), uid: u.id, name: u.name, amount: f.amount, note: f.note, time: Date.now() }); }, 'Fund added'); break;
    case 'saveSet':
      var s = rowVals(document.getElementById('setForm'));
      if (!s.adminPass) return toast('Password cannot be empty');
      mut(function (d) { Object.keys(s).forEach(function (k) { d.settings[k] = s[k]; }); }, 'Settings saved'); break;
    case 'reset': if (confirm('Delete ALL data and restore defaults?')) { D.reset(); render(); toast('Reset done'); } break;
  }
});
document.addEventListener('input', function (e) {
  if (e.target.id === 'q') { q = e.target.value; var t = document.getElementById('utbl'); if (t) t.innerHTML = userRows(); }
});
window.addEventListener('storage', function (e) { if (e.key === 'a2z_db_v1' && authed() && (view === 'dash' || view === 'payouts' || view === 'users') && !document.activeElement.matches('input,textarea')) render(); });
render();
})();
