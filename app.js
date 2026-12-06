// Asterra Pocket: make GBA ROM-hack art and Pokémon on your phone.
'use strict';

/* ---------- tiny helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const h = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const buzz = () => { try { navigator.vibrate && navigator.vibrate(8); } catch (e) {} };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const slug = s => (s || 'untitled').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'untitled';

/* ---------- storage ---------- */
const KEY = 'asterra-pocket-v1';
let DB = loadDB();
function loadDB() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.art && d.mons) return d; } catch (e) {}
  return { v: 1, tutorialDone: false, seen: {}, art: [], mons: [] };
}
let saveTimer;
function save(now) {
  clearTimeout(saveTimer);
  const f = () => {
    try { localStorage.setItem(KEY, JSON.stringify(DB)); }
    catch (e) { toast('Phone storage is full. Send a pack to your PC, then delete old art.'); }
  };
  now ? f() : (saveTimer = setTimeout(f, 250));
}
window.addEventListener('pagehide', () => save(true));
document.addEventListener('visibilitychange', () => { if (document.hidden) save(true); });
try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}

/* ---------- pixels + colours ---------- */
const decode = s => { const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = parseInt(s[i], 16) || 0; return a; };
const encode = a => { let s = ''; for (let i = 0; i < a.length; i++) s += a[i].toString(16); return s; };
const hexRgb = hx => { const n = parseInt(hx.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const rgbHex = (r, g, b) => '#' + [r, g, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
// GBA colours are 5 bits per channel
const gba = v => { const c = Math.round(clamp(v, 0, 255) * 31 / 255); return (c << 3) | (c >> 2); };
const snapHex = hx => { const [r, g, b] = hexRgb(hx); return rgbHex(gba(r), gba(g), gba(b)); };
function hslHex(hh, s, l) {
  s /= 100; l /= 100;
  const k = n => (n + hh / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return snapHex(rgbHex(f(0) * 255, f(8) * 255, f(4) * 255));
}
function paint(cv, pix, w, h, pal) {
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d'), im = c.createImageData(w, h), P = pal.map(hexRgb);
  for (let i = 0; i < w * h; i++) {
    const v = pix[i]; if (!v) continue;
    const p = P[v]; im.data[i * 4] = p[0]; im.data[i * 4 + 1] = p[1]; im.data[i * 4 + 2] = p[2]; im.data[i * 4 + 3] = 255;
  }
  c.putImageData(im, 0, 0); return cv;
}
const thumb = (art, f = 0) => paint(document.createElement('canvas'), decode(art.frames[f]), art.w, art.h, art.pal);

/* ---------- UI bits: toast, sheet, confirm, confetti ---------- */
let toastEl, toastT;
function toast(msg) {
  toastEl && toastEl.remove(); clearTimeout(toastT);
  toastEl = h(`<div class="toast">${esc(msg)}</div>`); document.body.appendChild(toastEl);
  toastT = setTimeout(() => { toastEl && toastEl.remove(); toastEl = null; }, 2400);
}
function sheet(html, mount) {
  const v = h(`<div class="veil"><div class="sheet"><div class="grab"></div>${html}</div></div>`);
  const close = () => v.remove();
  v.addEventListener('click', e => { if (e.target === v) close(); });
  document.body.appendChild(v);
  mount && mount(v.querySelector('.sheet'), close);
  return close;
}
function ask(text, yes = 'Yes', danger = false) {
  return new Promise(res => {
    let done = false;
    const close = sheet(`<h2>${esc(text)}</h2><div class="row"><button class="btn ghost" data-a="0">Cancel</button><button class="btn ${danger ? 'danger' : 'main'}" data-a="1">${esc(yes)}</button></div>`,
      (s, close) => $$('[data-a]', s).forEach(b => b.onclick = () => { done = true; close(); res(b.dataset.a === '1'); }));
    // tapping outside = cancel
    const obs = new MutationObserver(() => { if (!document.contains(s0)) { obs.disconnect(); if (!done) res(false); } });
    const s0 = $$('.veil').pop(); obs.observe(document.body, { childList: true });
  });
}
function askText(title, value, max = 30) {
  return new Promise(res => {
    sheet(`<h2>${esc(title)}</h2><input id="askIn" maxlength="${max}" value="${esc(value)}"><div class="gap"></div><button class="btn main" id="askOk">Save</button>`,
      (s, close) => {
        const i = $('#askIn', s); setTimeout(() => { i.focus(); i.select(); }, 150);
        const ok = () => { close(); res(i.value.trim()); };
        $('#askOk', s).onclick = ok; i.onkeydown = e => { if (e.key === 'Enter') ok(); };
      });
  });
}
function confetti() {
  const cols = ['#8b6cff', '#ff6fa8', '#3ddc97', '#ffb648', '#58a0f8', '#fff'];
  for (let i = 0; i < 46; i++) {
    const d = h('<i class="confetti"></i>');
    d.style.left = Math.random() * 100 + 'vw'; d.style.background = cols[i % cols.length];
    d.style.setProperty('--dx', (Math.random() * 160 - 80) + 'px');
    d.style.animationDelay = Math.random() * .4 + 's'; d.style.animationDuration = 1.3 + Math.random() * .9 + 's';
    document.body.appendChild(d); setTimeout(() => d.remove(), 2600);
  }
  buzz();
}

/* ---------- router (works with the phone's back button) ---------- */
const SCREENS = {};
let stack = [], cur = null;
function render(name, args) {
  if (cur && cur.cleanup) cur.cleanup();
  $$('.veil').forEach(v => v.remove());
  const app = $('#app'); app.innerHTML = '';
  cur = { name };
  const el = SCREENS[name](...args);
  app.appendChild(el);
  if (cur.mounted) cur.mounted();
  maybeCoach(name);
}
function go(name, ...args) { stack.push([name, args]); history.pushState({ d: stack.length }, ''); render(name, args); }
function replace(name, ...args) { stack[stack.length - 1] = [name, args]; render(name, args); }
function back() { history.back(); }
window.addEventListener('popstate', () => {
  const v = $$('.veil');
  if (v.length) { v.forEach(x => x.remove()); history.pushState({ d: stack.length }, ''); return; }
  if (stack.length > 1) stack.pop();
  else { history.pushState({ d: 1 }, ''); }
  const [n, a] = stack[stack.length - 1]; render(n, a);
});
function topBar(title, extra = '') {
  return `<div class="top"><button class="iconbtn" id="backBtn" aria-label="Back">←</button><h1>${esc(title)}</h1>${extra}<button class="iconbtn" id="helpBtn" aria-label="Help">?</button></div>`;
}
function wireTop(el, coachKey) {
  const b = $('#backBtn', el); if (b) b.onclick = back;
  const q = $('#helpBtn', el); if (q) q.onclick = () => coach(coachKey);
}

/* ---------- tutorial + coach marks ---------- */
function welcome() {
  let i = 0;
  const el = h(`<div class="tut"><button class="skip">Skip</button><div class="art"></div><h2></h2><p></p>
    <div class="dots">${WELCOME.map(() => '<i></i>').join('')}</div><button class="btn main" id="tutNext">Next</button></div>`);
  const show = () => {
    const c = WELCOME[i];
    $('.art', el).textContent = c.em; $('h2', el).textContent = c.t; $('p', el).textContent = c.p;
    $$('.dots i', el).forEach((d, j) => d.classList.toggle('on', j === i));
    $('#tutNext', el).textContent = i === WELCOME.length - 1 ? "Let's go!" : 'Next';
  };
  const finish = () => { el.remove(); DB.tutorialDone = true; DB.seen = {}; save(); confetti(); maybeCoach(cur.name); };
  $('#tutNext', el).onclick = () => { buzz(); if (++i < WELCOME.length) show(); else finish(); };
  $('.skip', el).onclick = finish;
  // swipe left/right also works
  let sx = null;
  el.addEventListener('touchstart', e => sx = e.touches[0].clientX, { passive: true });
  el.addEventListener('touchend', e => {
    if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null;
    if (dx < -60 && i < WELCOME.length - 1) { i++; show(); } else if (dx > 60 && i > 0) { i--; show(); }
  });
  document.body.appendChild(el); show();
}
function maybeCoach(name) {
  if (!DB.tutorialDone || DB.seen[name] || !COACH[name]) return;
  setTimeout(() => { if (cur && cur.name === name && !$('.tut')) coach(name); }, 450);
}
function coach(name) {
  const steps = (COACH[name] || []).filter(([s]) => $(s));
  if (!steps.length) return;
  DB.seen[name] = 1; save();
  let i = 0;
  const block = h('<div class="coach-block"></div>'), hole = h('<div class="coach-hole"></div>');
  const box = h(`<div class="coach"><p></p><div class="row"><span class="n"></span><span style="flex:1"></span>
    <button class="btn ghost" style="color:#1d1a2b;border-color:#ddd" id="cSkip">Skip</button><button class="btn main" id="cNext">Next</button></div></div>`);
  document.body.append(block, hole, box);
  const end = () => { block.remove(); hole.remove(); box.remove(); };
  const show = () => {
    const [sel, text] = steps[i], t = $(sel);
    if (!t) return end();
    const r = t.getBoundingClientRect(), pad = 8;
    Object.assign(hole.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px' });
    $('p', box).textContent = text;
    $('.n', box).textContent = `${i + 1} / ${steps.length}`;
    $('#cNext', box).textContent = i === steps.length - 1 ? 'Got it' : 'Next';
    $('#cSkip', box).style.display = steps.length > 1 && i < steps.length - 1 ? '' : 'none';
    box.style.top = box.style.bottom = '';
    const below = innerHeight - r.bottom, above = r.top;
    if (below > 210) box.style.top = r.bottom + pad + 14 + 'px';
    else if (above > 210) box.style.bottom = innerHeight - r.top + pad + 14 + 'px';
    else box.style.bottom = '24px';
  };
  const next = () => { buzz(); if (++i < steps.length) show(); else end(); };
  $('#cNext', box).onclick = next; block.onclick = next; $('#cSkip', box).onclick = end;
  show();
}

/* ================= SCREENS ================= */

/* ---------- Home ---------- */
SCREENS.home = () => {
  const hr = new Date().getHours();
  const hi = hr < 12 ? 'Good morning ☀️' : hr < 18 ? 'Good afternoon 🌤️' : 'Good evening 🌙';
  const el = h(`<div class="screen"><div class="hello"><h1>Asterra<br><span>Pocket</span></h1><button class="iconbtn" id="helpBtn" aria-label="Help">?</button></div>
    <p class="sub">${hi} What will you make today?</p>
    <div class="tiles">
      <button class="tile big game"><span class="em">🎮</span><div><b>My Game</b><small>Build and play your real ROM</small></div></button>
      <button class="tile draw"><span class="em">🎨</span><div><b>Draw</b><small>${DB.art.length ? DB.art.length + ' drawing' + (DB.art.length > 1 ? 's' : '') : 'Make a sprite'}</small></div></button>
      <button class="tile mon"><span class="em">🐾</span><div><b>Pokémon</b><small>${DB.mons.length ? DB.mons.length + ' made' : 'Create one'}</small></div></button>
      <button class="tile maps"><span class="em">🗺️</span><div><b>Maps</b><small>${DB.maps && DB.maps.length ? DB.maps.length + ' made' : 'Build a world'}</small></div></button>
      <button class="tile trainers"><span class="em">🧢</span><div><b>Trainers</b><small>${(DB.trainers || []).length ? DB.trainers.length + ' made' : 'Team + picture'}</small></div></button>
      <button class="tile packs"><span class="em">🧺</span><div><b>Asset packs</b><small>Trees, signs, ideas</small></div></button>
      <button class="tile big share"><span class="em">💻</span><div><b>Send to PC</b><small>Pack it up</small></div></button>
    </div></div>`);
  $('.draw', el).onclick = () => { buzz(); go('art'); };
  $('.mon', el).onclick = () => { buzz(); go('mons'); };
  $('.share', el).onclick = () => { buzz(); go('share'); };
  $('.packs', el).onclick = () => { buzz(); go('packs'); };
  $('.trainers', el).onclick = () => { buzz(); go('trainers'); };
  $('.maps', el).onclick = () => { buzz(); go('maps'); };
  $('.game', el).onclick = () => { buzz(); go('game'); };
  $$('.soon', el).forEach(b => b.onclick = () => toast(`${b.dataset.s} are coming in a future update ✨`));
  $('#helpBtn', el).onclick = () => sheet(`<h2>Need help?</h2>
      <button class="btn" id="hTips">💡 Show the tips for this screen</button><div class="gap"></div>
      <button class="btn" id="hTour">✨ Watch the welcome tour again</button>`,
    (s, close) => { $('#hTips', s).onclick = () => { close(); coach('home'); }; $('#hTour', s).onclick = () => { close(); welcome(); }; });
  return el;
};

/* ---------- My Art ---------- */
const kindName = k => (TEMPLATES.find(t => t.kind === k) || { name: 'Drawing' }).name;
SCREENS.art = () => {
  const el = h(`<div class="screen">${topBar('My Art')}<div class="body">
    <button class="btn main" id="newArt">＋ New drawing</button><div class="grid" id="g"></div></div></div>`);
  wireTop(el, 'art');
  $('#newArt', el).onclick = () => { buzz(); go('pick'); };
  const g = $('#g', el);
  const list = [...DB.art].sort((a, b) => b.updated - a.updated);
  if (!list.length) g.replaceWith(h(`<div class="empty"><span class="em">🖌️</span><b>No drawings yet</b>Tap <b style="display:inline;font-size:inherit">＋ New drawing</b> to make your first one.</div>`));
  list.forEach(a => {
    const c = h(`<button class="card"><div class="thumb"></div><b>${esc(a.name)}</b><small>${esc(kindName(a.kind))}</small></button>`);
    $('.thumb', c).appendChild(thumb(a));
    c.onclick = () => { buzz(); go('editor', a.id); };
    g.appendChild(c);
  });
  return el;
};

/* ---------- Pick a template ---------- */
function newArt(t, name) {
  const n = DB.art.filter(a => a.kind === t.kind).length + 1;
  const names = t.frames || ['Main'];
  const a = {
    id: uid(), name: name || `${t.name} ${n}`, kind: t.kind, w: t.w, h: t.h, pal: [...PALETTES.Classic],
    frames: names.map(() => '0'.repeat(t.w * t.h)), frameNames: [...names], created: Date.now(), updated: Date.now()
  };
  DB.art.push(a); save(); return a;
}
SCREENS.pick = () => {
  const el = h(`<div class="screen">${topBar('What will you draw?')}<div class="body" id="b"></div></div>`);
  wireTop(el, 'pick');
  TEMPLATES.forEach(t => {
    const b = h(`<button class="tpl"><span class="em">${t.em}</span><div><b>${esc(t.name)}</b><small>${esc(t.hint)}</small></div></button>`);
    b.onclick = () => { buzz(); const a = newArt(t); replace('editor', a.id); };
    $('#b', el).appendChild(b);
  });
  $('#b', el).appendChild(h(`<p class="hint" style="text-align:center;margin-top:14px">📷 Want to use a photo or AI picture? Pick a type, then tap <b>More → Photo to sprite</b>.</p>`));
  return el;
};

/* ---------- Editor ---------- */
SCREENS.editor = id => {
  const art = DB.art.find(a => a.id === id);
  if (!art) return SCREENS.art();
  const T = TEMPLATES.find(t => t.kind === art.kind) || {};
  const W = art.w, H = art.h;
  let frames = art.frames.map(decode), names = art.frameNames || frames.map((_, i) => 'Frame ' + (i + 1));
  let pal = [...art.pal], fi = 0, color = 1, tool = 'pen', mirror = false, grid = true, onion = false;
  const undos = [], redos = [];

  const el = h(`<div class="screen editor">
    <div class="top"><button class="iconbtn" id="backBtn" aria-label="Back">←</button><h1 id="artName"></h1>
      <button class="iconbtn" id="playBtn" aria-label="Play">▶</button><button class="iconbtn" id="helpBtn" aria-label="Help">?</button></div>
    <div class="stage"><canvas></canvas><div class="modechip" id="chip"></div>
      <div class="zoombtns"><button id="zin" aria-label="Zoom in">＋</button><button id="zout" aria-label="Zoom out">−</button><button id="zfit" aria-label="Fit">⤢</button></div></div>
    <div class="frames" id="frames"></div>
    <div class="palette" id="pal"></div>
    <div class="tools">
      <button class="tool" data-t="pen"><span class="em">✏️</span>Pen</button>
      <button class="tool" data-t="eraser"><span class="em">🧽</span>Eraser</button>
      <button class="tool" data-t="fill"><span class="em">🪣</span>Fill</button>
      <button class="tool" id="undoBtn"><span class="em">↩️</span>Undo</button>
      <button class="tool" id="redoBtn"><span class="em">↪️</span>Redo</button>
      <button class="tool" id="moreBtn"><span class="em">⋯</span>More</button>
    </div></div>`);
  wireTop(el, 'editor');
  const stage = $('.stage', el), cv = $('canvas', stage), off = document.createElement('canvas');
  let scale = 8, ox = 0, oy = 0, fitted = false;

  /* state + saving */
  const snap = () => ({ frames: frames.map(f => f.slice()), pal: [...pal], names: [...names], fi });
  const restore = s => { frames = s.frames.map(f => f.slice()); pal = [...s.pal]; names = [...s.names]; fi = Math.min(s.fi, frames.length - 1); };
  const commit = () => { art.frames = frames.map(encode); art.pal = [...pal]; art.frameNames = [...names]; art.updated = Date.now(); save(); };
  const pushUndo = s => { undos.push(s); if (undos.length > 60) undos.shift(); redos.length = 0; updUndo(); };
  const updUndo = () => { $('#undoBtn', el).disabled = !undos.length; $('#redoBtn', el).disabled = !redos.length; };
  const doUndo = () => { if (!undos.length) return; redos.push(snap()); restore(undos.pop()); refresh(); commit(); buzz(); };
  const doRedo = () => { if (!redos.length) return; undos.push(snap()); restore(redos.pop()); refresh(); commit(); buzz(); };

  /* drawing view */
  const checker = (() => { const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d');
    x.fillStyle = '#3a3552'; x.fillRect(0, 0, 16, 16); x.fillStyle = '#2c2842'; x.fillRect(0, 0, 8, 8); x.fillRect(8, 8, 8, 8); return x.createPattern(c, 'repeat'); })();
  const paintOff = () => paint(off, frames[fi], W, H, pal);
  function fit() {
    const sw = stage.clientWidth, sh = stage.clientHeight; if (!sw || !sh) return;
    scale = Math.max(1, Math.min((sw - 24) / W, (sh - 24) / H));
    ox = (sw - W * scale) / 2; oy = (sh - H * scale) / 2; fitted = true; draw();
  }
  function zoomAt(f, cx, cy) {
    const ns = clamp(scale * f, 2, 80);
    ox = cx - (cx - ox) * (ns / scale); oy = cy - (cy - oy) * (ns / scale); scale = ns; draw();
  }
  function draw() {
    const dpr = window.devicePixelRatio || 1, sw = stage.clientWidth, sh = stage.clientHeight;
    if (cv.width !== Math.round(sw * dpr) || cv.height !== Math.round(sh * dpr)) { cv.width = Math.round(sw * dpr); cv.height = Math.round(sh * dpr); }
    const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, sw, sh);
    const aw = W * scale, ah = H * scale;
    c.save(); c.translate(ox, oy); c.fillStyle = checker; c.fillRect(0, 0, aw, ah); c.restore();
    c.imageSmoothingEnabled = false;
    if (onion && frames.length > 1) {
      const prev = paint(document.createElement('canvas'), frames[(fi - 1 + frames.length) % frames.length], W, H, pal);
      c.globalAlpha = .3; c.drawImage(prev, ox, oy, aw, ah); c.globalAlpha = 1;
    }
    c.drawImage(off, ox, oy, aw, ah);
    if (grid && scale >= 7) {
      c.lineWidth = 1;
      for (const [step, col] of [[1, 'rgba(255,255,255,.07)'], [8, 'rgba(255,255,255,.22)']]) {
        if (step === 1 && scale < 10) continue;
        c.strokeStyle = col; c.beginPath();
        for (let x = step; x < W; x += step) { const X = Math.round(ox + x * scale) + .5; c.moveTo(X, oy); c.lineTo(X, oy + ah); }
        for (let y = step; y < H; y += step) { const Y = Math.round(oy + y * scale) + .5; c.moveTo(ox, Y); c.lineTo(ox + aw, Y); }
        c.stroke();
      }
    }
    if (mirror) { c.strokeStyle = '#ff6fa8'; c.lineWidth = 2; c.setLineDash([6, 6]); c.beginPath(); c.moveTo(ox + aw / 2, oy - 10); c.lineTo(ox + aw / 2, oy + ah + 10); c.stroke(); c.setLineDash([]); }
    c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 1; c.strokeRect(Math.round(ox) - .5, Math.round(oy) - .5, Math.round(aw) + 1, Math.round(ah) + 1);
  }

  /* pixel operations */
  let changed = false;
  const offCtx = () => off.getContext('2d');
  function setPx(x, y, v) {
    const pts = mirror ? [[x, y], [W - 1 - x, y]] : [[x, y]];
    const pix = frames[fi], c = offCtx();
    for (const [px, py] of pts) {
      if (px < 0 || py < 0 || px >= W || py >= H) continue;
      const i = py * W + px; if (pix[i] === v) continue;
      pix[i] = v; changed = true;
      if (v) { c.fillStyle = pal[v]; c.fillRect(px, py, 1, 1); } else c.clearRect(px, py, 1, 1);
    }
  }
  function line(x0, y0, x1, y1, v) {
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) { setPx(x0, y0, v); if (x0 === x1 && y0 === y1) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; } }
  }
  function boxShape(x0, y0, x1, y1, v) { line(x0, y0, x1, y0, v); line(x1, y0, x1, y1, v); line(x1, y1, x0, y1, v); line(x0, y1, x0, y0, v); }
  function fill(x, y, v) {
    const pix = frames[fi], t = pix[y * W + x]; if (t === v) return;
    const st = [[x, y]];
    while (st.length) {
      const [px, py] = st.pop(); if (px < 0 || py < 0 || px >= W || py >= H || pix[py * W + px] !== t) continue;
      pix[py * W + px] = v; changed = true; st.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]);
    }
    if (mirror) { const mx = W - 1 - x; if (pix[y * W + mx] === t) fill(mx, y, v); }
    paintOff();
  }

  /* touch / mouse */
  const ptrs = new Map(); let stroke = null, pinch = null, lockout = false;
  const pos = e => { const r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const cell = p => [Math.floor((p.x - ox) / scale), Math.floor((p.y - oy) / scale)];
  const drawVal = () => tool === 'eraser' ? 0 : color;
  stage.addEventListener('pointerdown', e => {
    if (e.target.closest('.zoombtns')) return;
    stage.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, pos(e));
    if (ptrs.size === 2) {
      if (stroke) { if (changed) { restore(stroke.before); paintOff(); } stroke = null; }
      const [a, b] = [...ptrs.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, s: scale, ox, oy };
      lockout = true; draw(); return;
    }
    if (ptrs.size > 2 || lockout) return;
    const [x, y] = cell(pos(e)); changed = false;
    stroke = { before: snap(), x0: x, y0: y, lx: x, ly: y };
    if (tool === 'pick') {
      if (x >= 0 && y >= 0 && x < W && y < H) { const v = frames[fi][y * W + x]; color = v || color; setTool(v ? 'pen' : 'eraser'); toast(v ? 'Colour picked 🎯' : 'That spot is see-through'); }
      stroke = null; return;
    }
    if (tool === 'fill') { if (x >= 0 && y >= 0 && x < W && y < H) fill(x, y, color); return; }
    if (tool === 'pen' || tool === 'eraser') setPx(x, y, drawVal());
    draw();
  });
  stage.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, pos(e));
    if (pinch && ptrs.size >= 2) {
      const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const ns = clamp(pinch.s * d / pinch.d, 2, 80);
      ox = mx - (pinch.mx - pinch.ox) * (ns / pinch.s); oy = my - (pinch.my - pinch.oy) * (ns / pinch.s); scale = ns; draw(); return;
    }
    if (!stroke) return;
    const [x, y] = cell(pos(e));
    if (tool === 'pen' || tool === 'eraser') { if (x !== stroke.lx || y !== stroke.ly) { line(stroke.lx, stroke.ly, x, y, drawVal()); stroke.lx = x; stroke.ly = y; draw(); } }
    else if (tool === 'line' || tool === 'box') {
      frames[fi].set(stroke.before.frames[fi]); changed = false; paintOff();
      (tool === 'line' ? line : boxShape)(stroke.x0, stroke.y0, clamp(x, -1, W), clamp(y, -1, H), color); draw();
    }
  });
  const up = e => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.delete(e.pointerId);
    if (ptrs.size < 2) pinch = null;
    if (ptrs.size === 0) lockout = false;
    if (stroke && ptrs.size === 0) {
      if (changed) { pushUndo(stroke.before); commit(); refreshFrames(); }
      stroke = null; draw();
    }
  };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  stage.addEventListener('wheel', e => { e.preventDefault(); const p = pos(e); zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, p.x, p.y); }, { passive: false });
  $('#zin', el).onclick = () => zoomAt(1.3, stage.clientWidth / 2, stage.clientHeight / 2);
  $('#zout', el).onclick = () => zoomAt(1 / 1.3, stage.clientWidth / 2, stage.clientHeight / 2);
  $('#zfit', el).onclick = fit;

  /* tools + palette + frames */
  const TOOL_LABEL = { pen: '✏️ Pen', eraser: '🧽 Eraser', fill: '🪣 Fill', pick: '🎯 Pick a colour from the art', line: '📏 Line: drag to draw', box: '⬜ Box: drag to draw' };
  function setTool(t) {
    tool = t; if (t === 'eraser' && color === 0) color = 1;
    $$('.tool[data-t]', el).forEach(b => b.classList.toggle('on', b.dataset.t === t));
    $('#chip', el).textContent = TOOL_LABEL[t] + (mirror ? '  ·  🪞 Mirror on' : '');
    renderPal();
  }
  $$('.tool[data-t]', el).forEach(b => b.onclick = () => { buzz(); setTool(b.dataset.t); });
  $('#undoBtn', el).onclick = doUndo; $('#redoBtn', el).onclick = doRedo;

  function renderPal() {
    const box = $('#pal', el); box.innerHTML = '';
    pal.forEach((c, i) => {
      const on = tool === 'eraser' ? i === 0 : i === color;
      const b = h(`<button class="sw ${i === 0 ? 'clear' : ''} ${on ? 'on' : ''}" aria-label="${i === 0 ? 'See-through' : 'Colour ' + i}"></button>`);
      if (i) b.style.background = c;
      b.onclick = () => {
        buzz();
        if (i === 0) { if (tool === 'eraser') toast('This one is see-through: the background in the game'); setTool('eraser'); return; }
        if (on) return editColor(i);
        color = i; if (tool === 'eraser' || tool === 'pick') setTool('pen'); else renderPal();
      };
      box.appendChild(b);
    });
  }
  function refreshFrames() {
    const box = $('#frames', el);
    $('#playBtn', el).style.display = frames.length > 1 ? '' : 'none';
    if (frames.length < 2) { box.style.display = 'none'; return; }
    box.style.display = ''; box.innerHTML = '';
    frames.forEach((f, i) => {
      const b = h(`<button class="${i === fi ? 'on' : ''}"></button>`);
      b.appendChild(paint(document.createElement('canvas'), f, W, H, pal));
      b.appendChild(document.createTextNode(names[i] || 'Frame ' + (i + 1)));
      b.onclick = () => { buzz(); fi = i; refresh(); };
      box.appendChild(b);
    });
    const add = h('<button class="add" aria-label="Add frame">＋<br><span style="font-size:12px;color:var(--dim)">Add</span></button>');
    add.onclick = addFrame; box.appendChild(add);
    const on = box.children[fi]; on && on.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }
  function addFrame() {
    pushUndo(snap());
    frames.splice(fi + 1, 0, frames[fi].slice()); names.splice(fi + 1, 0, 'Frame ' + (frames.length));
    fi++; commit(); refresh(); toast('New frame added (a copy of the last one) 🎞️');
  }
  function refresh() {
    $('#artName', el).textContent = art.name;
    paintOff(); renderPal(); refreshFrames(); updUndo(); setTool(tool); draw();
  }

  /* colour editor */
  function editColor(i) {
    const before = snap(); let touched = false;
    const quick = [];
    for (let hh = 0; hh < 360; hh += 30) quick.push(hslHex(hh, 80, 62), hslHex(hh, 70, 38));
    ['#f8f8f8', '#c0c0c0', '#888888', '#505050', '#282828', '#000000'].forEach(c => quick.push(c));
    sheet(`<h2>Change this colour</h2>
      <div class="colorpick"><div class="big" id="cBig"></div><div style="flex:1"><button class="btn" id="cPick">🎨 Pick any colour</button>
      <input type="color" id="cIn" style="position:absolute;opacity:0;pointer-events:none;width:1px;height:1px"></div></div>
      <div class="palette" style="grid-template-columns:repeat(6,1fr);padding:0" id="cQuick"></div>
      <p class="hint">Everything you drew with this colour changes too. Colours are snapped to what the GBA can show.</p>
      <div class="gap"></div><button class="btn main" id="cDone">Done</button>`, (s, close) => {
      const big = $('#cBig', s), inp = $('#cIn', s);
      const set = c => {
        if (!touched) { pushUndo(before); touched = true; }
        pal[i] = snapHex(c); big.style.background = pal[i]; inp.value = pal[i]; paintOff(); draw(); renderPal(); refreshFrames(); commit();
      };
      big.style.background = pal[i]; inp.value = pal[i];
      $('#cPick', s).onclick = () => inp.click();
      inp.oninput = () => set(inp.value);
      quick.forEach(c => { const b = h('<button class="sw"></button>'); b.style.background = c; b.onclick = () => { buzz(); set(c); }; $('#cQuick', s).appendChild(b); });
      $('#cDone', s).onclick = close;
    });
  }

  /* play animation */
  $('#playBtn', el).onclick = () => {
    const order = (T.preview && T.preview.every(i => i < frames.length)) ? T.preview : frames.map((_, i) => i);
    let k = 0, speed = 220, timer;
    sheet(`<h2>Preview</h2><div class="thumb" style="max-width:300px;margin:0 auto 16px"><canvas id="pv" style="width:86%;height:86%;object-fit:contain;image-rendering:pixelated"></canvas></div>
      <div class="seg" id="spd"><button data-s="400">Slow</button><button data-s="220" class="on">Normal</button><button data-s="110">Fast</button></div>
      <div class="gap"></div><button class="btn main" id="pvClose">Close</button>`, (s, close) => {
      const pv = $('#pv', s);
      const tick = () => { if (!document.contains(pv)) return clearInterval(timer); paint(pv, frames[order[k++ % order.length]], W, H, pal); };
      const start = () => { clearInterval(timer); timer = setInterval(tick, speed); };
      tick(); start();
      $$('#spd button', s).forEach(b => b.onclick = () => { $$('#spd button', s).forEach(x => x.classList.remove('on')); b.classList.add('on'); speed = +b.dataset.s; start(); });
      $('#pvClose', s).onclick = () => { clearInterval(timer); close(); };
    });
  };

  /* More menu */
  $('#moreBtn', el).onclick = () => {
    buzz();
    const item = (id, em, label, on) => `<button data-m="${id}" class="${on ? 'on' : ''}"><span class="em">${em}</span>${label}</button>`;
    sheet(`<h2>Tools</h2><div class="sheetgrid">
        ${item('pick', '🎯', 'Pick colour', tool === 'pick')}${item('line', '📏', 'Line', tool === 'line')}${item('box', '⬜', 'Box', tool === 'box')}
        ${item('mirror', '🪞', 'Mirror ' + (mirror ? 'on' : 'off'), mirror)}${item('grid', '▦', 'Grid ' + (grid ? 'on' : 'off'), grid)}
        ${frames.length > 1 ? item('onion', '👻', 'Show last frame', onion) : item('addframe', '🎞️', 'Add frame')}
      </div><div class="gap"></div><h2>This drawing</h2><div class="sheetgrid">
        ${item('photo', '📷', 'Photo to sprite')}${item('colours', '🎨', 'Colour sets')}${item('flip', '↔️', 'Flip')}
        ${frames.length > 1 ? item('addframe', '🎞️', 'Add frame') + item('delframe', '🗑️', 'Delete frame') : ''}
        ${item('clear', '🧹', 'Clear')}${item('rename', '🏷️', 'Rename')}${item('png', '💾', 'Save picture')}
        ${item('copy', '📄', 'Make a copy')}${item('delete', '❌', 'Delete')}
      </div>`, (s, close) => $$('[data-m]', s).forEach(b => b.onclick = () => { buzz(); close(); menu(b.dataset.m); }));
  };
  async function menu(m) {
    if (m === 'pick' || m === 'line' || m === 'box') return setTool(m);
    if (m === 'mirror') { mirror = !mirror; setTool(tool); draw(); return toast(mirror ? '🪞 Mirror on: both sides draw together' : 'Mirror off'); }
    if (m === 'grid') { grid = !grid; return draw(); }
    if (m === 'onion') { onion = !onion; draw(); return toast(onion ? '👻 You can now see the last frame faintly' : 'Last frame hidden'); }
    if (m === 'addframe') return addFrame();
    if (m === 'delframe') {
      if (!(await ask(`Delete “${names[fi]}”?`, 'Delete', true))) return;
      pushUndo(snap()); frames.splice(fi, 1); names.splice(fi, 1); fi = Math.max(0, fi - 1); commit(); return refresh();
    }
    if (m === 'flip') { pushUndo(snap()); const p = frames[fi], q = p.slice(); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) p[y * W + x] = q[y * W + W - 1 - x]; commit(); return refresh(); }
    if (m === 'clear') { pushUndo(snap()); frames[fi].fill(0); commit(); refresh(); return toast('Cleared. Tap Undo if that was a mistake'); }
    if (m === 'rename') { const n = await askText('Name this drawing', art.name); if (n) { art.name = n; commit(); refresh(); } return; }
    if (m === 'copy') {
      const c = JSON.parse(JSON.stringify(art)); c.id = uid(); c.name = art.name + ' copy'; c.created = c.updated = Date.now();
      commit(); c.frames = frames.map(encode); DB.art.push(c); save(); return toast('Copy saved to My Art 📄');
    }
    if (m === 'delete') {
      if (!(await ask(`Delete “${art.name}” for good?`, 'Delete', true))) return;
      DB.art = DB.art.filter(a => a.id !== art.id); DB.mons.forEach(mm => { if (mm.front === art.id) mm.front = null; if (mm.back === art.id) mm.back = null; });
      save(true); cur.cleanup = null; return back();
    }
    if (m === 'png') { commit(); return shareFile(new File([pngSheet(art)], slug(art.name) + '.png', { type: 'image/png' })); }
    if (m === 'colours') return colourSets();
    if (m === 'photo') return photoToSprite();
  }
  function colourSets() {
    sheet(`<h2>Colour sets</h2><p class="hint" style="margin:-6px 0 14px">Swaps all 16 colours. Your drawing keeps its shape.</p><div id="sets"></div>`, (s, close) => {
      Object.entries(PALETTES).forEach(([n, p]) => {
        const b = h(`<button class="toggle" style="flex-direction:column;align-items:stretch;gap:10px"><span>${esc(n)}</span><span style="display:flex;gap:4px">${p.slice(1).map(c => `<i style="flex:1;height:26px;border-radius:6px;background:${c}"></i>`).join('')}</span></button>`);
        b.onclick = () => { pushUndo(snap()); pal = [...p]; commit(); refresh(); close(); toast(`Using the ${n} colours`); };
        $('#sets', s).appendChild(b);
      });
    });
  }
  function photoToSprite() {
    const inp = h('<input type="file" accept="image/*" style="display:none">');
    document.body.appendChild(inp);
    inp.onchange = () => {
      const f = inp.files[0]; inp.remove(); if (!f) return;
      const img = new Image(); img.onload = () => openConvert(img); img.onerror = () => toast("Couldn't open that picture");
      img.src = URL.createObjectURL(f);
    };
    inp.click();
  }
  function openConvert(img) {
    let opt = { bg: true, outline: false, k: 15 }, result = null;
    sheet(`<h2>Photo to sprite</h2>
      <div class="preview2"><div><img id="src">Your picture</div><div><canvas id="dst"></canvas>As a sprite</div></div>
      <button class="toggle on" id="oBg">Remove the background <i></i></button>
      <button class="toggle" id="oOut">Add a dark outline <i></i></button>
      <div class="field"><label>How many colours?</label><div class="seg" id="oK"><button data-k="4">4</button><button data-k="8">8</button><button data-k="15" class="on">15</button></div></div>
      ${frames.length > 1 ? '<p class="hint">Heads up: all frames share the same colours.</p>' : ''}
      <div class="row"><button class="btn ghost" id="oNo">Cancel</button><button class="btn main" id="oYes">Use it</button></div>`, (s, close) => {
      $('#src', s).src = img.src;
      const run = () => { result = convertImage(img, W, H, opt); paint($('#dst', s), result.pix, W, H, result.pal); };
      $('#oBg', s).onclick = e => { opt.bg = !opt.bg; e.currentTarget.classList.toggle('on', opt.bg); run(); };
      $('#oOut', s).onclick = e => { opt.outline = !opt.outline; e.currentTarget.classList.toggle('on', opt.outline); run(); };
      $$('#oK button', s).forEach(b => b.onclick = () => { $$('#oK button', s).forEach(x => x.classList.remove('on')); b.classList.add('on'); opt.k = +b.dataset.k; run(); });
      $('#oNo', s).onclick = close;
      $('#oYes', s).onclick = () => { pushUndo(snap()); frames[fi] = result.pix; pal = result.pal; commit(); refresh(); close(); confetti(); toast('Sprite made! Touch it up with the pen ✨'); };
      setTimeout(run, 30);
    });
  }

  /* keyboard (for testing on a computer) */
  const onKey = e => { if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); e.shiftKey ? doRedo() : doUndo(); } };
  document.addEventListener('keydown', onKey);

  const ro = new ResizeObserver(() => { if (!fitted) fit(); else draw(); });
  cur.mounted = () => { ro.observe(stage); refresh(); };
  cur.cleanup = () => { ro.disconnect(); document.removeEventListener('keydown', onKey); commit(); save(true); };
  $('#artName', el).onclick = () => menu('rename');
  setTool('pen');
  return el;
};

