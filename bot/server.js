// BimboRich server: Telegram bot + Mini App API + Admin API. Runs on Render as a Web Service (webhook mode, no dependencies, Node 18+).
'use strict';
const http = require('http');

const TOKEN = process.env.BOT_TOKEN;
const APP_URL = (process.env.WEBAPP_URL || 'https://bimboapp.deshiearnofficial.workers.dev/').replace(/\/?$/, '/');
const SECRET = process.env.WEBHOOK_SECRET || 'change-me';
const PUBLIC_URL = process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL; // Render sets RENDER_EXTERNAL_URL
const PORT = process.env.PORT || 10000;
const ADMIN_KEY = process.env.ADMIN_KEY || '';
const SB_URL = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
const SB_KEY = process.env.SUPABASE_SERVICE_KEY || '';
if (!TOKEN) { console.error('BOT_TOKEN is missing'); process.exit(1); }
if (!ADMIN_KEY) console.warn('ADMIN_KEY is not set: the Admin Panel cannot sign in');

const API = 'https://api.telegram.org/bot' + TOKEN + '/';
async function tg(method, body) {
  try {
    const r = await fetch(API + method, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}), signal: AbortSignal.timeout(15000) });
    const j = await r.json().catch(() => ({}));
    if (!j.ok && method !== 'getChatMember') console.error('tg error', method, j.description);
    return j;
  } catch (e) { console.error('tg network error', method, e.message); return { ok: false, description: e.message }; }
}

