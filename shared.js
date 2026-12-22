/* A2Z shared data layer (demo mode: localStorage).
   Swap this file's get/save/reload with Supabase calls for production (see supabase/schema.sql). */
(function (g) {
  'use strict';
  var KEY = 'a2z_db_v1';
  var uid = function () { return Math.random().toString(36).slice(2, 9); };

  function def() {
    return {
      settings: {
        appName: 'A2Z Airdrop', currency: 'USDT',
        perMinute: 0.00001, perInvite: 0.05,
        sessionHours: 24, minConvert: 0.0005, minWithdraw: 1,
        botLink: 'https://t.me/BimboRichBot',
        depositAddress: '', depositNetwork: 'TRC20',
        forceJoin: true, maintenance: false,
        features: { mining: true, game: true, tasks: true, invite: true },
        adminPass: 'admin123'
      },
      channels: [
        { id: 'c1', name: 'A2Z Official Channel', link: 'https://t.me/telegram' },
        { id: 'c2', name: 'A2Z Community', link: 'https://t.me/telegram' }
      ],
      tasks: [
        { id: 't1', title: 'Follow us on X', reward: 0.01, link: 'https://x.com', active: true },
        { id: 't2', title: 'Subscribe on YouTube', reward: 0.02, link: 'https://youtube.com', active: true },
        { id: 't3', title: 'Join partner channel', reward: 0.015, link: 'https://t.me/telegram', active: true }
      ],
      ads: [
        { id: 'a1', title: 'Your ad here', text: 'Promote your project to thousands of miners', link: 'https://t.me/telegram', active: true }
      ],
      broadcasts: [], users: {}, payouts: [], funds: [], deposits: []
    };
  }

  function newUser(id, name, username, photo) {
    return {
      id: id, name: name, username: username || '', photo: photo || '',
      balance: 0, pending: 0,
      mining: { active: false, start: 0, lastTick: 0 },
      invites: 0, refBy: null, banned: false,
      lang: null, theme: 'system', notif: true, joined: false,
      wallet: { address: '', network: 'TRC20' },
      tasks: {}, seen: [], created: Date.now()
    };
  }

  function seed(d) {
    var names = ['Arif', 'Sumaya', 'Rahul', 'Aisha', 'Dmitry', 'Li Wei', 'Yuki', 'Sita'];
    var inv = [48, 37, 29, 21, 15, 11, 7, 4];
    names.forEach(function (n, i) {
      var u = newUser('demo' + i, n);
      u.invites = inv[i]; u.balance = +(inv[i] * 0.05).toFixed(4); u.demo = true; u.lang = 'en'; u.joined = true;
      d.users[u.id] = u;
    });
    return d;
  }

  var db = null, mem = null;
  function read() {
    try { var s = localStorage.getItem(KEY); return s ? JSON.parse(s) : mem; } catch (e) { return mem; }
  }
  function load() {
    var d = read(), base = def();
    if (!d) { d = seed(base); }
    else {
      d.settings = Object.assign({}, base.settings, d.settings);
      d.settings.features = Object.assign({}, base.settings.features, d.settings.features);
      ['channels', 'tasks', 'ads', 'broadcasts', 'payouts', 'funds', 'deposits'].forEach(function (k) { if (!Array.isArray(d[k])) d[k] = base[k]; });
      if (/YourBot/i.test(d.settings.botLink || '')) d.settings.botLink = base.settings.botLink;
      if (!d.users) d.users = {};
    }
    return d;
  }
  function save() {
    mem = JSON.parse(JSON.stringify(db));
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {}
  }

  g.DB = {
    get: function () { return db || (db = load()); },
    reload: function () { db = load(); return db; },
    save: save, uid: uid, newUser: newUser,
    fmt: function (n, d) { return Number(n || 0).toFixed(d === undefined ? 6 : d); },
    reset: function () { try { localStorage.removeItem(KEY); } catch (e) {} mem = null; db = load(); save(); return db; }
  };
  g.DB.get(); save();
})(window);