/* ---------- photo -> GBA sprite ---------- */
function convertImage(img, W, H, opt) {
  // 1. medium-size working copy
  const M = 256, f0 = Math.min(1, M / Math.max(img.naturalWidth, img.naturalHeight));
  const mw = Math.max(1, Math.round(img.naturalWidth * f0)), mh = Math.max(1, Math.round(img.naturalHeight * f0));
  const mc = document.createElement('canvas'); mc.width = mw; mc.height = mh;
  const mx = mc.getContext('2d', { willReadFrequently: true }); mx.imageSmoothingQuality = 'high'; mx.drawImage(img, 0, 0, mw, mh);
  const md = mx.getImageData(0, 0, mw, mh), d = md.data;
  // 2. background: transparent pixels, plus (optionally) colours flooding in from the edges
  if (opt.bg) {
    let hasAlpha = false; for (let i = 3; i < d.length; i += 4) if (d[i] < 200) { hasAlpha = true; break; }
    if (!hasAlpha) {
      const seen = new Uint8Array(mw * mh), st = [];
      const corners = [[0, 0], [mw - 1, 0], [0, mh - 1], [mw - 1, mh - 1]].map(([x, y]) => { const i = (y * mw + x) * 4; return [d[i], d[i + 1], d[i + 2]]; });
      const near = i => corners.some(c => Math.abs(d[i] - c[0]) + Math.abs(d[i + 1] - c[1]) + Math.abs(d[i + 2] - c[2]) < 60);
      for (let x = 0; x < mw; x++) st.push(x, (mh - 1) * mw + x);
      for (let y = 0; y < mh; y++) st.push(y * mw, y * mw + mw - 1);
      while (st.length) { const p = st.pop(); if (seen[p]) continue; seen[p] = 1; if (!near(p * 4)) continue; d[p * 4 + 3] = 0;
        const x = p % mw, y = (p / mw) | 0; if (x > 0) st.push(p - 1); if (x < mw - 1) st.push(p + 1); if (y > 0) st.push(p - mw); if (y < mh - 1) st.push(p + mw); }
      mx.putImageData(md, 0, 0);
    }
  }
  // 3. crop to the subject, then shrink into the sprite with a 1-pixel margin
  let x0 = mw, y0 = mh, x1 = -1, y1 = -1;
  for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) if (d[(y * mw + x) * 4 + 3] > 100) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) { x0 = 0; y0 = 0; x1 = mw - 1; y1 = mh - 1; }
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1, room = opt.outline ? 2 : 1;
  const fs = Math.min((W - room * 2) / cw, (H - room * 2) / ch);
  const tw = Math.max(1, Math.round(cw * fs)), th = Math.max(1, Math.round(ch * fs));
  // step down in halves for a cleaner result
  let src = mc, sx = x0, sy = y0, sw = cw, sh = ch;
  while (sw / 2 > tw * 1.5) {
    const t = document.createElement('canvas'); t.width = Math.round(sw / 2); t.height = Math.round(sh / 2);
    const tx = t.getContext('2d'); tx.imageSmoothingQuality = 'high'; tx.drawImage(src, sx, sy, sw, sh, 0, 0, t.width, t.height);
    src = t; sx = 0; sy = 0; sw = t.width; sh = t.height;
  }
  const oc = document.createElement('canvas'); oc.width = W; oc.height = H;
  const ox = oc.getContext('2d', { willReadFrequently: true }); ox.imageSmoothingQuality = 'high';
  const px = Math.floor((W - tw) / 2), py = H - room - th; // stand on the bottom like real sprites
  ox.drawImage(src, sx, sy, sw, sh, px, Math.max(room, py), tw, th);
  const od = ox.getImageData(0, 0, W, H).data;
  // 4. pick the best colours (k-means), snapped to GBA colours
  const opaque = [];
  for (let i = 0; i < W * H; i++) if (od[i * 4 + 3] >= 128) opaque.push(i);
  let K = Math.min(opt.k - (opt.outline ? 1 : 0), Math.max(1, opaque.length));
  const pts = opaque.map(i => [od[i * 4], od[i * 4 + 1], od[i * 4 + 2]]);
  let cents = [];
  if (pts.length) {
    cents.push(pts[(pts.length / 2) | 0].slice());
    while (cents.length < K) { // farthest-point start
      let best = -1, bi = 0;
      pts.forEach((p, j) => { let m = 1e9; cents.forEach(c => { const dd = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; if (dd < m) m = dd; }); if (m > best) { best = m; bi = j; } });
      if (best <= 0) break; cents.push(pts[bi].slice());
    }
    K = cents.length;
    const asg = new Int32Array(pts.length);
    for (let it = 0; it < 12; it++) {
      const sum = cents.map(() => [0, 0, 0, 0]);
      pts.forEach((p, j) => { let m = 1e9, bi = 0; cents.forEach((c, ci) => { const dd = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; if (dd < m) { m = dd; bi = ci; } }); asg[j] = bi; const s = sum[bi]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++; });
      cents = cents.map((c, ci) => sum[ci][3] ? [sum[ci][0] / sum[ci][3], sum[ci][1] / sum[ci][3], sum[ci][2] / sum[ci][3]] : c);
    }
  }
  // sort bright -> dark, build palette
  const lum = c => c[0] * .3 + c[1] * .59 + c[2] * .11;
  const order = cents.map((c, i) => i).sort((a, b) => lum(cents[b]) - lum(cents[a]));
  const pal = ['#98c8b8'], remap = {};
  order.forEach((ci, n) => { remap[ci] = n + 1; const c = cents[ci]; pal.push(rgbHex(gba(c[0]), gba(c[1]), gba(c[2]))); });
  const pix = new Uint8Array(W * H);
  const snapped = order.map(ci => cents[ci]);
  opaque.forEach(i => { const p = [od[i * 4], od[i * 4 + 1], od[i * 4 + 2]]; let m = 1e9, bi = 0; snapped.forEach((c, ci) => { const dd = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; if (dd < m) { m = dd; bi = ci; } }); pix[i] = bi + 1; });
  if (opt.outline && opaque.length) {
    const darkest = snapped[snapped.length - 1] || [40, 40, 40];
    pal.push(rgbHex(gba(darkest[0] * .35), gba(darkest[1] * .35), gba(darkest[2] * .35)));
    const oi = pal.length - 1, base = pix.slice();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (base[y * W + x]) continue;
      if ((x > 0 && base[y * W + x - 1]) || (x < W - 1 && base[y * W + x + 1]) || (y > 0 && base[(y - 1) * W + x]) || (y < H - 1 && base[(y + 1) * W + x])) pix[y * W + x] = oi;
    }
  }
  while (pal.length < 16) pal.push(PALETTES.Classic[pal.length]);
  return { pix, pal: pal.slice(0, 16) };
}