// ---------- storage (Supabase REST when configured, otherwise memory which is lost on restart) ----------
const store = require('./store')(SB_URL, SB_KEY);
const useDb = store.kind === 'supabase';
const botSeen = new Map(); // chat_id -> last time we wrote it (saves database writes)
async function saveUser(u) {
  const now = Date.now(), last = botSeen.get(u.chat_id) || 0;
  if (now - last < 600000 && !u.ref) return;
  botSeen.set(u.chat_id, now); if (botSeen.size > 20000) botSeen.clear();
  try { await store.put('bot_users', Object.assign({ last_seen: new Date().toISOString() }, u)); } catch (e) { console.error('saveUser', e.message); }
}
// Mini App users who never pressed /start are still reachable in most cases: remember them for broadcasts (never re-activates blocked users).
const regSeen = new Map(); // chat -> last "can the bot write to this user" state we handled
async function regBot(f) {
  const chat = Number(f.id); if (!chat) return;
  const allow = f.allows_write_to_pm === true;
  if (regSeen.get(chat) === true || (regSeen.has(chat) && regSeen.get(chat) === allow)) return;
  regSeen.set(chat, allow); if (regSeen.size > 50000) regSeen.clear();
  try {
    const row = await store.get('bot_users', chat);
    if (row) { if (allow && row.active === false) await setActive(chat, true); return; }
    await store.put('bot_users', { chat_id: chat, first_name: String(f.first_name || '').slice(0, 60), username: String(f.username || '').slice(0, 60), lang: String(f.language_code || 'en').slice(0, 5), active: allow, last_seen: new Date().toISOString() });
  } catch (e) { console.error('regBot', e.message); }
}
// The user allowed the bot to message them (Mini App permission popup or /start): make them reachable for broadcasts
async function markReachable(from, chat) {
  const id = Number(chat); if (!id) return; regSeen.set(id, true);
  try {
    const row = await store.get('bot_users', id);
    if (row) { if (row.active !== true) await setActive(id, true); return; }
    await store.put('bot_users', { chat_id: id, first_name: String((from && from.first_name) || '').slice(0, 60), username: String((from && from.username) || '').slice(0, 60), lang: String((from && from.language_code) || 'en').slice(0, 5), active: true, last_seen: new Date().toISOString() });
  } catch (e) { console.error('markReachable', e.message); }
}
async function syncAppUsers() {
  const have = new Set(), page = 1000; let added = 0, scanned = 0;
  for (let off = 0; ; off += page) { const rows = await store.find('bot_users', { order: 'chat_id.asc', limit: page, offset: off, select: 'chat_id' }); rows.forEach((x) => have.add(Number(x.chat_id))); if (rows.length < page) break; }
  for (let off = 0; ; off += page) {
    const rows = await store.find('app_users', { order: 'id.asc', limit: page, offset: off, select: 'id,name,username,data' });
    const todo = rows.filter((r) => { scanned++; const c = Number(String(r.id).replace(/^tg/, '')); return c && !have.has(c); });
    for (let i = 0; i < todo.length; i += 20) await Promise.all(todo.slice(i, i + 20).map((r) => store.put('bot_users', { chat_id: Number(String(r.id).replace(/^tg/, '')), first_name: String(r.name || '').split(' ')[0].slice(0, 60), username: r.username || '', lang: (r.data && r.data.lang) || 'en', active: true, last_seen: new Date().toISOString() }).then(() => { added++; }).catch((e) => console.error('sync', e.message))));
    if (rows.length < page) break;
  }
  langCache = { t: 0, v: null };
  return { added, scanned };
}
setTimeout(() => { syncAppUsers().then((r) => r.added && console.log('synced app users into bot_users:', r.added)).catch((e) => console.error('sync', e.message)); }, 20000).unref();
async function setActive(chatId, active) { botSeen.delete(chatId); try { await store.patch('bot_users', chatId, { active }); } catch (e) { console.error('setActive', e.message); } }
async function listUsers(langs) {
  const out = []; const page = 1000, want = Array.isArray(langs) && langs.length ? langs.map(String) : null;
  for (let off = 0; ; off += page) {
    const rows = await store.find('bot_users', { eq: { active: true }, order: 'chat_id.asc', limit: page, offset: off, select: 'chat_id,first_name,lang' });
    rows.forEach((x) => { if (!want || want.includes(String(x.lang || 'en').slice(0, 2).toLowerCase())) out.push({ id: x.chat_id, name: x.first_name || '' }); });
    if (rows.length < page) break;
  }
  return out;
}
let langCache = { t: 0, v: null };
async function langCounts() {
  if (langCache.v && Date.now() - langCache.t < 60000) return langCache.v;
  const v = {}, page = 1000;
  for (let off = 0; ; off += page) {
    const rows = await store.find('bot_users', { eq: { active: true }, order: 'chat_id.asc', limit: page, offset: off, select: 'lang' });
    rows.forEach((x) => { const l = String(x.lang || 'en').slice(0, 2).toLowerCase(); v[l] = (v[l] || 0) + 1; });
    if (rows.length < page) break;
  }
  langCache = { t: Date.now(), v };
  return v;
}
async function cfgGet(key, d) { try { const r = await store.get('app_config', key); return r && r.value != null ? r.value : d; } catch (e) { return d; } }
async function cfgSet(key, value) { try { await store.put('app_config', { key, value, updated_at: new Date().toISOString() }); } catch (e) { console.error('cfgSet', e.message); } }
const api = require('./api')({ store, TOKEN, ADMIN_KEY, tg, appUrl: (ref, tab) => appUrl(ref, tab), regBot });

