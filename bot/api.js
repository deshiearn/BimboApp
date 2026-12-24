// BimboRich server API: Mini App endpoints (/api/*) and Admin Panel endpoints (/admin/*).
// Free-tier friendly: config and users are cached in memory, mining is computed from timestamps (no per-minute writes),
// and every request touches the database only when something really changes.
'use strict';
const crypto = require('crypto');

const LANGS = ['en', 'hi', 'ur', 'bn', 'ru', 'zh', 'ja', 'ne'];
const NETS = ['TRC20', 'BEP20', 'ERC20', 'TON'];
const THEMES = ['light', 'dark', 'system'];
const r8 = (x) => +(+x).toFixed(8);
const trim = (x) => (+x).toFixed(8).replace(/0+$/, '').replace(/\.$/, '') || '0';
const uid = () => crypto.randomBytes(6).toString('hex');
const str = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
const num = (v, min, max, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d; };
const tme = (v) => /^https:\/\/t\.me\/[\w+\/.-]+(\?[\w=&%-]*)?$/i.test(v);
const web = (v) => /^https?:\/\/[^\s]{3,300}$/i.test(v);
function safeEq(a, b) { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); }

const DEF = {
  settings: {
    appName: 'BimboRich', currency: 'USDT', perMinute: 0.00001, perInvite: 0.05, sessionHours: 24, minConvert: 0.0005, minWithdraw: 1, expireHours: 24, monetagZone: '',
    botLink: 'https://t.me/BimboRichBot', depositAddress: '', depositNetwork: 'TRC20', forceJoin: false, maintenance: false,
    features: { mining: true, game: true, tasks: true, invite: true },
  },
  channels: [],
  tasks: [],
  ads: [],
  inapp: [],
};