/* ---------- Pokémon list ---------- */
const typeChips = types => types.map(t => `<span class="chip" style="background:${TYPES[t]}">${esc(t)}</span>`).join('');
const pad3 = n => String(n).padStart(3, '0');
SCREENS.mons = () => {
  const el = h(`<div class="screen">${topBar('My Pokémon')}<div class="body"><button class="btn main" id="newMon">＋ New Pokémon</button><div class="grid" id="g"></div></div></div>`);
  wireTop(el, 'mons');
  $('#newMon', el).onclick = () => {
    buzz();
    const num = DB.mons.reduce((m, x) => Math.max(m, x.num), 0) + 1;
    const m = { id: uid(), num, name: '', types: ['Normal'], stats: { hp: 50, atk: 50, def: 50, spa: 50, spd: 50, spe: 50 },
      abilities: ['', ''], category: '', height: '', weight: '', dex: '', front: null, back: null, evo: { into: '', level: '' },
      moves: [{ lv: 1, move: 'Tackle' }], created: Date.now() };
    DB.mons.push(m); save(); go('monEdit', m.id);
  };
  const g = $('#g', el), list = [...DB.mons].sort((a, b) => a.num - b.num);
  if (!list.length) g.replaceWith(h(`<div class="empty"><span class="em">🥚</span><b>No Pokémon yet</b>Tap ＋ New Pokémon to hatch your first one.</div>`));
  list.forEach(m => {
    const c = h(`<button class="card"><div class="thumb"></div><b>#${pad3(m.num)} ${esc(m.name || 'No name yet')}</b><div class="types-mini">${typeChips(m.types)}</div></button>`);
    const a = DB.art.find(x => x.id === m.front);
    a ? $('.thumb', c).appendChild(thumb(a)) : $('.thumb', c).appendChild(h('<span style="font-size:56px">🥚</span>'));
    c.onclick = () => { buzz(); go('monEdit', m.id); };
    g.appendChild(c);
  });
  return el;
};

