// Asterra Pocket: edit the REAL maps of your game (real tiles, real layout), then build them into the ROM
'use strict';
DB.real = DB.real || {};   // mapName -> { bin: hex string of the edited u16 grid, updated }

/* ---------- the "kit": real maps + tilesets exported by each cloud build (rom branch, kit/) ---------- */
let kitInfo = null;
async function kitBuild() { if (!kitInfo) kitInfo = await gh(repoPath() + '/contents/build.json?ref=rom', { accept: 'application/vnd.github.raw' }); return kitInfo; }
async function kitFile(path, kind) {
  const b = await kitBuild(), key = `kit:${b.commit}:${path}`;
  const hit = await idbGet(key).catch(() => null);
  if (hit) return hit;
  const r = await gh(repoPath() + '/contents/kit/' + path + '?ref=rom', { accept: 'application/vnd.github.raw', raw: true });
  const v = kind === 'json' ? await r.json() : kind === 'blob' ? await r.blob() : await r.arrayBuffer();
  await idbPut(key, v).catch(() => {});
  return v;
}
const hex16 = u16 => { let s = ''; for (const v of u16) s += v.toString(16).padStart(4, '0'); return s; };
const unhex16 = s => { const a = new Uint16Array(s.length / 4); for (let i = 0; i < a.length; i++) a[i] = parseInt(s.substr(i * 4, 4), 16); return a; };

/* ---------- list of game maps ---------- */
SCREENS.realList = () => {
  const el = h(`<div class="screen">${topBar('Maps in your game')}<div class="body">
    <input id="q" placeholder="🔍 Search, e.g. Littleroot, Route 101" autocomplete="off"><div class="gap"></div><div id="rl"><p class="hint">Loading your game's maps…</p></div></div></div>`);
  wireTop(el, 'realList');
  if (!ghCfg().token) { $('#rl', el).innerHTML = '<div class="empty"><span class="em">🎮</span><b>Connect your game first</b>Go to 🎮 My Game and connect it. Then your maps show up here.</div>'; return el; }
  kitFile('index.json', 'json').then(ix => {
    const draw = () => {
      const q = $('#q', el).value.trim().toLowerCase().replace(/\s+/g, '');
      const box = $('#rl', el); box.innerHTML = '';
      const list = ix.maps.filter(m => !q || m.name.toLowerCase().includes(q)).sort((a, b) => (!!DB.real[b.name]) - (!!DB.real[a.name]) || a.name.localeCompare(b.name)).slice(0, 80);
      list.forEach(m => {
        const b = h(`<button class="tpl"><span class="em">${DB.real[m.name] ? '✏️' : '🗺️'}</span><div><b>${esc(nice(m.name))}</b><small>${m.w} × ${m.h}${DB.real[m.name] ? ' · changed on your phone' : ''}</small></div></button>`);
        b.onclick = () => { buzz(); go('realEdit', m.name); };
        box.appendChild(b);
      });
      if (!list.length) box.innerHTML = '<p class="hint">No map with that name.</p>';
    };
    $('#q', el).oninput = draw; draw();
  }).catch(e => { $('#rl', el).innerHTML = `<div class="empty"><span class="em">⚠️</span><b>Couldn't load your maps</b>${e.status === 404 ? 'Your game needs one new build first (🎮 My Game → Build).' : 'Check your internet and try again.'}</div>`; });
  return el;
};
const nice = n => n.replace(/_/g, ' · ').replace(/([a-z])([A-Z0-9])/g, '$1 $2');

