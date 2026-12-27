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
    coin: function () { tone(1046, 1568, 0.09, 'triangle', 0.07); tone(1568, 0, 0.1, 'triangle', 0.05, 0.07); },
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
    '#dg .top{position:absolute;left:0;right:0;top:0;padding:var(--top,calc(10px + env(safe-area-inset-top))) 14px 0;display:flex;align-items:flex-start;gap:10px;z-index:3;pointer-events:none}' +
    '#dg .rb{pointer-events:auto;flex:none;width:42px;height:42px;border-radius:50%;border:0;background:var(--dgpill,rgba(120,120,140,.3));color:var(--dgfg,#fff);display:grid;place-items:center;cursor:pointer;transition:transform .12s}#dg .rb:active{transform:scale(.9)}' +
    '#dg .rb svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}' +
    '#dg .hud{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:6px;color:var(--dgfg,#fff);text-align:center}' +
    '#dg .hud .sc{font:800 34px/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:1px;font-variant-numeric:tabular-nums}' +
    '#dg .hud .sub{display:flex;gap:6px;flex-wrap:nowrap;justify-content:center;font:700 12px/1 ui-monospace,SFMono-Regular,Menlo,monospace}' +
    '#dg .hud .sub span{background:var(--dgpill,rgba(120,120,140,.3));padding:6px 10px;border-radius:99px;white-space:nowrap}#dg .hud .hi{opacity:.8}#dg .hud .earn{color:#17c97f}' +
    '#dg .duck{position:absolute;right:18px;bottom:calc(28px + env(safe-area-inset-bottom));z-index:3;width:74px;height:74px;border-radius:50%;border:0;background:var(--dgpill,rgba(120,120,140,.3));color:var(--dgfg,#fff);display:none;place-items:center}' +
    '#dg .duck svg{width:30px;height:30px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}#dg .duck.on{filter:brightness(1.4);transform:scale(.94)}' +
    '#dg.touch .duck,#dg.touch .jmp{display:grid}' +
    '#dg .jmp{position:absolute;right:18px;bottom:calc(116px + env(safe-area-inset-bottom));z-index:3;width:74px;height:74px;border-radius:50%;border:0;background:var(--dgpill,rgba(120,120,140,.3));color:var(--dgfg,#fff);display:none;place-items:center}#dg .jmp svg{width:30px;height:30px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}#dg .jmp.on{filter:brightness(1.4);transform:scale(.94)}' +
    '#dg .ctr{position:absolute;inset:0;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center;color:var(--dgfg,#fff);padding:24px;pointer-events:none}' +
    '#dg .ctr h2{margin:0;font:800 30px/1.1 -apple-system,BlinkMacSystemFont,"SF Pro Display",system-ui,sans-serif;letter-spacing:-.5px}' +
    '#dg .ctr p{margin:0;font:500 15px/1.4 -apple-system,system-ui,sans-serif;opacity:.7;max-width:280px}' +
    '#dg .hintb{text-align:center;position:absolute;left:24px;right:24px;bottom:calc(34px + env(safe-area-inset-bottom));margin:0 auto}@media(max-height:700px){#dg .rlogo{display:none}}#dg .ctr.up{justify-content:flex-start;padding-top:calc(var(--top,56px) + 78px)}#dg .ready{display:flex;flex-direction:column;align-items:center;gap:10px}#dg .ready h2{font-size:34px;letter-spacing:-1px}#dg .rlogo{flex:none;width:92px;height:92px;box-sizing:border-box;display:grid;place-items:center;line-height:0;padding:0;border-radius:50%;background:linear-gradient(135deg,#ff5fa8,#7b61ff);box-shadow:0 12px 34px rgba(255,90,170,.4)}#dg .rlogo .logo{display:block;box-shadow:none;border:3px solid rgba(0,0,0,.35)}' +
    '#dg .ready h2 span{background:linear-gradient(90deg,#3cb857,#1f8a3a);-webkit-background-clip:text;background-clip:text;color:transparent}#dg .rlogo{position:relative}#dg .rlogo::before{content:"";position:absolute;inset:-7px;border-radius:50%;background:conic-gradient(from 0deg,#52cf6b,#76c4f7,#fdd13a,#52cf6b);opacity:.55;filter:blur(6px);animation:dgspin 6s linear infinite}#dg .rlogo .logo{position:relative}@keyframes dgspin{to{transform:rotate(360deg)}}' +
    '#dg .tiles{display:flex;gap:10px}#dg .tiles div{min-width:108px;background:var(--dgpill,rgba(120,120,140,.3));border-radius:16px;padding:11px 14px}#dg .tiles b{display:block;font:800 17px/1.1 ui-monospace,Menlo,monospace}#dg .tiles b.gr{color:#17c97f;font-size:13px;padding-top:3px}#dg .tiles small{display:block;margin-top:5px;font:600 11px/1 -apple-system,system-ui,sans-serif;opacity:.65;text-transform:uppercase;letter-spacing:.5px}#dg .warn{color:#ff9f0a;opacity:1}' +
    '#dg .chips span{display:inline-block;text-align:center;max-width:300px;line-height:1.3!important;background:var(--dgpill,rgba(120,120,140,.3));padding:8px 14px;border-radius:99px;font:700 13px/1 -apple-system,system-ui,sans-serif}' +
    '#dg .cta{margin-top:6px;padding:15px 34px;border-radius:99px;font:800 17px/1 -apple-system,system-ui,sans-serif;color:#fff;background:linear-gradient(180deg,#52cf6b,#2a9b45);box-shadow:0 4px 0 #1f7a37,0 8px 18px rgba(42,155,69,.35)}' +
    '#dg .pulse{animation:dgp 1.6s ease-in-out infinite}@keyframes dgp{50%{transform:scale(1.07);opacity:.8}}' +
    '#dg .logo{width:84px;height:84px;border-radius:50%;box-shadow:0 10px 30px rgba(255,90,170,.35)}' +
    '#dg .card{pointer-events:auto;background:var(--dgcard,rgba(255,255,255,.96));border:2px solid rgba(255,255,255,.7);border-radius:28px;padding:22px 20px 18px;width:min(340px,100%);color:var(--dgfg,#23265c);animation:dgup .4s cubic-bezier(.2,.9,.3,1.2) both;box-shadow:0 18px 44px rgba(30,70,120,.28)}' +
    '@keyframes dgup{from{opacity:0;transform:translateY(30px) scale(.94)}}' +
    '#dg .card h2{font-size:26px}' +
    '#dg .stats{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin:18px 0 6px}' +
    '#dg .stat{background:var(--dgpill2,rgba(118,196,247,.2));border-radius:16px;padding:11px 4px}' +
    '#dg .stat b{display:block;font:800 17px/1.1 ui-monospace,Menlo,monospace}#dg .stat small{display:block;margin-top:5px;font:600 11px/1 -apple-system,system-ui,sans-serif;opacity:.6;text-transform:uppercase;letter-spacing:.6px}' +
    '#dg .stat.g b{color:#12a86a;font-size:11px;white-space:nowrap;letter-spacing:-.3px;padding-top:3px}' +
    '#dg .best{font:600 13px/1.3 -apple-system,system-ui,sans-serif;opacity:.75;margin:8px 0 0}#dg .best.new{color:#e69a00;opacity:1}' +
    '#dg .note{font:500 12.5px/1.4 -apple-system,system-ui,sans-serif;color:#ffb340;margin:10px 0 0}' +
    '#dg .btn{display:block;width:100%;border:0;border-radius:15px;padding:15px;font:700 17px/1 -apple-system,system-ui,sans-serif;cursor:pointer;margin-top:12px;color:#fff;background:linear-gradient(180deg,#52cf6b,#2a9b45);box-shadow:0 4px 0 #1f7a37,0 8px 16px rgba(42,155,69,.3)}' +
    '#dg .btn.sec{background:var(--dgpill,rgba(255,255,255,.6));color:var(--dgfg,#23265c);box-shadow:none;margin-top:10px}#dg .btn:active{transform:translateY(2px) scale(.98)}#dg .btn[disabled]{opacity:.5}' +
    '#dg .sc.pop{animation:dgpop .5s cubic-bezier(.2,.9,.3,1.4)}@keyframes dgpop{40%{transform:scale(1.28);color:#ff5fa8}}' +
    '#dg .earn.pop{animation:dgpop .45s cubic-bezier(.2,.9,.3,1.4)}@media(prefers-reduced-motion:reduce){#dg .pulse,#dg .sc.pop,#dg .earn.pop{animation:none}}';
  document.head.appendChild(css);
}
var IC = {
  x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  on: '<svg viewBox="0 0 24 24"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
  off: '<svg viewBox="0 0 24 24"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M22 9l-6 6M16 9l6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
  upi: '<svg viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></svg>'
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
  root.innerHTML = '<canvas></canvas><div class="top"><button class="rb" data-g="close" aria-label="' + T('g_close') + '">' + IC.x + '</button><div class="hud"><div class="sc" id="dgSc">00000</div><div class="sub"><span class="hi">HI <i id="dgHi">00000</i></span><span class="earn" id="dgEr">+0.00000000</span></div></div><button class="rb" data-g="snd" aria-label="sound">' + (snd.on ? IC.on : IC.off) + '</button></div>' +
    '<button class="jmp" data-g="jump" aria-label="jump">' + IC.upi + '</button><button class="duck" data-g="duck" aria-label="duck">' + IC.down + '</button><div class="ctr" id="dgCtr"></div>';
  document.body.appendChild(root); requestAnimationFrame(function () { root.classList.add('in'); });
  var cv = root.querySelector('canvas'), cx = cv.getContext('2d', { alpha: false }), ctrEl = root.querySelector('#dgCtr');
  var elSc = root.querySelector('#dgSc'), elHi = root.querySelector('#dgHi'), elEr = root.querySelector('#dgEr');
  var best = +(LS('bimbo_dino_best') || 0);
  var W = 0, H = 0, DPR = 1, S = 1, LW = 480, LH = 260, GY = 160;

  var st = {
    mode: 'ready', t: 0, secs: 0, dist: 0, score: 0, speed: 240, y: 0, vy: 0, onGround: true, duck: false, jumpHeld: false, leg: 0, legT: 0,
    obs: [], clouds: [], pebbles: [], parts: [], stars: [], nextObs: 300, night: 0, nightTarget: 0, nextSwitch: 700, shake: 0, flash: 0, msFlash: 0,
    lastMs: 0, cacti: 0, floats: [], dust: 0, started: null, hidden: false, capLeft: null, last: 0, blink: 0
  };
  for (var i = 0; i < 60; i++) st.stars.push({ x: Math.random(), y: Math.random() * 0.55, r: Math.random() * 1.4 + 0.4, p: Math.random() * 6 });
  function seedScenery() {
    st.clouds = []; for (var i = 0; i < 6; i++) st.clouds.push({ x: Math.random() * LW * 1.4, y: 20 + Math.random() * Math.max(40, GY * 0.55), s: 0.7 + Math.random() * 0.8 });
    st.pebbles = []; for (var j = 0; j < 40; j++) st.pebbles.push({ x: Math.random() * LW * 1.5, y: 6 + Math.random() * 60, w: 2 + Math.random() * 7 });
  }

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2); var px0 = root.clientWidth * root.clientHeight * DPR * DPR; if (px0 > 2300000) DPR = Math.max(1, Math.sqrt(2300000 / (root.clientWidth * root.clientHeight))); W = root.clientWidth; H = root.clientHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    S = Math.min(W / 400, H / 260); LW = W / S; LH = H / S; GY = Math.min(LH * 0.62, LH - 70);
    if (!st.clouds.length) seedScenery();
  }
  resize(); addEventListener('resize', resize); function relayout() { G2.sky = null; } addEventListener('resize', relayout);

  /* ---------- input ---------- */
  function jump() {
    if (st.mode === 'ready') return begin();
    if (st.mode !== 'run') return;
    if (st.onGround) { st.vy = -880; st.onGround = false; st.jumpHeld = true; snd.jump(); buzz('light'); burst(0, 0, 5, 40); }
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
    var b = e.target.closest('[data-g]'); if (b) { if (b.dataset.g === 'duck') { b.classList.add('on'); setDuck(true); } else if (b.dataset.g === 'jump') { b.classList.add('on'); jump(); } return; }
    if (e.target.closest('.card')) return;
    swipeY = e.clientY; jump();
  });
  root.addEventListener('pointermove', function (e) { if (swipeY != null && e.clientY - swipeY > 36) setDuck(true); });
  function up(e) { swipeY = null; releaseJump(); var d = root.querySelector('.duck'); if (d) d.classList.remove('on'); d = root.querySelector('.jmp'); if (d) d.classList.remove('on'); setDuck(false); }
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
    ctrEl.className = 'ctr up';
    var capTxt = st.capLeft === 0 ? '<p class="warn">' + T('g_cap') + '</p>' : '';
    ctrEl.innerHTML = '<div class="ready"><div class="rlogo"><img class="logo" src="logo.webp" alt="" onerror="this.parentNode.remove()"></div><h2>Dino <span>Run</span></h2>' +
      '<div class="tiles"><div><b>' + pad(best) + '</b><small>' + T('g_best') + '</small></div><div><b class="gr">' + fmtAmt(RATE) + '</b><small>' + (o.currency || 'USDT') + ' ' + T('g_per') + '</small></div></div>' +
      '<div class="cta pulse">' + T('g_tap') + '</div>' + capTxt + '</div><p class="hintb">' + T('g_hint') + '</p>';
  }
  function begin() {
    snd.unlock(); snd.start(); ctrEl.innerHTML = '';
    reset(); st.mode = 'run'; st.started = Date.now();
    st.session = o.api.start().then(function (r) { if (r && r.ok) { st.capLeft = r.left; } return r; }, function () { return null; });
  }
  function reset() {
    st.t = 0; st.secs = 0; st.dist = 0; st.score = 0; st.speed = 240; st.y = 0; st.vy = 0; st.onGround = true; st.duck = false; st.obs = []; st.nextObs = LW + 200;
    st.parts = []; st.floats = []; st.cacti = 0; st.nightTarget = 0; st.night = 0; st.nextSwitch = 700; st.lastMs = 0; st.shake = 0; st.flash = 0;
    elSc.textContent = '00000'; elEr.textContent = '+0.00000000'; st.lsc = 0; st.les = 0;
  }
  function again() { if (!st.panel) return; showReady(); begin(); }
  function die() {
    st.mode = 'over'; st.panel = false; st.duck = false; st.shake = 0.35; st.flash = 1;
    snd.die(); buzz('error'); burst(0, st.y, 18, 160);
    var secs = Math.floor(st.secs), cacti = st.cacti, newBest = st.score > best;
    if (newBest) { best = st.score; LS('bimbo_dino_best', String(best)); elHi.textContent = pad(best); }
    var res, resDone = false, adDone = false, shown = false;
    function show() { if (shown || !adDone || !resDone) return; shown = true; panel(secs, newBest, res); }
    (st.session || Promise.resolve(null)).then(function () { return secs > 0 ? o.api.end(secs, cacti) : null; }).then(function (r) { res = r; resDone = true; show(); }, function () { res = false; resDone = true; show(); });
    setTimeout(function () { o.ad(function () { adDone = true; show(); }); }, 650);
    setTimeout(function () { adDone = true; resDone = true; show(); }, 25000);
  }
  function panel(secs, newBest, r) {
    st.panel = true; snd.win(); ctrEl.className = 'ctr';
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
    if (birds) { var lv = [44, 78, 142][Math.floor(Math.random() * 3)]; o2 = { type: 'bird', x: LW + 40, w: 60, h: 42, y: lv, f: 0 }; }
    else { var n = 1 + (st.score > 150 && Math.random() < 0.4 ? 1 : 0) + (st.score > 500 && Math.random() < 0.3 ? 1 : 0), h = 52 + Math.random() * 26; o2 = { type: 'cactus', x: LW + 40, n: n, w: n * 30 + (n - 1) * 6, h: h }; }
    st.obs.push(o2);
    var gap = st.speed * 0.9 + 100 + Math.random() * st.speed * 0.8;
    st.nextObs = gap;
  }
  function update(dt) {
    if (st.mode === 'run') {
      st.t += dt; st.secs += dt; st.speed = Math.min(580, 240 + st.secs * 5.2) * (0.6 + 0.4 * Math.min(1, st.secs / 1.6));
      var dx = st.speed * dt; st.dist += dx; st.score = st.dist / 16;
      // physics
      if (!st.onGround) { st.vy += (st.duck ? 7000 : 2600) * dt; st.y -= st.vy * dt; if (st.y <= 0) { st.y = 0; st.vy = 0; st.onGround = true; snd.land(); burst(0, 0, 6, 70); } }
      st.legT += dt * (st.speed / 28); st.leg = Math.floor(st.legT) % 2;
      st.dust -= dt; if (st.onGround && st.dust <= 0) { st.dust = 0.09; st.parts.push({ x: 8, y: 0, vx: -st.speed * 0.25, vy: 20 + Math.random() * 30, l: 0.35, m: 0.35, r: 1.2 + Math.random() * 1.4 }); }
      // obstacles
      st.nextObs -= dx; if (st.nextObs <= 0 && (!st.obs.length || st.obs[st.obs.length - 1].x < LW - 20)) spawn();
      for (var i = st.obs.length - 1; i >= 0; i--) { var ob = st.obs[i]; ob.x -= dx; if (ob.type === 'bird') { ob.x -= dx * 0.18; ob.f += dt * 9; } if (ob.x < -80) st.obs.splice(i, 1); }
      // claim: every cactus the dino clears pays RATE
      for (var ci2 = 0; ci2 < st.obs.length; ci2++) {
        var cq = st.obs[ci2];
        if (cq.type === 'cactus' && !cq.got && cq.x + cq.w < 44) {
          cq.got = 1;
          if (st.capLeft !== 0 && (st.capLeft < 0 || st.capLeft == null || st.cacti < st.capLeft)) {
            st.cacti++; snd.coin(); st.floats.push({ x: cq.x + cq.w / 2, y: GY - cq.h - 28, a: 0 });
            for (var gp = 0; gp < 6; gp++) st.parts.push({ x: cq.x + cq.w / 2 - 20, y: cq.h + 10, vx: (Math.random() - 0.5) * 110, vy: 30 + Math.random() * 90, l: 0.5, m: 0.5, r: 1.6, gold: 1 });
            elEr.textContent = '+' + fmtAmt(st.cacti * RATE); elEr.classList.remove('pop'); void elEr.offsetWidth; elEr.classList.add('pop');
          }
        }
      }
      for (var fj = st.floats.length - 1; fj >= 0; fj--) { var fl2 = st.floats[fj]; fl2.a += dt; fl2.x -= dx; if (fl2.a > 0.9) st.floats.splice(fj, 1); }
      // collision
      var dh = st.duck && st.onGround ? 39 : 69, dw = st.duck && st.onGround ? 66 : 54, dxp = 44, top = GY - st.y - dh, bot = GY - st.y, ins = 8;
      for (var k = 0; k < st.obs.length; k++) {
        var q = st.obs[k], qt, qb, ql = q.x + 3, qr = q.x + q.w - 3;
        if (q.type === 'cactus') { qt = GY - q.h; qb = GY; } else { qt = GY - q.y - q.h; qb = GY - q.y; }
        if (dxp + dw - ins > ql && dxp + ins < qr && bot - ins > qt && top + ins < qb) { die(); break; }
      }
      // HUD / milestones
      var sc = Math.floor(st.score); if (sc !== st.lsc) { st.lsc = sc; elSc.textContent = pad(sc); }
      var ms = Math.floor(sc / 100); if (ms > st.lastMs) { st.lastMs = ms; snd.milestone(); elSc.classList.remove('pop'); void elSc.offsetWidth; elSc.classList.add('pop'); for (var q2 = 0; q2 < 10; q2++) st.parts.push({ x: 20 + Math.random() * 40, y: 80 + Math.random() * 70, vx: (Math.random() - 0.5) * 120, vy: Math.random() * 90, l: 0.6, m: 0.6, r: 1.6, gold: 1 }); }
      if (sc >= st.nextSwitch) { st.nightTarget = st.nightTarget ? 0 : 1; st.nextSwitch += 700; }
    } else if (st.mode === 'ready') { st.legT += dt * 3; st.leg = Math.floor(st.legT) % 2; }
    var scroll = st.mode === 'run' ? st.speed : (st.mode === 'ready' ? 40 : 0);
    st.night += (st.nightTarget - st.night) * Math.min(1, dt * 0.7);
    if (st.night > 0.6 && !st.shoot && Math.random() < dt * 0.15) st.shoot = { x: LW * (0.3 + Math.random() * 0.7), y: 10 + Math.random() * GY * 0.3, l: 0.7 };
    if (st.shoot) { st.shoot.x -= 380 * dt; st.shoot.y += 140 * dt; st.shoot.l -= dt; if (st.shoot.l <= 0) st.shoot = null; }
    st.shake = Math.max(0, st.shake - dt); st.flash = Math.max(0, st.flash - dt * 3); st.msFlash = Math.max(0, st.msFlash - dt * 2.5);
    for (var ci2 = 0; ci2 < st.clouds.length; ci2++) { var cl = st.clouds[ci2]; cl.x -= scroll * 0.12 * dt * cl.s; if (cl.x < -80) { cl.x = LW + 60 + Math.random() * 120; cl.y = 20 + Math.random() * Math.max(40, GY * 0.55); } }
    for (var pi2 = 0; pi2 < st.pebbles.length; pi2++) { var pe = st.pebbles[pi2]; pe.x -= scroll * dt; if (pe.x < -10) { pe.x = LW + Math.random() * 200; pe.y = 6 + Math.random() * 60; } }
    for (var j = st.parts.length - 1; j >= 0; j--) { var p = st.parts[j]; p.l -= dt; p.x += p.vx * dt; p.y = Math.max(0, p.y + p.vy * dt); p.vy -= 300 * dt; if (p.l <= 0) st.parts.splice(j, 1); }
    st.scroll = (st.scroll || 0) + scroll * dt;
    st.blink = (st.blink + dt) % 4;
  }

  /* ---------- drawing ---------- */
  var PAL = { skyT: ['#76c4f7', '#070b24'], skyM: ['#9bd7fa', '#1a1f55'], skyB: ['#c4eafc', '#3a2f78'], far: ['#98bfe8', '#161c4a'], hill1: ['#7ca6da', '#1d2460'], hill1b: ['#8db3e1', '#232a70'], hill2: ['#62c08e', '#1d5a55'], hill2b: ['#4aa97a', '#164a4a'], gTop: ['#cc9d5d', '#262a5c'], gBot: ['#b78848', '#14173a'], line: ['#a97c43', '#6f7bd6'], grass: ['#82d84f', '#2f7a52'], cloud: ['#ffffff', '#4a52a0'], cactus: ['#2a8f48', '#58e6a0'], cactusHi: ['#55c279', '#a6ffd4'], bird: ['#e0572a', '#ffae5c'], dTop: ['#3cb857', '#a8ffc0'], dBot: ['#238a3e', '#56c27a'] };
  function col(k) { return mix(PAL[k][0], PAL[k][1], st.night); }
  var G2 = {}, rowCol = [], TOTAL_ROWS = 24;
  var C = {};
  function rebuild() {
    for (var k in PAL) C[k] = col(k);
    var g = cx.createLinearGradient(0, 0, 0, GY); g.addColorStop(0, col('skyT')); g.addColorStop(0.6, col('skyM')); g.addColorStop(1, col('skyB')); G2.sky = g;
    g = cx.createLinearGradient(0, GY - 90, 0, GY + 6); g.addColorStop(0, col('hill1')); g.addColorStop(1, col('hill1b')); G2.h1 = g;
    g = cx.createLinearGradient(0, GY - 60, 0, GY + 8); g.addColorStop(0, col('hill2')); g.addColorStop(1, col('hill2b')); G2.h2 = g;
    g = cx.createLinearGradient(0, GY, 0, LH); g.addColorStop(0, col('gTop')); g.addColorStop(1, col('gBot')); G2.ground = g;
    for (var r = 0; r < TOTAL_ROWS; r++) rowCol[r] = mixRow(r);
    root.style.setProperty('--dgcard', st.night > 0.5 ? 'rgba(28,32,78,.96)' : 'rgba(255,255,255,.96)'); root.style.setProperty('--dgpill2', st.night > 0.5 ? 'rgba(255,255,255,.1)' : 'rgba(118,196,247,.2)'); root.style.setProperty('--dgfg', st.night > 0.5 ? '#eef1ff' : '#23265c'); root.style.setProperty('--dgpill', st.night > 0.5 ? 'rgba(255,255,255,.14)' : 'rgba(255,255,255,.6)'); root.style.background = col('skyT');
  }
  function mixRow(r) { var k = r / (TOTAL_ROWS - 1), t1 = mix(PAL.dTop[0], PAL.dTop[1], st.night), b1 = mix(PAL.dBot[0], PAL.dBot[1], st.night); return mixStr(t1, b1, k); }
  function mixStr(a, b, k) { var x = a.match(/\d+/g).map(Number), y = b.match(/\d+/g).map(Number); return 'rgb(' + Math.round(lerp(x[0], y[0], k)) + ',' + Math.round(lerp(x[1], y[1], k)) + ',' + Math.round(lerp(x[2], y[2], k)) + ')'; }
  function ridge(ph, amp, base, fill, par, scr, jag) {
    cx.fillStyle = fill; cx.beginPath(); cx.moveTo(-10, LH);
    for (var x = -10; x <= LW + 16; x += 16) { var wx = x + scr * par; var h = jag ? Math.abs(Math.sin(wx * 0.011 + ph) + 0.55 * Math.sin(wx * 0.027 + ph * 2.1)) / 1.55 : 0.5 + 0.5 * Math.sin(wx * 0.012 + ph) * Math.cos(wx * 0.005 + ph * 2); cx.lineTo(x, base - amp * h); }
    cx.lineTo(LW + 16, LH); cx.closePath(); cx.fill();
  }
  var SPR = {};
  function mk(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function buildSprites() {
    var c = mk(128, 128), g = c.getContext('2d'), rg = g.createRadialGradient(64, 64, 4, 64, 64, 62); rg.addColorStop(0, 'rgba(255,224,90,.35)'); rg.addColorStop(0.4, 'rgba(255,224,90,.12)'); rg.addColorStop(1, 'rgba(255,214,120,0)'); g.fillStyle = rg; g.fillRect(0, 0, 128, 128); g.fillStyle = '#fdd13a'; g.beginPath(); g.arc(64, 64, 26, 0, 6.3); g.fill(); SPR.sun = c;
    c = mk(128, 128); g = c.getContext('2d'); rg = g.createRadialGradient(64, 64, 6, 64, 64, 60); rg.addColorStop(0, 'rgba(210,220,255,.55)'); rg.addColorStop(1, 'rgba(210,220,255,0)'); g.fillStyle = rg; g.fillRect(0, 0, 128, 128); g.fillStyle = '#fff7da'; g.beginPath(); g.arc(64, 64, 17, 0, 6.3); g.fill(); g.fillStyle = 'rgba(190,180,150,.5)'; g.beginPath(); g.arc(59, 61, 3.4, 0, 6.3); g.arc(69, 69, 2.4, 0, 6.3); g.arc(70, 58, 1.8, 0, 6.3); g.fill(); SPR.moon = c;
    function cloud(color) { var k = mk(200, 72), q = k.getContext('2d'); q.fillStyle = color; [[0, 0, 26, 9], [16, -6, 16, 9], [-16, -3, 14, 7], [4, -9, 13, 8]].forEach(function (e) { q.beginPath(); q.ellipse(100 + e[0] * 2, 40 + e[1] * 2, e[2] * 2, e[3] * 2, 0, 0, 6.3); q.fill(); }); return k; }
    SPR.cloudD = cloud(PAL.cloud[0]); SPR.cloudN = cloud(PAL.cloud[1]);
  }
  buildSprites();
  function buildLabel() {
    var k = mk(248, 68), q = k.getContext('2d'), txt = '+' + fmtAmt(RATE);
    q.fillStyle = 'rgba(255,255,255,.94)'; q.beginPath(); if (q.roundRect) q.roundRect(2, 4, 244, 52, 26); else q.rect(2, 4, 244, 52); q.fill();
    q.beginPath(); q.moveTo(112, 55); q.lineTo(124, 66); q.lineTo(136, 55); q.fill();
    q.fillStyle = '#f5b800'; q.beginPath(); q.arc(32, 30, 18, 0, 6.3); q.fill(); q.fillStyle = '#ffd84d'; q.beginPath(); q.arc(32, 30, 13, 0, 6.3); q.fill();
    q.fillStyle = '#b07a00'; q.font = '800 20px system-ui,sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('$', 32, 31);
    q.fillStyle = '#12a86a'; q.font = '800 25px ui-monospace,Menlo,monospace'; q.textAlign = 'left'; q.fillText(txt, 58, 31);
    SPR.lbl = k;
  }
  buildLabel();
  // sprites pre-compiled into horizontal runs (few rects per frame)
  function compile(rows) { var out = [], eye = null; rows.forEach(function (row, y) { var re = /#+|E/g, m; while ((m = re.exec(row))) { if (m[0] === 'E') eye = [m.index, y]; else out.push([m.index, y, m[0].length]); } }); return { runs: out, eye: eye }; }
  var SP = { head: compile(HEAD), duck: compile(DUCK), legs: LEGS.map(compile), dleg: DLEG.map(compile) };
  function blit(c, x, y, px, rowOff, blink, bg) {
    for (var i = 0; i < c.runs.length; i++) { var r = c.runs[i]; cx.fillStyle = rowCol[Math.min(TOTAL_ROWS - 1, r[1] + rowOff)]; cx.fillRect(x + r[0] * px, y + r[1] * px, r[2] * px + 0.4, px + 0.4); }
    if (c.eye) { cx.fillStyle = blink ? rowCol[Math.min(TOTAL_ROWS - 1, c.eye[1] + rowOff)] : bg; cx.fillRect(x + c.eye[0] * px, y + c.eye[1] * px, px + 0.4, px + 0.4); }
  }
  function draw() {
    var run = st.mode === 'run', sp = run ? st.speed : (st.mode === 'ready' ? 40 : 0), ex = (run || st.mode === 'ready') ? A : 0, scr = (st.scroll || 0) + sp * ex;
    cx.setTransform(DPR * S, 0, 0, DPR * S, 0, 0);
    var nq = Math.round(st.night * 60);
    if (nq !== skyQ || !G2.sky) { skyQ = nq; rebuild(); }
    var sx = 0, sy = 0; if (st.shake > 0) { var k = st.shake / 0.35; sx = (Math.random() - 0.5) * 9 * k; sy = (Math.random() - 0.5) * 9 * k; }
    cx.save(); cx.translate(sx, sy);
    cx.fillStyle = G2.sky; cx.fillRect(-12, -12, LW + 24, LH + 24);
    var n = st.night, now = Date.now() / 1000;
    // stars
    if (n > 0.05) { cx.fillStyle = '#fff'; for (var i = 0; i < st.stars.length; i++) { var s0 = st.stars[i]; cx.globalAlpha = n * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(now * 2 + s0.p))); cx.fillRect(s0.x * LW, s0.y * GY, s0.r, s0.r); } cx.globalAlpha = 1; }
    if (st.shoot) { var sh = st.shoot; cx.strokeStyle = 'rgba(255,255,255,' + Math.max(0, sh.l) + ')'; cx.lineWidth = 1.6; cx.beginPath(); cx.moveTo(sh.x, sh.y); cx.lineTo(sh.x + 38, sh.y - 13); cx.stroke(); }
    // sun & moon (pre-rendered glow sprites)
    var bx = LW * 0.78, by = Math.min(GY * 0.3, 90) + 40;
    if (n < 0.95) { cx.globalAlpha = 1 - n; cx.drawImage(SPR.sun, bx - 64, by - 64, 128, 128); }
    if (n > 0.05) { cx.globalAlpha = n; cx.drawImage(SPR.moon, bx - 64, by - 64, 128, 128); }
    cx.globalAlpha = 1;
    ridge(0.7, 70, GY - 6, G2.h1, 0.05, scr, false); ridge(4, 40, GY + 6, G2.h2, 0.16, scr, false);
    // clouds (pre-rendered sprites, cross-faded day/night)
    for (var ci = 0; ci < st.clouds.length; ci++) {
      var c = st.clouds[ci], cs = c.s, cxp = c.x - sp * 0.12 * cs * ex - 50 * cs, cw = 100 * cs, ch = 36 * cs;
      if (n < 0.98) { cx.globalAlpha = 0.9 * (1 - n); cx.drawImage(SPR.cloudD, cxp, c.y - 18 * cs, cw, ch); }
      if (n > 0.02) { cx.globalAlpha = 0.9 * n; cx.drawImage(SPR.cloudN, cxp, c.y - 18 * cs, cw, ch); }
    }
    cx.globalAlpha = 1;
    // ground
    cx.fillStyle = G2.ground; cx.fillRect(-12, GY, LW + 24, LH - GY + 12);
    cx.fillStyle = C.grass; cx.fillRect(-12, GY, LW + 24, 9); cx.fillStyle = C.line; cx.globalAlpha = 0.25; cx.fillRect(-12, GY + 9, LW + 24, 2); cx.globalAlpha = 1;
    cx.globalAlpha = 0.35; cx.fillStyle = C.line;
    for (var pi = 0; pi < st.pebbles.length; pi++) { var pb = st.pebbles[pi]; cx.fillRect(pb.x - sp * ex, GY + 16 + pb.y * (LH - GY - 22) / 70, pb.w, 1.6); }
    cx.globalAlpha = 1;
    cx.globalAlpha = 1;
    if (run && st.speed > 380) { cx.globalAlpha = Math.min(0.3, (st.speed - 380) / 600); cx.fillStyle = '#fff'; for (var li = 0; li < 6; li++) { var lx = (((li * 211 - scr * 1.7) % (LW + 120)) + (LW + 120)) % (LW + 120) - 60, ly = GY * 0.25 + (li * 37) % (GY * 0.7); cx.fillRect(lx, ly, 46, 1.2); } cx.globalAlpha = 1; }
    // obstacles
    for (var oi = 0; oi < st.obs.length; oi++) {
      var q = st.obs[oi], qx = q.x - (q.type === 'bird' ? 1.18 : 1) * sp * ex;
      if (q.type === 'cactus') {
        for (var ki = 0; ki < q.n; ki++) {
          var x = qx + ki * 36, h = q.h - (ki % 2) * 9;
          cx.fillStyle = 'rgba(0,0,0,.16)'; cx.beginPath(); cx.ellipse(x + 15, GY + 2, 17, 3, 0, 0, 6.3); cx.fill();
          cx.fillStyle = C.cactus; rr(x + 9, GY - h, 12, h, 6); rr(x, GY - h * 0.62, 9, 8, 4); rr(x, GY - h * 0.62 - 18, 8, 21, 4); rr(x + 21, GY - h * 0.5, 9, 8, 4); rr(x + 22, GY - h * 0.5 - 15, 8, 18, 4);
          cx.fillStyle = C.cactusHi; rr(x + 12, GY - h + 5, 3, h - 12, 1.5); rr(x + 1.5, GY - h * 0.62 - 14, 2, 13, 1); rr(x + 24, GY - h * 0.5 - 11, 2, 11, 1);
        }
        if (!q.got && st.capLeft !== 0 && qx < LW + 20) cx.drawImage(SPR.lbl, qx + q.w / 2 - 50, GY - q.h - 62 + Math.sin(now * 4 + q.h) * 3, 100, 27.4);
      } else {
        var by2 = GY - q.y - q.h, fl = Math.sin(q.f) * 14;
        cx.fillStyle = C.bird; cx.beginPath(); cx.ellipse(qx + 30, by2 + 24, 22, 10, 0, 0, 6.3); cx.fill();
        cx.beginPath(); cx.moveTo(qx + 6, by2 + 21); cx.lineTo(qx - 9, by2 + 14); cx.lineTo(qx + 9, by2 + 28); cx.fill();
        cx.fillStyle = '#ffcf5a'; cx.beginPath(); cx.moveTo(qx + 50, by2 + 20); cx.lineTo(qx + 70, by2 + 25); cx.lineTo(qx + 50, by2 + 30); cx.fill();
        cx.fillStyle = C.bird; cx.globalAlpha = 0.95; cx.beginPath(); cx.moveTo(qx + 18, by2 + 21); cx.lineTo(qx + 42, by2 + 21); cx.lineTo(qx + 28, by2 + 21 - 24 - fl); cx.closePath(); cx.fill(); cx.globalAlpha = 0.55; cx.beginPath(); cx.moveTo(qx + 20, by2 + 26); cx.lineTo(qx + 40, by2 + 26); cx.lineTo(qx + 30, by2 + 26 + 15 + fl * 0.7); cx.closePath(); cx.fill(); cx.globalAlpha = 1;
        cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(qx + 46, by2 + 21, 3.2, 0, 6.3); cx.fill(); cx.fillStyle = '#1a1a2e'; cx.beginPath(); cx.arc(qx + 47, by2 + 21, 1.5, 0, 6.3); cx.fill();
      }
    }
    // dino
    var dx = 40, px = 3, dead = st.mode === 'over', ducking = st.duck && st.onGround && run, bg = C.skyB;
    var yd = !st.onGround && run ? st.y - st.vy * A : st.y, idle = st.mode === 'ready' ? Math.sin(now * 3) * 1.6 : 0, blink = st.blink > 3.82;
    cx.fillStyle = 'rgba(0,0,0,.2)'; cx.beginPath(); cx.ellipse(dx + 32, GY + 3, 34 * (1 - Math.min(Math.max(yd, 0), 150) / 260), 4, 0, 0, 6.3); cx.fill();
    if (ducking) { var dy = GY - 39; blit(SP.duck, dx - 6, dy, px, 8, blink, bg); blit(SP.dleg[st.leg], dx - 6, dy + 33, px, 19, false, bg); }
    else { var top2 = GY - yd - 69 + idle; blit(SP.head, dx, top2, px, 0, blink && !dead, bg); blit(SP.legs[st.onGround && !dead ? st.leg + 1 : 0], dx, top2 + HEAD.length * px, px, HEAD.length, false, bg); }
    if (dead) { cx.strokeStyle = bg; cx.lineWidth = 1.8; var ex2 = dx + 15 * px + 1.5, ey2 = GY - yd - 69 + 2 * px + 1.5; cx.beginPath(); cx.moveTo(ex2 - 3, ey2 - 3); cx.lineTo(ex2 + 3, ey2 + 3); cx.moveTo(ex2 + 3, ey2 - 3); cx.lineTo(ex2 - 3, ey2 + 3); cx.stroke(); }
    for (var fi = st.floats.length - 1; fi >= 0; fi--) { var f = st.floats[fi]; var fx = f.x - sp * ex; cx.globalAlpha = Math.max(0, 1 - f.a / 0.9); var sc2 = 1 + f.a * 0.35; cx.drawImage(SPR.lbl, fx - 50 * sc2, f.y - f.a * 70 - 13 * sc2, 100 * sc2, 27.4 * sc2); }
    cx.globalAlpha = 1;
    // particles
    for (var ji = 0; ji < st.parts.length; ji++) { var p = st.parts[ji]; cx.globalAlpha = Math.max(0, p.l / (p.m || 0.5)) * 0.8; cx.fillStyle = p.gold ? '#ffd24a' : C.line; cx.beginPath(); cx.arc(dx + 20 + p.x, GY - 1 - p.y, p.r * 1.3, 0, 6.3); cx.fill(); }
    cx.globalAlpha = 1; cx.restore();
    if (st.flash > 0) { cx.fillStyle = 'rgba(255,90,90,' + (st.flash * 0.35) + ')'; cx.fillRect(0, 0, LW, LH); }
  }
  function rr(x, y, w, h, r) { cx.beginPath(); if (cx.roundRect) cx.roundRect(x, y, w, h, r); else cx.rect(x, y, w, h); cx.fill(); }

  var raf = 0, skyQ = -1;
  var STEP = 1 / 120, A = 0;
  function loop(ts) {
    raf = requestAnimationFrame(loop);
    if (!st.last) st.last = ts; var dt = Math.min(0.1, (ts - st.last) / 1000); st.last = ts;
    if (st.hidden) return;
    st.acc = (st.acc || 0) + dt; var n = 0;
    while (st.acc >= STEP && n < 12) { update(STEP); st.acc -= STEP; n++; }
    if (n >= 12) st.acc = 0;
    A = st.mode === 'run' || st.mode === 'ready' ? st.acc : 0; try { draw(); } catch (e) { if (!st.derr) { st.derr = 1; try { console.error(e); } catch (x) {} } }
  }
  elHi.textContent = pad(best);
  showReady(); raf = requestAnimationFrame(loop);

  function close() {
    if (!G) return;
    var secs = Math.floor(st.secs);
    if (st.mode === 'run' && secs > 0) { o.api.end(secs, st.cacti).then(function (r) { if (o.onEarn && r && r.ok) o.onEarn(r); }, function () {}); }
    cancelAnimationFrame(raf); removeEventListener('resize', resize); removeEventListener('keydown', onKey); removeEventListener('keyup', onKey); document.removeEventListener('visibilitychange', vis);
    root.classList.remove('in'); setTimeout(function () { root.remove(); }, 250); G = null;
    if (o.onClose) o.onClose();
  }
  G = { close: close, st: st };
  if (o.capLeft === 0) { st.capLeft = 0; showReady(); }
}
function icon() {
  var rows = HEAD.concat(LEGS[1]), d = '';
  rows.forEach(function (row, y) { var m, re = /#+/g; while ((m = re.exec(row))) d += 'M' + m.index + ' ' + y + 'h' + m[0].length + 'v1h-' + m[0].length + 'z'; });
  return '<svg class="dino-ic" viewBox="0 0 22 23" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="' + d + '"/></svg>';
}
window.DinoGame = { debug: function () { return G && G.st; }, icon: icon, best: function () { return +(LS('bimbo_dino_best') || 0); }, open: open, close: function () { if (G) G.close(); }, get active() { return !!G; } };
})();
