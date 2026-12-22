// A2Z Airdrop bot: runs on Render as a Web Service (webhook mode, no dependencies, Node 18+).
'use strict';
const http = require('http');

const TOKEN = process.env.BOT_TOKEN;
const APP_URL = (process.env.WEBAPP_URL || 'https://bimboapp.deshiearnofficial.workers.dev/').replace(/\/?$/, '/');
const SECRET = process.env.WEBHOOK_SECRET || 'change-me';
const PUBLIC_URL = process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL; // Render sets RENDER_EXTERNAL_URL
const PORT = process.env.PORT || 10000;
if (!TOKEN) { console.error('BOT_TOKEN is missing'); process.exit(1); }

const API = 'https://api.telegram.org/bot' + TOKEN + '/';
async function tg(method, body) {
  const r = await fetch(API + method, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) });
  const j = await r.json().catch(() => ({}));
  if (!j.ok) console.error('tg error', method, j.description);
  return j;
}

// Welcome texts per language (user's Telegram language_code). Edit freely.
const TXT = {
  en: { hi: 'Welcome, {n}!', body: 'Start mining, finish tasks and invite friends to earn USDT.\nTap the button below to open the app.', open: 'Open App', help: 'Open the app with /start. Need help? Contact the admin.' },
  bn: { hi: 'স্বাগতম, {n}!', body: 'মাইনিং শুরু করুন, টাস্ক সম্পন্ন করুন আর বন্ধুদের ইনভাইট করে USDT আয় করুন।\nঅ্যাপ খুলতে নিচের বাটনে ক্লিক করুন।', open: 'অ্যাপ খুলুন', help: '/start দিয়ে অ্যাপ খুলুন। সাহায্য লাগলে অ্যাডমিনের সাথে যোগাযোগ করুন।' },
  hi: { hi: 'स्वागत है, {n}!', body: 'माइनिंग शुरू करें, टास्क पूरे करें और दोस्तों को इनवाइट करके USDT कमाएँ।\nऐप खोलने के लिए नीचे बटन दबाएँ।', open: 'ऐप खोलें', help: '/start से ऐप खोलें।' },
  ur: { hi: 'خوش آمدید، {n}!', body: 'مائننگ شروع کریں، ٹاسک مکمل کریں اور دوستوں کو مدعو کر کے USDT کمائیں۔\nایپ کھولنے کے لیے نیچے بٹن دبائیں۔', open: 'ایپ کھولیں', help: '/start سے ایپ کھولیں۔' },
  ru: { hi: 'Добро пожаловать, {n}!', body: 'Запускайте майнинг, выполняйте задания и приглашайте друзей, чтобы зарабатывать USDT.\nНажмите кнопку ниже, чтобы открыть приложение.', open: 'Открыть приложение', help: 'Откройте приложение командой /start.' },
  zh: { hi: '欢迎，{n}！', body: '开始挖矿、完成任务并邀请好友赚取 USDT。\n点击下方按钮打开应用。', open: '打开应用', help: '发送 /start 打开应用。' },
  ja: { hi: 'ようこそ、{n}さん！', body: 'マイニング、タスク、友達招待で USDT を稼ごう。\n下のボタンからアプリを開いてください。', open: 'アプリを開く', help: '/start でアプリを開けます。' },
  ne: { hi: 'स्वागत छ, {n}!', body: 'माइनिङ सुरु गर्नुहोस्, कार्य पूरा गर्नुहोस् र साथीहरू निम्त्याएर USDT कमाउनुहोस्।\nएप खोल्न तलको बटन थिच्नुहोस्।', open: 'एप खोल्नुहोस्', help: '/start बाट एप खोल्नुहोस्।' },
};
const pick = (code) => TXT[String(code || 'en').slice(0, 2).toLowerCase()] || TXT.en;
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

function appUrl(ref) { return APP_URL + (ref ? '?ref=' + encodeURIComponent(ref) : ''); }

async function onMessage(m) {
  if (!m.text || !m.chat || m.chat.type !== 'private') return;
  const t = pick(m.from && m.from.language_code);
  const cmd = m.text.split(/\s+/)[0].split('@')[0].toLowerCase();
  if (cmd === '/start' || cmd === '/app') {
    const ref = (m.text.split(/\s+/)[1] || '').replace(/^ref_/, '').replace(/[^\w-]/g, '').slice(0, 64); // referral: t.me/bot?start=ref_<id>
    const name = esc((m.from && m.from.first_name) || '');
    await tg('sendMessage', {
      chat_id: m.chat.id, parse_mode: 'HTML',
      text: '<b>' + t.hi.replace('{n}', name) + '</b>\n\n' + esc(t.body),
      reply_markup: { inline_keyboard: [[{ text: t.open, web_app: { url: appUrl(ref ? 'ref_' + ref : '') } }]] },
    });
  } else if (cmd === '/help') {
    await tg('sendMessage', { chat_id: m.chat.id, text: t.help });
  }
}

const server = http.createServer((req, res) => {
  if (req.method === 'GET') { res.writeHead(200, { 'content-type': 'text/plain' }); return res.end('A2Z bot is running'); } // health check / keep-alive ping
  if (req.method === 'POST' && req.url === '/webhook/' + SECRET) {
    if (req.headers['x-telegram-bot-api-secret-token'] !== SECRET) { res.writeHead(403); return res.end(); }
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 1e6) req.destroy(); });
    req.on('end', () => {
      res.writeHead(200); res.end('ok'); // answer fast, then process
      try { const u = JSON.parse(body); if (u.message) onMessage(u.message).catch((e) => console.error(e)); } catch (e) { console.error('bad update', e.message); }
    });
    return;
  }
  res.writeHead(404); res.end();
});

server.listen(PORT, async () => {
  console.log('listening on', PORT);
  if (!PUBLIC_URL) return console.warn('PUBLIC_URL / RENDER_EXTERNAL_URL not set: webhook not registered');
  await tg('setWebhook', { url: PUBLIC_URL.replace(/\/$/, '') + '/webhook/' + SECRET, secret_token: SECRET, allowed_updates: ['message'], drop_pending_updates: true });
  await tg('setMyCommands', { commands: [{ command: 'start', description: 'Open the app' }, { command: 'help', description: 'Help' }] });
  await tg('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Open App', web_app: { url: APP_URL } } });
});