/* ---------- real map editor ---------- */
let realEditMode = 'paint';
SCREENS.realEdit = name => {
  const el = h(`<div class="screen editor">
    <div class="top"><button class="iconbtn" id="backBtn" aria-label="Back">←</button><h1>${esc(nice(name))}</h1><button class="iconbtn" id="helpBtn" aria-label="Help">?</button></div>
    <div class="seg modes"><button data-m="paint" class="on">🖌️ Paint</button><button data-m="things">🌳 Things</button><button data-m="events">💬 Events</button><button data-m="walls">🚧 Walls</button></div>
    <div class="stage"><canvas></canvas><div class="modechip" id="chip">Loading real tiles…</div><div class="zoombtns"><button id="zin" aria-label="Zoom in">＋</button><button id="zout" aria-label="Zoom out">−</button><button id="zfit" aria-label="Fit">⤢</button></div></div>
    <div id="panel"></div></div>`);
  wireTop(el, 'realEdit');
  $$('.modes button', el).forEach(x => x.classList.toggle('on', x.dataset.m === realEditMode));
  const stage = $('.stage', el), cv = $('canvas', stage);
  let info, atlas, grid, orig, W, H, mode = realEditMode, tool = 'brush', tile = 1, recent = [], empty = new Set();
  let objs = (DB.real[name] && DB.real[name].objs || []).map(o => ({ ...o })), objArt = null, objTool = 'place', evTool = 'edit', moving = null, gameEv = null;
  const evs = () => (DB.real[name] && DB.real[name].events) || [];
  let scale = 2, ox = 0, oy = 0, fitted = false, liveR = null, animTimer = null;
  const undos = [], redos = [];
  const mapCv = document.createElement('canvas'), mctx = mapCv.getContext('2d');

  const mid = v => v & 0x3FF, coll = v => (v >> 10) & 3;
  const drawCell = i => { const m = mid(grid[i]); mctx.clearRect((i % W) * 16, ((i / W) | 0) * 16, 16, 16); mctx.drawImage(atlas, (m % 32) * 16, ((m / 32) | 0) * 16, 16, 16, (i % W) * 16, ((i / W) | 0) * 16, 16, 16); };
  const save_ = () => { const same = grid.every((v, i) => v === orig[i]) && !objs.length && !evs().length; if (same) delete DB.real[name]; else DB.real[name] = { bin: hex16(grid), objs: objs.map(o => ({ ...o })), events: evs(), updated: Date.now() }; save(); setChip(); };
  const snap = () => ({ g: grid.slice(), o: objs.map(o => ({ ...o })) });
  const restore = s => { grid = s.g; objs = s.o; for (let i = 0; i < grid.length; i++) drawCell(i); draw(); save_(); upd(); };
  const pushUndo = s => { undos.push(s); if (undos.length > 50) undos.shift(); redos.length = 0; upd(); };
  const upd = () => { const u = $('#undoBtn', el), r = $('#redoBtn', el); if (u) u.disabled = !undos.length; if (r) r.disabled = !redos.length; };
  const undo = () => { if (!undos.length) return; redos.push(snap()); restore(undos.pop()); };
  const redo = () => { if (!redos.length) return; undos.push(snap()); restore(redos.pop()); };
  /* things: your drawings stamped on the map; see-through pixels keep the ground under them */
  const objCache = new Map();
  const objCanvas = a => { const k = a.id + ':' + a.updated; if (!objCache.has(k)) objCache.set(k, thumb(a)); return objCache.get(k); };
  const objOk = a => a.w % 16 === 0 && a.h % 16 === 0 && a.w <= 64 && a.h <= 64;
  const objList = () => DB.art.filter(objOk).sort((a, b) => (b.kind === 'object') - (a.kind === 'object') || b.updated - a.updated);
  const objAt = (x, y) => { for (let k = objs.length - 1; k >= 0; k--) { const o = objs[k], a = DB.art.find(q => q.id === o.art); if (a && x >= o.x && y >= o.y && x < o.x + a.w / 16 && y < o.y + a.h / 16) return k; } return -1; };
  const footCells = (o, a) => { const out = []; const y = o.y + a.h / 16 - 1; for (let x = o.x; x < o.x + a.w / 16; x++) out.push([x, y]); return out; };

  function fit() { const sw = stage.clientWidth, sh = stage.clientHeight; if (!sw || !W) return; scale = Math.max(1.5, Math.min((sw - 20) / (W * 16), (sh - 20) / (H * 16))); ox = Math.max(10, (sw - W * 16 * scale) / 2); oy = Math.max(10, (sh - H * 16 * scale) / 2); fitted = true; draw(); }
  function zoomAt(f, cx, cy) { const ns = clamp(scale * f, .5, 8); ox = cx - (cx - ox) * (ns / scale); oy = cy - (cy - oy) * (ns / scale); scale = ns; draw(); }
  function draw() {
    const dpr = window.devicePixelRatio || 1, sw = stage.clientWidth, sh = stage.clientHeight;
    if (cv.width !== Math.round(sw * dpr) || cv.height !== Math.round(sh * dpr)) { cv.width = Math.round(sw * dpr); cv.height = Math.round(sh * dpr); }
    const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, sw, sh);
    if (!grid) return;
    const s = 16 * scale; c.imageSmoothingEnabled = false; c.drawImage(mapCv, ox, oy, W * s, H * s);
    objs.forEach(o => { const a = DB.art.find(q => q.id === o.art); if (a) c.drawImage(objCanvas(a), ox + o.x * s, oy + o.y * s, a.w / 16 * s, a.h / 16 * s); });
    if (mode === 'events') {
      c.textAlign = 'center'; c.textBaseline = 'middle';
      if (gameEv) [...(gameEv.object_events || []), ...(gameEv.bg_events || [])].forEach(e => { const x = ox + (+e.x + .5) * s, y = oy + (+e.y + .5) * s; c.fillStyle = 'rgba(20,20,40,.55)'; c.beginPath(); c.arc(x, y, s * .3, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.8)'; c.font = `${Math.max(8, s * .35)}px system-ui`; c.fillText(e.type === 'sign' ? '🪧' : '•', x, y); });
      evs().forEach(e => { const x = ox + (e.x + .5) * s, y = oy + (e.y + .5) * s; c.fillStyle = moving === e.id ? '#ffd541' : '#7b5cff'; c.beginPath(); c.roundRect(x - s * .46, y - s * .46, s * .92, s * .92, s * .22); c.fill(); c.font = `${Math.max(10, s * .6)}px system-ui`; c.fillText(e.kind === 'person' ? personName(e.gfx).split(' ')[0] : EV_KINDS[e.kind].em, x, y + 1); });
    }
    if (mode === 'walls') { c.fillStyle = 'rgba(255,50,80,.45)'; grid.forEach((v, i) => { if (coll(v)) c.fillRect(ox + (i % W) * s, oy + ((i / W) | 0) * s, s, s); }); }
    if (s >= 14) { c.strokeStyle = 'rgba(0,0,0,.15)'; c.beginPath(); for (let x = 1; x < W; x++) { const X = Math.round(ox + x * s) + .5; c.moveTo(X, oy); c.lineTo(X, oy + H * s); } for (let y = 1; y < H; y++) { const Y = Math.round(oy + y * s) + .5; c.moveTo(ox, Y); c.lineTo(ox + W * s, Y); } c.stroke(); }
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.strokeRect(Math.round(ox) - .5, Math.round(oy) - .5, Math.round(W * s) + 1, Math.round(H * s) + 1);
  }
  const setCell = (x, y, f) => { if (x < 0 || y < 0 || x >= W || y >= H) return false; const i = y * W + x, n = f(grid[i]); if (n === grid[i]) return false; grid[i] = n; drawCell(i); return true; };
  const paintV = v => (v & ~0x3FF) | tile;
  function line(x0, y0, x1, y1, fn) { const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy; for (;;) { fn(x0, y0); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } } }
  function fill(x, y) { const t = mid(grid[y * W + x]); if (t === tile) return; const st = [[x, y]]; while (st.length) { const [px, py] = st.pop(); if (px < 0 || py < 0 || px >= W || py >= H || mid(grid[py * W + px]) !== t) continue; setCell(px, py, paintV); st.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]); } }

  /* touch */
  const ptrs = new Map(); let act = null, pinch = null, lock = false;
  const pos = e => { const r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const cellAt = p => [Math.floor((p.x - ox) / (16 * scale)), Math.floor((p.y - oy) / (16 * scale))];
  stage.addEventListener('pointerdown', e => {
    if (e.target.closest('.zoombtns') || !grid) return;
    stage.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, pos(e));
    if (ptrs.size === 2) { if (act && act.ch) { grid = act.before.g; for (let i = 0; i < grid.length; i++) drawCell(i); } act = null; const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, s: scale, ox, oy }; lock = true; draw(); return; }
    if (ptrs.size > 2 || lock) return;
    const [x, y] = cellAt(pos(e)); act = { before: snap(), lx: x, ly: y, ch: false };
    if (mode === 'events') {
      act = null; if (x < 0 || y < 0 || x >= W || y >= H) return;
      const at = evs().find(e => e.x === x && e.y === y);
      if (moving) { const m = evs().find(e => e.id === moving); if (!at && m) { m.x = x; m.y = y; save_(); toast('Moved 👍'); } moving = null; draw(); return; }
      if (evTool === 'move') { if (!at) return toast('Tap one of yours (purple) to move it'); moving = at.id; draw(); return toast('Now tap where it should go'); }
      if (evTool === 'delete') { if (!at) return toast('Tap one of yours (purple) to delete it'); ask('Delete this ' + EV_KINDS[at.kind].name.toLowerCase() + ' and its blocks?', 'Delete', true).then(ok => { if (!ok) return; DB.real[name].events = evs().filter(e => e !== at); save_(); draw(); }); return; }
      if (at) { buzz(); return go('blocks', name, at.id); }
      if (gameEv && [...(gameEv.object_events || []), ...(gameEv.bg_events || [])].some(e => +e.x === x && +e.y === y)) return toast('That one is part of your game already. Tap an empty square');
      sheet(`<h2>Add something here</h2><div class="sheetgrid"><button data-k="person"><span class="em">🧑</span>Person</button><button data-k="sign"><span class="em">🪧</span>Sign</button><button data-k="step"><span class="em">✨</span>Step-on spot</button></div>`,
        (s, close) => $$('[data-k]', s).forEach(b => b.onclick = () => {
          close(); const e = { id: uid(), kind: b.dataset.k, x, y, gfx: 'BOY_1', walk: 'still', blocks: b.dataset.k === 'person' ? [{ t: 'face' }, { t: 'say', text: 'Hi! Nice to meet you.' }] : b.dataset.k === 'sign' ? [{ t: 'say', text: 'This is a sign.' }] : [{ t: 'say', text: 'Something happened!' }] };
          DB.real[name] = DB.real[name] || { bin: hex16(grid), objs: objs.map(o => ({ ...o })), events: [], updated: Date.now() };
          DB.real[name].events = [...evs(), e]; save_(); go('blocks', name, e.id);
        }));
      return;
    }
    if (mode === 'things') {
      act = null; if (x < 0 || y < 0 || x >= W || y >= H) return;
      const k = objAt(x, y);
      if (objTool === 'remove') {
        if (k < 0) return toast('Tap a thing to take it away');
        pushUndo(snap()); const o = objs[k], a = DB.art.find(q => q.id === o.art); footCells(o, a).forEach(([cx, cy]) => setCell(cx, cy, v => v & ~0x0C00)); objs.splice(k, 1); save_(); draw(); return buzz();
      }
      if (!objArt) return toast('Choose a thing first, or draw one ✏️');
      const a = DB.art.find(q => q.id === objArt); if (!a) return;
      const o = { art: a.id, x: clamp(x - ((a.w / 16 - 1) >> 1), 0, W - a.w / 16), y: clamp(y - (a.h / 16 - 1), 0, H - a.h / 16) };
      pushUndo(snap()); objs.push(o); footCells(o, a).forEach(([cx, cy]) => setCell(cx, cy, v => v | 0x0C00)); save_(); draw(); buzz(); return;
    }
    if (mode === 'paint') {
      if (tool === 'pick') { if (x >= 0 && y >= 0 && x < W && y < H) { choose(mid(grid[y * W + x])); tool = 'brush'; panel(); toast('Tile picked 🎯'); } act = null; return; }
      if (tool === 'fill') { if (x >= 0 && y >= 0 && x < W && y < H) { fill(x, y); act.ch = true; } }
      else act.ch = setCell(x, y, paintV);
    } else { act.val = x >= 0 && y >= 0 && x < W && y < H && !coll(grid[y * W + x]); act.ch = setCell(x, y, v => act.val ? v | 0x0C00 : v & ~0x0C00); }
    draw();
  });
  stage.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, pos(e));
    if (pinch && ptrs.size >= 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), ns = clamp(pinch.s * d / pinch.d, .5, 8), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; ox = mx - (pinch.mx - pinch.ox) * (ns / pinch.s); oy = my - (pinch.my - pinch.oy) * (ns / pinch.s); scale = ns; draw(); return; }
    if (!act) return; const [x, y] = cellAt(pos(e)); if (x === act.lx && y === act.ly) return;
    if (mode === 'paint' && tool === 'brush') line(act.lx, act.ly, x, y, (cx, cy) => { if (setCell(cx, cy, paintV)) act.ch = true; });
    if (mode === 'walls') line(act.lx, act.ly, x, y, (cx, cy) => { if (setCell(cx, cy, v => act.val ? v | 0x0C00 : v & ~0x0C00)) act.ch = true; });
    act.lx = x; act.ly = y; draw();
  });
  const up = e => { if (!ptrs.has(e.pointerId)) return; ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; if (act && ptrs.size === 0) { if (act.ch) { pushUndo(act.before); save_(); } act = null; } if (!ptrs.size) lock = false; };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  stage.addEventListener('wheel', e => { e.preventDefault(); const p = pos(e); zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, p.x, p.y); }, { passive: false });
  $('#zin', el).onclick = () => zoomAt(1.3, stage.clientWidth / 2, stage.clientHeight / 2);
  $('#zout', el).onclick = () => zoomAt(1 / 1.3, stage.clientWidth / 2, stage.clientHeight / 2);
  $('#zfit', el).onclick = fit;
  $$('.modes button', el).forEach(b => b.onclick = () => { buzz(); mode = realEditMode = b.dataset.m; $$('.modes button', el).forEach(x => x.classList.toggle('on', x === b)); panel(); draw(); });

  /* tiles */
  const tileCanvas = m => { const c = document.createElement('canvas'); c.width = c.height = 16; c.getContext('2d').drawImage(atlas, (m % 32) * 16, ((m / 32) | 0) * 16, 16, 16, 0, 0, 16, 16); return c; };
  function choose(m) { tile = m; recent = [m, ...recent.filter(x => x !== m)].slice(0, 14); }
  function allTiles() {
    sheet(`<h2>Choose a tile</h2><p class="hint" style="margin:-6px 0 12px">These are the real tiles of this map. Tap one to paint with it.</p><div class="tilegrid" id="tg"></div>`, (s, close) => {
      const g = $('#tg', s);
      for (let m = 0; m < 1024; m++) {
        if (empty.has(m)) continue;
        const b = h(`<button class="${m === tile ? 'on' : ''}"></button>`); b.appendChild(tileCanvas(m));
        b.onclick = () => { buzz(); choose(m); tool = tool === 'pick' ? 'brush' : tool; close(); panel(); };
        g.appendChild(b);
      }
      requestAnimationFrame(() => { const on = $('.on', g); on && on.scrollIntoView({ block: 'center' }); });
    });
  }
  const toolBtn = (id, em, label, on) => `<button class="tool ${on ? 'on' : ''}" id="${id}"><span class="em">${em}</span>${label}</button>`;
  function panel() {
    const p = $('#panel', el); p.innerHTML = '';
    if (!atlas) return;
    if (mode === 'paint') {
      const strip = h('<div class="tilestrip"></div>');
      const all = h('<button class="add">🧩<br><span style="font-size:12px">All tiles</span></button>'); all.onclick = allTiles; strip.appendChild(all);
      recent.forEach(m => { const b = h(`<button class="${m === tile ? 'on' : ''}"></button>`); b.appendChild(tileCanvas(m)); b.onclick = () => { buzz(); choose(m); if (tool === 'pick') tool = 'brush'; panel(); }; strip.appendChild(b); });
      p.appendChild(strip);
      p.appendChild(h(`<div class="tools">${toolBtn('tB', '🖌️', 'Brush', tool === 'brush')}${toolBtn('tF', '🪣', 'Fill', tool === 'fill')}${toolBtn('tP', '🎯', 'Pick', tool === 'pick')}${toolBtn('undoBtn', '↩️', 'Undo')}${toolBtn('redoBtn', '↪️', 'Redo')}${toolBtn('moreBtn', '⋯', 'More')}</div>`));
      $('#tB', p).onclick = () => { tool = 'brush'; panel(); }; $('#tF', p).onclick = () => { tool = 'fill'; panel(); }; $('#tP', p).onclick = () => { tool = 'pick'; panel(); toast('Tap a square to copy its tile'); };
    } else if (mode === 'events') {
      p.appendChild(h(`<p class="modehint">${evTool === 'edit' ? '<b>Tap an empty square</b> to add a person, sign or step-on spot. Tap a purple one to change its blocks.' : evTool === 'move' ? '<b>Tap a purple one</b>, then tap where it should go.' : '<b>Tap a purple one</b> to delete it.'}</p>`));
      p.appendChild(h(`<div class="tools" style="grid-template-columns:repeat(4,1fr)">${toolBtn('eEd', '👆', 'Add / edit', evTool === 'edit')}${toolBtn('eMv', '✋', 'Move', evTool === 'move')}${toolBtn('eDl', '🗑️', 'Delete', evTool === 'delete')}${toolBtn('moreBtn', '⋯', 'More')}</div>`));
      $('#eEd', p).onclick = () => { evTool = 'edit'; moving = null; panel(); draw(); }; $('#eMv', p).onclick = () => { evTool = 'move'; panel(); }; $('#eDl', p).onclick = () => { evTool = 'delete'; panel(); };
    } else if (mode === 'things') {
      const strip = h('<div class="tilestrip"></div>');
      const add = h('<button class="add">✏️<br><span style="font-size:12px">Draw new</span></button>');
      add.onclick = () => { const a = newArt(TEMPLATES.find(t => t.kind === 'object')); objArt = a.id; buzz(); go('editor', a.id); };
      strip.appendChild(add);
      const pk = h('<button class="add">🧺<br><span style="font-size:12px">Packs</span></button>'); pk.onclick = () => { buzz(); go('packs'); }; strip.appendChild(pk);
      const list = objList(); if (!objArt && list[0]) objArt = list[0].id;
      list.forEach(a => { const b = h(`<button class="${a.id === objArt && objTool === 'place' ? 'on' : ''}"></button>`); const cc = thumb(a); b.appendChild(cc); b.appendChild(h(`<span>${esc(a.name.slice(0, 12))}</span>`)); b.onclick = () => { buzz(); objArt = a.id; objTool = 'place'; panel(); }; strip.appendChild(b); });
      p.appendChild(strip);
      p.appendChild(h(`<p class="modehint">${list.length ? '<b>Tap the map</b> to put it down. See-through parts keep the ground. Its bottom row blocks walking.' : 'Draw a tree, rock or sign. Leave the background empty (see-through).'}</p>`));
      p.appendChild(h(`<div class="tools" style="grid-template-columns:repeat(5,1fr)">${toolBtn('tPl', '🌳', 'Put', objTool === 'place')}${toolBtn('tRm', '🧽', 'Take away', objTool === 'remove')}${toolBtn('undoBtn', '↩️', 'Undo')}${toolBtn('redoBtn', '↪️', 'Redo')}${toolBtn('moreBtn', '⋯', 'More')}</div>`));
      $('#tPl', p).onclick = () => { objTool = 'place'; panel(); }; $('#tRm', p).onclick = () => { objTool = 'remove'; panel(); toast('Tap a thing to take it away'); };
    } else {
      p.appendChild(h(`<p class="modehint">Red squares can't be walked on. <b>Tap or drag</b> to block or open them.</p>`));
      p.appendChild(h(`<div class="tools" style="grid-template-columns:repeat(3,1fr)">${toolBtn('undoBtn', '↩️', 'Undo')}${toolBtn('redoBtn', '↪️', 'Redo')}${toolBtn('moreBtn', '⋯', 'More')}</div>`));
    }
    if ($('#undoBtn', p)) { $('#undoBtn', p).onclick = undo; $('#redoBtn', p).onclick = redo; }
    $('#moreBtn', p).onclick = () => sheet(`<h2>This map</h2><div class="sheetgrid">
        <button data-m="tex"><span class="em">🎨</span>Textures &amp; water</button><button data-m="build"><span class="em">🔨</span>Build ROM</button><button data-m="reset"><span class="em">♻️</span>Undo all my changes</button><button data-m="png"><span class="em">💾</span>Save picture</button></div>`,
      (s, close) => $$('[data-m]', s).forEach(b => b.onclick = async () => {
        close(); const m = b.dataset.m;
        if (m === 'build') go('game');
        if (m === 'tex') go('texList', name);
        if (m === 'png') mapCv.toBlob(bl => shareFile(new File([bl], name + '.png', { type: 'image/png' })));
        if (m === 'reset' && await ask('Put this map back the way it is in your game?', 'Reset', true)) { pushUndo(snap()); restore({ g: orig.slice(), o: [] }); }
      }));
    upd();
    setChip();
  }
  function setChip() {
    $('#chip', el).textContent = mode === 'walls' ? '🚧 Walls' : mode === 'things' ? '🌳 Things · ' + objs.length + ' on this map' : mode === 'events' ? '💬 Events · ' + evs().length + ' of yours' : DB.real[name] ? '✏️ Changed on your phone · Build to see it in the game' : '🗺️ Your real game map';
  }

  /* load */
  (async () => {
    try {
      const ix = await kitFile('index.json', 'json'); info = ix.maps.find(m => m.name === name);
      if (!info) throw new Error('missing');
      W = info.w; H = info.h;
      const [bin, png] = await Promise.all([kitFile('maps/' + name + '.bin'), kitFile('ts/' + info.ts + '.png', 'blob')]);
      kitFile('maps/' + name + '.json', 'json').then(j => { gameEv = j; draw(); }).catch(() => {});
      orig = new Uint16Array(bin.slice(0, W * H * 2));
      grid = DB.real[name] ? unhex16(DB.real[name].bin) : orig.slice();
      atlas = await createImageBitmap(png);
      if (info.p) loadPair(info).then(R => {   // real tiles + your texture edits + moving water
        liveR = R; atlas = R.atlas; for (let i = 0; i < grid.length; i++) drawCell(i); draw(); panel();
        animTimer = setInterval(() => { if (!R.step()) return; R.paintAtlas(R.animMetas); grid.forEach((v, i) => { if (R.animMetas.has(v & 0x3FF)) drawCell(i); }); draw(); }, 1000 / 15);
      }).catch(() => {});
      // tiles that are just one flat colour are unused slots: hide them in the picker
      const ac = document.createElement('canvas'); ac.width = atlas.width; ac.height = atlas.height; const ax = ac.getContext('2d'); ax.drawImage(atlas, 0, 0);
      const d = ax.getImageData(0, 0, ac.width, ac.height).data;
      for (let m = 0; m < 1024; m++) { const bx = (m % 32) * 16, by = ((m / 32) | 0) * 16; const p0 = ((by) * ac.width + bx) * 4; let flat = true; for (let y = 0; y < 16 && flat; y++) for (let x = 0; x < 16; x++) { const p = ((by + y) * ac.width + bx + x) * 4; if (d[p] !== d[p0] || d[p + 1] !== d[p0 + 1] || d[p + 2] !== d[p0 + 2] || d[p + 3] !== d[p0 + 3]) { flat = false; break; } } if (flat) empty.add(m); }
      mapCv.width = W * 16; mapCv.height = H * 16;
      for (let i = 0; i < grid.length; i++) drawCell(i);
      const counts = {}; grid.forEach(v => counts[mid(v)] = (counts[mid(v)] || 0) + 1);
      recent = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 14).map(e => +e[0]); tile = recent[0] || 1;
      fit(); panel();
    } catch (e) { $('#chip', el).textContent = '⚠️ Couldn\'t load this map'; }
  })();
  const ro = new ResizeObserver(() => { if (!fitted) fit(); else draw(); });
  cur.mounted = () => { ro.observe(stage); if (grid) { panel(); draw(); } };
  cur.cleanup = () => { ro.disconnect(); clearInterval(animTimer); };
  return el;
};

/* files the build applies (scripts: ci apply_pocket.py) */
function realMapFiles() {
  const enc = new TextEncoder(), out = [];
  Object.entries(DB.real).forEach(([n, v]) => {
    const a = unhex16(v.bin); out.push([`realmaps/${n}.bin`, new Uint8Array(a.buffer.slice(0))]);
    const objs = (v.objs || []).map(o => { const art = DB.art.find(q => q.id === o.art); return art && { x: o.x, y: o.y, w: art.w, h: art.h, pal: art.pal, pix: art.frames[0], name: art.name }; }).filter(Boolean);
    if (objs.length) out.push([`realobjs/${n}.json`, enc.encode(JSON.stringify({ objs }))]);
  });
  if (typeof texFiles === 'function') out.push(...texFiles());
  if (typeof eventFiles === 'function') out.push(...eventFiles());
  return out;
}