/* ---------- Pokémon editor ---------- */
SCREENS.monEdit = id => {
  const m = DB.mons.find(x => x.id === id);
  if (!m) return SCREENS.mons();
  const el = h(`<div class="screen">${topBar('#' + pad3(m.num) + ' ' + (m.name || 'New Pokémon'))}<div class="body">
    <div class="field"><label>Name <small>(up to 12 letters)</small></label><input id="f-name" maxlength="12" placeholder="e.g. Sproutle" value="${esc(m.name)}"></div>
    <div class="field"><label>Type <small>(pick 1 or 2)</small></label><div class="types">${Object.keys(TYPES).map(t => `<button class="type" data-t="${t}" style="background:${TYPES[t]}">${t}</button>`).join('')}</div></div>
    <div class="field"><label>Sprites</label><div class="sprites"><button data-s="front"></button><button data-s="back"></button></div></div>
    <div class="field"><label>Stats</label><div id="stats"></div><div class="total" id="total"></div></div>
    <div class="field"><label>Abilities</label><div class="row"><input id="ab0" list="abl" placeholder="Ability 1" value="${esc(m.abilities[0])}"><input id="ab1" list="abl" placeholder="Ability 2" value="${esc(m.abilities[1])}"></div></div>
    <div class="field"><label>Moves it learns <small>(level → move)</small></label><div id="moves"></div><button class="btn ghost" id="addMove">＋ Add a move</button></div>
    <div class="field"><label>Evolves into <small>(optional)</small></label><div class="row"><input id="evoInto" list="monl" placeholder="Pokémon name" value="${esc(m.evo.into)}"><input id="evoLv" type="number" inputmode="numeric" min="1" max="100" placeholder="at level" value="${esc(m.evo.level)}" style="flex:.6"></div></div>
    <div class="field"><label>Pokédex entry</label>
      <input id="cat" maxlength="12" placeholder="Kind, e.g. Seed" value="${esc(m.category)}"><div class="gap" style="height:10px"></div>
      <div class="row"><input id="ht" inputmode="decimal" placeholder="Height (m)" value="${esc(m.height)}"><input id="wt" inputmode="decimal" placeholder="Weight (kg)" value="${esc(m.weight)}"></div><div class="gap" style="height:10px"></div>
      <textarea id="dex" rows="3" maxlength="150" placeholder="Write what the Pokédex says about it…">${esc(m.dex)}</textarea>
      <div class="gbabox" id="dexPrev"></div><p class="hint">This is how it looks in the game's text box.</p></div>
    <div class="gap"></div><button class="btn danger" id="delMon">Delete this Pokémon</button>
    <datalist id="abl">${ABILITIES.map(a => `<option value="${esc(a)}">`).join('')}</datalist>
    <datalist id="mvl">${MOVES.map(a => `<option value="${esc(a)}">`).join('')}</datalist>
    <datalist id="monl">${DB.mons.filter(x => x.id !== m.id && x.name).map(x => `<option value="${esc(x.name)}">`).join('')}</datalist>
  </div></div>`);
  wireTop(el, 'monEdit');
  const upd = () => {
    m.updated = Date.now(); save();
    $('.top h1', el).textContent = '#' + pad3(m.num) + ' ' + (m.name || 'New Pokémon');
    if (!m.done && m.name && m.types.length && m.front) { m.done = true; save(); confetti(); toast(`${m.name} is ready! 🎉`); }
  };
  const bind = (sel, fn) => { $(sel, el).addEventListener('input', e => { fn(e.target.value); upd(); }); };
  bind('#f-name', v => m.name = v.trim());
  bind('#ab0', v => m.abilities[0] = v); bind('#ab1', v => m.abilities[1] = v);
  bind('#evoInto', v => m.evo.into = v); bind('#evoLv', v => m.evo.level = v);
  bind('#cat', v => m.category = v); bind('#ht', v => m.height = v); bind('#wt', v => m.weight = v);
  const dexPrev = () => $('#dexPrev', el).textContent = m.dex || '…';
  bind('#dex', v => { m.dex = v; dexPrev(); }); dexPrev();

  // types
  const showTypes = () => $$('.type', el).forEach(b => b.classList.toggle('on', m.types.includes(b.dataset.t)));
  $$('.type', el).forEach(b => b.onclick = () => {
    buzz(); const t = b.dataset.t, i = m.types.indexOf(t);
    if (!m.typeSet) { m.typeSet = true; m.types = [t]; showTypes(); return upd(); }
    if (i >= 0) { if (m.types.length > 1) m.types.splice(i, 1); else toast('A Pokémon needs at least one type'); }
    else if (m.types.length < 2) m.types.push(t); else m.types[1] = t;
    showTypes(); upd();
  });
  showTypes();

  // stats
  const total = () => $('#total', el).textContent = 'Total: ' + STATS.reduce((s, [k]) => s + m.stats[k], 0);
  STATS.forEach(([k, label]) => {
    const r = h(`<div class="stat"><span>${label}</span><input type="range" min="1" max="255" value="${m.stats[k]}"><output>${m.stats[k]}</output></div>`);
    const inp = $('input', r), out = $('output', r);
    const tint = () => { const v = m.stats[k], col = v < 60 ? '#ff6f6f' : v < 90 ? '#ffb648' : '#3ddc97'; inp.style.setProperty('--c', col); inp.style.setProperty('--p', (v - 1) / 254 * 100 + '%'); out.style.color = col; };
    inp.oninput = () => { m.stats[k] = +inp.value; out.textContent = inp.value; tint(); total(); upd(); };
    tint(); $('#stats', el).appendChild(r);
  });
  total();

  // sprites
  const showSprites = () => $$('.sprites button', el).forEach(b => {
    const side = b.dataset.s, a = DB.art.find(x => x.id === m[side]);
    b.innerHTML = `<div class="thumb" style="width:100%"></div><span>${a ? (side === 'front' ? 'Front' : 'Back') : '＋ Add ' + side}</span>`;
    a ? $('.thumb', b).appendChild(thumb(a)) : $('.thumb', b).appendChild(h(`<span style="font-size:44px;opacity:.5">${side === 'front' ? '🐉' : '🦎'}</span>`));
    b.onclick = () => pickSprite(side);
  });
  function pickSprite(side) {
    buzz();
    const list = DB.art.filter(a => a.w === 64 && a.h === 64).sort((a, b) => (b.kind === side) - (a.kind === side) || b.updated - a.updated);
    sheet(`<h2>Choose the ${side} sprite</h2>
      <button class="btn main" id="drawNew">✏️ Draw a new one</button>
      <div class="grid" id="sg"></div>${m[side] ? '<div class="gap"></div><button class="btn ghost" id="rm">Remove sprite</button>' : ''}`, (s, close) => {
      $('#drawNew', s).onclick = () => {
        const t = TEMPLATES.find(t => t.kind === side);
        const a = newArt(t, `${m.name || 'Pokémon'} ${side}`); m[side] = a.id; upd(); close(); go('editor', a.id);
      };
      if (!list.length) $('#sg', s).appendChild(h('<p class="hint">No 64 × 64 drawings yet. Draw one first!</p>'));
      list.forEach(a => {
        const c = h(`<button class="card"><div class="thumb"></div><b>${esc(a.name)}</b></button>`);
        $('.thumb', c).appendChild(thumb(a));
        c.onclick = () => { m[side] = a.id; upd(); showSprites(); close(); };
        $('#sg', s).appendChild(c);
      });
      const rm = $('#rm', s); if (rm) rm.onclick = () => { m[side] = null; upd(); showSprites(); close(); };
    });
  }
  showSprites();

  // moves
  const showMoves = () => {
    const box = $('#moves', el); box.innerHTML = '';
    m.moves.sort((a, b) => (+a.lv || 0) - (+b.lv || 0));
    m.moves.forEach((mv, i) => {
      const r = h(`<div class="moverow"><input type="number" inputmode="numeric" min="1" max="100" value="${esc(mv.lv)}" placeholder="Lv"><input list="mvl" value="${esc(mv.move)}" placeholder="Move name"><button aria-label="Remove move">✕</button></div>`);
      const [lv, name] = $$('input', r);
      lv.oninput = () => { mv.lv = lv.value; upd(); }; lv.onchange = showMoves;
      name.oninput = () => { mv.move = name.value; upd(); };
      $('button', r).onclick = () => { m.moves.splice(i, 1); upd(); showMoves(); };
      box.appendChild(r);
    });
  };
  $('#addMove', el).onclick = () => { const last = m.moves[m.moves.length - 1]; m.moves.push({ lv: last ? Math.min(100, (+last.lv || 1) + 4) : 1, move: '' }); upd(); showMoves(); $$('#moves input[list]', el).pop().focus(); };
  showMoves();

  $('#delMon', el).onclick = async () => {
    if (!(await ask(`Delete ${m.name || 'this Pokémon'}? (Its drawings stay in My Art.)`, 'Delete', true))) return;
    DB.mons = DB.mons.filter(x => x.id !== m.id); save(true); back();
  };
  return el;
};

