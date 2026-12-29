(function () {
'use strict';
var $ = function (s, r) { return (r || document).querySelector(s); };
var API = window.API, app = $('#app'), tg = window.Telegram && window.Telegram.WebApp;
var db = { settings: { appName: 'BimboRich', currency: 'USDT', perMinute: 0.00001, perInvite: 0.05, sessionHours: 3, minConvert: 0.0005, minWithdraw: 1, gameRate: 0.00000001, expireDays: 3, monetagZone: '', botLink: 'https://t.me/BimboRichBot', depositAddress: '', depositNetwork: 'TRC20', forceJoin: false, maintenance: false, features: { mining: true, game: true, tasks: true, invite: true } }, channels: [], tasks: [], ads: [], inapp: [], lb: { top: [], rank: 0 }, me: null };
var ui = { tab: 'home', pick: null, opened: {}, anim: true, wtab: 'add', wnet: 'TRC20', sheet: null, pushed: false, skew: 0, busy: false, lastActive: false, hidAt: 0 };
var r8 = function (x) { return +(+x).toFixed(8); };
var fmt = function (n, d) { return Number(n || 0).toFixed(d === undefined ? 6 : d); };
var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
var trim = function (x) { return (+x).toFixed(8).replace(/0+$/, '').replace(/\.$/, '') || '0'; };
var LANGS = I18N.LANGS, T = I18N.T;
var NETS = ['TRC20', 'BEP20', 'ERC20', 'TON'];

/* ---------- icons (24px stroke set) ---------- */
var ICO = {
  home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
  tasks: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  invite: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  settings: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
  wallet: '<path d="M20 12V8H6a2 2 0 0 1 0-4h12v4"/><path d="M4 6v12a2 2 0 0 0 2 2h14v-4"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
  down: '<path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M5 21h14"/>',
  up: '<path d="M12 21V9"/><path d="M7 14l5-5 5 5"/><path d="M5 3h14"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  check: '<path d="M20 6L9 17l-5-5"/>',
  chev: '<path d="M9 18l6-6-6-6"/>',
  back: '<path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/>',
  game: '<path d="M6 12h4M8 10v4"/><path d="M15 13h.01M18 11h.01"/><path d="M17.32 5H6.68a4 4 0 0 0-3.98 3.59C2.6 9.42 2 14.46 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.41-1.41A2 2 0 0 1 9.83 16h4.34a2 2 0 0 1 1.42.59L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.54-.6-6.58-.68-7.26A4 4 0 0 0 17.32 5z"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2z"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>',
  target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/>',
  phone: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01"/>',
  zap: '<path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  mega: '<path d="M3 11l18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  ban: '<circle cx="12" cy="12" r="10"/><path d="M4.9 4.9l14.2 14.2"/>',
  gem: '<path d="M6 3h12l4 6-10 13L2 9z"/><path d="M11 3L8 9l4 13 4-13-3-6"/><path d="M2 9h20"/>',
  share: '<path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/>',
  play: '<path d="M6 4l14 8-14 8z"/>',
  stop: '<rect x="5" y="5" width="14" height="14" rx="2"/>',
  swap: '<path d="M17 3l4 4-4 4"/><path d="M3 7h18"/><path d="M7 21l-4-4 4-4"/><path d="M21 17H3"/>',
  star: '<path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
  trend: '<path d="M22 7l-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
  cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>'
};
var ic = function (n, c) { return '<svg class="i ' + (c || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + ICO[n] + '</svg>'; };

/* ---------- identity (the server knows who we are from Telegram's signed initData) ---------- */
var qs = new URLSearchParams(location.search);
var me = function () { return db.me; };
var now = function () { return Date.now() + ui.skew; };
var lang = function () { return ui.pick || (me() && me().lang) || 'en'; };
var t = function (k, v) {
  var l = lang(), s = (T[l] && T[l][k]) || T.en[k] || k; v = v || {};
  return s.replace(/\{(\w+)\}/g, function (_, x) { return v[x] == null ? '' : v[x]; });
};

/* ---------- helpers ---------- */
var hap = function (s) { try { tg && tg.HapticFeedback && tg.HapticFeedback.impactOccurred(s || 'light'); } catch (e) {} };
var toastT;
function toast(m) { var el = $('#toast'); el.textContent = m; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(function () { el.classList.remove('show'); }, 2200); }
function openLink(u) {
  if (tg && /^https?:\/\/t\.me\//.test(u) && tg.openTelegramLink) tg.openTelegramLink(u);
  else if (tg && tg.openLink) tg.openLink(u);
  else window.open(u, '_blank', 'noopener');
}
function hue(s) { s = String(s || "?"); var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360; return h; }
function av(u, cls) {
  var ini = esc((u.name || '?').trim().charAt(0).toUpperCase());
  return '<div class="av ' + (cls || '') + '" style="--h:' + hue(u.id || u.name) + '">' + (u.photo ? '<img src="' + esc(u.photo) + '" alt="">' : ini) + '</div>';
}

/* ---------- theme / language ---------- */
var mq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : { matches: false };
function applyTheme() {
  var u = me(), m = u ? u.theme : 'system';
  if (u) { try { localStorage.setItem('bimbo_theme', m); } catch (e) {} } else { try { m = localStorage.getItem('bimbo_theme') || 'system'; } catch (e) {} }
  if (m === 'system') m = (tg && tg.colorScheme) ? tg.colorScheme : (mq.matches ? 'dark' : 'light');
  document.documentElement.dataset.theme = m;
  if (tg) { var bgc = m === 'dark' ? '#000000' : '#f2f2f7'; try { tg.setBackgroundColor(bgc); tg.setHeaderColor(bgc); tg.setBottomBarColor(bgc); } catch (e) {} }
  var meta = $('meta[name=theme-color]'); if (meta) meta.content = m === 'dark' ? '#000000' : '#f2f2f7';
}
function applyLang() { var l = lang(); document.documentElement.lang = l; document.documentElement.dir = l === 'ur' ? 'rtl' : 'ltr'; }
if (mq.addEventListener) mq.addEventListener('change', applyTheme);

/* ---------- mining (the server is the source of truth; this only computes what to show) ---------- */
function eff(u) {
  var m = u.mining, p = u.pending, act = m.active, last = m.lastTick, s = db.settings;
  if (act) {
    var end = m.start + s.sessionHours * 3600e3, n = Math.min(now(), end), mins = Math.floor((n - last) / 60000);
    if (mins > 0) { p = r8(p + mins * s.perMinute); last += mins * 60000; }
    if (now() >= end) act = false;
  }
  if (!act && m.start && s.expireDays > 0 && p > 0 && now() > m.start + s.expireDays * 86400e3) p = 0;
  return { pending: p, active: act, lastTick: last };
}
function hms(ms) {
  ms = Math.max(0, ms); var s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); s = s % 60;
  return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
}

/* ---------- screens ---------- */
function A() { return ui.anim ? 'rise' : ''; }
function gate(icon, msg) {
  app.innerHTML = '<div class="shell center"><div class="hero ' + A() + '"><div class="logo">' + ic(icon) + '</div><h1>' + esc(msg) + '</h1></div></div>';
  ui.anim = false;
}
function render() {
  var u = me(); if (!u) return; applyTheme(); applyLang();
  if (db.settings.maintenance) return gate('wrench', t('maint'));
  if (u.banned) return gate('ban', t('banned'));
  if (!u.lang) return viewLang();
  if (db.settings.forceJoin && db.channels.length && !u.joined) return viewJoin();
  viewMain();
}

function langList(action, cur) {
  return LANGS.map(function (l) {
    return '<button class="lrow ' + (cur === l[0] ? 'sel' : '') + '" data-a="' + action + '" data-v="' + l[0] + '"><span class="cc">' + l[1] + '</span><span class="ln"><b>' + l[2] + '</b><small>' + l[3] + '</small></span><i class="chk"></i></button>';
  }).join('');
}
function viewLang() {
  var cur = ui.pick;
  app.innerHTML = '<div class="shell center"><div class="hero ' + A() + '"><div class="logo">' + ic('gem') + '</div><h1>' + t('pick_lang') + '</h1><p class="sub">' + esc(db.settings.appName) + '</p></div>' +
    '<div class="list ' + A() + '" style="--d:.08s">' + langList('pick', cur) + '</div>' +
    '<button class="cta ' + A() + '" style="--d:.14s" data-a="langOk" ' + (cur ? '' : 'disabled') + '>' + t('cont') + '</button></div>';
  ui.anim = false;
}
function viewJoin() {
  var chs = db.channels, all = chs.every(function (c) { return ui.opened[c.id]; });
  app.innerHTML = '<div class="shell center"><div class="hero ' + A() + '"><div class="logo">' + ic('mega') + '</div><h1>' + t('join_t') + '</h1><p class="sub">' + t('join_s') + '</p></div>' +
    '<div class="list ' + A() + '" style="--d:.08s">' + chs.map(function (c) {
      var o = ui.opened[c.id];
      return '<div class="trow"><div class="ti">' + ic('mega') + '</div><div class="tt"><b>' + esc(c.name) + '</b></div><button class="tb ' + (o ? 'done' : '') + '" data-a="ch" data-v="' + c.id + '">' + (o ? ic('check') : t('join_btn')) + '</button></div>';
    }).join('') + '</div>' +
    '<button class="cta ' + A() + '" style="--d:.14s" data-a="joinOk" ' + (all ? '' : 'disabled') + '>' + (all ? t('verify') : t('verify_h')) + '</button></div>';
  ui.anim = false;
}

function viewMain() {
  var u = me();
    var c = esc(db.settings.currency);
  app.innerHTML = '<div class="shell"><header class="top prof ' + A() + '"><div class="avr">' + av(u, 'lg') + '</div>' +
    '<div class="pcol"><span class="npill">' + esc(u.name) + '</span><div class="bline"><span class="cur">' + ic('gem') + '</span><div><b><span id="bal">' + fmt(u.balance, 6) + '</span> ' + c + '</b><small>' + t('balance') + '</small></div></div></div>' +
    '<div class="rcol"><span class="lvl">' + ic('star', 'sm') + t('level') + ' ' + level(u) + '</span>' +
    '<button class="ib sm" data-a="bell" aria-label="' + t('msgs') + '">' + ic('bell') + '' + '</button></div></header><main id="view"></main>' +
    '<nav class="tabs">' + ['home', 'tasks', 'invite', 'settings'].map(function (k) {
      return '<button class="tab ' + (ui.tab === k ? 'on' : '') + '" data-a="tab" data-v="' + k + '">' + ic(k) + '<span>' + t(k) + '</span></button>';
    }).join('') + '</nav></div>';
  renderTab();
  if (!u.toured && !ui.touring && !$('#sheet')) { ui.touring = true; setTimeout(tourSheet, 350); }
}
function unreadCount() {
  var u = me(); if (!u) return 0;
  return db.inapp.filter(function (b) { return u.seen.indexOf(b.id) < 0; }).length + (u.notes || []).filter(function (n) { return !n.read; }).length;
}
function updBell() {
  var b = $('[data-a=bell]'); if (!b) return;
  var o = b.querySelector('.cnt'), n = unreadCount();
  if (!n) { if (o) o.remove(); return; }
  if (!o) { o = document.createElement('i'); o.className = 'cnt'; b.appendChild(o); }
  o.textContent = n > 99 ? '99+' : String(n);
}
function renderTab() {
  var u = me(), v = $('#view'); if (!v) return;
  ui.lastActive = eff(u).active;
  var h = ui.tab === 'home' ? viewHome(u) : ui.tab === 'tasks' ? viewTasks(u) : ui.tab === 'invite' ? viewInvite(u) : viewSettings(u);
  v.innerHTML = h; ui.anim = false;
  document.querySelectorAll('.tab').forEach(function (b) { b.classList.toggle('on', b.dataset.v === ui.tab); });
  live(true); syncBack(); updBell();
}
function off() { return '<div class="card empty rise">' + ic('lock', 'big') + '<br>' + t('off') + '</div>'; }

function level(u) { return Math.min(5, 1 + Math.floor(u.invites / ((db.settings && db.settings.levelStep) || 3))); }
function incParts(v) { var s = (+v).toFixed(9), i = s.indexOf('.'); return [s.slice(0, i + 5), s.slice(i + 5)]; }
function incVal(u) {
  var e = eff(u), v = e.pending;
  if (e.active) v += db.settings.perMinute * Math.min(1, Math.max(0, (now() - e.lastTick) / 60000));
  return v;
}
function incomeCard(u) {
  var s = db.settings, c = esc(s.currency), on = eff(u).active, pm = s.perMinute, p = incParts(incVal(u));
  function chip(icon, v, l) { return '<span class="chip">' + ic(icon, 'sm') + '<b>' + trim(v) + '</b><small>' + l + '</small></span>'; }
  return '<section class="card inc ' + A() + '" style="--d:.04s">' +
    '<div class="irow wrap first">' + chip('clock', pm * 60, t('hr')) + chip('cal', pm * 1440, t('day')) + chip('trend', pm * 43200, t('month')) + '</div>' +
    '<div class="ihead"><span class="u">' + t('income') + ' · ' + c + '</span><span class="stt ' + (on ? 'on' : '') + '" id="stt"><i></i>' + (on ? t('st_active') : t('st_idle')) + '</span></div>' +
    '<div class="incnum"><span id="incA">' + p[0] + '</span><span class="dim" id="incB">' + p[1] + '</span></div>' +
    '<div class="irow gap"><button class="lime" data-a="convert">' + ic('trend') + t('claim_profit') + '</button><button class="dark" data-a="how">' + ic('help') + t('how_earn') + '</button></div>' +
    '<p class="ihint">' + t('hint_inc', { r: trim(pm) + ' ' + s.currency }) + '</p>' +
    '<div class="prog"><div class="bar"><i id="bar"></i></div><div class="pl"><span id="elp">' + (on ? '' : idleNote(u)) + '</span><span id="left">' + s.sessionHours + 'h</span></div></div>' +
    (on ? '<button class="mbtn stop" data-a="stop">' + ic('stop') + t('stop') + '</button>' : '<button class="mbtn" data-a="mine">' + ic('zap') + t('start') + '</button>') +
    '</section>';
}
function idleNote(u) {
  var s = db.settings, m = u.mining, e = eff(u);
  if (!e.active && m.start && s.expireDays > 0 && e.pending > 0) {
    var left = m.start + s.expireDays * 86400e3 - now();
    if (left > 0) return t('warn_exp', { t: hms(left) });
  }
  return t('ready');
}
function bars(on) { return '<div class="bars ' + (on ? 'on' : '') + '">' + [38, 55, 44, 70, 52, 86, 64].map(function (h, i) { return '<i style="height:' + h + '%;--i:' + i + '"></i>'; }).join('') + '</div>'; }
function twoCards(u) {
  var s = db.settings, c = esc(s.currency), on = eff(u).active;
  return '<div class="duo ' + A() + '" style="--d:.1s">' +
    '<div class="bc pc"><div class="bi">' + ic('gem') + '</div><small>' + t('pending') + '</small><b><span id="pbal">' + fmt(eff(u).pending, 6) + '</span></b><span class="rate">' + trim(s.perMinute * 1440) + ' ' + c + ' / ' + t('day') + '</span>' + bars(on) + '</div>' +
    '<div class="bc mc"><div class="bi">' + ic('wallet') + '</div><small>' + t('balance') + '</small><b id="bal2">' + fmt(u.balance, 6) + '</b><span class="rate">' + c + '</span>' + bars(false) + '</div></div>' +
    '<div class="duo btns ' + A() + '" style="--d:.14s"><button class="blue" data-a="wadd">' + ic('down') + t('add_fund') + '</button><button class="lime" data-a="wpay">' + ic('up') + t('payout') + '</button></div>';
}

function viewHome(u) {
  var s = db.settings, F = s.features;
  var ad = db.ads.filter(function (a) { return a.active; })[0];
  return (F.mining ? incomeCard(u) + twoCards(u) : '') +
    (F.game ? '<section class="gcard tap ' + A() + '" style="--d:.18s" data-a="game"><div class="gc-l"><span class="gc-tag">' + t('game').toUpperCase() + '</span><b>Dino Run</b><small>' + t('game_s') + '</small><div class="gc-row"><span class="gc-chip">+' + (db.settings.gameRate || 0.00000001).toFixed(8) + ' ' + t('g_per') + '</span></div><span class="gc-play"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>' + t('g_play') + '</span></div><div class="gc-r"><i class="gc-moon"></i>' + DINO_SVG + '<i class="gc-gr"></i><i class="gc-cac"></i></div></section>' : '') +
    (ad ? '<a class="card ad ' + A() + '" style="--d:.22s" data-a="ad" data-v="' + esc(ad.link) + '"><span class="tag">' + t('ad') + '</span><div style="flex:1"><b>' + esc(ad.title) + '</b><small>' + esc(ad.text) + '</small></div>' + ic('chev', 'go') + '</a>' : '');
}
function howSheet() {
  var S = db.settings, v = { r: trim(S.perMinute) + ' ' + S.currency, h: S.sessionHours, e: S.expireDays, m: trim(S.minConvert) + ' ' + S.currency, i: trim(S.perInvite) + ' ' + S.currency, w: trim(S.minWithdraw) + ' ' + S.currency };
  var rows = [['zap', 'how_1'], ['clock', 'how_2'], ['trend', 'how_3'], ['target', 'how_4'], ['gift', 'how_5'], ['up', 'how_6'], ['down', 'how_7']].map(function (r, i) {
    return '<div class="trow"><div class="ti">' + ic(r[0]) + '</div><div class="tt"><b class="hw">' + (i + 1) + '. ' + esc(t(r[1], v)) + '</b></div></div>';
  }).join('');
  sheet('<h3>' + t('how_t') + '</h3><div class="list">' + rows + '</div><button class="cta" data-a="close">' + t('cont') + '</button>', 'how');
}
function tourSheet() {
  var rows = [['home', 'home', 'tour_1'], ['tasks', 'tasks', 'tour_2'], ['invite', 'invite', 'tour_3'], ['wallet', 'wallet', 'tour_4'], ['bell', 'msgs', 'tour_5'], ['settings', 'settings', 'tour_6']].map(function (r) {
    return '<div class="trow"><div class="ti">' + ic(r[0]) + '</div><div class="tt"><b>' + t(r[1]) + '</b><small>' + esc(t(r[2]).replace(/^[^:\uff1a]{1,40}[:\uff1a]\s*/, '')) + '</small></div></div>';
  }).join('');
  sheet('<div class="tour"><h3>' + t('tour_t') + '</h3><div class="list">' + rows + '</div><button class="cta" data-a="tourOk">' + t('cont') + '</button></div>', 'tour');
}

function viewTasks(u) {
  if (!db.settings.features.tasks) return off();
  var c = esc(db.settings.currency), list = db.tasks.filter(function (x) { var st = u.tasks[x.id]; return x.active && !(st && st.state === 'claimed'); }), nw = now();
  var rows = list.map(function (k) {
    var st = u.tasks[k.id], btn;
    if (st && st.state === 'claimed') btn = '<span class="tb done">' + ic('check') + t('done') + '</span>';
    else if (st && st.state === 'started') {
      var left = Math.ceil((6000 - (nw - st.at)) / 1000);
      btn = left > 0 ? '<button class="tb wait" disabled>' + left + 's</button>' : '<button class="tb claim" data-a="claim" data-v="' + k.id + '">' + t('claim') + '</button>';
    } else btn = '<button class="tb" data-a="task" data-v="' + k.id + '">' + t('go') + '</button>';
    return '<div class="trow"><div class="ti">' + ic('target') + '</div><div class="tt"><b>' + esc(k.title) + '</b><small>+' + trim(k.reward) + ' ' + c + '</small></div>' + btn + '</div>';
  }).join('');
  return '<div class="th ' + A() + '"><h2 class="lt">' + t('tasks') + '</h2><button class="tb" data-a="ctOpen">' + ic('star', 'sm') + t('create_task') + '</button></div><p class="sub ' + A() + '">' + t('tasks_s') + '</p><div class="list ' + A() + '" style="--d:.06s">' + (rows || '<div class="empty">' + t('none') + '</div>') + '</div>';
}

function ctaskSheet() {
  var u = me(), S = db.settings, c = esc(S.currency), need = trim(S.taskMinBalance) + ' ' + S.currency;
  var enough = u.balance >= S.taskMinBalance;
  sheet('<h3>' + t('create_task') + '</h3>' +
    '<p class="note">' + ic('info', 'sm') + (enough ? t('ct_note') : t('ct_need', { m: need })) + '</p>' +
    '<div class="msg wbal"><small>' + t('balance') + '</small><b>' + fmt(u.balance, 6) + ' ' + c + '</b></div>' +
    '<label class="fld"><span>' + t('ct_title') + '</span><input id="c_title" maxlength="60" autocomplete="off"></label>' +
    '<label class="fld"><span>' + t('ct_link') + '</span><input id="c_link" inputmode="url" autocomplete="off" placeholder="https://t.me/..."></label>' +
    '<label class="fld"><span>' + t('ct_reward') + ' (' + c + ', min ' + trim(S.taskMinReward) + ')</span><input id="c_rew" type="number" inputmode="decimal" step="any" value="' + trim(Math.max(S.taskMinReward, 0.01)) + '"></label>' +
    '<label class="fld"><span>' + t('ct_budget_l') + ' (' + c + ', min ' + trim(S.taskMinBalance) + ')</span><input id="c_bud" type="number" inputmode="decimal" step="any" value="' + trim(S.taskMinBalance) + '"></label>' +
    '<p class="note" id="c_hint"></p>' +
    '<button class="cta" data-a="ctSubmit" ' + (enough ? '' : 'disabled') + '>' + t('ct_submit') + '</button>' +
    '<h4 class="sec">' + t('my_tasks') + '</h4><div id="myT"><div class="ld"></div></div>', 'ctask');
  ctHint(); loadMyTasks();
}
function ctHint() {
  var h = $('#c_hint'); if (!h) return;
  var r = parseFloat($('#c_rew').value), b = parseFloat($('#c_bud').value), n = r > 0 ? Math.floor(b / r + 1e-9) : 0;
  h.textContent = n > 0 ? t('ct_hint', { b: trim(b) + ' ' + db.settings.currency, n: n }) : '';
}
function loadMyTasks() {
  API.call('utask_mine', {}, { timeout: 30000 }).then(function (r) {
    var el = $('#myT'); if (!el) return;
    var stl = { pending: 'st_review', active: 'st_active', done: 'st_done', cancelled: 'st_cancelled', rejected: 'st_rejected' };
    var c = esc(db.settings.currency);
    el.innerHTML = r.ok && r.rows.length ? '<div class="list" style="margin:0">' + r.rows.map(function (x) {
      var open = x.status === 'pending' || x.status === 'active';
      return '<div class="trow"><div class="tt"><b>' + esc(x.title) + '</b><small style="color:var(--sub)">' + x.done + '/' + x.slots + ' · ' + trim(x.reward) + ' ' + c + ' · ' + t(stl[x.status] || 'st_review') + '</small></div>' +
        (open ? '<button class="tb wait" data-a="ctCancel" data-v="' + esc(x.id) + '">' + t('ct_cancel') + '</button>' : '') + '</div>';
    }).join('') + '</div>' : '<div class="empty">' + t('none') + '</div>';
  });
}
function viewInvite(u) {
  if (!db.settings.features.invite) return off();
  var s = db.settings, c = esc(s.currency), link = refUrl(u.id);
  if (!db.refs || db.refs.total !== u.invites) { if (!db.refsBusy) { db.refsBusy = true; API.call('refs', {}, { timeout: 30000 }).then(function (r) { db.refsBusy = false; db.refs = r && r.ok ? r : { total: u.invites, list: [], err: 1 }; if (ui.tab === 'invite') renderTab(); }, function () { db.refsBusy = false; db.refs = { total: u.invites, list: [], err: 1 }; if (ui.tab === 'invite') renderTab(); }); } }
  var rl = db.refs && db.refs.list || [];
  var list = rl.length ? rl.map(function (x, i) { return '<div class="rrow">' + av(x, 'sm') + '<div class="nm">' + esc(x.name) + '<small>' + (x.ok === false ? t('ref_wait') : t('joined') + ' ' + new Date(x.time).toLocaleDateString()) + '</small></div><div class="pt"' + (x.ok === false ? ' style="color:var(--sub);font-weight:600"' : '') + '>' + (x.ok === false ? '...' : '+' + trim(s.perInvite)) + '</div></div>'; }).join('')
    : '<div class="empty" style="padding:26px 18px;text-align:center;color:var(--sub);font-size:14px;line-height:1.5">' + (db.refs ? (db.refs.err ? '<button class="tb" data-a="refsRetry">' + t('retry') + '</button>' : t('no_refs', { r: trim(s.perInvite) + ' ' + s.currency })) : '...') + '</div>';
  return '<section class="card invhero ' + A() + '"><div class="em">' + ic('gift') + '</div><h3>' + t('inv_t') + '</h3><p>' + t('inv_s', { r: trim(s.perInvite) + ' ' + s.currency }) + '</p>' +
    '<div class="linkbox">' + esc(link) + '</div><div class="row"><button data-a="copy">' + ic('copy') + t('copy') + '</button><button data-a="share">' + ic('share') + t('share') + '</button></div></section>' +
    '<div class="stats ' + A() + '" style="--d:.06s"><div class="stat"><b>' + u.invites + '</b><small>' + t('invs') + '</small></div><div class="stat"><b>' + trim(u.invites * s.perInvite) + '</b><small>' + t('earned') + ' · ' + c + '</small></div></div>' +
    '<h4 class="sec">' + ic('invite', 'sm') + t('my_refs') + ' · ' + u.invites + '</h4><p style="margin:-4px 4px 10px;font-size:13px;line-height:1.45;color:var(--sub)">' + t('ref_rule') + '</p><div class="list ' + A() + '" style="--d:.1s">' + list + '</div>';
}

function viewSettings(u) {
  var cur = LANGS.filter(function (l) { return l[0] === u.lang; })[0] || LANGS[0];
  function srow(icon, color, label, right, act) { return '<button class="srow" data-a="' + act + '"><span class="si" style="--c:' + color + '">' + ic(icon) + '</span><span class="sl">' + label + '</span>' + right + '</button>'; }
  return '<h2 class="lt ' + A() + '">' + t('settings') + '</h2>' +
    '<div class="list ' + A() + '" style="--d:.05s">' +
    srow('wallet', '#30d158', t('wallet'), ic('chev', 'go'), 'wallet') +
    srow('bell', '#ff453a', t('notif'), '<i class="sw ' + (u.notif ? 'on' : '') + '"></i>', 'notifToggle') +
    srow('globe', '#0a84ff', t('lang'), '<span class="sv">' + cur[2] + '</span>' + ic('chev', 'go'), 'openLang') + '</div>' +
    '<h4 class="sec">' + t('theme') + '</h4><div class="list ' + A() + '" style="--d:.1s;padding:14px 0 0"><div class="seg">' +
    [['light', 'sun', t('light')], ['dark', 'moon', t('dark')], ['system', 'phone', t('system')]].map(function (x) { return '<button class="' + (u.theme === x[0] ? 'on' : '') + '" data-a="theme" data-v="' + x[0] + '">' + ic(x[1]) + x[2] + '</button>'; }).join('') +
    '</div></div><div class="ver">' + esc(db.settings.appName) + ' · v2.0</div>';
}

/* ---------- sheets ---------- */
function sheet(html, name) {
  var o = $('#sheet'); if (o) o.remove();
  ui.sheet = name || 'x';
  var w = document.createElement('div'); w.className = 'sheet-wrap'; w.id = 'sheet';
  w.innerHTML = '<div class="back" data-a="close"></div><div class="panel"><div class="grab"></div>' + html + '</div>';
  document.body.appendChild(w); requestAnimationFrame(function () { w.classList.add('in'); });
  syncBack();
}
function closeSheet() { var w = $('#sheet'); ui.sheet = null; if (w) { w.id = 'sheet-x'; w.classList.remove('in'); setTimeout(function () { w.remove(); }, 280); } syncBack(); }

/* ---------- back button (Telegram BackButton / browser history) ---------- */
function canBack() { return !!ui.game || !!ui.sheet || ui.tab !== 'home'; }
function goBack() {
  if (ui.game) { DinoGame.close(); return; }
  if (ui.sheet) { if (ui.sheet === 'history') walletSheet(); else closeSheet(); }
  else if (ui.tab !== 'home') { ui.tab = 'home'; ui.anim = true; renderTab(); }
  syncBack();
}
function syncBack() {
  if (tg && tg.BackButton) { try { if (canBack()) tg.BackButton.show(); else tg.BackButton.hide(); } catch (e) {} }
  else if (canBack() && !ui.pushed) { try { history.pushState({ a: 1 }, ''); ui.pushed = true; } catch (e) {} }
}
if (tg && tg.BackButton) { try { tg.BackButton.onClick(goBack); } catch (e) {} }
addEventListener('popstate', function () { ui.pushed = false; if (canBack()) goBack(); });
function u0() { return me(); }
function netSel(id, cur) { return '<select id="' + id + '">' + NETS.map(function (n) { return '<option ' + (cur === n ? 'selected' : '') + '>' + n + '</option>'; }).join('') + '</select>'; }

function walletSheet() {
  var u = me(), s = db.settings, c = esc(s.currency), add = ui.wtab === 'add', body;
  if (add) {
    var addr = s.depositAddress;
    body = '<p class="note">' + ic('info', 'sm') + t('dep_note') + '</p>' +
      '<div class="fld"><span>' + t('dep_addr') + ' · ' + esc(s.depositNetwork || 'TRC20') + '</span>' +
      (addr ? '<div class="addrbox"><code>' + esc(addr) + '</code><button class="ib sm" data-a="copyAddr" aria-label="' + t('copy') + '">' + ic('copy') + '</button></div>' : '<div class="addrbox off">' + t('addr_unset') + '</div>') + '</div>' +
      '<label class="fld"><span>' + t('amount') + ' (' + c + ')</span><input id="d_amt" type="number" inputmode="decimal" step="any" placeholder="0.00"></label>' +
      '<label class="fld"><span>' + t('txid') + '</span><input id="d_tx" autocomplete="off" placeholder="0x... / T..."></label>' +
      '<button class="cta" data-a="deposit">' + ic('down') + t('submit') + '</button>';
  } else {
    body = '<label class="fld"><span>' + t('addr') + '</span><input id="w_addr" value="' + esc(u.wallet.address) + '" placeholder="T..." autocomplete="off"></label>' +
      '<label class="fld"><span>' + t('amount') + ' (min ' + trim(s.minWithdraw) + ' ' + c + ')</span><input id="w_amt" type="number" inputmode="decimal" step="any" placeholder="0.00"></label>' +
      '<button class="cta" data-a="withdraw">' + ic('up') + t('wd') + '</button>' +
      '<button class="cta ghost" data-a="saveWallet">' + t('save') + '</button>';
  }
  sheet('<div class="wh"><h3>' + t('wallet') + '</h3><button class="ib sm" data-a="history" aria-label="' + t('history') + '">' + ic('history') + '</button></div>' +
    '<div class="msg wbal"><small>' + t('balance') + '</small><b>' + fmt(u.balance, 6) + ' ' + c + '</b></div>' +
    '<div class="seg inset"><button class="' + (add ? 'on' : '') + '" data-a="wtab" data-v="add">' + ic('down') + t('add_fund') + '</button><button class="' + (!add ? 'on' : '') + '" data-a="wtab" data-v="pay">' + ic('up') + t('payout') + '</button></div>' + body, 'wallet');
}

function historySheet() {
  var head = '<div class="wh"><button class="ib sm" data-a="wallet" aria-label="' + t('back') + '">' + ic('back') + '</button><h3>' + t('history') + '</h3><span class="ib sm ghostib"></span></div>';
  sheet(head + '<div class="ld"></div>', 'history');
  API.call('history', {}, { timeout: 30000 }).then(function (r) {
    if (ui.sheet !== 'history') return;
    var c = esc(db.settings.currency), rows = r.ok ? r.rows : [];
    var stl = { pending: 'st_pending', paid: 'st_done', rejected: 'st_rejected' };
    var list = rows.map(function (x) {
      return '<div class="hitem"><div class="hico ' + x.k + '">' + ic(x.k === 'add' ? 'down' : 'up') + '</div><div class="hmid"><b>' + (x.k === 'add' ? t('add_fund') : t('payout')) + '</b><small>' + esc(x.sub === 'admin' ? t('admin_credit') : x.sub) + ' · ' + new Date(x.time).toLocaleDateString() + '</small></div><div class="hr"><b>' + (x.k === 'add' ? '+' : '-') + trim(Math.abs(x.amt)) + ' ' + c + '</b><span class="stp ' + x.st + '">' + t(stl[x.st] || 'st_pending') + '</span></div></div>';
    }).join('');
    sheet(head + (list ? '<div class="list" style="margin:0">' + list + '</div>' : '<div class="empty">' + t('none') + '</div>'), 'history');
  });
}
function allMsgs() {
  var u = me(), mine = (u.notes || []).map(function (n) { return { title: n.title, body: n.body, time: n.time }; });
  return db.inapp.slice().concat(mine).sort(function (a, b) { return b.time - a.time; });
}
function markRead() { var u = me(); u.seen = db.inapp.map(function (x) { return x.id; }); (u.notes || []).forEach(function (n) { n.read = true; }); quiet('seen', {}); updBell(); }
function msgSheet(list) {
  sheet('<h3>' + t('msgs') + '</h3>' + (list.length ? list.map(function (b) { return '<div class="msg"><b>' + esc(b.title) + '</b><p>' + esc(b.body) + '</p><small>' + new Date(b.time).toLocaleString() + '</small></div>'; }).join('') : '<div class="empty">' + t('none') + '</div>'));
}

/* ---------- confetti / bg particles ---------- */
var cv = $('#fx'), cx = cv.getContext('2d'), P = [], W, H, calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
function size() { W = cv.width = innerWidth * devicePixelRatio; H = cv.height = innerHeight * devicePixelRatio; }
size(); addEventListener('resize', size);
for (var i = 0; i < 26; i++) P.push({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.5, s: .00004 + Math.random() * .00008, a: .15 + Math.random() * .25, c: 0 });
var burst = [];
function confetti() {
  if (calm) return;
  var cols = ['#2aabee', '#7c5cff', '#30d158', '#ff9f0a', '#ff375f'];
  for (var i = 0; i < 70; i++) burst.push({ x: W / 2, y: H * .45, vx: (Math.random() - .5) * 16 * devicePixelRatio, vy: (-Math.random() * 14 - 4) * devicePixelRatio, r: (3 + Math.random() * 4) * devicePixelRatio, c: cols[i % 5], l: 1 });
}
(function loop() {
  cx.clearRect(0, 0, W, H);
  if (!calm) P.forEach(function (p) {
    p.y -= p.s * 16; if (p.y < -.02) { p.y = 1.02; p.x = Math.random(); }
    cx.globalAlpha = p.a; cx.fillStyle = '#2aabee'; cx.beginPath(); cx.arc(p.x * W, p.y * H, p.r * devicePixelRatio, 0, 6.3); cx.fill();
  });
  burst = burst.filter(function (b) { return b.l > 0; });
  burst.forEach(function (b) { b.x += b.vx; b.y += b.vy; b.vy += .5 * devicePixelRatio; b.l -= .014; cx.globalAlpha = Math.max(b.l, 0); cx.fillStyle = b.c; cx.fillRect(b.x, b.y, b.r, b.r * .6); });
  cx.globalAlpha = 1; requestAnimationFrame(loop);
})();

/* ---------- live ticker (display only, no saving) ---------- */
function live(noRender) {
  var u = me(); if (!u || !u.lang) return;
  var e = eff(u);
  if (ui.lastActive !== e.active) { ui.lastActive = e.active; if (!noRender && ui.tab === 'home' && !$('#sheet')) { renderTab(); return; } }
  var b = $('#bal'); if (b) b.textContent = fmt(u.balance, 6);
  var b2 = $('#bal2'); if (b2) b2.textContent = fmt(u.balance, 6);
  var pb = $('#pbal'); if (pb) pb.textContent = fmt(e.pending, 6);
  var bar = $('#bar');
  if (bar) {
    var left = $('#left'), elp = $('#elp'), m = u.mining, total = db.settings.sessionHours * 3600e3;
    if (e.active) {
      var el = Math.min(total, now() - m.start);
      bar.style.width = (el / total * 100).toFixed(2) + '%';
      elp.textContent = hms(el) + ' ' + t('elapsed'); left.textContent = hms(total - el) + ' ' + t('left');
    } else { bar.style.width = '0%'; left.textContent = db.settings.sessionHours + 'h'; elp.textContent = idleNote(u); }
  }
  incTick();
  if (ui.tab === 'tasks') {
    var pend = db.tasks.some(function (k) { var st = u.tasks[k.id]; return st && st.state === 'started' && now() - st.at < 7000; });
    if (pend && !noRender) renderTab();
  }
}
setInterval(function () { live(); }, 1000);
function incTick() { var A_ = $('#incA'); if (!A_) return; var u = me(); if (!u) return; var p = incParts(incVal(u)); A_.textContent = p[0]; $('#incB').textContent = p[1]; }
setInterval(incTick, 100);

/* ---------- server calls ---------- */
var ERR = { min_c: 'min_c', off: 'off', set_addr: 'set_addr', min_w: 'min_w', insuff: 'insuff', min_dep: 'min_dep', need_txid: 'need_txid', maint: 'maint', banned: 'banned', join_fail: 'join_fail', dup_tx: 'dup_tx', too_many: 'too_many', wait: 'err_wait', net: 'err_net', db: 'err_server', low_bal: 'low_bal', ct_bad: 'ct_bad', ct_budget: 'ct_budget', ct_limit: 'ct_limit', gone: 'task_gone' };
function apply(r) {
  if (r.now) ui.skew = r.now - Date.now();
  if (r.me) db.me = r.me;
  if (r.cfg) { db.settings = r.cfg.settings; db.channels = r.cfg.channels; db.tasks = r.cfg.tasks; db.ads = r.cfg.ads; db.inapp = r.cfg.inapp; }
  if (r.lb) db.lb = r.lb;
}
function act(name, body, done) {
  if (ui.busy) return;
  ui.busy = true;
  API.call(name, body, { timeout: 30000 }).then(function (r) {
    ui.busy = false; apply(r);
    if (!r.ok) {
      if (r.err === 'auth' || r.err === 'noserver') return fatal(r.err);
      toast(t(ERR[r.err] || 'err_server', { m: r.m, n: (r.failed || []).join(', ') }));
      if (r.err === 'banned' || r.err === 'maint') return render();
      if (r.me) live(true);
      return;
    }
    if (done) done(r);
  });
}
function quiet(name, body) { API.call(name, body, { timeout: 30000 }).then(function (r) { if (r.ok && r.me) db.me = r.me; }); }
function loading() { app.innerHTML = '<div class="shell center splashp"><div class="splash"><img class="slogo" src="logo.webp" alt="" onerror="this.remove()"><span class="sfb">' + ic('gem') + '</span></div></div>'; }
function fatal(err) {
  var key = err === 'noserver' ? 'err_noserver' : err === 'auth' ? 'err_auth' : 'err_net';
  app.innerHTML = '<div class="shell center"><div class="hero rise"><div class="logo">' + ic('help') + '</div><h1>' + t(key) + '</h1></div><button class="cta rise" data-a="retry">' + t('retry') + '</button></div>';
}
function loadState(first) {
  var wk = 0, t0 = Date.now(), wait = first ? 900 : 0;
  API.call('state', { ref: qs.get('ref') || '' }, { timeout: 80000 }).then(function (r) {
    clearTimeout(wk);
    var go = function () {
    if (!r.ok) return (me() && r.err !== 'auth') ? 0 : fatal(r.err);
    apply(r); render();
    if (first) setTimeout(function () { loadGame(function () {}); }, 2500); if (first) setTimeout(askWrite, 6000);
    var qt = qs.get('tab');
    if (first && qt === 'notif' && me() && me().lang) { msgSheet(allMsgs()); markRead(); }
    else if (first && qt === 'settings' && me() && me().lang) { ui.tab = 'settings'; render(); setTimeout(checkBroadcast, 800); }
    else if (first && qt === 'game' && me() && me().lang) { setTimeout(openGame, 400); }
    else setTimeout(checkBroadcast, 800);
    };
    var left = wait - (Date.now() - t0); if (left > 0) setTimeout(go, left); else go();
  });
}

/* ---------- periodic refresh (admin changes, in-app messages) ---------- */
function sig() { var u = me(); return JSON.stringify([db.settings, db.channels, db.tasks, db.ads, db.inapp.length, u.banned, u.mining.active, unreadCount()]); }
function checkBroadcast() {
  var u = me(); if (!u || !u.lang || u.banned) return;
  var un = db.inapp.filter(function (b) { return u.seen.indexOf(b.id) < 0; });
  if (un.length && u.notif && !$('#sheet')) { msgSheet(un.slice().reverse()); u.seen = db.inapp.map(function (b) { return b.id; }); quiet('seen', {}); updBell(); }
}
function refresh() {
  if (document.hidden || ui.busy || !me()) return;
  API.call('state', {}, { timeout: 30000 }).then(function (r) {
    if (!r.ok) { if (r.err === 'auth') fatal('auth'); return; }
    var before = sig(); apply(r);
    if (before !== sig()) { if (!$('#sheet')) render(); } else live(true);
    checkBroadcast();
  });
}
setInterval(refresh, 60000);
document.addEventListener('input', function (e) { if (e.target.id === 'c_rew' || e.target.id === 'c_bud') ctHint(); });
document.addEventListener('visibilitychange', function () { if (document.hidden) ui.hidAt = Date.now(); else if (Date.now() - ui.hidAt > 30000) refresh(); });

/* ---------- Monetag rewarded ad (zone id comes from the admin panel) ---------- */
var adState = {};
var DINO_SVG = '<svg class="dino-ic" viewBox="0 0 22 23" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M14 0h7v1h-7zM13 1h9v1h-9zM13 2h2v1h-2zM16 2h6v1h-6zM13 3h9v1h-9zM13 4h9v1h-9zM13 5h6v1h-6zM13 6h5v1h-5zM0 7h1v1h-1zM12 7h5v1h-5zM0 8h1v1h-1zM11 8h6v1h-6zM0 9h2v1h-2zM11 9h6v1h-6zM0 10h3v1h-3zM10 10h7v1h-7zM18 10h1v1h-1zM0 11h4v1h-4zM9 11h9v1h-9zM19 11h2v1h-2zM0 12h5v1h-5zM8 12h11v1h-11zM20 12h1v1h-1zM0 13h5v1h-5zM7 13h13v1h-13zM1 14h20v1h-20zM2 15h18v1h-18zM3 16h16v1h-16zM4 17h14v1h-14zM5 18h4v1h-4zM11 18h4v1h-4zM5 19h3v1h-3zM12 19h3v1h-3zM5 20h2v1h-2zM12 20h2v1h-2zM6 21h2v1h-2zM11 21h2v1h-2zM5 22h3v1h-3zM11 22h3v1h-3z"/></svg>';
var gameLoading = null;
function loadGame(cb) {
  if (window.DinoGame) return cb();
  if (!gameLoading) { gameLoading = []; var sc = document.createElement('script'); sc.src = 'game.js'; sc.onload = function () { var q = gameLoading; gameLoading = null; q.forEach(function (f) { f(); }); }; sc.onerror = function () { gameLoading = null; toast(t('err_net')); }; document.head.appendChild(sc); }
  gameLoading.push(cb);
}
function openGame() {
  if (ui.game) return;
  loadGame(function () { if (!ui.game) openGame2(); });
}
function openGame2() {
  ui.game = true; syncBack();
  var s = db.settings;
  DinoGame.open({
    t: t, rate: s.gameRate, currency: s.currency, ad: showAd,
    api: {
      start: function () { return API.call('game_start', {}, { timeout: 30000 }); },
      end: function (secs, cacti) { return API.call('game_end', { secs: secs, cacti: cacti || 0 }, { timeout: 30000 }).then(function (r) { if (r && r.me) { db.me = r.me; } return r; }); }
    },
    onEarn: function () { if (ui.tab === 'home') renderTab(); },
    onClose: function () { ui.game = false; syncBack(); renderTab(); }
  });
}
function showAd(done) {
  var z = String(db.settings.monetagZone || '').replace(/\D/g, '');
  if (!z) return done();
  var fn = 'show_' + z, finished = false;
  function fin() { if (finished) return; finished = true; done(); }
  function run() {
    try { var p = window[fn](); if (p && p.then) p.then(fin, fin); else fin(); } catch (e) { fin(); }
  }
  if (typeof window[fn] === 'function') return run();
  if (adState[z]) return fin();
  adState[z] = 1;
  var sc = document.createElement('script');
  sc.src = 'https://libtl.com/sdk.js'; sc.dataset.zone = z; sc.dataset.sdk = fn;
  sc.onload = function () { setTimeout(function () { if (typeof window[fn] === 'function') run(); else fin(); }, 200); };
  sc.onerror = fin;
  document.head.appendChild(sc);
  setTimeout(fin, 20000); // never block the user if the ad network is slow or blocked
}

/* ---------- actions ---------- */
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
  var a = b.dataset.a, v = b.dataset.v; hap('light');
  switch (a) {
    case 'retry': loading(); loadState(true); break;
    case 'pick': ui.pick = v; viewLang(); break;
    case 'langOk': act('prefs', { lang: ui.pick }, function () { ui.pick = null; ui.anim = true; render(); }); break;
    case 'ch': var ch = db.channels.filter(function (c) { return c.id === v; })[0]; if (ch) openLink(ch.link); ui.opened[v] = true; viewJoin(); break;
    case 'joinOk': act('join', {}, function () { ui.anim = true; render(); }); break;
    case 'refsRetry': db.refs = null; renderTab(); break;
    case 'tab': ui.tab = v; ui.anim = true; renderTab(); break;
    case 'mine':
      if (!db.settings.features.mining) return toast(t('off'));
      if (ui.adBusy || ui.busy) break;
      ui.adBusy = true; b.disabled = true; b.innerHTML = '<span class="spin"></span>' + t('loading');
      showAd(function () { ui.adBusy = false; act('mine', {}, function () { ui.anim = false; renderTab(); }); if (!ui.busy) renderTab(); });
      break;
    case 'stop': act('stop', {}, function () { renderTab(); }); break;
    case 'convert': act('convert', {}, function () { confetti(); hap('medium'); toast(t('converted')); renderTab(); }); break;
    case 'task': var k = db.tasks.filter(function (x) { return x.id === v; })[0]; if (!k) break; openLink(k.link); act('task_start', { id: v }, function () { renderTab(); }); break;
    case 'claim':
      if (ui.adBusy || ui.busy) break;
      ui.adBusy = true; b.disabled = true; b.innerHTML = '<span class="spin"></span>' + t('loading');
      showAd(function () { ui.adBusy = false; act('task_claim', { id: v }, function (r) { confetti(); hap('medium'); toast(t('task_done') + ' +' + trim(r.reward) + ' ' + db.settings.currency); renderTab(); }); if (!ui.busy) renderTab(); });
      break;
    case 'copy': copyText(refLink(), t('copied')); break;
    case 'copyAddr': copyText(db.settings.depositAddress, t('copied')); break;
    case 'share': shareLink(); break;
    case 'theme': me().theme = v; applyTheme(); renderTab(); quiet('prefs', { theme: v }); break;
    case 'notifToggle': me().notif = !me().notif; renderTab(); quiet('prefs', { notif: me().notif }); break;
    case 'openLang': sheet('<h3>' + t('lang') + '</h3><div class="list">' + langList('setLang', me().lang) + '</div>'); break;
    case 'setLang': me().lang = v; closeSheet(); render(); quiet('prefs', { lang: v }); break;
    case 'wallet': walletSheet(); break;
    case 'wadd': ui.wtab = 'add'; walletSheet(); break;
    case 'wpay': ui.wtab = 'pay'; walletSheet(); break;
    case 'how': howSheet(); break;
    case 'wtab': ui.wtab = v; walletSheet(); break;
    case 'history': historySheet(); break;
    case 'saveWallet': act('wallet', { address: $('#w_addr').value.trim(), network: u0().wallet.network }, function () { toast(t('saved')); }); break;
    case 'withdraw': doWithdraw(); break;
    case 'deposit': doDeposit(); break;
    case 'game': openGame(); break;
    case 'bell': msgSheet(allMsgs()); markRead(); break;
    case 'ad': openLink(v); break;
    case 'ctOpen': ctaskSheet(); break;
    case 'ctSubmit':
      act('utask_create', { title: $('#c_title').value, link: $('#c_link').value.trim(), reward: parseFloat($('#c_rew').value), budget: parseFloat($('#c_bud').value) }, function (r) { toast(t(r.review ? 'ct_sent' : 'ct_live')); ctaskSheet(); renderTab(); });
      break;
    case 'ctCancel': if (confirm(t('ct_cancel') + '?')) act('utask_cancel', { id: v }, function () { toast(t('st_cancelled')); ctaskSheet(); renderTab(); }); break;
    case 'tourOk': try { if (tg && tg.requestWriteAccess && !(tg.initDataUnsafe.user || {}).allows_write_to_pm) tg.requestWriteAccess(); } catch (e) {} me().toured = true; quiet('prefs', { toured: true }); closeSheet(); break;
    case 'close': closeSheet(); break;
  }
});
function doWithdraw() {
  var amt = r8(parseFloat($('#w_amt').value));
  act('withdraw', { amount: isNaN(amt) ? 0 : amt, address: $('#w_addr') ? $('#w_addr').value.trim() : '' }, function () { toast(t('wd_sent')); walletSheet(); renderTab(); });
}
function doDeposit() {
  var amt = r8(parseFloat($('#d_amt').value)), net = db.settings.depositNetwork || 'TRC20';
  act('deposit', { amount: isNaN(amt) ? 0 : amt, txid: $('#d_tx').value.trim(), network: net }, function () { toast(t('dep_sent')); historySheet(); });
}
// Opens the Mini App directly: https://t.me/<bot>?startapp=ref_ID (Main Mini App) or https://t.me/<bot>/<app>?startapp=ref_ID. The server reads the id from initData start_param.
function refUrl(id) {
  var m = String(db.settings.botLink || '').match(/t\.me\/([^\/?#]+)/), bot = m ? m[1] : 'BimboRichBot';
  return 'https://t.me/' + bot + '?start=ref_' + id;
}
function refLink() { return refUrl(me().id); }
function copyText(l, msg) {
  if (!l) return;
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(l).then(function () { toast(msg); }, function () { toast(l); });
  else { var i = document.createElement('input'); i.value = l; document.body.appendChild(i); i.select(); try { document.execCommand('copy'); toast(msg); } catch (e) { toast(l); } i.remove(); }
}
function shareLink() {
  var l = refLink(), txt = db.settings.appName;
  if (tg && tg.openTelegramLink) tg.openTelegramLink('https://t.me/share/url?url=' + encodeURIComponent(l) + '&text=' + encodeURIComponent(txt));
  else if (navigator.share) navigator.share({ title: txt, url: l }).catch(function () {});
  else copyText(l, t('copied'));
}

/* ask once a day for permission to message the user (needed for broadcasts and notifications) */
function askWrite() {
  try {
    var us = tg && tg.initDataUnsafe && tg.initDataUnsafe.user;
    if (!tg || !tg.requestWriteAccess || !us || us.allows_write_to_pm || ui.sheet || ui.game) return;
    var last = +(localStorage.getItem('bimbo_wa') || 0); if (Date.now() - last < 864e5) return;
    localStorage.setItem('bimbo_wa', String(Date.now())); tg.requestWriteAccess(function () {});
  } catch (e) {}
}

/* ---------- boot ---------- */
function applyInsets() {
  var sa = (tg && tg.safeAreaInset) || {}, ca = (tg && tg.contentSafeAreaInset) || {}, top = (sa.top || 0) + (ca.top || 0);
  document.documentElement.style.setProperty('--top', top ? (top + 8) + 'px' : 'calc(env(safe-area-inset-top) + 12px)');
}
if (tg) {
  try { tg.ready(); tg.expand(); if (tg.disableVerticalSwipes) tg.disableVerticalSwipes(); } catch (e) {}
  try { if (tg.requestFullscreen && !tg.isFullscreen) tg.requestFullscreen(); } catch (e) {}
  try { ['safeAreaChanged', 'contentSafeAreaChanged', 'fullscreenChanged'].forEach(function (ev) { tg.onEvent(ev, applyInsets); }); } catch (e) {}
  applyInsets();
}
applyTheme();
loading();
loadState(true);
})();