// ---------- broadcast engine ----------
const jobs = new Map();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function parsePostLink(link) {
  const m = String(link || '').match(/t\.me\/(c\/)?([\w]+)\/(\d+)/i);
  if (!m) return null;
  return { chat: m[1] ? Number('-100' + m[2]) : '@' + m[2], id: Number(m[3]) };
}
function keyboard(buttons) {
  const rows = [];
  (Array.isArray(buttons) ? buttons : []).forEach((b) => {
    if (!b || !b.text) return;
    let btn = null;
    if (b.app) btn = { text: String(b.text).slice(0, 64), web_app: { url: appUrl('') } };
    else if (/^https?:\/\/|^tg:\/\//i.test(b.url || '')) btn = { text: String(b.text).slice(0, 64), url: b.url };
    if (!btn) return;
    if (b.sameRow && rows.length) rows[rows.length - 1].push(btn); else rows.push([btn]);
  });
  return rows.length ? { inline_keyboard: rows } : undefined;
}
const personal = (t, u) => t.replace(/\{name\}/gi, () => esc((u && u.name) || 'friend'));
// returns a function(chatId, user) -> {ok, blocked, message_id}
function buildSender(p) {
  const markup = keyboard(p.buttons);
  const parse_mode = p.parse_mode === 'none' ? undefined : 'HTML';
  const common = { disable_notification: !!p.silent, protect_content: !!p.protect };
  if (p.mode === 'forward') {
    const src = parsePostLink(p.source);
    if (!src) throw new Error('Invalid channel post link');
    if (p.copy === false) return (chat) => tg('forwardMessage', Object.assign({ chat_id: chat, from_chat_id: src.chat, message_id: src.id }, common));
    return (chat) => tg('copyMessage', Object.assign({ chat_id: chat, from_chat_id: src.chat, message_id: src.id, reply_markup: markup }, common));
  }
  const text = String(p.text || '').trim();
  if (!text && !p.photo) throw new Error('Message is empty');
  if (p.photo) {
    if (text.length > 1024) throw new Error('Caption is limited to 1024 characters when a photo is attached');
    return (chat, u) => tg('sendPhoto', Object.assign({ chat_id: chat, photo: p.photo, caption: text ? personal(text, u) : undefined, parse_mode, reply_markup: markup }, common));
  }
  if (text.length > 4096) throw new Error('Text is limited to 4096 characters');
  return (chat, u) => tg('sendMessage', Object.assign({ chat_id: chat, text: personal(text, u), parse_mode, reply_markup: markup, disable_web_page_preview: !!p.nopreview }, common));
}
async function deliver(send, chat, pin, user) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const j = await send(chat, user);
    if (j.ok) {
      if (pin && j.result && j.result.message_id) await tg('pinChatMessage', { chat_id: chat, message_id: j.result.message_id, disable_notification: true });
      return { ok: true };
    }
    if (j.error_code === 429 && attempt === 0) { await sleep(((j.parameters && j.parameters.retry_after) || 2) * 1000 + 200); continue; }
    return { ok: false, blocked: j.error_code === 403 || /chat not found|deactivated/i.test(j.description || ''), error: j.description };
  }
  return { ok: false };
}
async function runJob(job, send, p) {
  job.status = 'running';
  try {
    const ids = await listUsers(p.langs);
    job.total = ids.length;
    const BATCH = 20; // Telegram allows about 30 messages per second
    for (let i = 0; i < ids.length; i += BATCH) {
      const t0 = Date.now();
      await Promise.all(ids.slice(i, i + BATCH).map(async (usr) => {
        const chat = usr.id, r = await deliver(send, chat, p.pin, usr);
        if (r.ok) job.sent++; else { job.failed++; if (r.blocked) { job.blocked++; setActive(chat, false); } else if (!job.lastError) job.lastError = r.error; }
      }));
      const wait = 1050 - (Date.now() - t0); if (wait > 0) await sleep(wait);
    }
  } catch (e) { job.status = 'error'; job.lastError = e.message; }
  job.finished = Date.now();
  const fin = job.status === 'error' ? 'error' : 'done';
  await recordHist(job, p, fin); job.status = fin; // saved before the admin sees "done"
}
const plain = (t) => String(t || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().slice(0, 90);
function summary(p) { return p.mode === 'forward' ? 'Channel post ' + (p.source || '') : (p.photo ? '[photo] ' : '') + plain(p.text); }
async function recordHist(job, p, fin) {
  const h = await cfgGet('bc_hist', []);
  h.unshift({ id: job.id, time: job.started, status: fin || job.status, total: job.total, sent: job.sent, failed: job.failed, blocked: job.blocked, error: job.lastError || '', text: summary(p), langs: p.langs || [], payload: p });
  await cfgSet('bc_hist', h.slice(0, 30));
}
function startJob(p, send) {
  const job = { id: Math.random().toString(36).slice(2, 10), status: 'queued', total: 0, sent: 0, failed: 0, blocked: 0, started: Date.now() };
  jobs.set(job.id, job); if (jobs.size > 20) jobs.delete(jobs.keys().next().value);
  runJob(job, send, p); return job;
}
let schedBusy = false;
async function schedTick() {
  if (schedBusy) return; schedBusy = true;
  try {
    const list = await cfgGet('bc_sched', []), now = Date.now(), due = list.filter((x) => x.at <= now);
    if (due.length) {
      await cfgSet('bc_sched', list.filter((x) => x.at > now));
      for (const d of due) { try { startJob(d.payload, buildSender(d.payload)); } catch (e) { console.error('scheduled broadcast', e.message); } }
    }
  } catch (e) { console.error('schedTick', e.message); } finally { schedBusy = false; }
}
setInterval(schedTick, 20000).unref();
function json(res, code, obj) { res.writeHead(code, { 'content-type': 'application/json', 'access-control-allow-origin': '*' }); res.end(JSON.stringify(obj)); }
async function handleAdmin(req, res, body) {
  if (!api.isAdmin(req)) return json(res, 401, { ok: false, error: 'Wrong admin key' });
  const path = req.url.split('?')[0];
  if (path === '/broadcast/sync') { const r = await syncAppUsers(); return json(res, 200, Object.assign({ ok: true }, r)); }
  if (path === '/broadcast/history') return json(res, 200, { ok: true, history: await cfgGet('bc_hist', []), scheduled: await cfgGet('bc_sched', []), running: [...jobs.values()].filter((j) => j.status === 'running' || j.status === 'queued') });
  if (path === '/broadcast/cancel') { let b2; try { b2 = JSON.parse(body); } catch (e) { b2 = {}; } const l = await cfgGet('bc_sched', []); await cfgSet('bc_sched', l.filter((x) => x.id !== b2.id)); return json(res, 200, { ok: true }); }
  if (path === '/stats') { const n = await store.count('bot_users', { eq: { active: true } }).catch(() => 0); const appUsers = await store.count('app_users').catch(() => 0), allBot = await store.count('bot_users').catch(() => 0); return json(res, 200, { ok: true, users: n, appUsers, botTotal: allBot, langs: await langCounts().catch(() => ({})), storage: useDb ? 'supabase' : 'memory (lost on restart)' }); }
  if (path === '/broadcast/status') { const id = new URL(req.url, 'http://x').searchParams.get('id'); const j = jobs.get(id); return j ? json(res, 200, { ok: true, job: j }) : json(res, 404, { ok: false, error: 'Unknown job' }); }
  if (path === '/broadcast') {
    let p; try { p = JSON.parse(body); } catch (e) { return json(res, 400, { ok: false, error: 'Bad JSON' }); }
    let send; try { send = buildSender(p); } catch (e) { return json(res, 400, { ok: false, error: e.message }); }
    if (p.at && Number(p.at) > Date.now() + 15000) {
      const list = await cfgGet('bc_sched', []); const item = { id: Math.random().toString(36).slice(2, 10), at: Number(p.at), payload: p, text: summary(p), langs: p.langs || [] };
      list.push(item); await cfgSet('bc_sched', list.slice(-20)); return json(res, 200, { ok: true, scheduled: true, id: item.id });
    }
    if (p.test_chat_id) { const r = await deliver(send, p.test_chat_id, p.pin, { name: p.test_name || 'Admin' }); return json(res, r.ok ? 200 : 400, r.ok ? { ok: true, test: true } : { ok: false, error: r.error || 'Failed. Open the bot and press Start first.' }); }
    if (!useDb) console.warn('Broadcasting from memory only; configure Supabase to keep users.');
    const job = startJob(p, send);
    return json(res, 200, { ok: true, id: job.id });
  }
  return json(res, 404, { ok: false });
}

// Welcome texts per language (user's Telegram language_code). Edit freely.
const TXT = {
  en: { hi: 'Welcome, {n}!', body: 'Start mining, finish tasks and invite friends to earn USDT.\nTap the button below to open the app.', open: 'Open App', st: 'Settings', gm: 'Play Game', help: 'Open the app with /start. Need help? Contact the admin.' },
  bn: { hi: 'স্বাগতম, {n}!', body: 'মাইনিং শুরু করুন, টাস্ক সম্পন্ন করুন আর বন্ধুদের ইনভাইট করে USDT আয় করুন।\nঅ্যাপ খুলতে নিচের বাটনে ক্লিক করুন।', open: 'অ্যাপ খুলুন', st: 'সেটিংস', gm: 'গেম খেলুন', help: '/start দিয়ে অ্যাপ খুলুন। সাহায্য লাগলে অ্যাডমিনের সাথে যোগাযোগ করুন।' },
  hi: { hi: 'स्वागत है, {n}!', body: 'माइनिंग शुरू करें, टास्क पूरे करें और दोस्तों को इनवाइट करके USDT कमाएँ।\nऐप खोलने के लिए नीचे बटन दबाएँ।', open: 'ऐप खोलें', st: 'सेटिंग्स', gm: 'गेम खेलें', help: '/start से ऐप खोलें।' },
  ur: { hi: 'خوش آمدید، {n}!', body: 'مائننگ شروع کریں، ٹاسک مکمل کریں اور دوستوں کو مدعو کر کے USDT کمائیں۔\nایپ کھولنے کے لیے نیچے بٹن دبائیں۔', open: 'ایپ کھولیں', st: 'سیٹنگز', gm: 'گیم کھیلیں', help: '/start سے ایپ کھولیں۔' },
  ru: { hi: 'Добро пожаловать, {n}!', body: 'Запускайте майнинг, выполняйте задания и приглашайте друзей, чтобы зарабатывать USDT.\nНажмите кнопку ниже, чтобы открыть приложение.', open: 'Открыть приложение', st: 'Настройки', gm: 'Играть', help: 'Откройте приложение командой /start.' },
  zh: { hi: '欢迎，{n}！', body: '开始挖矿、完成任务并邀请好友赚取 USDT。\n点击下方按钮打开应用。', open: '打开应用', st: '设置', gm: '玩游戏', help: '发送 /start 打开应用。' },
  ja: { hi: 'ようこそ、{n}さん！', body: 'マイニング、タスク、友達招待で USDT を稼ごう。\n下のボタンからアプリを開いてください。', open: 'アプリを開く', st: '設定', gm: 'ゲームをプレイ', help: '/start でアプリを開けます。' },
  ne: { hi: 'स्वागत छ, {n}!', body: 'माइनिङ सुरु गर्नुहोस्, कार्य पूरा गर्नुहोस् र साथीहरू निम्त्याएर USDT कमाउनुहोस्।\nएप खोल्न तलको बटन थिच्नुहोस्।', open: 'एप खोल्नुहोस्', st: 'सेटिङ', gm: 'गेम खेल्नुहोस्', help: '/start बाट एप खोल्नुहोस्।' },
};
const pick = (code) => TXT[String(code || 'en').slice(0, 2).toLowerCase()] || TXT.en;
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

// The Mini App (on Cloudflare) learns where this server lives from the ?api= parameter.
function appUrl(ref, tab) {
  const q = [];
  if (PUBLIC_URL) q.push('api=' + encodeURIComponent(PUBLIC_URL.replace(/\/$/, '')));
  if (ref) q.push('ref=' + encodeURIComponent(ref));
  if (tab) q.push('tab=' + encodeURIComponent(tab));
  return APP_URL + (q.length ? '?' + q.join('&') : '');
}

async function onMessage(m) {
  if (!m.chat || m.chat.type !== 'private') return;
  const f = m.from || {};
  const refArg = ((m.text || '').split(/\s+/)[1] || '').replace(/^ref_/, '').replace(/[^\w-]/g, '').slice(0, 64);
  saveUser({ chat_id: m.chat.id, first_name: f.first_name || '', username: f.username || '', lang: f.language_code || '', active: true, ref: refArg || undefined });
  if (!m.text) return;
  const t = pick(m.from && m.from.language_code);
  const cmd = m.text.split(/\s+/)[0].split('@')[0].toLowerCase();
  if (cmd === '/start' || cmd === '/app') {
    const ref = (m.text.split(/\s+/)[1] || '').replace(/^ref_/, '').replace(/[^\w-]/g, '').slice(0, 64); // referral: t.me/bot?start=ref_<id>
    const name = esc((m.from && m.from.first_name) || '');
    await tg('sendMessage', {
      chat_id: m.chat.id, parse_mode: 'HTML',
      text: '<b>' + t.hi.replace('{n}', name) + '</b>\n\n' + esc(t.body),
      reply_markup: { inline_keyboard: [
        [{ text: t.open, web_app: { url: appUrl(ref ? 'ref_' + ref : '') } }],
        [{ text: t.st, web_app: { url: appUrl(ref ? 'ref_' + ref : '', 'settings') } }, { text: t.gm, web_app: { url: appUrl(ref ? 'ref_' + ref : '', 'game') } }],
      ] },
    });
  } else if (cmd === '/help') {
    await tg('sendMessage', { chat_id: m.chat.id, text: t.help });
  }
}

const server = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type,x-admin-key,x-init,authorization', 'access-control-allow-methods': 'GET,POST,OPTIONS', 'access-control-max-age': '86400' }); return res.end(); }
  const path = req.url.split('?')[0];
  const isApi = path.startsWith('/api/') || path.startsWith('/admin/');
  if (req.method === 'GET' && !isApi && path !== '/stats' && path !== '/broadcast/status' && path !== '/broadcast/history') { res.writeHead(200, { 'content-type': 'text/plain' }); return res.end('BimboRich server is running'); } // health check / keep-alive ping (no database use)
  let body = '';
  req.on('data', (c) => { body += c; if (body.length > 1e6) req.destroy(); });
  req.on('end', () => {
    if (isApi) return api.handle(req, res, path, body);
    if (req.method === 'GET' || (req.method === 'POST' && (path === '/broadcast' || path === '/broadcast/cancel' || path === '/broadcast/sync'))) return handleAdmin(req, res, body).catch((e) => json(res, 500, { ok: false, error: e.message }));
    if (req.method === 'POST' && path === '/webhook/' + SECRET) {
      if (req.headers['x-telegram-bot-api-secret-token'] !== SECRET) { res.writeHead(403); return res.end(); }
      res.writeHead(200); res.end('ok'); // answer fast, then process
      try {
        const u = JSON.parse(body);
        if (u.message && u.message.write_access_allowed && u.message.chat) markReachable(u.message.from, u.message.chat.id);
        if (u.message) onMessage(u.message).catch((e) => console.error(e));
        if (u.my_chat_member && u.my_chat_member.chat.type === 'private') setActive(u.my_chat_member.chat.id, u.my_chat_member.new_chat_member.status === 'member');
      } catch (e) { console.error('bad update', e.message); }
      return;
    }
    res.writeHead(404); res.end();
  });
});

server.listen(PORT, async () => {
  console.log('listening on', PORT);
  if (!PUBLIC_URL) return console.warn('PUBLIC_URL / RENDER_EXTERNAL_URL not set: webhook not registered');
  await tg('setWebhook', { url: PUBLIC_URL.replace(/\/$/, '') + '/webhook/' + SECRET, secret_token: SECRET, allowed_updates: ['message', 'my_chat_member'], drop_pending_updates: true });
  await tg('setMyCommands', { commands: [{ command: 'start', description: 'Open the app' }, { command: 'help', description: 'Help' }] });
  await tg('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Open App', web_app: { url: appUrl('') } } });
});