/* ---------- Send to PC ---------- */
SCREENS.share = () => {
  const el = h(`<div class="screen">${topBar('Send to PC')}<div class="body">
    <div class="empty" style="padding:20px 10px 26px"><span class="em">📦</span><b>${DB.art.length} drawing${DB.art.length === 1 ? '' : 's'} · ${DB.mons.length} Pokémon · ${(DB.maps || []).length} map${(DB.maps || []).length === 1 ? '' : 's'}</b>All packed into one file.</div>
    <button class="btn main" id="exportBtn">📤 Make pack and send</button><div class="gap"></div>
    <button class="btn" id="importBtn">📂 Open a pack</button>
    <div class="gap"></div>
    <div class="card" style="padding:18px"><b style="white-space:normal">How it gets into your game</b>
      <small style="font-size:16px;line-height:1.5">1. Tap <b>Make pack and send</b> and send it to your PC (email, Drive, cable…).<br>
      2. On the PC, double-click <b>Import Pocket Pack</b> and choose the file.<br>
      3. Packs are also a backup of everything you made.</small></div>
  </div></div>`);
  wireTop(el, 'share');
  $('#exportBtn', el).onclick = async () => {
    buzz();
    if (!DB.art.length && !DB.mons.length && !(DB.maps || []).length) return toast('Make something first, then pack it up!');
    const d = new Date(), stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const blob = await buildPack();
    await shareFile(new File([blob], `asterra-pack-${stamp}.zip`, { type: 'application/zip' }));
  };
  $('#importBtn', el).onclick = () => {
    const inp = h('<input type="file" accept=".zip,application/zip" style="display:none">'); document.body.appendChild(inp);
    inp.onchange = async () => {
      const f = inp.files[0]; inp.remove(); if (!f) return;
      try {
        const files = await unzip(await f.arrayBuffer());
        const pj = files['project.json']; if (!pj) throw new Error('no project');
        const p = JSON.parse(new TextDecoder().decode(pj));
        let na = 0, nm = 0, nmap = 0;
        DB.maps = DB.maps || [];
        (p.maps || []).forEach(m => { const i = DB.maps.findIndex(x => x.id === m.id); i >= 0 ? DB.maps[i] = m : DB.maps.push(m); nmap++; });
        (p.art || []).forEach(a => { const i = DB.art.findIndex(x => x.id === a.id); i >= 0 ? DB.art[i] = a : DB.art.push(a); na++; });
        (p.mons || []).forEach(m => { const i = DB.mons.findIndex(x => x.id === m.id); i >= 0 ? DB.mons[i] = m : DB.mons.push(m); nm++; });
        save(true); confetti(); toast(`Opened! ${na} drawings, ${nm} Pokémon, ${nmap} maps`); replace('share');
      } catch (e) { toast("That file isn't an Asterra pack"); }
    };
    inp.click();
  };
  return el;
};

