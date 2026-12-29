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
    appName: 'BimboRich', currency: 'USDT', perMinute: 0.00001, perInvite: 0.05, sessionHours: 3, minConvert: 0.0005, minWithdraw: 1, expireDays: 3, levelStep: 3, gameRate: 0.00000001, gameDailyCap: 7200, monetagZone: '', taskMinBalance: 1, taskMinReward: 0.001, taskReview: true,
    botLink: 'https://t.me/BimboRichBot', depositAddress: '', depositNetwork: 'TRC20', forceJoin: false, maintenance: false,
    features: { mining: true, game: true, tasks: true, invite: true },
  },
  channels: [],
  tasks: [],
  ads: [],
  inapp: [],
};

module.exports = function create(ctx) {
  const { store, TOKEN, ADMIN_KEY, tg } = ctx, regBot = ctx.regBot || (() => {}), appUrl = ctx.appUrl || (() => '');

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
      [['perMinute', 0, 1000], ['perInvite', 0, 1e6], ['sessionHours', 0.1, 720], ['minConvert', 0, 1e6], ['minWithdraw', 0, 1e9], ['expireDays', 0, 365], ['levelStep', 1, 1000], ['gameRate', 0, 1], ['gameDailyCap', 0, 86400], ['taskMinBalance', 0, 1e6], ['taskMinReward', 0.00000001, 1e6]].forEach(([k, a, b]) => { if (k in f) s[k] = num(f[k], a, b, cur[k]); });
      if (f.monetagZone !== undefined) s.monetagZone = String(f.monetagZone).replace(/\D/g, '').slice(0, 12);
      if (f.botLink !== undefined && tme(str(f.botLink, 200))) s.botLink = str(f.botLink, 200).split('?')[0];
      ['forceJoin', 'maintenance', 'taskReview'].forEach((k) => { if (k in f) s[k] = !!f[k]; });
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
    data: { lang: u.lang, theme: u.theme, notif: u.notif, joined: u.joined, toured: u.toured, mining: u.mining, wallet: u.wallet, tasks: u.tasks, seen: u.seen, notes: u.notes, refBy: u.refBy, gameDay: u.gameDay, refPaid: u.refPaid, mStarted: u.mStarted, tDone: u.tDone },
  });
  function fromRow(r) {
    const d = r.data || {};
    return {
      id: r.id, name: r.name, username: r.username, photo: r.photo, balance: Number(r.balance), pending: Number(r.pending), invites: Number(r.invites), banned: !!r.banned, created: Number(r.created),
      lang: d.lang || null, theme: d.theme || 'system', notif: d.notif !== false, joined: !!d.joined, toured: !!d.toured, mining: d.mining || { active: false, start: 0, lastTick: 0 },
      wallet: d.wallet || { address: '', network: 'TRC20' }, tasks: d.tasks || {}, seen: d.seen || [], notes: d.notes || [], refBy: d.refBy || null, gameDay: d.gameDay || null, refPaid: d.refPaid !== false, mStarted: !!d.mStarted, tDone: !!d.tDone,
    };
  }
  async function loadUser(id) {
    let u = cache.get(id); if (u) { remember(id, u); return u; }
    const r = await store.get('app_users', id); if (!r) return null;
    u = fromRow(r); remember(id, u); return u;
  }
  const saveUser = (u) => store.put('app_users', toRow(u));
  const pub = (u) => ({ id: u.id, name: u.name, photo: u.photo, balance: u.balance, pending: u.pending, invites: u.invites, lang: u.lang, theme: u.theme, notif: u.notif, joined: u.joined, toured: u.toured, mining: u.mining, wallet: u.wallet, tasks: u.tasks, seen: u.seen, notes: u.notes, banned: u.banned });

  // Mining must be restarted every `sessionHours`: if `expireDays` days pass since the last start without a restart, the unconverted mining balance is lost.
  function tick(u, c) {
    const m = u.mining, s = c.settings; let ended = false;
    if (m.active) {
      const end = m.start + s.sessionHours * 3600e3, now = Math.min(Date.now(), end);
      const mins = Math.floor((now - m.lastTick) / 60000);
      if (mins > 0) { u.pending = r8(u.pending + mins * s.perMinute); m.lastTick += mins * 60000; }
      if (Date.now() >= end) { m.active = false; ended = true; }
    }
    if (!m.active && m.start && s.expireDays > 0 && u.pending > 0 && Date.now() > m.start + s.expireDays * 86400e3) {
      notify(u, 'expired', { p: trim(u.pending), c: s.currency }); u.pending = 0; return true;
    }
    if (ended) notify(u, 'mine_off', { e: s.expireDays, h: s.sessionHours, p: trim(u.pending), c: s.currency });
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
    regBot(f);
    let u = await loadUser(id);
    if (u) {
      if (u.name !== name || (f.photo_url && u.photo !== f.photo_url.slice(0, 300)) || u.username !== str(f.username, 40)) {
        u.name = name; u.username = str(f.username, 40); if (f.photo_url) u.photo = f.photo_url.slice(0, 300); await saveUser(u);
      }
      return u;
    }
    u = { id, name, username: str(f.username, 40), photo: str(f.photo_url, 300), balance: 0, pending: 0, invites: 0, banned: false, created: Date.now(), lang: null, theme: 'system', notif: true, joined: false,
      mining: { active: false, start: 0, lastTick: 0 }, wallet: { address: '', network: 'TRC20' }, tasks: {}, seen: [], notes: [], refBy: null, refPaid: true, mStarted: false, tDone: false };
    const refId = String(ref || au.start || '').replace(/^ref_/, '').replace(/[^\w-]/g, '').slice(0, 40);
    if (/^tg\d+$/.test(refId) && refId !== id) {
      const ru = await loadUser(refId);
      // the referrer is only rewarded later: when this user has started earning and completed a task (see qualify)
      if (ru && !ru.banned) { u.refBy = refId; u.refPaid = false; }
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
    pushNote(u, title, body);
  }


  // ---------- user-created tasks (advertiser tasks paid from the creator's balance) ----------
  const UT = {
    live: { en: ['Your task is live', 'Approved: {n}'], hi: ['आपका टास्क लाइव है', 'स्वीकृत: {n}'], ur: ['آپ کا ٹاسک لائیو ہے', 'منظور: {n}'], bn: ['আপনার টাস্ক চালু হয়েছে', 'অনুমোদিত: {n}'], ru: ['Ваше задание запущено', 'Одобрено: {n}'], zh: ['你的任务已上线', '已通过审核：{n}'], ja: ['タスクが公開されました', '承認済み：{n}'], ne: ['तपाईंको टास्क सुरु भयो', 'स्वीकृत: {n}'] },
    rej: { en: ['Task stopped', '{n} was stopped. {r} {c} refunded to your balance.'], hi: ['टास्क रोका गया', '{n} रोका गया। {r} {c} बैलेंस में लौटाए गए।'], ur: ['ٹاسک روک دیا گیا', '{n} روک دیا گیا۔ {r} {c} بیلنس میں واپس۔'], bn: ['টাস্ক বন্ধ হয়েছে', '{n} বন্ধ হয়েছে। {r} {c} ব্যালেন্সে ফেরত।'], ru: ['Задание остановлено', '{n} остановлено. {r} {c} возвращено на баланс.'], zh: ['任务已停止', '{n} 已停止。{r} {c} 已退回余额。'], ja: ['タスクが停止されました', '{n} は停止されました。{r} {c} を残高に返金しました。'], ne: ['टास्क रोकियो', '{n} रोकियो। {r} {c} ब्यालेन्समा फिर्ता।'] },
    done: { en: ['Your task was completed', 'Someone completed "{n}" ({d}/{s})'], hi: ['आपका टास्क पूरा हुआ', 'किसी ने "{n}" पूरा किया ({d}/{s})'], ur: ['آپ کا ٹاسک مکمل ہوا', 'کسی نے "{n}" مکمل کیا ({d}/{s})'], bn: ['আপনার টাস্ক সম্পন্ন হয়েছে', 'কেউ "{n}" সম্পন্ন করেছে ({d}/{s})'], ru: ['Ваше задание выполнено', 'Кто-то выполнил «{n}» ({d}/{s})'], zh: ['你的任务已被完成', '有人完成了“{n}”（{d}/{s}）'], ja: ['タスクが完了されました', '誰かが「{n}」を完了しました（{d}/{s}）'], ne: ['तपाईंको टास्क पूरा भयो', 'कसैले "{n}" पूरा गर्‍यो ({d}/{s})'] },
  };
  const NT = {"ref": {"en": ["New referral", "{n} joined with your link and is now active. +{r} {c} added."], "hi": ["नया रेफरल", "{n} आपके लिंक से जुड़कर सक्रिय हो गया। +{r} {c} जुड़ गया।"], "ur": ["نیا ریفرل", "{n} آپ کے لنک سے شامل ہو کر فعال ہو گیا۔ +{r} {c} شامل ہو گیا۔"], "bn": ["নতুন রেফারেল", "{n} আপনার লিংক দিয়ে যোগ দিয়ে এখন সক্রিয় হয়েছে। +{r} {c} যোগ হয়েছে।"], "ru": ["Новый реферал", "{n} присоединился по вашей ссылке и стал активным. +{r} {c} начислено."], "zh": ["新邀请", "{n} 通过你的链接加入并已激活。+{r} {c} 已到账。"], "ja": ["新しい招待", "{n} さんがあなたのリンクから参加し、有効になりました。+{r} {c} が追加されました。"], "ne": ["नयाँ रेफरल", "{n} तपाईंको लिङ्कबाट जोडिएर सक्रिय भयो। +{r} {c} थपियो।"]}, "level": {"en": ["Level up!", "You reached Level {l}."], "hi": ["लेवल अप!", "आप लेवल {l} पर पहुँच गए।"], "ur": ["لیول اپ!", "آپ لیول {l} پر پہنچ گئے۔"], "bn": ["লেভেল আপ!", "আপনি লেভেল {l}-এ পৌঁছেছেন।"], "ru": ["Новый уровень!", "Вы достигли уровня {l}."], "zh": ["升级了！", "你已升到 {l} 级。"], "ja": ["レベルアップ！", "レベル {l} に到達しました。"], "ne": ["लेभल अप!", "तपाईं लेभल {l} मा पुग्नुभयो।"]}, "mine_on": {"en": ["Earning started", "You earn {r} every minute for the next {h} hours."], "hi": ["कमाई शुरू", "अगले {h} घंटे तक हर मिनट {r} मिलेगा।"], "ur": ["کمائی شروع", "اگلے {h} گھنٹے تک ہر منٹ {r} ملے گا۔"], "bn": ["আয় শুরু হয়েছে", "পরের {h} ঘণ্টা প্রতি মিনিটে {r} পাবেন।"], "ru": ["Заработок запущен", "Вы получаете {r} каждую минуту в течение {h} ч."], "zh": ["开始赚钱", "接下来 {h} 小时内每分钟获得 {r}。"], "ja": ["稼ぎを開始しました", "今後 {h} 時間、毎分 {r} を獲得します。"], "ne": ["कमाइ सुरु भयो", "अबको {h} घण्टा हरेक मिनेट {r} पाउनुहुनेछ।"]}, "mine_off": {"en": ["Earning is off", "Your {h}-hour session ended. Start Earning again. If you do not start for {e} days in a row, your {p} {c} mining balance will be lost."], "hi": ["कमाई बंद है", "आपका {h} घंटे का सेशन खत्म हो गया। फिर से Start Earning दबाएँ। लगातार {e} दिन शुरू नहीं किया तो {p} {c} माइनिंग बैलेंस चला जाएगा।"], "ur": ["کمائی بند ہے", "آپ کا {h} گھنٹے کا سیشن ختم ہو گیا۔ دوبارہ Start Earning دبائیں۔ مسلسل {e} دن شروع نہ کیا تو {p} {c} مائننگ بیلنس ختم ہو جائے گا۔"], "bn": ["আয় বন্ধ আছে", "আপনার {h} ঘণ্টার সেশন শেষ। আবার Start Earning চাপুন। টানা {e} দিন শুরু না করলে {p} {c} মাইনিং ব্যালেন্স চলে যাবে।"], "ru": ["Заработок остановлен", "Ваша сессия на {h} ч завершена. Нажмите Start Earning снова. Если не запускать {e} дн. подряд, баланс майнинга {p} {c} сгорит."], "zh": ["赚钱已停止", "你的 {h} 小时会话已结束。请重新点击 Start Earning。连续 {e} 天未开始，{p} {c} 挖矿余额将清零。"], "ja": ["稼ぎが停止しました", "{h} 時間のセッションが終了しました。もう一度 Start Earning を押してください。{e} 日連続で開始しないと、マイニング残高 {p} {c} が失効します。"], "ne": ["कमाइ बन्द छ", "तपाईंको {h} घण्टाको सेसन सकियो। फेरि Start Earning थिच्नुहोस्। लगातार {e} दिन सुरु नगरे {p} {c} माइनिङ ब्यालेन्स जान्छ।"]}, "expired": {"en": ["Mining balance expired", "{p} {c} was lost because you did not restart in time. Tap Start Earning to begin again."], "hi": ["माइनिंग बैलेंस समाप्त", "समय पर दोबारा शुरू न करने से {p} {c} चला गया। फिर से शुरू करने के लिए Start Earning दबाएँ।"], "ur": ["مائننگ بیلنس ختم", "وقت پر دوبارہ شروع نہ کرنے سے {p} {c} ختم ہو گیا۔ دوبارہ شروع کرنے کے لیے Start Earning دبائیں۔"], "bn": ["মাইনিং ব্যালেন্স শেষ", "সময়মতো আবার শুরু না করায় {p} {c} চলে গেছে। আবার শুরু করতে Start Earning চাপুন।"], "ru": ["Баланс майнинга сгорел", "{p} {c} сгорело, так как вы не перезапустили вовремя. Нажмите Start Earning, чтобы начать снова."], "zh": ["挖矿余额已过期", "由于未及时重新开始，{p} {c} 已清零。点击 Start Earning 重新开始。"], "ja": ["マイニング残高が失効", "期限内に再開しなかったため {p} {c} が失効しました。Start Earning で再開してください。"], "ne": ["माइनिङ ब्यालेन्स सकियो", "समयमै फेरि सुरु नगर्दा {p} {c} गयो। फेरि सुरु गर्न Start Earning थिच्नुहोस्।"]}, "convert": {"en": ["Profit claimed", "{a} {c} moved to your balance."], "hi": ["प्रॉफिट क्लेम हुआ", "{a} {c} आपके बैलेंस में जुड़ गया।"], "ur": ["منافع کلیم ہو گیا", "{a} {c} آپ کے بیلنس میں شامل ہو گیا۔"], "bn": ["প্রফিট ক্লেইম হয়েছে", "{a} {c} আপনার ব্যালেন্সে যোগ হয়েছে।"], "ru": ["Прибыль получена", "{a} {c} переведено на ваш баланс."], "zh": ["收益已领取", "{a} {c} 已转入你的余额。"], "ja": ["利益を受け取りました", "{a} {c} を残高に移しました。"], "ne": ["नाफा क्लेम भयो", "{a} {c} तपाईंको ब्यालेन्समा थपियो।"]}, "wd_req": {"en": ["Payout requested", "{a} {c} is waiting for admin approval."], "hi": ["पेआउट अनुरोध भेजा", "{a} {c} एडमिन की मंज़ूरी का इंतज़ार कर रहा है।"], "ur": ["پے آؤٹ کی درخواست", "{a} {c} ایڈمن کی منظوری کا منتظر ہے۔"], "bn": ["পেআউট অনুরোধ", "{a} {c} অ্যাডমিনের অনুমোদনের অপেক্ষায় আছে।"], "ru": ["Запрос на вывод", "{a} {c} ожидает одобрения администратора."], "zh": ["提现申请已提交", "{a} {c} 正在等待管理员审核。"], "ja": ["出金をリクエストしました", "{a} {c} は管理者の承認待ちです。"], "ne": ["पेआउट अनुरोध", "{a} {c} एडमिनको स्वीकृतिको प्रतीक्षामा छ।"]}, "dep_req": {"en": ["Deposit submitted", "{a} {c} is waiting for review."], "hi": ["डिपॉज़िट जमा हुआ", "{a} {c} समीक्षा का इंतज़ार कर रहा है।"], "ur": ["ڈپازٹ جمع ہو گیا", "{a} {c} جائزے کا منتظر ہے۔"], "bn": ["ডিপোজিট জমা হয়েছে", "{a} {c} যাচাইয়ের অপেক্ষায় আছে।"], "ru": ["Пополнение отправлено", "{a} {c} ожидает проверки."], "zh": ["充值已提交", "{a} {c} 正在等待审核。"], "ja": ["入金を送信しました", "{a} {c} は審査待ちです。"], "ne": ["डिपोजिट पेश भयो", "{a} {c} समीक्षाको प्रतीक्षामा छ।"]}, "dep_ok": {"en": ["Deposit approved", "{a} {c} was added to your balance."], "hi": ["डिपॉज़िट स्वीकृत", "{a} {c} आपके बैलेंस में जुड़ गया।"], "ur": ["ڈپازٹ منظور", "{a} {c} آپ کے بیلنس میں شامل ہو گیا۔"], "bn": ["ডিপোজিট অনুমোদিত", "{a} {c} আপনার ব্যালেন্সে যোগ হয়েছে।"], "ru": ["Пополнение одобрено", "{a} {c} зачислено на ваш баланс."], "zh": ["充值已通过", "{a} {c} 已加入你的余额。"], "ja": ["入金が承認されました", "{a} {c} が残高に追加されました。"], "ne": ["डिपोजिट स्वीकृत", "{a} {c} तपाईंको ब्यालेन्समा थपियो।"]}, "dep_no": {"en": ["Deposit rejected", "Your {a} {c} deposit was rejected."], "hi": ["डिपॉज़िट अस्वीकृत", "आपका {a} {c} का डिपॉज़िट अस्वीकृत हुआ।"], "ur": ["ڈپازٹ مسترد", "آپ کا {a} {c} کا ڈپازٹ مسترد ہو گیا۔"], "bn": ["ডিপোজিট বাতিল", "আপনার {a} {c} ডিপোজিট বাতিল হয়েছে।"], "ru": ["Пополнение отклонено", "Ваше пополнение на {a} {c} отклонено."], "zh": ["充值被拒绝", "你的 {a} {c} 充值已被拒绝。"], "ja": ["入金が却下されました", "{a} {c} の入金は却下されました。"], "ne": ["डिपोजिट अस्वीकृत", "तपाईंको {a} {c} को डिपोजिट अस्वीकृत भयो।"]}, "pay_ok": {"en": ["Payout sent", "{a} {c} was paid to your wallet."], "hi": ["पेआउट भेजा गया", "{a} {c} आपके वॉलेट में भेज दिया गया।"], "ur": ["پے آؤٹ بھیج دیا گیا", "{a} {c} آپ کے والیٹ میں بھیج دیا گیا۔"], "bn": ["পেআউট পাঠানো হয়েছে", "{a} {c} আপনার ওয়ালেটে পাঠানো হয়েছে।"], "ru": ["Вывод выполнен", "{a} {c} отправлено на ваш кошелёк."], "zh": ["提现已发放", "{a} {c} 已发送到你的钱包。"], "ja": ["出金が完了しました", "{a} {c} をウォレットに送金しました。"], "ne": ["पेआउट पठाइयो", "{a} {c} तपाईंको वालेटमा पठाइयो।"]}, "pay_no": {"en": ["Payout rejected", "{a} {c} was returned to your balance."], "hi": ["पेआउट अस्वीकृत", "{a} {c} आपके बैलेंस में लौटा दिया गया।"], "ur": ["پے آؤٹ مسترد", "{a} {c} آپ کے بیلنس میں واپس کر دیا گیا۔"], "bn": ["পেআউট বাতিল", "{a} {c} আপনার ব্যালেন্সে ফেরত দেওয়া হয়েছে।"], "ru": ["Вывод отклонён", "{a} {c} возвращено на ваш баланс."], "zh": ["提现被拒绝", "{a} {c} 已退回你的余额。"], "ja": ["出金が却下されました", "{a} {c} を残高に返金しました。"], "ne": ["पेआउट अस्वीकृत", "{a} {c} तपाईंको ब्यालेन्समा फिर्ता गरियो।"]}, "credit": {"en": ["Balance added", "Admin added {a} {c} to your balance."], "hi": ["बैलेंस जुड़ा", "एडमिन ने आपके बैलेंस में {a} {c} जोड़े।"], "ur": ["بیلنس شامل ہوا", "ایڈمن نے آپ کے بیلنس میں {a} {c} شامل کیے۔"], "bn": ["ব্যালেন্স যোগ হয়েছে", "অ্যাডমিন আপনার ব্যালেন্সে {a} {c} যোগ করেছে।"], "ru": ["Баланс пополнен", "Администратор добавил {a} {c} на ваш баланс."], "zh": ["余额增加", "管理员向你的余额增加了 {a} {c}。"], "ja": ["残高が追加されました", "管理者が {a} {c} を残高に追加しました。"], "ne": ["ब्यालेन्स थपियो", "एडमिनले तपाईंको ब्यालेन्समा {a} {c} थप्यो।"]}, "debit": {"en": ["Balance adjusted", "Admin removed {a} {c} from your balance."], "hi": ["बैलेंस समायोजित", "एडमिन ने आपके बैलेंस से {a} {c} घटाए।"], "ur": ["بیلنس ایڈجسٹ", "ایڈمن نے آپ کے بیلنس سے {a} {c} کم کیے۔"], "bn": ["ব্যালেন্স সমন্বয়", "অ্যাডমিন আপনার ব্যালেন্স থেকে {a} {c} কমিয়েছে।"], "ru": ["Баланс скорректирован", "Администратор списал {a} {c} с вашего баланса."], "zh": ["余额已调整", "管理员从你的余额中扣除了 {a} {c}。"], "ja": ["残高が調整されました", "管理者が残高から {a} {c} を差し引きました。"], "ne": ["ब्यालेन्स समायोजन", "एडमिनले तपाईंको ब्यालेन्सबाट {a} {c} घटायो।"]}};
  const OPEN = {"en": "Open notifications", "hi": "नोटिफिकेशन खोलें", "ur": "نوٹیفکیشنز کھولیں", "bn": "নোটিফিকেশন খুলুন", "ru": "Открыть уведомления", "zh": "查看通知", "ja": "通知を開く", "ne": "सूचना खोल्नुहोस्"};
  function pushNote(u, title, body) {
    u.notes = [{ id: uid(), title, body, time: Date.now(), read: false }].concat(u.notes || []).slice(0, 20);
    if (u.notif) {
      const chat = Number(String(u.id).replace(/^tg/, ''));
      const kb = { inline_keyboard: [[{ text: OPEN[u.lang] || OPEN.en, web_app: { url: appUrl('', 'notif') } }]] };
      if (chat) Promise.resolve(tg('sendMessage', { chat_id: chat, text: '\u2705 ' + title + '\n' + body, reply_markup: kb })).catch(() => {});
    }
  }
  // Push an in-app note and a Telegram message (with an "Open notifications" button) for one event.
  function notify(u, kind, v) {
    const [title, body] = (NT[kind][u.lang] || NT[kind].en).map((x) => x.replace(/\{(\w)\}/g, (_, k) => (v && v[k] != null ? v[k] : '')));
    pushNote(u, title, body);
  }
  const gameRuns = new Map(); // userId -> start time of the running game (anti-cheat: earnings can never exceed wall-clock time)
  // pay the referrer once the invited user has started earning AND completed a task (cross-user: runs outside the invited user's lock)
  function payRef(refId, name) {
    setImmediate(() => withLock(refId, async () => {
      const ru = await loadUser(refId); if (!ru || ru.banned) return;
      const S0 = (await loadCfg()).settings, l0 = level(ru.invites, S0);
      ru.balance = r8(ru.balance + S0.perInvite); ru.invites++;
      notify(ru, 'ref', { n: name, r: trim(S0.perInvite), c: S0.currency });
      const l1 = level(ru.invites, S0); if (l1 > l0) notify(ru, 'level', { l: l1 });
      await saveUser(ru);
    }).catch((e) => console.error('payRef', e.message)));
  }
  function qualify(u) { if (u.refBy && u.refPaid === false && u.mStarted && u.tDone) { u.refPaid = true; payRef(u.refBy, u.name); } }
  const level = (inv, S) => Math.min(5, 1 + Math.floor(inv / (S.levelStep || 3)));
  // Runs outside the caller's lock (separate lock per user, never nested) so two users can never deadlock.
  function noteUser(userId, kind, v) {
    return withLock(userId, async () => {
      const u = await loadUser(userId); if (!u) return;
      const [title, body] = (UT[kind][u.lang] || UT[kind].en).map((x) => x.replace(/\{(\w)\}/g, (_, k) => (v[k] == null ? '' : v[k])));
      pushNote(u, title, body); await saveUser(u);
    }).catch((e) => console.error('noteUser', e.message));
  }
  let utCache = { t: 0, rows: [] };
  async function openUserTasks() {
    if (Date.now() - utCache.t > 60000) utCache = { t: Date.now(), rows: await store.find('user_tasks', { eq: { status: 'active' }, order: 'time.desc', limit: 100 }) };
    return utCache.rows.filter((r) => Number(r.remaining) > 0);
  }
  const utPub = (r) => ({ id: r.id, title: r.title, link: r.link, reward: Number(r.reward), active: true, u: true, owner: r.owner });
  async function findTask(c, id, uidSelf) {
    const t = c.tasks.find((x) => x.id === id && x.active); if (t) return t;
    if (!/^u_/.test(String(id))) return null;
    const r = await store.get('user_tasks', id);
    return r && r.status === 'active' && Number(r.remaining) > 0 && r.owner !== uidSelf ? utPub(r) : null;
  }
  // refund what is left of a user task and close it (call inside withLock(owner))
  async function closeUserTask(r, status) {
    return withLock('t:' + r.id, async () => {
      const f = await store.get('user_tasks', r.id); if (!f || !['pending', 'active'].includes(f.status)) return null;
      const refund = r8(Number(f.remaining) * Number(f.reward));
      await store.patch('user_tasks', r.id, { status, remaining: 0 }); utCache.t = 0; return refund;
    });
  }

  async function stateFor(u, c) {
    if (tick(u, c)) await saveUser(u);
    return {
      ok: true, now: Date.now(), me: pub(u), lb: await board(u),
      cfg: { settings: c.settings, channels: c.channels.map((x) => ({ id: x.id, name: x.name, link: x.link })), tasks: c.tasks.filter((t) => t.active).concat((await openUserTasks()).filter((r) => r.owner !== u.id && !(u.tasks[r.id] && u.tasks[r.id].state === 'claimed')).map(utPub)), ads: c.ads.filter((a) => a.active).slice(0, 1), inapp: c.inapp.slice(-20) },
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
      case 'refs': {
        const rows = await store.byRef(u.id, 50);
        return { ok: true, total: u.invites, list: rows.map((r) => { const p = r.refPaid !== undefined ? r.refPaid : r.data && r.data.refPaid; return { name: r.name, photo: r.photo, time: r.created, ok: !(p === false || p === 'false') }; }) };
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
        tick(u, c); if (!u.mining.active) { const n = Date.now(); u.mining = { active: true, start: n, lastTick: n }; u.mStarted = true; qualify(u); notify(u, 'mine_on', { r: trim(S.perMinute) + ' ' + S.currency, h: S.sessionHours }); }
        await saveUser(u); return { ok: true, me: pub(u) };
      }
      case 'game_start': {
        if (!S.features.game) return bad('off');
        gameRuns.set(u.id, Date.now());
        const day = new Date().toISOString().slice(0, 10), gd = u.gameDay && u.gameDay.d === day ? u.gameDay : { d: day, s: 0 };
        return { ok: true, left: S.gameDailyCap > 0 ? Math.max(0, S.gameDailyCap - gd.s) : -1 };
      }
      case 'game_end': {
        if (!S.features.game) return bad('off');
        const t0 = gameRuns.get(u.id); gameRuns.delete(u.id);
        if (!t0) return { ok: true, amount: 0, secs: 0, left: 0, capped: false, me: pub(u) };
        const day = new Date().toISOString().slice(0, 10), gd = u.gameDay && u.gameDay.d === day ? u.gameDay : { d: day, s: 0 };
        // reward unit = one cactus cleared (older clients that only send secs are paid per second)
        const el = (Date.now() - t0) / 1000;
        let secs = b.cacti !== undefined ? Math.floor(Math.max(0, Math.min(num(b.cacti, 0, 100000, 0), el * 1.1 + 1, 4000))) : Math.floor(Math.max(0, Math.min(num(b.secs, 0, 86400, 0), el + 1, 3600)));
        let left = S.gameDailyCap > 0 ? Math.max(0, S.gameDailyCap - gd.s) : Infinity;
        const capped = secs > left; secs = Math.min(secs, left);
        const amt = r8(secs * S.gameRate);
        tick(u, c); gd.s += secs; u.gameDay = gd;
        if (amt > 0) u.pending = r8(u.pending + amt);
        await saveUser(u);
        return { ok: true, amount: amt, secs, cacti: secs, capped, left: S.gameDailyCap > 0 ? Math.max(0, S.gameDailyCap - gd.s) : -1, me: pub(u) };
      }
      case 'stop': tick(u, c); u.mining.active = false; await saveUser(u); return { ok: true, me: pub(u) };
      case 'convert': {
        tick(u, c);
        if (u.pending < S.minConvert) { await saveUser(u); return bad('min_c', { m: trim(S.minConvert) + ' ' + S.currency, me: pub(u) }); }
        const amt = u.pending; u.balance = r8(u.balance + amt); u.pending = 0; notify(u, 'convert', { a: trim(amt), c: S.currency }); await saveUser(u);
        return { ok: true, amount: amt, me: pub(u) };
      }
      case 'task_start': {
        const t = await findTask(c, b.id, u.id); if (!t || !S.features.tasks) return bad('off');
        if (!u.tasks[t.id]) { u.tasks[t.id] = { state: 'started', at: Date.now() }; await saveUser(u); }
        return { ok: true, me: pub(u), now: Date.now() };
      }
      case 'task_claim': {
        const t = await findTask(c, b.id, u.id), st = t && u.tasks[t.id];
        if (!t || !st || st.state !== 'started') return bad('bad');
        if (Date.now() - st.at < 6000) return bad('wait', { me: pub(u), now: Date.now() });
        if (t.u) {
          const got = await withLock('t:' + t.id, async () => {
            const r = await store.get('user_tasks', t.id); if (!r || r.status !== 'active' || Number(r.remaining) <= 0) return null;
            const rem = Number(r.remaining) - 1, dn = Number(r.done) + 1;
            await store.patch('user_tasks', t.id, { remaining: rem, done: dn, status: rem <= 0 ? 'done' : 'active' }); if (rem <= 0) utCache.t = 0; return { r, dn };
          });
          if (!got) { u.tasks[t.id] = { state: 'claimed', at: Date.now() }; await saveUser(u); return bad('gone', { me: pub(u) }); }
          noteUser(got.r.owner, 'done', { n: got.r.title, d: got.dn, s: got.r.slots });
        }
        u.balance = r8(u.balance + t.reward); u.tasks[t.id] = { state: 'claimed', at: Date.now() }; u.tDone = true; qualify(u); notifyTask(u, t, S); await saveUser(u);
        return { ok: true, reward: t.reward, me: pub(u) };
      }
      case 'utask_create': {
        if (!S.features.tasks) return bad('off');
        const title = str(b.title, 60), link = str(b.link, 300), reward = r8(num(b.reward, 0, 1e6, 0)), budget = num(b.budget, 0, 1e9, 0);
        if (!title || !/^https:\/\/[^\s]{3,290}$/i.test(link) || reward < S.taskMinReward) return bad('ct_bad', { m: trim(S.taskMinReward) + ' ' + S.currency });
        if (u.balance < S.taskMinBalance) return bad('low_bal', { m: trim(S.taskMinBalance) + ' ' + S.currency });
        const slots = Math.floor(budget / reward + 1e-9), cost = r8(slots * reward);
        if (slots < 1 || cost < S.taskMinBalance) return bad('ct_budget', { m: trim(S.taskMinBalance) + ' ' + S.currency });
        if (cost > u.balance) return bad('insuff', { me: pub(u) });
        const mine = await store.find('user_tasks', { eq: { owner: u.id }, order: 'time.desc', limit: 50 });
        if (mine.filter((x) => x.status === 'pending' || x.status === 'active').length >= 5) return bad('ct_limit');
        u.balance = r8(u.balance - cost); await saveUser(u);
        await store.put('user_tasks', { id: 'u_' + uid(), owner: u.id, owner_name: u.name, title, link, reward, slots, done: 0, remaining: slots, status: S.taskReview ? 'pending' : 'active', time: Date.now() });
        utCache.t = 0; return { ok: true, me: pub(u), review: !!S.taskReview };
      }
      case 'utask_mine': {
        const rows = await store.find('user_tasks', { eq: { owner: u.id }, order: 'time.desc', limit: 20 });
        return { ok: true, rows: rows.map((r) => ({ id: r.id, title: r.title, reward: Number(r.reward), slots: Number(r.slots), done: Number(r.done), status: r.status })) };
      }
      case 'utask_cancel': {
        const r = await store.get('user_tasks', str(b.id, 40)); if (!r || r.owner !== u.id) return bad('bad');
        const refund = await closeUserTask(r, 'cancelled'); if (refund === null) return bad('bad');
        u.balance = r8(u.balance + refund); await saveUser(u); return { ok: true, refund, me: pub(u) };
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
        const before = u.balance; u.wallet = { address: addr, network: net }; u.balance = r8(u.balance - amt); notify(u, 'wd_req', { a: trim(amt), c: S.currency }); await saveUser(u);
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
        notify(u, 'dep_req', { a: trim(amt), c: S.currency }); await saveUser(u);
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
          if (u) {
            const cur = (await loadCfg()).settings.currency, v = { a: trim(Number(r.amount)), c: cur };
            if ((isP && no) || (!isP && ok)) u.balance = r8(u.balance + Number(r.amount));
            notify(u, isP ? (ok ? 'pay_ok' : 'pay_no') : (ok ? 'dep_ok' : 'dep_no'), v); await saveUser(u);
            if (!isP && ok) await store.put('funds', { id: uid(), uid: u.id, name: u.name, amount: Number(r.amount), note: 'Deposit ' + r.txid, time: Date.now() });
          }
        });
        statsCache.t = 0; return send(res, 200, { ok: true });
      }
      case '/admin/utasks': {
        const st = q.get('status') || 'open';
        const rows = await store.find('user_tasks', { eq: ['pending', 'active', 'done', 'cancelled', 'rejected'].includes(st) ? { status: st } : {}, order: 'time.desc', limit: 100 });
        return send(res, 200, { ok: true, rows: (st === 'open' ? rows.filter((r) => r.status === 'pending' || r.status === 'active') : rows) });
      }
      case '/admin/utask': {
        const id = str(body.id, 40), r = await store.get('user_tasks', id); if (!r) return send(res, 404, bad('none'));
        if (body.op !== 'approve' && body.op !== 'reject') return send(res, 400, bad('bad'));
        const out = await withLock(r.owner, async () => {
          if (body.op === 'approve') {
            const ok = await withLock('t:' + id, async () => { const f = await store.get('user_tasks', id); if (!f || f.status !== 'pending') return false; await store.patch('user_tasks', id, { status: 'active' }); utCache.t = 0; return true; });
            if (!ok) return bad('done');
            noteUser(r.owner, 'live', { n: r.title }); return { ok: true };
          }
          const refund = await closeUserTask(r, 'rejected'); if (refund === null) return bad('done');
          const u = await loadUser(r.owner);
          if (u) { u.balance = r8(u.balance + refund); const [t1, b1] = (UT.rej[u.lang] || UT.rej.en).map((x) => x.replace('{n}', r.title).replace('{r}', trim(refund)).replace('{c}', c.settings.currency)); pushNote(u, t1, b1); await saveUser(u); }
          return { ok: true, refund };
        });
        return send(res, 200, out);
      }
      case '/admin/fund': {
        const id = str(body.uid, 40), amt = r8(num(body.amount, -1e9, 1e9, 0)); if (!amt) return send(res, 400, bad('bad'));
        const out = await withLock(id, async () => {
          const u = await loadUser(id); if (!u) return bad('none');
          if (u.balance + amt < 0) return bad('insuff');
          u.balance = r8(u.balance + amt); notify(u, amt > 0 ? 'credit' : 'debit', { a: trim(Math.abs(amt)), c: (await loadCfg()).settings.currency }); await saveUser(u);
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
  // Every 5 min: find sessions that already ended, so the "Earning is off" note goes out even if the user never opens the app.
  async function sweep() {
    try {
      const c = await loadCfg(), end = c.settings.sessionHours * 3600e3, now = Date.now();
      for (const r of await store.activeMiners(500)) {
        const m = r.data && r.data.mining; if (!m || !m.active || now < m.start + end) continue;
        await withLock(r.id, async () => { const u = await loadUser(r.id); if (u && u.mining.active) { tick(u, c); await saveUser(u); } });
      }
    } catch (e) { console.error('sweep', e.message); }
  }
  setInterval(sweep, 5 * 60e3).unref();
  setInterval(() => { store.count('app_config').catch(() => {}); }, 12 * 3600e3).unref(); // keeps a free Supabase project from pausing
  return { handle, isAdmin, loadCfg, send, tick, sweep, verifyInit, mkToken };
};
