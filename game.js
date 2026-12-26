/* BimboRich Dino Run: a full-screen canvas endless runner. Original art, drawn in code; sounds are synthesised with WebAudio.
   window.DinoGame.open({ t, rate, api:{start,end}, ad, onClose }) */
(function () {
'use strict';
var G = null; // active instance
var LS = function (k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; };

/* ---------- pixel sprites (own design) ---------- */
var HEAD = [
  '..............#######.',
  '.............#########',
  '.............##E######',
  '.............#########',
  '.............#########',
  '.............######...',
  '.............#####....',
  '#...........#####.....',
  '#..........######.....',
  '##.........######.....',
  '###.......#######.#...',
  '####.....#########.##.',
  '#####...###########.#.',
  '#####..#############..',
  '.####################.',
  '..##################..',
  '...################...',
  '....##############....'
];
var LEGS = [
  ['.....####..####......', '.....###...###.......', '.....##....##........', '.....##....##........', '.....###...###.......'],
  ['.....####..####......', '.....###....###......', '.....##.....##.......', '......##...##........', '.....###...###.......'],
  ['.....####..####......', '.....####...###......', '.....##......##......', '.....##....##........', '.....###...###.......']
];
var DUCK = [
  '..................#######.',
  '.................#########',
  '.................##E######',
  '..#..............#########',
  '..##.............######...',
  '..###...........######....',
  '..####.........#######....',
  '..################.##....',
  '...#################.....',
  '....################......',
  '.....##############.......'
];
var DLEG = [['......###..###.........', '......##....##........'], ['......###..###.........', '.......##..##.........']];

function Sound() {
  var ctx = null, on = LS('bimbo_snd') !== '0';
  function c() { if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = false; } } if (ctx && ctx.state === 'suspended') ctx.resume(); return ctx; }
  function tone(f0, f1, dur, type, vol, delay) {
    var a = c(); if (!a || !on) return;
    var t0 = a.currentTime + (delay || 0), o = a.createOscillator(), g = a.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(f0, t0); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol || 0.08, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noise(dur, vol) {
    var a = c(); if (!a || !on) return;
    var n = a.sampleRate * dur, buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var s = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
    g.gain.value = vol || 0.15; s.buffer = buf; s.connect(f); f.connect(g); g.connect(a.destination); s.start();
  }
  return {
    unlock: function () { c(); },
    get on() { return on; },
    toggle: function () { on = !on; LS('bimbo_snd', on ? '1' : '0'); if (on) tone(660, 880, 0.08, 'triangle', 0.08); return on; },
    jump: function () { tone(330, 700, 0.14, 'square', 0.06); },
    land: function () { noise(0.05, 0.05); },
    milestone: function () { tone(880, 0, 0.09, 'square', 0.06); tone(1320, 0, 0.12, 'square', 0.06, 0.1); },
    start: function () { tone(440, 880, 0.12, 'triangle', 0.07); tone(660, 1320, 0.14, 'triangle', 0.07, 0.1); },
    die: function () { noise(0.3, 0.2); tone(400, 60, 0.45, 'sawtooth', 0.09); },
    win: function () { tone(523, 0, 0.1, 'triangle', 0.08); tone(659, 0, 0.1, 'triangle', 0.08, 0.1); tone(784, 0, 0.18, 'triangle', 0.08, 0.2); }
  };
}

var css = null;
function addCss() {
  if (css) return; css = document.createElement('style');
  css.textContent =
    '#dg{position:fixed;inset:0;z-index:200;background:#000;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;opacity:0;transition:opacity .25s}' +
    '#dg.in{opacity:1}#dg canvas{position:absolute;inset:0;width:100%;height:100%;display:block}' +
    '#dg .top{position:absolute;left:0;right:0;top:0;padding:calc(10px + env(safe-area-inset-top)) 14px 0;display:flex;align-items:center;gap:8px;z-index:3;pointer-events:none}#dg .rb{flex:none}' +
    '#dg .rb{pointer-events:auto;width:40px;height:40px;border-radius:50%;border:0;background:rgba(120,120,140,.28);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);color:var(--dgfg,#fff);display:grid;place-items:center;cursor:pointer}' +
    '#dg .rb svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}' +
    '#dg .hud{flex:1;min-width:0;display:flex;justify-content:center;gap:6px;font:700 13px/1 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--dgfg,#fff);letter-spacing:.5px}' +
    '#dg .hud span{background:rgba(120,120,140,.28);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);padding:9px 10px;border-radius:99px;white-space:nowrap}' +
    '#dg .hud .hi{opacity:.65}#dg .hud .earn{color:#2ee59d}' +
    '#dg .duck{position:absolute;right:18px;bottom:calc(28px + env(safe-area-inset-bottom));z-index:3;width:74px;height:74px;border-radius:50%;border:0;background:rgba(120,120,140,.3);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);color:var(--dgfg,#fff);display:none;place-items:center}' +
    '#dg .duck svg{width:30px;height:30px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}#dg .duck.on{background:rgba(120,120,140,.55);transform:scale(.94)}' +
    '#dg.touch .duck{display:grid}' +
    '#dg .ctr{position:absolute;inset:0;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center;color:var(--dgfg,#fff);padding:24px;pointer-events:none}' +
    '#dg .ctr h2{margin:0;font:800 30px/1.1 -apple-system,BlinkMacSystemFont,"SF Pro Display",system-ui,sans-serif;letter-spacing:-.5px}' +
    '#dg .ctr p{margin:0;font:500 15px/1.4 -apple-system,system-ui,sans-serif;opacity:.7;max-width:280px}' +
    '#dg .pulse{animation:dgp 1.6s ease-in-out infinite}@keyframes dgp{50%{transform:scale(1.07);opacity:.8}}' +
    '#dg .logo{width:84px;height:84px;border-radius:50%;box-shadow:0 10px 30px rgba(255,90,170,.35)}' +
    '#dg .card{pointer-events:auto;background:rgba(28,28,32,.82);backdrop-filter:blur(26px) saturate(1.6);-webkit-backdrop-filter:blur(26px) saturate(1.6);border:1px solid rgba(255,255,255,.12);border-radius:26px;padding:24px 22px 20px;width:min(340px,100%);color:#fff;animation:dgup .4s cubic-bezier(.2,.9,.3,1.2) both;box-shadow:0 24px 60px rgba(0,0,0,.45)}' +
    '@keyframes dgup{from{opacity:0;transform:translateY(30px) scale(.94)}}' +
    '#dg .card h2{font-size:26px}' +
    '#dg .stats{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin:18px 0 6px}' +
    '#dg .stat{background:rgba(255,255,255,.08);border-radius:14px;padding:11px 4px}' +
    '#dg .stat b{display:block;font:800 17px/1.1 ui-monospace,Menlo,monospace}#dg .stat small{display:block;margin-top:5px;font:600 11px/1 -apple-system,system-ui,sans-serif;opacity:.6;text-transform:uppercase;letter-spacing:.6px}' +
    '#dg .stat.g b{color:#2ee59d;font-size:11px;white-space:nowrap;letter-spacing:-.3px;padding-top:3px}' +
    '#dg .best{font:600 13px/1.3 -apple-system,system-ui,sans-serif;opacity:.75;margin:8px 0 0}#dg .best.new{color:#ffd60a;opacity:1}' +
    '#dg .note{font:500 12.5px/1.4 -apple-system,system-ui,sans-serif;color:#ffb340;margin:10px 0 0}' +
    '#dg .btn{display:block;width:100%;border:0;border-radius:15px;padding:15px;font:700 17px/1 -apple-system,system-ui,sans-serif;cursor:pointer;margin-top:12px;color:#fff;background:linear-gradient(135deg,#ff5fa8,#7b61ff)}' +
    '#dg .btn.sec{background:rgba(255,255,255,.12);margin-top:8px}#dg .btn:active{transform:scale(.97)}#dg .btn[disabled]{opacity:.5}' +
    '@media(prefers-reduced-motion:reduce){#dg .pulse{animation:none}}';
  document.head.appendChild(css);
}
var IC = {
  x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  on: '<svg viewBox="0 0 24 24"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
  off: '<svg viewBox="0 0 24 24"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M22 9l-6 6M16 9l6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24"><path d="M12 5v14M6 13l6 6 6-6"/></svg>'
};
function lerp(a, b, k) { return a + (b - a) * k; }
function hex(c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }
function mix(a, b, k) { var x = hex(a), y = hex(b); return 'rgb(' + Math.round(lerp(x[0], y[0], k)) + ',' + Math.round(lerp(x[1], y[1], k)) + ',' + Math.round(lerp(x[2], y[2], k)) + ')'; }
function fmtAmt(v) { return v.toFixed(8); }

function open(o) {
  if (G) return;
  addCss();
  var T = o.t, RATE = o.rate || 1e-8, snd = Sound();
  var root = document.createElement('div'); root.id = 'dg';
  var touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0; if (touch) root.classList.add('touch');
  root.innerHTML = '<canvas></canvas><div class="top"><button class="rb" data-g="close" aria-label="' + T('g_close') + '">' + IC.x + '</button><div class="hud"><span class="hi">HI <i id="dgHi">00000</i></span><span id="dgSc">00000</span><span class="earn" id="dgEr">+0.00000000</span></div><button class="rb" data-g="snd" aria-label="sound">' + (snd.on ? IC.on : IC.off) + '</button></div>' +
    '<button class="duck" data-g="duck" aria-label="duck">' + IC.down + '</button><div class="ctr" id="dgCtr"></div>';
  document.body.appendChild(root); requestAnimationFrame(function () { root.classList.add('in'); });
  var cv = root.querySelector('canvas'), cx = cv.getContext('2d'), ctrEl = root.querySelector('#dgCtr');
  var elSc = root.querySelector('#dgSc'), elHi = root.querySelector('#dgHi'), elEr = root.querySelector('#dgEr');
  var best = +(LS('bimbo_dino_best') || 0);
  var W = 0, H = 0, DPR = 1, S = 1, LW = 480, LH = 260, GY = 160;

  var st = {
    mode: 'ready', t: 0, secs: 0, dist: 0, score: 0, speed: 240, y: 0, vy: 0, onGround: true, duck: false, jumpHeld: false, leg: 0, legT: 0,
    obs: [], clouds: [], pebbles: [], parts: [], stars: [], nextObs: 300, night: 0, nightTarget: 0, nextSwitch: 700, shake: 0, flash: 0, msFlash: 0,
    lastMs: 0, dust: 0, started: null, hidden: false, capLeft: null, last: 0, blink: 0
  };
  for (var i = 0; i < 60; i++) st.stars.push({ x: Math.random(), y: Math.random() * 0.55, r: Math.random() * 1.4 + 0.4, p: Math.random() * 6 });
  function seedScenery() {
    st.clouds = []; for (var i = 0; i < 6; i++) st.clouds.push({ x: Math.random() * LW * 1.4, y: 20 + Math.random() * Math.max(40, GY * 0.55), s: 0.7 + Math.random() * 0.8 });
    st.pebbles = []; for (var j = 0; j < 40; j++) st.pebbles.push({ x: Math.random() * LW * 1.5, y: 6 + Math.random() * 60, w: 2 + Math.random() * 7 });
  }

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2.5); W = root.clientWidth; H = root.clientHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    S = Math.min(W / 400, H / 260); LW = W / S; LH = H / S; GY = Math.min(LH * 0.62, LH - 70);
    if (!st.clouds.length) seedScenery();
  }
  resize(); addEventListener('resize', resize);

  /* ---------- input ---------- */
  function jump() {
    if (st.mode === 'ready') return begin();
    if (st.mode !== 'run') return;
    if (st.onGround) { st.vy = -780; st.onGround = false; st.jumpHeld = true; snd.jump(); buzz('light'); burst(0, 0, 5, 40); }
  }
  function releaseJump() { st.jumpHeld = false; if (st.vy < -330) st.vy = -330; }
  function setDuck(v) { if (st.mode !== 'run') return; st.duck = v; }
  function buzz(k) { try { var h = window.Telegram.WebApp.HapticFeedback; if (k === 'error') h.notificationOccurred('error'); else h.impactOccurred(k); } catch (e) {} }
  function onKey(e) {
    if (e.repeat && e.type === 'keydown') return;
    var k = e.key;
    if (e.type === 'keydown') {
      if (k === ' ' || k === 'ArrowUp' || k === 'w') { e.preventDefault(); if (st.mode === 'over' && st.panel) return; jump(); }
      else if (k === 'ArrowDown' || k === 's') { e.preventDefault(); setDuck(true); }
      else if (k === 'm') toggleSnd();
      else if (k === 'Escape') close();
      else if (k === 'Enter' && st.mode === 'over' && st.panel) again();
    } else { if (k === ' ' || k === 'ArrowUp' || k === 'w') releaseJump(); else if (k === 'ArrowDown' || k === 's') setDuck(false); }
  }
  addEventListener('keydown', onKey); addEventListener('keyup', onKey);
  var swipeY = null;
  root.addEventListener('pointerdown', function (e) {
    snd.unlock();
    var b = e.target.closest('[data-g]'); if (b) { if (b.dataset.g === 'duck') { b.classList.add('on'); setDuck(true); } return; }
    if (e.target.closest('.card')) return;
    swipeY = e.clientY; jump();
  });
  root.addEventListener('pointermove', function (e) { if (swipeY != null && e.clientY - swipeY > 36) setDuck(true); });
  function up(e) { swipeY = null; releaseJump(); var d = root.querySelector('.duck'); if (d) d.classList.remove('on'); setDuck(false); }
  root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
  root.addEventListener('click', function (e) {
    var b = e.target.closest('[data-g]'); if (!b) return;
    var a = b.dataset.g;
    if (a === 'close') close(); else if (a === 'snd') toggleSnd(); else if (a === 'again') again();
  });
  function toggleSnd() { var on = snd.toggle(); root.querySelector('[data-g=snd]').innerHTML = on ? IC.on : IC.off; }
  document.addEventListener('visibilitychange', vis); function vis() { st.hidden = document.hidden; st.last = 0; }

  /* ---------- screens ---------- */
  function showReady() {
    st.mode = 'ready'; st.panel = false;
    ctrEl.innerHTML = '<img class="logo" src="logo.png" alt="" onerror="this.remove()"><h2 class="pulse">' + T('g_tap') + '</h2><p>' + T('g_hint') + '</p>' +
      '<p style="opacity:.9;font-weight:600">' + T('g_rate', { r: fmtAmt(RATE) + ' ' + (o.currency || 'USDT') }) + '</p>' + (st.capLeft === 0 ? '<p style="color:#ffb340;opacity:1">' + T('g_cap') + '</p>' : '');
  }
  function begin() {
    snd.unlock(); snd.start(); ctrEl.innerHTML = '';
    reset(); st.mode = 'run'; st.started = Date.now();
    st.session = o.api.start().then(function (r) { if (r && r.ok) { st.capLeft = r.left; } return r; }, function () { return null; });
  }
  function reset() {
    st.t = 0; st.secs = 0; st.dist = 0; st.score = 0; st.speed = 240; st.y = 0; st.vy = 0; st.onGround = true; st.duck = false; st.obs = []; st.nextObs = LW + 200;
    st.parts = []; st.nightTarget = 0; st.night = 0; st.nextSwitch = 700; st.lastMs = 0; st.shake = 0; st.flash = 0;
    elSc.textContent = '00000'; elEr.textContent = '+0.00000000';
  }
  function again() { if (!st.panel) return; showReady(); begin(); }
  function die() {
    st.mode = 'over'; st.panel = false; st.duck = false; st.shake = 0.35; st.flash = 1;
    snd.die(); buzz('error'); burst(0, st.y, 18, 160);
    var secs = Math.floor(st.secs), newBest = st.score > best;
    if (newBest) { best = st.score; LS('bimbo_dino_best', String(best)); elHi.textContent = pad(best); }
    var res, resDone = false, adDone = false, shown = false;
    function show() { if (shown || !adDone || !resDone) return; shown = true; panel(secs, newBest, res); }
    (st.session || Promise.resolve(null)).then(function () { return secs > 0 ? o.api.end(secs) : null; }).then(function (r) { res = r; resDone = true; show(); }, function () { res = false; resDone = true; show(); });
    setTimeout(function () { o.ad(function () { adDone = true; show(); }); }, 650);
    setTimeout(function () { adDone = true; resDone = true; show(); }, 25000);
  }
  function panel(secs, newBest, r) {
    st.panel = true; snd.win();
    var amt = r && r.ok ? r.amount : 0, note = '';
    if (r && r.ok && r.capped) note = '<p class="note">' + T('g_cap') + '</p>';
    else if (r && r.ok && r.left === 0) note = '<p class="note">' + T('g_cap') + '</p>';
    else if (r === false || (r && !r.ok)) note = '<p class="note">' + T('err_net') + '</p>';
    if (r && r.ok) st.capLeft = r.left;
    ctrEl.innerHTML = '<div class="card"><h2>' + T('g_over') + '</h2><div class="stats"><div class="stat"><b>' + pad(st.score) + '</b><small>' + T('g_score') + '</small></div><div class="stat"><b>' + secs + 's</b><small>' + T('g_time') + '</small></div><div class="stat g"><b>+' + fmtAmt(amt) + '</b><small>' + T('g_earned') + '</small></div></div>' +
      '<p class="best' + (newBest ? ' new' : '') + '">' + (newBest ? T('g_newbest') : T('g_best') + ' ' + pad(best)) + '</p>' + note +
      '<button class="btn" data-g="again">' + T('g_again') + '</button><button class="btn sec" data-g="close">' + T('g_close') + '</button></div>';
    if (o.onEarn && r && r.ok) o.onEarn(r);
  }
  function pad(n) { return ('00000' + Math.floor(n)).slice(-5); }

  /* ---------- world ---------- */
  function burst(x, y, n, sp) { for (var i = 0; i < n; i++) st.parts.push({ x: x + 14, y: y, vx: (Math.random() - 0.3) * sp, vy: Math.random() * sp * 0.8, l: 0.4 + Math.random() * 0.4, m: 0.8, r: 1 + Math.random() * 2.2 }); }
  function spawn() {
    var birds = st.score > 300 && Math.random() < 0.3, o2;
    if (birds) { var lv = [30, 52, 95][Math.floor(Math.random() * 3)]; o2 = { type: 'bird', x: LW + 40, w: 40, h: 28, y: lv, f: 0 }; }
    else { var n = 1 + (st.score > 150 && Math.random() < 0.4 ? 1 : 0) + (st.score > 500 && Math.random() < 0.3 ? 1 : 0), h = 34 + Math.random() * 18; o2 = { type: 'cactus', x: LW + 40, n: n, w: n * 20 + (n - 1) * 4, h: h }; }
    st.obs.push(o2);
    var gap = st.speed * 0.78 + 70 + Math.random() * st.speed * 0.75;
    st.nextObs = gap;
  }
  function update(dt) {
    if (st.mode === 'run') {
      st.t += dt; st.secs += dt; st.speed = Math.min(580, 240 + st.secs * 5.2);
      var dx = st.speed * dt; st.dist += dx; st.score = st.dist / 16;
      // physics
      if (!st.onGround) { st.vy += (st.duck ? 6200 : 2300) * dt; st.y -= st.vy * dt; if (st.y <= 0) { st.y = 0; st.vy = 0; st.onGround = true; snd.land(); burst(0, 0, 6, 70); } }
      st.legT += dt * (st.speed / 28); st.leg = Math.floor(st.legT) % 2;
      st.dust -= dt; if (st.onGround && st.dust <= 0) { st.dust = 0.09; st.parts.push({ x: 8, y: 0, vx: -st.speed * 0.25, vy: 20 + Math.random() * 30, l: 0.35, m: 0.35, r: 1.2 + Math.random() * 1.4 }); }
      // obstacles
      st.nextObs -= dx; if (st.nextObs <= 0 && (!st.obs.length || st.obs[st.obs.length - 1].x < LW - 20)) spawn();
      for (var i = st.obs.length - 1; i >= 0; i--) { var ob = st.obs[i]; ob.x -= dx; if (ob.type === 'bird') { ob.x -= dx * 0.18; ob.f += dt * 9; } if (ob.x < -80) st.obs.splice(i, 1); }
      // collision
      var dh = st.duck && st.onGround ? 26 : 46, dw = st.duck && st.onGround ? 46 : 36, dxp = 64, top = GY - st.y - dh, bot = GY - st.y, ins = 6;
      for (var k = 0; k < st.obs.length; k++) {
        var q = st.obs[k], qt, qb, ql = q.x + 3, qr = q.x + q.w - 3;
        if (q.type === 'cactus') { qt = GY - q.h; qb = GY; } else { qt = GY - q.y - q.h; qb = GY - q.y; }
        if (dxp + dw - ins > ql && dxp + ins < qr && bot - ins > qt && top + ins < qb) { die(); break; }
      }
      // HUD / milestones
      var sc = Math.floor(st.score); elSc.textContent = pad(sc);
      var er = Math.floor(st.secs) * RATE; if (st.capLeft === 0) er = 0; elEr.textContent = '+' + fmtAmt(er);
      var ms = Math.floor(sc / 100); if (ms > st.lastMs) { st.lastMs = ms; snd.milestone(); st.msFlash = 1; }
      if (sc >= st.nextSwitch) { st.nightTarget = st.nightTarget ? 0 : 1; st.nextSwitch += 700; }
    } else if (st.mode === 'ready') { st.legT += dt * 3; st.leg = Math.floor(st.legT) % 2; }
    var scroll = st.mode === 'run' ? st.speed : (st.mode === 'ready' ? 40 : 0);
    st.night += (st.nightTarget - st.night) * Math.min(1, dt * 0.7);
    st.shake = Math.max(0, st.shake - dt); st.flash = Math.max(0, st.flash - dt * 3); st.msFlash = Math.max(0, st.msFlash - dt * 2.5);
    st.clouds.forEach(function (c) { c.x -= scroll * 0.12 * dt * c.s; if (c.x < -80) { c.x = LW + 60 + Math.random() * 120; c.y = 20 + Math.random() * Math.max(40, GY * 0.55); } });
    st.pebbles.forEach(function (p) { p.x -= scroll * dt; if (p.x < -10) { p.x = LW + Math.random() * 200; p.y = 6 + Math.random() * 60; } });
    for (var j = st.parts.length - 1; j >= 0; j--) { var p = st.parts[j]; p.l -= dt; p.x += p.vx * dt; p.y = Math.max(0, p.y + p.vy * dt); p.vy -= 300 * dt; if (p.l <= 0) st.parts.splice(j, 1); }
    st.scroll = (st.scroll || 0) + scroll * dt;
    st.blink = (st.blink + dt) % 4;
  }

  /* ---------- drawing ---------- */
  var PAL = { skyT: ['#dff0ff', '#0b1030'], skyB: ['#fff4f8', '#2a2f6b'], hill1: ['#cfe3f7', '#1b2150'], hill2: ['#b9d3ee', '#252c66'], ground: ['#f3ead8', '#1a1d3d'], line: ['#2b2f3a', '#9aa6ff'], fg: ['#2b2f3a', '#eef1ff'], cloud: ['#ffffff', '#3a4182'], cactus: ['#2f8f5b', '#6df0b0'], bird: ['#d9622b', '#ffb36b'] };
  function col(k) { return mix(PAL[k][0], PAL[k][1], st.night); }
  function hills(ph, amp, base, c, par) {
    cx.fillStyle = c; cx.beginPath(); cx.moveTo(0, LH);
    for (var x = 0; x <= LW + 10; x += 10) { var wx = x + st.scroll * par; cx.lineTo(x, base - amp * (0.5 + 0.5 * Math.sin(wx * 0.012 + ph) * Math.cos(wx * 0.005 + ph * 2))); }
    cx.lineTo(LW + 10, LH); cx.closePath(); cx.fill();
  }
  function sprite(rows, x, y, px, color, eye) {
    cx.fillStyle = color;
    for (var r = 0; r < rows.length; r++) { var row = rows[r]; for (var c = 0; c < row.length; c++) { var ch = row.charAt(c); if (ch === '#') cx.fillRect(x + c * px, y + r * px, px + 0.4, px + 0.4); else if (ch === 'E' && eye) { cx.fillStyle = eye; cx.fillRect(x + c * px, y + r * px, px + 0.4, px + 0.4); cx.fillStyle = color; } } }
  }
  function draw() {
    cx.setTransform(DPR * S, 0, 0, DPR * S, 0, 0);
    var sx = 0, sy = 0; if (st.shake > 0) { sx = (Math.random() - 0.5) * 8 * st.shake / 0.35; sy = (Math.random() - 0.5) * 8 * st.shake / 0.35; }
    cx.save(); cx.translate(sx, sy);
    var g = cx.createLinearGradient(0, 0, 0, GY); g.addColorStop(0, col('skyT')); g.addColorStop(1, col('skyB')); cx.fillStyle = g; cx.fillRect(-10, -10, LW + 20, LH + 20);
    root.style.setProperty('--dgfg', col('fg')); root.style.background = col('skyT');
    // stars / moon / sun
    if (st.night > 0.05) { cx.globalAlpha = st.night; cx.fillStyle = '#fff'; st.stars.forEach(function (s) { var tw = 0.5 + 0.5 * Math.sin(st.t * 2 + s.p); cx.globalAlpha = st.night * (0.4 + 0.6 * tw); cx.beginPath(); cx.arc(s.x * LW, s.y * GY, s.r, 0, 6.3); cx.fill(); }); cx.globalAlpha = st.night; cx.fillStyle = '#fff6d6'; cx.beginPath(); cx.arc(LW * 0.78, GY * 0.28, 17, 0, 6.3); cx.fill(); cx.fillStyle = col('skyT'); cx.beginPath(); cx.arc(LW * 0.78 + 8, GY * 0.28 - 4, 15, 0, 6.3); cx.fill(); cx.globalAlpha = 1; }
    if (st.night < 0.95) { cx.globalAlpha = 1 - st.night; cx.fillStyle = '#ffd36b'; cx.beginPath(); cx.arc(LW * 0.78, GY * 0.3, 20, 0, 6.3); cx.fill(); cx.globalAlpha = 0.25 * (1 - st.night); cx.beginPath(); cx.arc(LW * 0.78, GY * 0.3, 32, 0, 6.3); cx.fill(); cx.globalAlpha = 1; }
    hills(1, 46, GY + 4, col('hill1'), 0.1); hills(4, 30, GY + 8, col('hill2'), 0.22);
    // clouds
    cx.fillStyle = col('cloud'); cx.globalAlpha = 0.85;
    st.clouds.forEach(function (c) { var s = c.s; [[0, 0, 26, 9], [16, -6, 16, 9], [-16, -3, 14, 7]].forEach(function (e) { cx.beginPath(); cx.ellipse(c.x + e[0] * s, c.y + e[1] * s, e[2] * s, e[3] * s, 0, 0, 6.3); cx.fill(); }); });
    cx.globalAlpha = 1;
    // ground
    cx.fillStyle = col('ground'); cx.fillRect(-10, GY, LW + 20, LH - GY + 10);
    cx.fillStyle = col('line'); cx.fillRect(-10, GY, LW + 20, 2);
    cx.globalAlpha = 0.45; st.pebbles.forEach(function (p) { cx.fillRect(p.x, GY + 6 + p.y * (LH - GY - 10) / 70, p.w, 1.6); }); cx.globalAlpha = 1;
    // obstacles
    st.obs.forEach(function (q) {
      if (q.type === 'cactus') {
        cx.fillStyle = col('cactus');
        for (var i = 0; i < q.n; i++) {
          var x = q.x + i * 24, h = q.h - (i % 2) * 6;
          rr(x + 6, GY - h, 8, h, 4); rr(x, GY - h * 0.62, 6, 5, 2.5); rr(x, GY - h * 0.62 - 12, 5, 14, 2.5); rr(x + 14, GY - h * 0.5, 6, 5, 2.5); rr(x + 15, GY - h * 0.5 - 10, 5, 12, 2.5);
        }
      } else {
        var by = GY - q.y - q.h, fl = Math.sin(q.f) * 9;
        cx.fillStyle = col('bird'); cx.beginPath(); cx.ellipse(q.x + 20, by + 16, 15, 7, 0, 0, 6.3); cx.fill();
        cx.beginPath(); cx.moveTo(q.x + 4, by + 14); cx.lineTo(q.x - 6, by + 10); cx.lineTo(q.x + 6, by + 18); cx.fill();
        cx.beginPath(); cx.moveTo(q.x + 33, by + 14); cx.lineTo(q.x + 46, by + 17); cx.lineTo(q.x + 33, by + 20); cx.fill();
        cx.beginPath(); cx.moveTo(q.x + 14, by + 14); cx.lineTo(q.x + 26, by + 14); cx.lineTo(q.x + 20, by + 14 - 14 - fl); cx.fill();
        cx.fillStyle = col('skyB'); cx.beginPath(); cx.arc(q.x + 32, by + 14, 1.8, 0, 6.3); cx.fill();
      }
    });
    // dino shadow + dino
    var fg = col('fg'), dx = 60, ducking = st.duck && st.onGround && st.mode === 'run';
    cx.fillStyle = 'rgba(0,0,0,.18)'; cx.beginPath(); cx.ellipse(dx + 24, GY + 3, 22 * (1 - Math.min(st.y, 110) / 200), 3, 0, 0, 6.3); cx.fill();
    var bg = col('skyB'), px = 2, dead = st.mode === 'over';
    if (ducking) { var dy = GY - 24; sprite(DUCK, dx - 4, dy - 3, px, fg, bg); sprite(DLEG[st.leg], dx - 4, dy + 19, px, fg, bg); }
    else { var top2 = GY - st.y - 46; sprite(HEAD, dx, top2, px, fg, bg); sprite(LEGS[st.onGround && st.mode !== 'over' ? st.leg + 1 : 0], dx, top2 + HEAD.length * px, px, fg, bg); }
    if (dead) { cx.strokeStyle = bg; cx.lineWidth = 1.6; var ex = dx + 33, ey = GY - st.y - 46 + 5; cx.beginPath(); cx.moveTo(ex - 2, ey - 2); cx.lineTo(ex + 3, ey + 3); cx.moveTo(ex + 3, ey - 2); cx.lineTo(ex - 2, ey + 3); cx.stroke(); }
    // particles
    cx.fillStyle = fg; st.parts.forEach(function (p) { cx.globalAlpha = Math.max(0, p.l / (p.m || 0.5)) * 0.6; cx.beginPath(); cx.arc(dx + 14 + p.x, GY - 1 - p.y, p.r, 0, 6.3); cx.fill(); }); cx.globalAlpha = 1;
    cx.restore();
    if (st.flash > 0) { cx.fillStyle = 'rgba(255,255,255,' + (st.flash * 0.5) + ')'; cx.fillRect(0, 0, LW, LH); }
    if (st.msFlash > 0) { elSc.style.opacity = (0.4 + 0.6 * Math.abs(Math.sin(st.msFlash * 12))).toFixed(2); } else elSc.style.opacity = '';
  }
  function rr(x, y, w, h, r) { cx.beginPath(); if (cx.roundRect) cx.roundRect(x, y, w, h, r); else cx.rect(x, y, w, h); cx.fill(); }

  var raf = 0;
  function loop(ts) {
    raf = requestAnimationFrame(loop);
    if (!st.last) st.last = ts; var dt = Math.min(0.05, (ts - st.last) / 1000); st.last = ts;
    if (st.hidden) return;
    update(dt); draw();
  }
  elHi.textContent = pad(best);
  showReady(); raf = requestAnimationFrame(loop);

  function close() {
    if (!G) return;
    var secs = Math.floor(st.secs);
    if (st.mode === 'run' && secs > 0) { o.api.end(secs).then(function (r) { if (o.onEarn && r && r.ok) o.onEarn(r); }, function () {}); }
    cancelAnimationFrame(raf); removeEventListener('resize', resize); removeEventListener('keydown', onKey); removeEventListener('keyup', onKey); document.removeEventListener('visibilitychange', vis);
    root.classList.remove('in'); setTimeout(function () { root.remove(); }, 250); G = null;
    if (o.onClose) o.onClose();
  }
  G = { close: close };
  if (o.capLeft === 0) { st.capLeft = 0; showReady(); }
}
window.DinoGame = { open: open, close: function () { if (G) G.close(); }, get active() { return !!G; } };
})();