/* ---------- files: PNG, ZIP, sharing ---------- */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (u8, c = 0xFFFFFFFF) => { for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
const u32 = (a, p, v) => { a[p] = v >>> 24; a[p + 1] = v >>> 16 & 255; a[p + 2] = v >>> 8 & 255; a[p + 3] = v & 255; };
function zlibStore(data) {
  const n = Math.max(1, Math.ceil(data.length / 65535)), out = new Uint8Array(2 + data.length + n * 5 + 4);
  out[0] = 0x78; out[1] = 0x01; let p = 2;
  for (let i = 0; i < n; i++) {
    const s = i * 65535, len = Math.min(65535, data.length - s);
    out[p++] = i === n - 1 ? 1 : 0; out[p++] = len & 255; out[p++] = len >> 8; out[p++] = ~len & 255; out[p++] = (~len >> 8) & 255;
    out.set(data.subarray(s, s + len), p); p += len;
  }
  let a = 1, b = 0; for (let i = 0; i < data.length; i++) { a = (a + data[i]) % 65521; b = (b + a) % 65521; }
  u32(out, p, ((b << 16) | a) >>> 0); return out;
}
function pngChunk(type, data) {
  const out = new Uint8Array(12 + data.length), td = new Uint8Array(4 + data.length);
  for (let i = 0; i < 4; i++) td[i] = type.charCodeAt(i); td.set(data, 4);
  u32(out, 0, data.length); out.set(td, 4); u32(out, 8 + data.length, crc32(td)); return out;
}
// 4-bit indexed PNG: what GBA tools (gbagfx / Porymap) expect. Index 0 = transparent.
function pngIndexed(pix, w, h, pal) {
  const rowLen = Math.ceil(w / 2) + 1, raw = new Uint8Array(rowLen * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = pix[y * w + x] & 15; raw[y * rowLen + 1 + (x >> 1)] |= x & 1 ? v : v << 4; }
  const ihdr = new Uint8Array(13); u32(ihdr, 0, w); u32(ihdr, 4, h); ihdr[8] = 4; ihdr[9] = 3;
  const plte = new Uint8Array(48); pal.forEach((c, i) => plte.set(hexRgb(c), i * 3));
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), pngChunk('IHDR', ihdr), pngChunk('PLTE', plte), pngChunk('tRNS', new Uint8Array([0])), pngChunk('IDAT', zlibStore(raw)), pngChunk('IEND', new Uint8Array(0))];
  return new Blob(parts, { type: 'image/png' });
}
// all frames stacked top-to-bottom (the way GBA sprite sheets work)
function pngSheet(art) {
  const n = art.frames.length, all = new Uint8Array(art.w * art.h * n);
  art.frames.forEach((f, i) => all.set(decode(f), i * art.w * art.h));
  return pngIndexed(all, art.w, art.h * n, art.pal);
}
async function blobBytes(b) { return new Uint8Array(await b.arrayBuffer()); }
function zip(files) { // files: [[name, Uint8Array]], stored (no compression)
  const enc = new TextEncoder(), locals = [], central = []; let off = 0;
  for (const [name, data] of files) {
    const nb = enc.encode(name), crc = crc32(data);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, nb.length, true);
    locals.push(new Uint8Array(lh.buffer), nb, data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true);
    ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, nb.length, true); ch.setUint32(42, off, true);
    central.push(new Uint8Array(ch.buffer), nb);
    off += 30 + nb.length + data.length;
  }
  const csize = central.reduce((s, a) => s + a.length, 0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, csize, true); end.setUint32(16, off, true);
  return new Blob([...locals, ...central, new Uint8Array(end.buffer)], { type: 'application/zip' });
}
async function unzip(buf) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf), out = {};
  let e = buf.byteLength - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('not a zip');
  let p = dv.getUint32(e + 16, true); const n = dv.getUint16(e + 10, true), dec = new TextDecoder();
  for (let i = 0; i < n; i++) {
    const method = dv.getUint16(p + 10, true), size = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nl));
    const start = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true);
    let data = u8.subarray(start, start + size);
    if (method === 8) data = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    out[name] = data; p += 46 + nl + xl + cl;
  }
  return out;
}
function makePack() {
  const enc = new TextEncoder(), files = [], used = {};
  const uniq = s => { let n = slug(s), k = n, i = 2; while (used[k]) k = n + '_' + i++; used[k] = 1; return k; };
  const artFile = {};
  const pngs = [];
  DB.art.forEach(a => {
    const n = uniq(a.name); artFile[a.id] = n;
    pngs.push([`art/${n}.png`, pngSheet(a)]);
    files.push([`art/${n}.pal`, enc.encode('JASC-PAL\r\n0100\r\n16\r\n' + a.pal.map(c => hexRgb(c).join(' ')).join('\r\n') + '\r\n')]);
  });
  DB.mons.forEach(m => {
    const out = { number: m.num, name: m.name, types: m.types, baseStats: m.stats, abilities: m.abilities.filter(Boolean),
      category: m.category, height_m: m.height, weight_kg: m.weight, pokedexText: m.dex,
      evolution: m.evo.into ? { into: m.evo.into, level: +m.evo.level || null } : null,
      levelUpMoves: m.moves.filter(x => x.move).map(x => ({ level: +x.lv || 1, move: x.move })),
      frontSprite: m.front ? `art/${artFile[m.front]}.png` : null, backSprite: m.back ? `art/${artFile[m.back]}.png` : null };
    files.push([`pokemon/${pad3(m.num)}_${slug(m.name)}.json`, enc.encode(JSON.stringify(out, null, 2))]);
  });
  const project = { app: 'Asterra Pocket', version: 1, exported: new Date().toISOString(), art: DB.art, mons: DB.mons, maps: DB.maps || [], player: DB.player || null };
  files.unshift(['project.json', enc.encode(JSON.stringify(project))]);
  files.push(['README.txt', enc.encode('Asterra Pocket pack\r\n\r\nart/      GBA-ready 4-bit indexed PNGs (frames stacked top to bottom) + JASC .pal palettes\r\npokemon/  one JSON file per Pokemon\r\nmaps/     one JSON file per map (tiles, blocked squares, people, signs, items, doors) + a picture of it\r\nproject.json  everything, used to open the pack again in the app\r\n\r\nOn the PC: double-click "Import Pocket Pack" and choose this file.\r\n')]);
  const mp = typeof packMaps === 'function' ? packMaps(enc, artFile) : { files: [], blobs: [] };
  files.push(...mp.files);
  pngs.push(...mp.blobs);
  return { files, pngs };
}
async function buildPack() {
  const { files, pngs } = makePack();
  for (const [n, b] of pngs) files.splice(1, 0, [n, await blobBytes(await b)]);
  return zip(files);
}
async function shareFile(file) {
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: file.name }); toast('Sent! 📤'); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const url = URL.createObjectURL(file), a = h(`<a download="${esc(file.name)}" href="${url}"></a>`);
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  toast('Saved to your Downloads 💾');
}

/* ---------- start (called once every script has loaded) ---------- */
function startApp() {
stack = [['home', []]];
history.replaceState({ d: 1 }, '');
render('home', []);
if (!DB.tutorialDone) welcome();
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
}