module.exports = function create(ctx) {
  const { store, TOKEN, ADMIN_KEY, tg } = ctx;

  // ---------- generic helpers ----------
  function send(res, code, obj) {
    res.writeHead(code, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store' });
    res.end(JSON.stringify(obj));
  }
  const buckets = new Map();
  function limit(key, max, ms) {
    const n = Date.now(); let b = buckets.get(key);
    if (!b || n > b.t) { b = { t: n + ms, c: 0 }; buckets.set(key, b); }
    if (buckets.size > 20000) buckets.clear();
    return ++b.c <= max;
  }
  const locks = new Map();
  function withLock(id, fn) {
    const prev = locks.get(id) || Promise.resolve();
    const next = prev.then(fn);
    const tail = next.catch(() => {});
    locks.set(id, tail);
    tail.then(() => { if (locks.get(id) === tail) locks.delete(id); });
    return next;
  }

  // ---------- config (settings, channels, tasks, ads, in-app messages) ----------
  let cfg = null, cfgAt = 0;
  async function loadCfg(force) {
    if (cfg && !force && Date.now() - cfgAt < 300000) return cfg;
    const rows = await store.find('app_config', {});
    const c = {}; rows.forEach((r) => { c[r.key] = r.value; });
    for (const k of Object.keys(DEF)) if (c[k] === undefined) { c[k] = JSON.parse(JSON.stringify(DEF[k])); await store.put('app_config', { key: k, value: c[k] }); }
    c.settings = Object.assign({}, DEF.settings, c.settings, { features: Object.assign({}, DEF.settings.features, (c.settings || {}).features) });
    cfg = c; cfgAt = Date.now(); return c;
  }
  async function saveCfg(key, value) {
    await store.put('app_config', { key, value, updated_at: new Date().toISOString() });
    (await loadCfg())[key] = value; cfgAt = Date.now();
  }
  const chatOf = (link) => { const m = /^https:\/\/t\.me\/([A-Za-z]\w{3,})\/?$/.exec(link || ''); return m ? '@' + m[1] : ''; };
  function cleanConfig(key, v, cur) {
    if (key === 'settings') {
      const f = v || {}, s = Object.assign({}, cur, { features: Object.assign({}, cur.features) });
      [['appName', 40], ['currency', 10], ['depositAddress', 120], ['depositNetwork', 16]].forEach(([k, n]) => { if (k in f) s[k] = str(f[k], n); });
      if (!s.appName) s.appName = cur.appName || 'BimboRich'; if (!s.currency) s.currency = cur.currency || 'USDT';
      [['perMinute', 0, 1000], ['perInvite', 0, 1e6], ['sessionHours', 0.1, 720], ['minConvert', 0, 1e6], ['minWithdraw', 0, 1e9], ['expireHours', 0, 720]].forEach(([k, a, b]) => { if (k in f) s[k] = num(f[k], a, b, cur[k]); });
      if (f.monetagZone !== undefined) s.monetagZone = String(f.monetagZone).replace(/\D/g, '').slice(0, 12);
      if (f.botLink !== undefined && tme(str(f.botLink, 200))) s.botLink = str(f.botLink, 200).split('?')[0];
      ['forceJoin', 'maintenance'].forEach((k) => { if (k in f) s[k] = !!f[k]; });
      Object.keys(DEF.settings.features).forEach((k) => { if (f.features && k in f.features) s.features[k] = !!f.features[k]; });
      return s;
    }
    const arr = Array.isArray(v) ? v : [];
    if (key === 'channels') return arr.slice(0, 20).map((x) => ({ id: str(x.id, 20) || uid(), name: str(x.name, 60) || 'Channel', link: tme(str(x.link, 200)) ? str(x.link, 200) : '', chat: chatOf(str(x.link, 200)) })).filter((x) => x.link);
    if (key === 'tasks') return arr.slice(0, 100).map((x) => ({ id: str(x.id, 20) || uid(), title: str(x.title, 80) || 'Task', reward: num(x.reward, 0, 1e6, 0), link: web(str(x.link, 300)) ? str(x.link, 300) : 'https://t.me/', active: !!x.active }));
    if (key === 'ads') return arr.slice(0, 10).map((x) => ({ id: str(x.id, 20) || uid(), title: str(x.title, 60), text: str(x.text, 120), link: web(str(x.link, 300)) ? str(x.link, 300) : 'https://t.me/', active: !!x.active }));
    if (key === 'inapp') return arr.slice(-50).map((x) => ({ id: str(x.id, 20) || uid(), title: str(x.title, 80), body: str(x.body, 1000), time: num(x.time, 0, 9e15, Date.now()) })).filter((x) => x.title && x.body);
    return null;
  }

  // ---------- users ----------
  const cache = new Map();
  const remember = (id, u) => { cache.delete(id); cache.set(id, u); if (cache.size > 3000) cache.delete(cache.keys().next().value); };
  const toRow = (u) => ({
    id: u.id, name: u.name, username: u.username, photo: u.photo, balance: u.balance, pending: u.pending, invites: u.invites, banned: u.banned, created: u.created,
    data: { lang: u.lang, theme: u.theme, notif: u.notif, joined: u.joined, toured: u.toured, mining: u.mining, wallet: u.wallet, tasks: u.tasks, seen: u.seen, notes: u.notes, refBy: u.refBy },
  });
  function fromRow(r) {
    const d = r.data || {};
    return {
      id: r.id, name: r.name, username: r.username, photo: r.photo, balance: Number(r.balance), pending: Number(r.pending), invites: Number(r.invites), banned: !!r.banned, created: Number(r.created),
      lang: d.lang || null, theme: d.theme || 'system', notif: d.notif !== false, joined: !!d.joined, toured: !!d.toured, mining: d.mining || { active: false, start: 0, lastTick: 0 },
      wallet: d.wallet || { address: '', network: 'TRC20' }, tasks: d.tasks || {}, seen: d.seen || [], notes: d.notes || [], refBy: d.refBy || null,
    };
  }
  async function loadUser(id) {
    let u = cache.get(id); if (u) { remember(id, u); return u; }
    const r = await store.get('app_users', id); if (!r) return null;
    u = fromRow(r); remember(id, u); return u;
  }
  const saveUser = (u) => store.put('app_users', toRow(u));
  const pub = (u) => ({ id: u.id, name: u.name, photo: u.photo, balance: u.balance, pending: u.pending, invites: u.invites, lang: u.lang, theme: u.theme, notif: u.notif, joined: u.joined, toured: u.toured, mining: u.mining, wallet: u.wallet, tasks: u.tasks, seen: u.seen, notes: u.notes, banned: u.banned });

  // Mining must be restarted daily: if a full `expireHours` passes after a session ended without a restart, the unconverted mining balance is lost.
  function tick(u, c) {
    const m = u.mining, s = c.settings;
    if (m.active) {
      const end = m.start + s.sessionHours * 3600e3, now = Math.min(Date.now(), end);
      const mins = Math.floor((now - m.lastTick) / 60000);
      if (mins > 0) { u.pending = r8(u.pending + mins * s.perMinute); m.lastTick += mins * 60000; }
      if (Date.now() >= end) m.active = false;
    }
    if (!m.active && m.start && s.expireHours > 0 && u.pending > 0 && Date.now() > m.start + (s.sessionHours + s.expireHours) * 3600e3) { u.pending = 0; return true; }
    return false;
  }

  // Telegram Mini App initData check (https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app)
  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(TOKEN).digest();
  function verifyInit(raw) {
    if (!raw || raw.length > 4096) return null;
    const p = new URLSearchParams(raw), hash = p.get('hash'); if (!hash) return null; p.delete('hash');
    const dcs = [...p.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).map(([k, v]) => k + '=' + v).join('\n');
    if (!safeEq(crypto.createHmac('sha256', secretKey).update(dcs).digest('hex'), hash)) return null;
    const ad = Number(p.get('auth_date')); if (!ad || Date.now() / 1000 - ad > 259200) return null;
    let user; try { user = JSON.parse(p.get('user')); } catch (e) { return null; }
    return user && user.id ? { user, start: p.get('start_param') || '' } : null;
  }

  async function ensureUser(au, ref, c) {
    const id = 'tg' + au.user.id, f = au.user;
    const name = (str(f.first_name, 40) + ' ' + str(f.last_name, 40)).trim() || str(f.username, 40) || 'User';
    let u = await loadUser(id);
    if (u) {
      if (u.name !== name || (f.photo_url && u.photo !== f.photo_url.slice(0, 300)) || u.username !== str(f.username, 40)) {
        u.name = name; u.username = str(f.username, 40); if (f.photo_url) u.photo = f.photo_url.slice(0, 300); await saveUser(u);
      }
      return u;
    }
    u = { id, name, username: str(f.username, 40), photo: str(f.photo_url, 300), balance: 0, pending: 0, invites: 0, banned: false, created: Date.now(), lang: null, theme: 'system', notif: true, joined: false,
      mining: { active: false, start: 0, lastTick: 0 }, wallet: { address: '', network: 'TRC20' }, tasks: {}, seen: [], notes: [], refBy: null };
    const refId = String(ref || au.start || '').replace(/^ref_/, '').replace(/[^\w-]/g, '').slice(0, 40);
    if (/^tg\d+$/.test(refId) && refId !== id) {
      const ru = await loadUser(refId);
      if (ru && !ru.banned) { ru.balance = r8(ru.balance + c.settings.perInvite); ru.invites++; u.refBy = refId; await saveUser(ru); }
    }
    await saveUser(u); remember(id, u); return u;
  }

  // leaderboard and rank (cached 60 s)
  let lb = { t: 0, top: [] };
  const ranks = new Map();
  async function board(u) {
    if (Date.now() - lb.t > 60000) lb = { t: Date.now(), top: await store.find('app_users', { eq: { banned: false }, order: 'invites.desc', limit: 10, select: 'id,name,photo,invites' }) };
    let r = ranks.get(u.id);
    if (!r || Date.now() - r.t > 60000) { r = { t: Date.now(), n: 1 + await store.count('app_users', { eq: { banned: false }, gt: { invites: u.invites } }) }; ranks.set(u.id, r); if (ranks.size > 5000) ranks.clear(); }
    return { top: lb.top.map((x) => ({ id: x.id, name: x.name, photo: x.photo, invites: Number(x.invites) })), rank: r.n };
  }
  const NOTE = {
    en: ['Task completed', 'Reward +{r} {c} added: {n}'], hi: ['टास्क पूरा हुआ', 'इनाम +{r} {c} जुड़ गया: {n}'], ur: ['ٹاسک مکمل', 'انعام +{r} {c} شامل ہو گیا: {n}'],
    bn: ['টাস্ক সম্পন্ন', 'রিওয়ার্ড +{r} {c} যোগ হয়েছে: {n}'], ru: ['Задание выполнено', 'Награда +{r} {c} начислена: {n}'], zh: ['任务完成', '奖励 +{r} {c} 已到账：{n}'],
    ja: ['タスク完了', '報酬 +{r} {c} が追加されました：{n}'], ne: ['टास्क पूरा भयो', 'इनाम +{r} {c} थपियो: {n}'],
  };
  // In-app notification (bell) + Telegram bot message. The Telegram part never blocks or fails the request.
  function notifyTask(u, t, S) {
    const [title, body] = (NOTE[u.lang] || NOTE.en).map((x) => x.replace('{r}', trim(t.reward)).replace('{c}', S.currency).replace('{n}', t.title));
    u.notes = [{ id: uid(), title, body, time: Date.now(), read: false }].concat(u.notes || []).slice(0, 20);
    if (u.notif) { const chat = Number(String(u.id).replace(/^tg/, '')); if (chat) Promise.resolve(tg('sendMessage', { chat_id: chat, text: '\u2705 ' + title + '\n' + body })).catch(() => {}); }
  }

  async function stateFor(u, c) {
    if (tick(u, c)) await saveUser(u);
    return {
      ok: true, now: Date.now(), me: pub(u), lb: await board(u),
      cfg: { settings: c.settings, channels: c.channels.map((x) => ({ id: x.id, name: x.name, link: x.link })), tasks: c.tasks.filter((t) => t.active), ads: c.ads.filter((a) => a.active).slice(0, 1), inapp: c.inapp.slice(-20) },
    };
  }

  async function inChannel(chat, userId) {
    if (!chat) return true; // private invite link: cannot be checked
    const j = await tg('getChatMember', { chat_id: chat, user_id: userId });
    if (!j.ok) return true; // bot is not an admin there: cannot be checked, so do not block the user
    const s = j.result && j.result.status;
    return s === 'member' || s === 'administrator' || s === 'creator' || (s === 'restricted' && j.result.is_member);
  }

  const bad = (err, extra) => Object.assign({ ok: false, err }, extra);
  async function run(action, u, au, b, c) {
    const S = c.settings;
    if (action === 'state') return stateFor(u, c);
    if (u.banned) return bad('banned');
    if (S.maintenance) return bad('maint');
    switch (action) {
      case 'prefs': {
        if (b.lang !== undefined) { if (!LANGS.includes(b.lang)) return bad('bad'); u.lang = b.lang; }
        if (b.theme !== undefined) { if (!THEMES.includes(b.theme)) return bad('bad'); u.theme = b.theme; }
        if (b.notif !== undefined) u.notif = !!b.notif;
        if (b.toured) u.toured = true;
        await saveUser(u); return { ok: true, me: pub(u) };
      }
      case 'seen': {
        const ids = c.inapp.map((x) => x.id);
        let ch = false; if (ids.length !== u.seen.length || ids.some((x) => !u.seen.includes(x))) { u.seen = ids; ch = true; }
        (u.notes || []).forEach((n) => { if (!n.read) { n.read = true; ch = true; } });
        if (ch) await saveUser(u);
        return { ok: true, me: pub(u) };
      }
      case 'join': {
        const failed = [];
        if (S.forceJoin) for (const ch of c.channels) if (!(await inChannel(ch.chat, au.user.id))) failed.push(ch.name);
        if (failed.length) return bad('join_fail', { failed });
        u.joined = true; await saveUser(u); return { ok: true, me: pub(u) };
      }
      case 'mine': {
        if (!S.features.mining) return bad('off');
        tick(u, c); if (!u.mining.active) { const n = Date.now(); u.mining = { active: true, start: n, lastTick: n }; }
        await saveUser(u); return { ok: true, me: pub(u) };
      }
      case 'stop': tick(u, c); u.mining.active = false; await saveUser(u); return { ok: true, me: pub(u) };
      case 'convert': {
        tick(u, c);
        if (u.pending < S.minConvert) { await saveUser(u); return bad('min_c', { m: trim(S.minConvert) + ' ' + S.currency, me: pub(u) }); }
        const amt = u.pending; u.balance = r8(u.balance + amt); u.pending = 0; await saveUser(u);
        return { ok: true, amount: amt, me: pub(u) };
      }
      case 'task_start': {
        const t = c.tasks.find((x) => x.id === b.id && x.active); if (!t || !S.features.tasks) return bad('off');
        if (!u.tasks[t.id]) { u.tasks[t.id] = { state: 'started', at: Date.now() }; await saveUser(u); }
        return { ok: true, me: pub(u), now: Date.now() };
      }
      case 'task_claim': {
        const t = c.tasks.find((x) => x.id === b.id && x.active), st = t && u.tasks[t.id];
        if (!t || !st || st.state !== 'started') return bad('bad');
        if (Date.now() - st.at < 6000) return bad('wait', { me: pub(u), now: Date.now() });
        u.balance = r8(u.balance + t.reward); u.tasks[t.id] = { state: 'claimed', at: Date.now() }; notifyTask(u, t, S); await saveUser(u);
        return { ok: true, reward: t.reward, me: pub(u) };
      }
      case 'wallet': {
        const a = str(b.address, 120), n = NETS.includes(b.network) ? b.network : 'TRC20';
        if (a && !/^[\w.:-]{10,120}$/.test(a)) return bad('set_addr');
        u.wallet = { address: a, network: n }; await saveUser(u); return { ok: true, me: pub(u) };
      }
      case 'withdraw': {
        const addr = str(b.address, 120) || u.wallet.address, net = NETS.includes(b.network) ? b.network : u.wallet.network;
        if (!/^[\w.:-]{10,120}$/.test(addr || '')) return bad('set_addr');
        const amt = r8(num(b.amount, 0, 1e9, 0));
        if (!(amt >= S.minWithdraw) || !(amt > 0)) return bad('min_w', { m: trim(S.minWithdraw) + ' ' + S.currency });
        if (amt > u.balance) return bad('insuff');
        if (await store.count('payouts', { eq: { uid: u.id, status: 'pending' } }) >= 5) return bad('too_many');
        const before = u.balance; u.wallet = { address: addr, network: net }; u.balance = r8(u.balance - amt); await saveUser(u);
        try { await store.put('payouts', { id: uid(), uid: u.id, name: u.name, amount: amt, address: addr, network: net, status: 'pending', time: Date.now() }); }
        catch (e) { u.balance = before; await saveUser(u).catch(() => {}); throw e; }
        return { ok: true, me: pub(u) };
      }
      case 'deposit': {
        const amt = r8(num(b.amount, 0, 1e9, 0)), tx = str(b.txid, 120), net = NETS.includes(b.network) ? b.network : 'TRC20';
        if (!(amt > 0)) return bad('min_dep');
        if (!/^[\w.:-]{6,120}$/.test(tx)) return bad('need_txid');
        if (await store.count('deposits', { eq: { txid: tx } }) > 0) return bad('dup_tx');
        if (await store.count('deposits', { eq: { uid: u.id, status: 'pending' } }) >= 5) return bad('too_many');
        try { await store.put('deposits', { id: uid(), uid: u.id, name: u.name, amount: amt, network: net, txid: tx, status: 'pending', time: Date.now() }); }
        catch (e) { if (/409|23505|duplicate/i.test(e.message)) return bad('dup_tx'); throw e; }
        return { ok: true };
      }
      case 'history': {
        const q = { eq: { uid: u.id }, order: 'time.desc', limit: 20 };
        const [d, p, f] = await Promise.all([store.find('deposits', q), store.find('payouts', q), store.find('funds', q)]);
        const rows = [].concat(
          d.map((x) => ({ k: 'add', amt: Number(x.amount), st: x.status, time: Number(x.time), sub: x.network })),
          p.map((x) => ({ k: 'pay', amt: Number(x.amount), st: x.status, time: Number(x.time), sub: x.network })),
          f.map((x) => ({ k: 'add', amt: Number(x.amount), st: 'paid', time: Number(x.time), sub: 'admin' })))
          .sort((a, b2) => b2.time - a.time).slice(0, 40);
        return { ok: true, rows };
      }
      default: return bad('bad');
    }
  }

  async function userApi(req, res, action, body) {
    const au = verifyInit(req.headers['x-init']);
    if (!au) return send(res, 401, bad('auth'));
    const id = 'tg' + au.user.id;
    if (!limit('u:' + id, 40, 10000)) return send(res, 429, bad('too_many'));
    const c = await loadCfg();
    const out = await withLock(id, async () => run(action, await ensureUser(au, body.ref, c), au, body, c));
    return send(res, 200, out);
  }

  // ---------- admin ----------
  const SIGN = crypto.createHash('sha256').update('adm:' + ADMIN_KEY + ':' + TOKEN).digest();
  const mkToken = () => { const p = Buffer.from(JSON.stringify({ exp: Date.now() + 12 * 3600e3 })).toString('base64url'); return p + '.' + crypto.createHmac('sha256', SIGN).update(p).digest('base64url'); };
  function chkToken(t) {
    const [p, s] = String(t || '').split('.'); if (!p || !s) return false;
    if (!safeEq(crypto.createHmac('sha256', SIGN).update(p).digest('base64url'), s)) return false;
    try { return JSON.parse(Buffer.from(p, 'base64url').toString()).exp > Date.now(); } catch (e) { return false; }
  }
  function isAdmin(req) {
    if (!ADMIN_KEY) return false;
    const k = req.headers['x-admin-key']; if (k && safeEq(k, ADMIN_KEY)) return true;
    const a = String(req.headers.authorization || ''); return a.startsWith('Bearer ') && chkToken(a.slice(7));
  }
  const ip = (req) => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  let statsCache = { t: 0, v: null };
  const rowU = (r) => ({ id: r.id, name: r.name, username: r.username, balance: Number(r.balance), pending: Number(r.pending), invites: Number(r.invites), banned: !!r.banned, created: Number(r.created), wallet: (r.data && r.data.wallet && r.data.wallet.address) || '' });

  async function adminApi(req, res, path, q, body) {
    if (path === '/admin/login') {
      if (!ADMIN_KEY) return send(res, 503, bad('no_admin_key'));
      if (!limit('login:' + ip(req), 10, 900000)) return send(res, 429, bad('too_many'));
      return safeEq(str(body.password, 200), ADMIN_KEY) ? send(res, 200, { ok: true, token: mkToken() }) : send(res, 401, bad('wrong_password'));
    }
    if (!isAdmin(req)) return send(res, 401, bad('auth'));
    const c = await loadCfg();
    switch (path) {
      case '/admin/overview': {
        if (Date.now() - statsCache.t > 20000) statsCache = { t: Date.now(), v: await store.stats() };
        return send(res, 200, { ok: true, stats: statsCache.v, storage: store.kind, currency: c.settings.currency });
      }
      case '/admin/config': return send(res, 200, { ok: true, settings: c.settings, channels: c.channels, tasks: c.tasks, ads: c.ads, inapp: c.inapp });
      case '/admin/config/save': {
        const key = body.key; if (!['settings', 'channels', 'tasks', 'ads', 'inapp'].includes(key)) return send(res, 400, bad('bad'));
        const v = cleanConfig(key, body.value, c.settings); await saveCfg(key, v); return send(res, 200, { ok: true, value: v });
      }
      case '/admin/users': {
        const search = str(q.get('q'), 40);
        const rows = await store.find('app_users', { search: search ? { val: search, cols: ['name', 'username', 'id'] } : undefined, order: 'created.desc', limit: 50, offset: num(q.get('offset'), 0, 1e6, 0), select: 'id,name,username,balance,pending,invites,banned,created,data' });
        return send(res, 200, { ok: true, users: rows.map(rowU) });
      }
      case '/admin/user': {
        const id = str(body.id, 40); if (!/^tg\d+$/.test(id)) return send(res, 400, bad('bad'));
        const out = await withLock(id, async () => {
          const u = await loadUser(id); if (!u) return bad('none');
          if (body.op === 'ban') { u.banned = true; } else if (body.op === 'unban') { u.banned = false; }
          else if (body.op === 'balance') { const v = num(body.value, 0, 1e9, -1); if (v < 0) return bad('bad'); u.balance = r8(v); }
          else if (body.op === 'delete') { await store.del('app_users', id); cache.delete(id); return { ok: true }; }
          else return bad('bad');
          await saveUser(u); return { ok: true, user: rowU(toRow(u)) };
        });
        return send(res, 200, out);
      }
      case '/admin/payouts': case '/admin/deposits': {
        const t = path === '/admin/payouts' ? 'payouts' : 'deposits', st = q.get('status') || 'pending';
        const rows = await store.find(t, { eq: ['pending', 'paid', 'rejected'].includes(st) ? { status: st } : {}, order: 'time.desc', limit: 100 });
        return send(res, 200, { ok: true, rows });
      }
      case '/admin/funds': return send(res, 200, { ok: true, rows: await store.find('funds', { order: 'time.desc', limit: 20 }) });
      case '/admin/payout': case '/admin/deposit': {
        const isP = path === '/admin/payout', t = isP ? 'payouts' : 'deposits', id = str(body.id, 40);
        const r = await store.get(t, id); if (!r) return send(res, 404, bad('none'));
        if (r.status !== 'pending') return send(res, 200, bad('done'));
        const ok = body.op === (isP ? 'paid' : 'approve'), no = body.op === 'reject'; if (!ok && !no) return send(res, 400, bad('bad'));
        await withLock(r.uid, async () => {
          const fresh = await store.get(t, id); if (!fresh || fresh.status !== 'pending') return;
          await store.patch(t, id, { status: ok ? 'paid' : 'rejected' });
          const u = await loadUser(r.uid);
          if (u && ((isP && no) || (!isP && ok))) {
            u.balance = r8(u.balance + Number(r.amount)); await saveUser(u);
            if (!isP) await store.put('funds', { id: uid(), uid: u.id, name: u.name, amount: Number(r.amount), note: 'Deposit ' + r.txid, time: Date.now() });
          }
        });
        statsCache.t = 0; return send(res, 200, { ok: true });
      }
      case '/admin/fund': {
        const id = str(body.uid, 40), amt = r8(num(body.amount, -1e9, 1e9, 0)); if (!amt) return send(res, 400, bad('bad'));
        const out = await withLock(id, async () => {
          const u = await loadUser(id); if (!u) return bad('none');
          if (u.balance + amt < 0) return bad('insuff');
          u.balance = r8(u.balance + amt); await saveUser(u);
          await store.put('funds', { id: uid(), uid: u.id, name: u.name, amount: amt, note: str(body.note, 120), time: Date.now() }); return { ok: true };
        });
        return send(res, 200, out);
      }
      default: return send(res, 404, bad('none'));
    }
  }

  async function handle(req, res, path, body) {
    try {
      if (store.kind !== 'supabase' && !process.env.ALLOW_MEMORY) return send(res, 503, bad('db'));
      let b = {}; if (req.method === 'POST' && body) { try { b = JSON.parse(body) || {}; } catch (e) { return send(res, 400, bad('bad')); } }
      if (path.startsWith('/api/')) return await userApi(req, res, path.slice(5), b);
      return await adminApi(req, res, path, new URL(req.url, 'http://x').searchParams, b);
    } catch (e) { console.error('api error', path, e.message); return send(res, 500, bad('server')); }
  }
  setInterval(() => { store.count('app_config').catch(() => {}); }, 12 * 3600e3).unref(); // keeps a free Supabase project from pausing
  return { handle, isAdmin, loadCfg, send, tick, verifyInit, mkToken };
};
