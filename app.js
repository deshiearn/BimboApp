(function () {
'use strict';
var $ = function (s, r) { return (r || document).querySelector(s); };
var D = DB, app = $('#app'), tg = window.Telegram && window.Telegram.WebApp;
var db = D.reload();
var ui = { tab: 'home', pick: null, opened: {}, anim: true, sig: '' };
var r8 = function (x) { return +(+x).toFixed(8); };
var fmt = D.fmt;
var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
var trim = function (x) { return (+x).toFixed(8).replace(/0+$/, '').replace(/\.$/, ''); };

/* ---------- i18n ---------- */
var LANGS = [
  ['en', '🇺🇸', 'English', 'USA'], ['hi', '🇮🇳', 'हिन्दी', 'India'], ['ur', '🇵🇰', 'اردو', 'Pakistan'],
  ['bn', '🇧🇩', 'বাংলা', 'Bangladesh'], ['ru', '🇷🇺', 'Русский', 'Russia'], ['zh', '🇨🇳', '中文', 'China'],
  ['ja', '🇯🇵', '日本語', 'Japan'], ['ne', '🇳🇵', 'नेपाली', 'Nepal']
];
var T = {
en: { pick_lang: 'Choose your language', cont: 'Continue', join_t: 'Join our channels', join_s: 'Join all channels to unlock the app', join_btn: 'Join', verify: "I've joined — Continue", verify_h: 'Open every channel first', balance: 'Balance', mining: 'Mining', game: 'Game', home: 'Home', tasks: 'Tasks', invite: 'Invite', settings: 'Settings', start: 'Join Airdrop & Start Mining', active: 'Mining…', stop: 'Stop mining', pending: 'Mining balance', convert: 'Convert to balance', converted: 'Converted to balance', left: 'left', permin: 'min', soon: 'Coming soon', game_s: 'Fun games and bigger rewards are on the way', claim: 'Claim', go: 'Start', done: 'Claimed', tasks_s: 'Complete tasks and claim rewards', inv_t: 'Invite friends', inv_s: 'Earn {r} for every invited friend', copy: 'Copy link', share: 'Share', copied: 'Link copied', lb: 'Top inviters', invs: 'invites', you: 'You', wallet: 'Wallet', notif: 'Notifications', theme: 'Theme', lang: 'Language', light: 'Light', dark: 'Dark', system: 'System', addr: 'USDT address', net: 'Network', save: 'Save', saved: 'Saved', wd: 'Withdraw', min_c: 'Minimum to convert: {m}', insuff: 'Not enough balance', close: 'Close', banned: 'Your account is suspended', maint: 'Under maintenance. Please come back soon.', rewarded: 'Reward added', wd_sent: 'Withdrawal requested', hist: 'Withdrawals', amount: 'Amount', earned: 'Earned', off: 'This section is not available right now', set_addr: 'Save your wallet address first', min_w: 'Minimum withdrawal: {m}', msgs: 'Messages', none: 'Nothing yet', ad: 'Ad', hello: 'Welcome' },
hi: { pick_lang: 'अपनी भाषा चुनें', cont: 'जारी रखें', join_t: 'हमारे चैनल जॉइन करें', join_s: 'ऐप अनलॉक करने के लिए सभी चैनल जॉइन करें', join_btn: 'जॉइन', verify: 'मैंने जॉइन कर लिया — आगे बढ़ें', verify_h: 'पहले सभी चैनल खोलें', balance: 'बैलेंस', mining: 'माइनिंग', game: 'गेम', home: 'होम', tasks: 'टास्क', invite: 'इन्वाइट', settings: 'सेटिंग्स', start: 'एयरड्रॉप जॉइन करें और माइनिंग शुरू करें', active: 'माइनिंग चालू…', stop: 'माइनिंग रोकें', pending: 'माइनिंग बैलेंस', convert: 'बैलेंस में बदलें', converted: 'बैलेंस में बदल गया', left: 'शेष', permin: 'मिनट', soon: 'जल्द आ रहा है', game_s: 'मजेदार गेम और बड़े इनाम जल्द आ रहे हैं', claim: 'क्लेम', go: 'शुरू', done: 'क्लेम हो गया', tasks_s: 'टास्क पूरे करें और इनाम पाएं', inv_t: 'दोस्तों को बुलाएं', inv_s: 'हर दोस्त पर {r} कमाएं', copy: 'लिंक कॉपी करें', share: 'शेयर', copied: 'लिंक कॉपी हुआ', lb: 'टॉप इन्वाइटर', invs: 'इन्वाइट', you: 'आप', wallet: 'वॉलेट', notif: 'नोटिफिकेशन', theme: 'थीम', lang: 'भाषा', light: 'लाइट', dark: 'डार्क', system: 'सिस्टम', addr: 'USDT पता', net: 'नेटवर्क', save: 'सेव', saved: 'सेव हो गया', wd: 'विदड्रॉ', min_c: 'बदलने के लिए न्यूनतम: {m}', insuff: 'बैलेंस पर्याप्त नहीं', close: 'बंद करें', banned: 'आपका अकाउंट निलंबित है', maint: 'मेंटेनेंस जारी है। कृपया बाद में आएं।', rewarded: 'इनाम जुड़ गया', wd_sent: 'विदड्रॉ अनुरोध भेजा गया', hist: 'विदड्रॉ', amount: 'राशि', earned: 'कमाई', off: 'यह सेक्शन अभी उपलब्ध नहीं है', set_addr: 'पहले वॉलेट पता सेव करें', min_w: 'न्यूनतम विदड्रॉ: {m}', msgs: 'संदेश', none: 'अभी कुछ नहीं', ad: 'विज्ञापन', hello: 'स्वागत है' },
ur: { pick_lang: 'اپنی زبان منتخب کریں', cont: 'جاری رکھیں', join_t: 'ہمارے چینلز جوائن کریں', join_s: 'ایپ کھولنے کے لیے تمام چینلز جوائن کریں', join_btn: 'جوائن', verify: 'میں نے جوائن کر لیا — آگے بڑھیں', verify_h: 'پہلے تمام چینلز کھولیں', balance: 'بیلنس', mining: 'مائننگ', game: 'گیم', home: 'ہوم', tasks: 'ٹاسکس', invite: 'انوائٹ', settings: 'سیٹنگز', start: 'ایئر ڈراپ جوائن کریں اور مائننگ شروع کریں', active: 'مائننگ جاری…', stop: 'مائننگ روکیں', pending: 'مائننگ بیلنس', convert: 'بیلنس میں تبدیل کریں', converted: 'بیلنس میں تبدیل ہو گیا', left: 'باقی', permin: 'منٹ', soon: 'جلد آ رہا ہے', game_s: 'دلچسپ گیمز اور بڑے انعامات جلد آ رہے ہیں', claim: 'کلیم', go: 'شروع', done: 'کلیم ہو گیا', tasks_s: 'ٹاسکس مکمل کریں اور انعام حاصل کریں', inv_t: 'دوستوں کو مدعو کریں', inv_s: 'ہر دوست پر {r} کمائیں', copy: 'لنک کاپی کریں', share: 'شیئر', copied: 'لنک کاپی ہو گیا', lb: 'ٹاپ انوائٹرز', invs: 'دعوتیں', you: 'آپ', wallet: 'والیٹ', notif: 'نوٹیفکیشنز', theme: 'تھیم', lang: 'زبان', light: 'لائٹ', dark: 'ڈارک', system: 'سسٹم', addr: 'USDT ایڈریس', net: 'نیٹ ورک', save: 'محفوظ کریں', saved: 'محفوظ ہو گیا', wd: 'نکالیں', min_c: 'تبدیلی کے لیے کم از کم: {m}', insuff: 'بیلنس ناکافی ہے', close: 'بند کریں', banned: 'آپ کا اکاؤنٹ معطل ہے', maint: 'مینٹیننس جاری ہے۔ براہ کرم بعد میں آئیں۔', rewarded: 'انعام شامل ہو گیا', wd_sent: 'رقم نکالنے کی درخواست بھیج دی گئی', hist: 'رقم نکالنا', amount: 'رقم', earned: 'کمائی', off: 'یہ سیکشن ابھی دستیاب نہیں', set_addr: 'پہلے والیٹ ایڈریس محفوظ کریں', min_w: 'کم از کم رقم: {m}', msgs: 'پیغامات', none: 'ابھی کچھ نہیں', ad: 'اشتہار', hello: 'خوش آمدید' },
bn: { pick_lang: 'আপনার ভাষা বেছে নিন', cont: 'চালিয়ে যান', join_t: 'আমাদের চ্যানেলে জয়েন করুন', join_s: 'অ্যাপ আনলক করতে সব চ্যানেলে জয়েন করুন', join_btn: 'জয়েন', verify: 'জয়েন করেছি — এগিয়ে যান', verify_h: 'আগে সব চ্যানেল খুলুন', balance: 'ব্যালেন্স', mining: 'মাইনিং', game: 'গেম', home: 'হোম', tasks: 'টাস্ক', invite: 'ইনভাইট', settings: 'সেটিংস', start: 'এয়ারড্রপে জয়েন করুন ও মাইনিং শুরু করুন', active: 'মাইনিং চলছে…', stop: 'মাইনিং থামান', pending: 'মাইনিং ব্যালেন্স', convert: 'ব্যালেন্সে কনভার্ট করুন', converted: 'ব্যালেন্সে কনভার্ট হয়েছে', left: 'বাকি', permin: 'মিনিট', soon: 'শীঘ্রই আসছে', game_s: 'মজার গেম ও বড় রিওয়ার্ড আসছে', claim: 'ক্লেইম', go: 'শুরু', done: 'ক্লেইম হয়েছে', tasks_s: 'টাস্ক সম্পন্ন করে রিওয়ার্ড নিন', inv_t: 'বন্ধুদের ইনভাইট করুন', inv_s: 'প্রতি বন্ধুতে {r} আয় করুন', copy: 'লিংক কপি', share: 'শেয়ার', copied: 'লিংক কপি হয়েছে', lb: 'শীর্ষ ইনভাইটার', invs: 'ইনভাইট', you: 'আপনি', wallet: 'ওয়ালেট', notif: 'নোটিফিকেশন', theme: 'থিম', lang: 'ভাষা', light: 'লাইট', dark: 'ডার্ক', system: 'সিস্টেম', addr: 'USDT অ্যাড্রেস', net: 'নেটওয়ার্ক', save: 'সেভ', saved: 'সেভ হয়েছে', wd: 'উইথড্র', min_c: 'কনভার্টের সর্বনিম্ন: {m}', insuff: 'ব্যালেন্স যথেষ্ট নয়', close: 'বন্ধ', banned: 'আপনার অ্যাকাউন্ট স্থগিত', maint: 'রক্ষণাবেক্ষণ চলছে। একটু পরে আসুন।', rewarded: 'রিওয়ার্ড যোগ হয়েছে', wd_sent: 'উইথড্র অনুরোধ পাঠানো হয়েছে', hist: 'উইথড্র', amount: 'পরিমাণ', earned: 'আয়', off: 'এই অংশটি এখন চালু নেই', set_addr: 'আগে ওয়ালেট অ্যাড্রেস সেভ করুন', min_w: 'সর্বনিম্ন উইথড্র: {m}', msgs: 'বার্তা', none: 'এখনো কিছু নেই', ad: 'বিজ্ঞাপন', hello: 'স্বাগতম' },
ru: { pick_lang: 'Выберите язык', cont: 'Продолжить', join_t: 'Подпишитесь на каналы', join_s: 'Подпишитесь на все каналы, чтобы открыть приложение', join_btn: 'Вступить', verify: 'Я подписался — продолжить', verify_h: 'Сначала откройте все каналы', balance: 'Баланс', mining: 'Майнинг', game: 'Игра', home: 'Главная', tasks: 'Задания', invite: 'Друзья', settings: 'Настройки', start: 'Вступить в эирдроп и начать майнинг', active: 'Майнинг идёт…', stop: 'Остановить майнинг', pending: 'Баланс майнинга', convert: 'Перевести на баланс', converted: 'Переведено на баланс', left: 'осталось', permin: 'мин', soon: 'Скоро', game_s: 'Игры и большие награды уже в пути', claim: 'Забрать', go: 'Начать', done: 'Получено', tasks_s: 'Выполняйте задания и забирайте награды', inv_t: 'Приглашайте друзей', inv_s: 'Получайте {r} за каждого друга', copy: 'Копировать ссылку', share: 'Поделиться', copied: 'Ссылка скопирована', lb: 'Топ приглашающих', invs: 'приглашений', you: 'Вы', wallet: 'Кошелёк', notif: 'Уведомления', theme: 'Тема', lang: 'Язык', light: 'Светлая', dark: 'Тёмная', system: 'Системная', addr: 'Адрес USDT', net: 'Сеть', save: 'Сохранить', saved: 'Сохранено', wd: 'Вывести', min_c: 'Минимум для перевода: {m}', insuff: 'Недостаточно средств', close: 'Закрыть', banned: 'Ваш аккаунт заблокирован', maint: 'Технические работы. Загляните позже.', rewarded: 'Награда начислена', wd_sent: 'Запрос на вывод отправлен', hist: 'Выводы', amount: 'Сумма', earned: 'Заработано', off: 'Раздел сейчас недоступен', set_addr: 'Сначала сохраните адрес кошелька', min_w: 'Минимум для вывода: {m}', msgs: 'Сообщения', none: 'Пока пусто', ad: 'Реклама', hello: 'Добро пожаловать' },
zh: { pick_lang: '选择语言', cont: '继续', join_t: '加入我们的频道', join_s: '加入所有频道以解锁应用', join_btn: '加入', verify: '我已加入 — 继续', verify_h: '请先打开所有频道', balance: '余额', mining: '挖矿', game: '游戏', home: '首页', tasks: '任务', invite: '邀请', settings: '设置', start: '加入空投并开始挖矿', active: '挖矿中…', stop: '停止挖矿', pending: '挖矿余额', convert: '转入余额', converted: '已转入余额', left: '剩余', permin: '分钟', soon: '即将推出', game_s: '精彩游戏和更多奖励即将到来', claim: '领取', go: '开始', done: '已领取', tasks_s: '完成任务并领取奖励', inv_t: '邀请好友', inv_s: '每邀请一位好友获得 {r}', copy: '复制链接', share: '分享', copied: '链接已复制', lb: '邀请排行榜', invs: '邀请', you: '你', wallet: '钱包', notif: '通知', theme: '主题', lang: '语言', light: '浅色', dark: '深色', system: '跟随系统', addr: 'USDT 地址', net: '网络', save: '保存', saved: '已保存', wd: '提现', min_c: '最低转入金额：{m}', insuff: '余额不足', close: '关闭', banned: '您的账号已被停用', maint: '系统维护中，请稍后再来。', rewarded: '奖励已到账', wd_sent: '提现申请已提交', hist: '提现记录', amount: '金额', earned: '收益', off: '该板块暂未开放', set_addr: '请先保存钱包地址', min_w: '最低提现：{m}', msgs: '消息', none: '暂无', ad: '广告', hello: '欢迎' },
ja: { pick_lang: '言語を選択', cont: '続ける', join_t: 'チャンネルに参加', join_s: 'すべてのチャンネルに参加してアプリを解除', join_btn: '参加', verify: '参加しました — 続ける', verify_h: '先にすべてのチャンネルを開いてください', balance: '残高', mining: 'マイニング', game: 'ゲーム', home: 'ホーム', tasks: 'タスク', invite: '招待', settings: '設定', start: 'エアドロップに参加してマイニング開始', active: 'マイニング中…', stop: 'マイニング停止', pending: 'マイニング残高', convert: '残高に変換', converted: '残高に変換しました', left: '残り', permin: '分', soon: '近日公開', game_s: '楽しいゲームと大きな報酬が登場予定', claim: '受け取る', go: '開始', done: '受取済み', tasks_s: 'タスクを完了して報酬を受け取ろう', inv_t: '友達を招待', inv_s: '友達1人につき {r} 獲得', copy: 'リンクをコピー', share: '共有', copied: 'リンクをコピーしました', lb: '招待ランキング', invs: '招待', you: 'あなた', wallet: 'ウォレット', notif: '通知', theme: 'テーマ', lang: '言語', light: 'ライト', dark: 'ダーク', system: 'システム', addr: 'USDT アドレス', net: 'ネットワーク', save: '保存', saved: '保存しました', wd: '出金', min_c: '変換の最低額：{m}', insuff: '残高不足です', close: '閉じる', banned: 'アカウントは停止されています', maint: 'メンテナンス中です。後ほどお越しください。', rewarded: '報酬が追加されました', wd_sent: '出金リクエストを送信しました', hist: '出金履歴', amount: '金額', earned: '獲得', off: 'このセクションは現在利用できません', set_addr: '先にウォレットアドレスを保存してください', min_w: '最低出金額：{m}', msgs: 'メッセージ', none: 'まだありません', ad: '広告', hello: 'ようこそ' },
ne: { pick_lang: 'आफ्नो भाषा छान्नुहोस्', cont: 'जारी राख्नुहोस्', join_t: 'हाम्रा च्यानलमा जोडिनुहोस्', join_s: 'एप अनलक गर्न सबै च्यानलमा जोडिनुहोस्', join_btn: 'जोडिनुहोस्', verify: 'जोडिसकेँ — अगाडि बढ्नुहोस्', verify_h: 'पहिले सबै च्यानल खोल्नुहोस्', balance: 'ब्यालेन्स', mining: 'माइनिङ', game: 'गेम', home: 'होम', tasks: 'टास्क', invite: 'आमन्त्रण', settings: 'सेटिङ', start: 'एयरड्रपमा जोडिनुहोस् र माइनिङ सुरु गर्नुहोस्', active: 'माइनिङ चलिरहेको…', stop: 'माइनिङ रोक्नुहोस्', pending: 'माइनिङ ब्यालेन्स', convert: 'ब्यालेन्समा बदल्नुहोस्', converted: 'ब्यालेन्समा बदलियो', left: 'बाँकी', permin: 'मिनेट', soon: 'छिट्टै आउँदैछ', game_s: 'रमाइला गेम र ठूला इनाम आउँदैछन्', claim: 'क्लेम', go: 'सुरु', done: 'क्लेम भयो', tasks_s: 'टास्क पूरा गरी इनाम पाउनुहोस्', inv_t: 'साथीहरूलाई बोलाउनुहोस्', inv_s: 'प्रत्येक साथीमा {r} कमाउनुहोस्', copy: 'लिङ्क कपी', share: 'सेयर', copied: 'लिङ्क कपी भयो', lb: 'शीर्ष आमन्त्रकहरू', invs: 'आमन्त्रण', you: 'तपाईं', wallet: 'वालेट', notif: 'सूचना', theme: 'थिम', lang: 'भाषा', light: 'लाइट', dark: 'डार्क', system: 'सिस्टम', addr: 'USDT ठेगाना', net: 'नेटवर्क', save: 'सेभ', saved: 'सेभ भयो', wd: 'निकाल्नुहोस्', min_c: 'बदल्न न्यूनतम: {m}', insuff: 'ब्यालेन्स पर्याप्त छैन', close: 'बन्द', banned: 'तपाईंको खाता निलम्बित छ', maint: 'मर्मत सम्भार हुँदैछ। पछि आउनुहोस्।', rewarded: 'इनाम थपियो', wd_sent: 'निकासी अनुरोध पठाइयो', hist: 'निकासी', amount: 'रकम', earned: 'कमाइ', off: 'यो खण्ड अहिले उपलब्ध छैन', set_addr: 'पहिले वालेट ठेगाना सेभ गर्नुहोस्', min_w: 'न्यूनतम निकासी: {m}', msgs: 'सन्देश', none: 'अहिले केही छैन', ad: 'विज्ञापन', hello: 'स्वागत छ' }
};

/* ---------- identity ---------- */
var qs = new URLSearchParams(location.search);
var tgu = tg && tg.initDataUnsafe && tg.initDataUnsafe.user;
var myId;
if (tgu) myId = 'tg' + tgu.id;
else {
  try { myId = localStorage.getItem('a2z_me'); } catch (e) {}
  if (!myId) { myId = 'u_' + D.uid(); try { localStorage.setItem('a2z_me', myId); } catch (e) {} }
}
var me = function () { return db.users[myId]; };
var lang = function () { return ui.pick || (me() && me().lang) || 'en'; };
var t = function (k, v) {
  var l = lang(), s = (T[l] && T[l][k]) || T.en[k] || k; v = v || {};
  return s.replace(/\{(\w+)\}/g, function (_, x) { return v[x] == null ? '' : v[x]; });
};
var mut = function (fn) { db = D.reload(); fn(db.users[myId]); D.save(); };

/* ---------- helpers ---------- */
var hap = function (s) { try { tg && tg.HapticFeedback && tg.HapticFeedback.impactOccurred(s || 'light'); } catch (e) {} };
var toastT;
function toast(m) { var el = $('#toast'); el.textContent = m; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(function () { el.classList.remove('show'); }, 2200); }
function openLink(u) {
  if (tg && /^https?:\/\/t\.me\//.test(u) && tg.openTelegramLink) tg.openTelegramLink(u);
  else if (tg && tg.openLink) tg.openLink(u);
  else window.open(u, '_blank', 'noopener');
}
function hue(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360; return h; }
function av(u, cls) {
  var ini = esc((u.name || '?').trim().charAt(0).toUpperCase());
  return '<div class="av ' + (cls || '') + '" style="--h:' + hue(u.id) + '">' + (u.photo ? '<img src="' + esc(u.photo) + '" alt="">' : ini) + '</div>';
}
var ICO = {
  home: '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  tasks: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  invite: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  settings: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
  wallet: '<path d="M20 12V8H6a2 2 0 0 1 0-4h12v4"/><path d="M4 6v12a2 2 0 0 0 2 2h14v-4"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/>'
};
var ic = function (n) { return '<svg class="i" viewBox="0 0 24 24">' + ICO[n] + '</svg>'; };

/* ---------- theme / language ---------- */
var mq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : { matches: false };
function applyTheme() {
  var u = me(), m = u ? u.theme : 'system';
  if (m === 'system') m = (tg && tg.colorScheme) ? tg.colorScheme : (mq.matches ? 'dark' : 'light');
  document.documentElement.dataset.theme = m;
  var meta = $('meta[name=theme-color]'); if (meta) meta.content = m === 'dark' ? '#000000' : '#f2f2f7';
}
function applyLang() { var l = lang(); document.documentElement.lang = l; document.documentElement.dir = l === 'ur' ? 'rtl' : 'ltr'; }
if (mq.addEventListener) mq.addEventListener('change', applyTheme);

/* ---------- mining engine ---------- */
function tick(u) {
  var m = u.mining; if (!m.active) return;
  var s = db.settings, end = m.start + s.sessionHours * 3600e3, now = Math.min(Date.now(), end);
  var mins = Math.floor((now - m.lastTick) / 60000);
  if (mins > 0) { u.pending = r8(u.pending + mins * s.perMinute); m.lastTick += mins * 60000; }
  if (Date.now() >= end) m.active = false;
}
function due(u) {
  var m = u.mining; if (!m.active) return false;
  return (Date.now() - m.lastTick >= 60000) || (Date.now() >= m.start + db.settings.sessionHours * 3600e3);
}
function hms(ms) {
  ms = Math.max(0, ms); var s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); s = s % 60;
  return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
}

/* ---------- screens ---------- */
function A() { return ui.anim ? 'rise' : ''; }
function gate(emoji, msg) {
  app.innerHTML = '<div class="shell center"><div class="hero ' + A() + '"><div class="logo">' + emoji + '</div><h1>' + esc(msg) + '</h1></div></div>';
  ui.anim = false;
}
function render() {
  var u = me(); applyTheme(); applyLang();
  if (db.settings.maintenance) return gate('🛠', t('maint'));
  if (u.banned) return gate('⛔', t('banned'));
  if (!u.lang) return viewLang();
  if (db.settings.forceJoin && db.channels.length && !u.joined) return viewJoin();
  viewMain();
}

function langList(action, cur) {
  return LANGS.map(function (l) {
    return '<button class="lrow ' + (cur === l[0] ? 'sel' : '') + '" data-a="' + action + '" data-v="' + l[0] + '"><span class="fl">' + l[1] + '</span><span class="ln"><b>' + l[2] + '</b><small>' + l[3] + '</small></span><i class="chk"></i></button>';
  }).join('');
}
function viewLang() {
  var cur = ui.pick;
  app.innerHTML = '<div class="shell center"><div class="hero ' + A() + '"><div class="logo">₮</div><h1>' + t('pick_lang') + '</h1><p class="sub">' + esc(db.settings.appName) + '</p></div>' +
    '<div class="list ' + A() + '" style="--d:.08s">' + langList('pick', cur) + '</div>' +
    '<button class="cta ' + A() + '" style="--d:.14s" data-a="langOk" ' + (cur ? '' : 'disabled') + '>' + t('cont') + '</button></div>';
  ui.anim = false;
}
function viewJoin() {
  var chs = db.channels, all = chs.every(function (c) { return ui.opened[c.id]; });
  app.innerHTML = '<div class="shell center"><div class="hero ' + A() + '"><div class="logo">📣</div><h1>' + t('join_t') + '</h1><p class="sub">' + t('join_s') + '</p></div>' +
    '<div class="list ' + A() + '" style="--d:.08s">' + chs.map(function (c) {
      var o = ui.opened[c.id];
      return '<div class="trow"><div class="ti">📢</div><div class="tt"><b>' + esc(c.name) + '</b></div><button class="tb ' + (o ? 'done' : '') + '" data-a="ch" data-v="' + c.id + '">' + (o ? '✓' : t('join_btn')) + '</button></div>';
    }).join('') + '</div>' +
    '<button class="cta ' + A() + '" style="--d:.14s" data-a="joinOk" ' + (all ? '' : 'disabled') + '>' + (all ? t('verify') : t('verify_h')) + '</button></div>';
  ui.anim = false;
}

function viewMain() {
  var u = me();
  var unread = db.broadcasts.some(function (b) { return u.seen.indexOf(b.id) < 0; });
  app.innerHTML = '<div class="shell"><header class="top ' + A() + '">' + av(u) + '<div class="hi"><small>' + t('hello') + '</small><b>' + esc(u.name) + '</b></div>' +
    '<button class="ib" data-a="bell">' + ic('bell') + (unread ? '<i class="dot"></i>' : '') + '</button></header><main id="view"></main>' +
    '<nav class="tabs">' + ['home', 'tasks', 'invite', 'settings'].map(function (k) {
      return '<button class="tab ' + (ui.tab === k ? 'on' : '') + '" data-a="tab" data-v="' + k + '">' + ic(k) + '<span>' + t(k) + '</span></button>';
    }).join('') + '</nav></div>';
  renderTab();
}
function renderTab() {
  var u = me(), v = $('#view'); if (!v) return;
  var h = ui.tab === 'home' ? viewHome(u) : ui.tab === 'tasks' ? viewTasks(u) : ui.tab === 'invite' ? viewInvite(u) : viewSettings(u);
  v.innerHTML = h; ui.anim = false;
  document.querySelectorAll('.tab').forEach(function (b) { b.classList.toggle('on', b.dataset.v === ui.tab); });
  live(true);
}
function off() { return '<div class="card empty rise">🔒<br>' + t('off') + '</div>'; }

function viewHome(u) {
  var s = db.settings, c = esc(s.currency), on = u.mining.active, F = s.features;
  var ad = db.ads.filter(function (a) { return a.active; })[0];
  return '<section class="card bal ' + A() + '"><div class="lbl">' + t('balance') + '</div><div class="big"><span id="bal">' + fmt(u.balance, 6) + '</span><small>' + c + '</small></div>' +
    '<button class="pill" data-a="wallet">' + ic('wallet') + t('wallet') + '</button></section>' +
    (F.mining ? '<section class="card mine ' + A() + '" style="--d:.06s"><div class="orbwrap ' + (on ? 'on' : '') + '">' +
      '<svg class="ring" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2aabee"/><stop offset="1" stop-color="#7c5cff"/></linearGradient></defs><circle class="trk" cx="60" cy="60" r="54"/><circle id="ring" class="prg" cx="60" cy="60" r="54" stroke-dasharray="339.3" stroke-dashoffset="339.3"/></svg>' +
      '<div class="orb"><span>₮</span></div></div>' +
      '<div class="mlbl">' + t('pending') + '</div><div class="mval"><span id="pend">' + fmt(u.pending, 8) + '</span> <small>' + c + '</small></div>' +
      '<div class="chips"><span class="chip">⚡ ' + trim(s.perMinute) + ' ' + c + ' / ' + t('permin') + '</span><span class="chip" id="left">⏱ ' + s.sessionHours + 'h</span></div>' +
      (on ? '<button class="cta run" data-a="noop"><i class="spin"></i>' + t('active') + '</button><button class="cta ghost" data-a="stop">' + t('stop') + '</button>'
          : '<button class="cta" data-a="mine">' + t('start') + '</button>') +
      '<button class="cta ghost" data-a="convert">' + t('convert') + '</button></section>' : '') +
    (F.game ? '<section class="card game ' + A() + '" style="--d:.12s"><div class="gi">🎮</div><div style="flex:1"><b>' + t('game') + '</b><small>' + t('game_s') + '</small></div><span class="badge">🔒 ' + t('soon') + '</span></section>' : '') +
    (ad ? '<a class="card ad ' + A() + '" style="--d:.18s" data-a="ad" data-v="' + esc(ad.link) + '"><span class="tag">' + t('ad') + '</span><div style="flex:1"><b>' + esc(ad.title) + '</b><small>' + esc(ad.text) + '</small></div>›</a>' : '');
}

function viewTasks(u) {
  if (!db.settings.features.tasks) return off();
  var c = esc(db.settings.currency), list = db.tasks.filter(function (x) { return x.active; }), now = Date.now();
  var rows = list.map(function (k) {
    var st = u.tasks[k.id], btn;
    if (st && st.state === 'claimed') btn = '<span class="tb done">✓ ' + t('done') + '</span>';
    else if (st && st.state === 'started') {
      var left = Math.ceil((6000 - (now - st.at)) / 1000);
      btn = left > 0 ? '<button class="tb wait" disabled>' + left + 's</button>' : '<button class="tb claim" data-a="claim" data-v="' + k.id + '">' + t('claim') + '</button>';
    } else btn = '<button class="tb" data-a="task" data-v="' + k.id + '">' + t('go') + '</button>';
    return '<div class="trow"><div class="ti">🎯</div><div class="tt"><b>' + esc(k.title) + '</b><small>+' + trim(k.reward) + ' ' + c + '</small></div>' + btn + '</div>';
  }).join('');
  return '<h2 class="lt ' + A() + '">' + t('tasks') + '</h2><p class="sub ' + A() + '">' + t('tasks_s') + '</p><div class="list ' + A() + '" style="--d:.06s">' + (rows || '<div class="empty">' + t('none') + '</div>') + '</div>';
}

function viewInvite(u) {
  if (!db.settings.features.invite) return off();
  var s = db.settings, c = esc(s.currency), link = s.botLink + (s.botLink.indexOf('?') < 0 ? '?' : '&') + 'startapp=ref_' + u.id;
  var arr = Object.keys(db.users).map(function (k) { return db.users[k]; }).filter(function (x) { return !x.banned; }).sort(function (a, b) { return b.invites - a.invites; });
  var rank = arr.findIndex(function (x) { return x.id === u.id; }) + 1, medals = ['🥇', '🥈', '🥉'];
  function row(x, i, me_) { return '<div class="rrow ' + (me_ ? 'me' : '') + '"><div class="rk">' + (i < 3 ? medals[i] : i + 1) + '</div>' + av(x, 'sm') + '<div class="nm">' + esc(x.name) + (me_ ? ' · ' + t('you') : '') + '</div><div class="ct">' + x.invites + ' <small>' + t('invs') + '</small></div></div>'; }
  var top = arr.slice(0, 10).map(function (x, i) { return row(x, i, x.id === u.id); }).join('');
  if (rank > 10) top += row(u, rank - 1, true);
  return '<section class="card invhero ' + A() + '"><div class="em">🎁</div><h3>' + t('inv_t') + '</h3><p>' + t('inv_s', { r: trim(s.perInvite) + ' ' + s.currency }) + '</p>' +
    '<div class="linkbox">' + esc(link) + '</div><div class="row"><button data-a="copy">' + t('copy') + '</button><button data-a="share">' + t('share') + '</button></div></section>' +
    '<div class="stats ' + A() + '" style="--d:.06s"><div class="stat"><b>' + u.invites + '</b><small>' + t('invs') + '</small></div><div class="stat"><b>' + trim(u.invites * s.perInvite) + '</b><small>' + t('earned') + ' · ' + c + '</small></div></div>' +
    '<h4 class="sec">🏆 ' + t('lb') + '</h4><div class="list ' + A() + '" style="--d:.1s">' + top + '</div>';
}

function viewSettings(u) {
  var cur = LANGS.filter(function (l) { return l[0] === u.lang; })[0] || LANGS[0];
  function srow(emoji, color, label, right, act) { return '<button class="srow" data-a="' + act + '"><span class="si" style="--c:' + color + '">' + emoji + '</span><span class="sl">' + label + '</span>' + right + '</button>'; }
  return '<h2 class="lt ' + A() + '">' + t('settings') + '</h2>' +
    '<div class="list ' + A() + '" style="--d:.05s">' +
    srow('👛', '#30d158', t('wallet'), '<span class="go">›</span>', 'wallet') +
    srow('🔔', '#ff453a', t('notif'), '<i class="sw ' + (u.notif ? 'on' : '') + '"></i>', 'notifToggle') +
    srow('🌐', '#0a84ff', t('lang'), '<span class="sv">' + cur[1] + ' ' + cur[2] + '</span><span class="go">›</span>', 'openLang') + '</div>' +
    '<h4 class="sec">' + t('theme') + '</h4><div class="list ' + A() + '" style="--d:.1s;padding:14px 0 0"><div class="seg">' +
    [['light', '☀️ ' + t('light')], ['dark', '🌙 ' + t('dark')], ['system', '📱 ' + t('system')]].map(function (x) { return '<button class="' + (u.theme === x[0] ? 'on' : '') + '" data-a="theme" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
    '</div></div><div class="ver">' + esc(db.settings.appName) + ' · v1.0</div>';
}

/* ---------- sheets ---------- */
function sheet(html) {
  var o = $('#sheet'); if (o) o.remove();
  var w = document.createElement('div'); w.className = 'sheet-wrap'; w.id = 'sheet';
  w.innerHTML = '<div class="back" data-a="close"></div><div class="panel"><div class="grab"></div>' + html + '</div>';
  document.body.appendChild(w); requestAnimationFrame(function () { w.classList.add('in'); });
}
function closeSheet() { var w = $('#sheet'); if (w) { w.classList.remove('in'); setTimeout(function () { w.remove(); }, 280); } }
function walletSheet() {
  var u = me(), s = db.settings, c = esc(s.currency);
  var hist = db.payouts.filter(function (p) { return p.uid === u.id; }).slice(0, 8).map(function (p) {
    return '<div class="hrow"><span>' + new Date(p.time).toLocaleDateString() + ' · ' + p.network + '</span><b>' + trim(p.amount) + ' ' + c + ' · <span class="st-' + p.status + '">' + p.status + '</span></b></div>';
  }).join('');
  sheet('<h3>' + t('wallet') + '</h3><div class="msg"><small>' + t('balance') + '</small><b style="font-size:24px">' + fmt(u.balance, 6) + ' ' + c + '</b></div>' +
    '<label class="fld"><span>' + t('addr') + '</span><input id="w_addr" value="' + esc(u.wallet.address) + '" placeholder="T..." autocomplete="off"></label>' +
    '<label class="fld"><span>' + t('net') + '</span><select id="w_net">' + ['TRC20', 'BEP20', 'ERC20', 'TON'].map(function (n) { return '<option ' + (u.wallet.network === n ? 'selected' : '') + '>' + n + '</option>'; }).join('') + '</select></label>' +
    '<button class="cta ghost" style="margin:0 0 16px" data-a="saveWallet">' + t('save') + '</button>' +
    '<label class="fld"><span>' + t('amount') + ' (min ' + trim(s.minWithdraw) + ')</span><input id="w_amt" type="number" inputmode="decimal" step="any" placeholder="0.00"></label>' +
    '<button class="cta" data-a="withdraw">' + t('wd') + '</button>' +
    (hist ? '<h4 class="sec">' + t('hist') + '</h4><div class="msg" style="padding:6px 14px">' + hist + '</div>' : ''));
}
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

/* ---------- live ticker ---------- */
function live(noRender) {
  var u = me(); if (!u || !u.lang) return;
  if (due(u)) { var was = u.mining.active; mut(tick); u = me(); if (!noRender && was && !u.mining.active && ui.tab === 'home') { renderTab(); return; } }
  var p = $('#pend');
  if (p) {
    p.textContent = fmt(u.pending, 8); var b = $('#bal'); if (b) b.textContent = fmt(u.balance, 6);
    var ring = $('#ring'), left = $('#left'), m = u.mining;
    if (m.active) {
      var frac = Math.min(1, (Date.now() - m.lastTick) / 60000); ring.style.strokeDashoffset = (339.3 * (1 - frac)).toFixed(1);
      left.textContent = '⏱ ' + hms(m.start + db.settings.sessionHours * 3600e3 - Date.now()) + ' ' + t('left');
    } else { ring.style.strokeDashoffset = 339.3; left.textContent = '⏱ ' + db.settings.sessionHours + 'h'; }
  }
  if (ui.tab === 'tasks') {
    var pend = db.tasks.some(function (k) { var st = u.tasks[k.id]; return st && st.state === 'started' && Date.now() - st.at < 7000; });
    if (pend && !noRender) renderTab();
  }
}
setInterval(function () { live(); }, 1000);

/* ---------- admin-change polling + broadcast ---------- */
function signature() { var u = me(); return JSON.stringify([db.settings, db.channels, db.tasks, db.ads, db.broadcasts.length, u.banned]); }
function checkBroadcast() {
  var u = me(); if (!u.lang || u.banned) return;
  var un = db.broadcasts.filter(function (b) { return u.seen.indexOf(b.id) < 0; });
  if (un.length && u.notif && !$('#sheet')) { msgSheet(un.slice().reverse()); mut(function (x) { un.forEach(function (b) { x.seen.push(b.id); }); }); if (ui.tab && $('.dot')) { var d = $('.dot'); d.remove(); } }
}
setInterval(function () {
  db = D.reload(); var sg = signature();
  if (sg !== ui.sig) { ui.sig = sg; render(); }
  checkBroadcast();
}, 4000);

/* ---------- actions ---------- */
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
  var a = b.dataset.a, v = b.dataset.v; hap('light');
  switch (a) {
    case 'pick': ui.pick = v; viewLang(); break;
    case 'langOk': mut(function (u) { u.lang = ui.pick; }); ui.pick = null; ui.anim = true; render(); break;
    case 'ch': var ch = db.channels.filter(function (c) { return c.id === v; })[0]; if (ch) openLink(ch.link); ui.opened[v] = true; viewJoin(); break;
    case 'joinOk': mut(function (u) { u.joined = true; }); ui.anim = true; render(); break;
    case 'tab': ui.tab = v; ui.anim = true; renderTab(); break;
    case 'mine': if (!db.settings.features.mining) return toast(t('off')); mut(function (u) { var n = Date.now(); u.mining = { active: true, start: n, lastTick: n }; }); ui.anim = false; renderTab(); break;
    case 'stop': mut(function (u) { tick(u); u.mining.active = false; }); renderTab(); break;
    case 'convert': var u0 = me(); tick(u0);
      if (u0.pending < db.settings.minConvert) { toast(t('min_c', { m: trim(db.settings.minConvert) + ' ' + db.settings.currency })); break; }
      mut(function (u) { tick(u); u.balance = r8(u.balance + u.pending); u.pending = 0; }); confetti(); hap('medium'); toast(t('converted')); live(); break;
    case 'task': var k = db.tasks.filter(function (x) { return x.id === v; })[0]; if (!k) break; openLink(k.link);
      mut(function (u) { u.tasks[v] = { state: 'started', at: Date.now() }; }); renderTab(); break;
    case 'claim': var k2 = db.tasks.filter(function (x) { return x.id === v; })[0]; var st = me().tasks[v];
      if (!k2 || !st || st.state !== 'started' || Date.now() - st.at < 6000) break;
      mut(function (u) { u.balance = r8(u.balance + k2.reward); u.tasks[v] = { state: 'claimed', at: Date.now() }; }); confetti(); hap('medium'); toast(t('rewarded') + ' +' + trim(k2.reward)); renderTab(); break;
    case 'copy': copyLink(); break;
    case 'share': shareLink(); break;
    case 'theme': mut(function (u) { u.theme = v; }); applyTheme(); renderTab(); break;
    case 'notifToggle': mut(function (u) { u.notif = !u.notif; }); renderTab(); break;
    case 'openLang': sheet('<h3>' + t('lang') + '</h3><div class="list">' + langList('setLang', me().lang) + '</div>'); break;
    case 'setLang': mut(function (u) { u.lang = v; }); closeSheet(); render(); break;
    case 'wallet': walletSheet(); break;
    case 'saveWallet': mut(function (u) { u.wallet = { address: $('#w_addr').value.trim(), network: $('#w_net').value }; }); toast(t('saved')); break;
    case 'withdraw': doWithdraw(); break;
    case 'bell': var u2 = me(); msgSheet(db.broadcasts.slice().reverse()); mut(function (u) { db.broadcasts.forEach(function (x) { if (u.seen.indexOf(x.id) < 0) u.seen.push(x.id); }); }); var dt = $('.dot'); if (dt) dt.remove(); break;
    case 'ad': openLink(v); break;
    case 'close': closeSheet(); break;
  }
});
function doWithdraw() {
  var u = me(), s = db.settings, amt = r8(parseFloat($('#w_amt').value));
  var addr = ($('#w_addr') && $('#w_addr').value.trim()) || u.wallet.address;
  if (!addr) return toast(t('set_addr'));
  if (!(amt >= s.minWithdraw)) return toast(t('min_w', { m: trim(s.minWithdraw) + ' ' + s.currency }));
  if (amt > u.balance) return toast(t('insuff'));
  var net = ($('#w_net') && $('#w_net').value) || u.wallet.network;
  mut(function (x) {
    x.wallet = { address: addr, network: net }; x.balance = r8(x.balance - amt);
    db.payouts.unshift({ id: D.uid(), uid: x.id, name: x.name, amount: amt, address: addr, network: net, status: 'pending', time: Date.now() });
  });
  toast(t('wd_sent')); walletSheet(); renderTab();
}
function refLink() { var s = db.settings; return s.botLink + (s.botLink.indexOf('?') < 0 ? '?' : '&') + 'startapp=ref_' + me().id; }
function copyLink() {
  var l = refLink();
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(l).then(function () { toast(t('copied')); }, function () { toast(l); });
  else { var i = document.createElement('input'); i.value = l; document.body.appendChild(i); i.select(); try { document.execCommand('copy'); toast(t('copied')); } catch (e) { toast(l); } i.remove(); }
}
function shareLink() {
  var l = refLink(), txt = db.settings.appName + ' 🎁';
  if (tg && tg.openTelegramLink) tg.openTelegramLink('https://t.me/share/url?url=' + encodeURIComponent(l) + '&text=' + encodeURIComponent(txt));
  else if (navigator.share) navigator.share({ title: txt, url: l }).catch(function () {});
  else copyLink();
}

/* ---------- boot ---------- */
if (tg) { try { tg.ready(); tg.expand(); if (tg.disableVerticalSwipes) tg.disableVerticalSwipes(); } catch (e) {} }
db = D.reload();
if (!db.users[myId]) {
  var nm = tgu ? [tgu.first_name, tgu.last_name].filter(Boolean).join(' ') : 'Guest ' + myId.slice(-4);
  var nu = D.newUser(myId, nm, tgu && tgu.username, tgu && tgu.photo_url);
  var ref = String((tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param) || qs.get('ref') || '').replace(/^ref_/, '');
  var inv = db.users[ref];
  if (inv && ref !== myId) { inv.balance = r8(inv.balance + db.settings.perInvite); inv.invites++; nu.refBy = ref; }
  db.users[myId] = nu; D.save();
}
ui.sig = signature();
render();
setTimeout(checkBroadcast, 800);
})();
