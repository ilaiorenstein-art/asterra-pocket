// Asterra Pocket: change the game's own textures (grass, path, water...) and draw animation frames
// (water, shore waves, flowers). Works on the real 8x8 tiles + palettes the cloud build exports (kit/tilesets).
'use strict';
DB.tex = DB.tex || {};   // tileset symbol -> { tiles: {local index: 64 hex}, pals: {slot: [16 '#rrggbb']}, anims: {frame png: {tile: 64 hex}} }

const ANIM_NAMES = { Water: '🌊 Water', SandWaterEdge: '🏖️ Shore waves', LandWaterEdge: '🪨 Rocky shore', Waterfall: '💧 Waterfall',
  Flower: '🌸 Flowers', Lava: '🌋 Lava', Flag: '🚩 Flag', Balloons: '🎈 Balloons', Fountain: '⛲ Fountain', StormyWater: '🌊 Stormy water',
  Waterfalls: '💧 Waterfalls', TVTurnedOn: '📺 TV' };
const animLabel = a => ANIM_NAMES[a.name.split('_').slice(1).join('_')] || '✨ ' + a.name.replace(/_/g, ' ');
const texOf = sym => (DB.tex[sym] = DB.tex[sym] || { tiles: {}, pals: {}, anims: {} });

/* the renderer: draws metatiles from tiles + palettes, with your edits and the current animation frames */
async function loadPair(info) {
  const [P, S] = await Promise.all([kitFile('tilesets/' + info.p + '.json', 'json'), kitFile('tilesets/' + info.s + '.json', 'json')]);
  const anims = [...P.anims.map(a => ({ ...a, sym: info.p })), ...S.anims.map(a => ({ ...a, sym: info.s }))];
  const R = { P, S, info, anims, frame: {}, hexCache: new Map() };
  anims.forEach(a => R.frame[a.name] = 0);
  const animFor = g => anims.find(a => g >= a.dest && g < a.dest + a.count);
  R.where = g => {   // which data owns global tile g right now
    const a = animFor(g);
    if (a) { const f = a.frames[R.frame[a.name]]; return { kind: 'anim', a, file: f.file, k: g - a.dest, base: f.tiles[g - a.dest] }; }
    const sym = g < 512 ? info.p : info.s, k = g < 512 ? g : g - 512, src = g < 512 ? P : S;
    return { kind: 'tile', sym, k, base: src.tiles[k] };
  };
  R.tileHex = g => {
    const w = R.where(g); if (!w.base && w.kind === 'tile') return null;
    if (w.kind === 'anim') { const e = texOf(w.a.sym).anims[w.file]; return (e && e[w.k]) || w.base; }
    const e = texOf(w.sym).tiles[w.k]; return e || w.base;
  };
  R.pal = slot => { const sym = slot < 6 ? info.p : info.s, src = slot < 6 ? P : S; const e = texOf(sym).pals[slot]; return e || src.pals[slot] || []; };
  R.palSym = slot => slot < 6 ? info.p : info.s;
  R.ents = m => { const src = m < 512 ? P : S, l = m < 512 ? m : m - 512; return src.mt.slice(l * 8, l * 8 + 8); };
  R.usesAnim = (m, a) => R.ents(m).some(e => { const g = e & 0x3FF; return g >= a.dest && g < a.dest + a.count; });
  // draw metatile m into ImageData d (width dw) at x,y
  R.drawMeta = (d, dw, m, x0, y0) => {
    const ents = R.ents(m); if (ents.length < 8) return;
    const bg = hexRgb(R.pal(0)[0] || '#000000');
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const p = ((y0 + y) * dw + x0 + x) * 4; d[p] = bg[0]; d[p + 1] = bg[1]; d[p + 2] = bg[2]; d[p + 3] = 255; }
    for (let L = 0; L < 2; L++) for (let q = 0; q < 4; q++) {
      const e = ents[L * 4 + q], g = e & 0x3FF, hf = e >> 10 & 1, vf = e >> 11 & 1, hx = R.tileHex(g); if (!hx) continue;
      const pal = R.pal(e >> 12).map(hexRgb), bx = x0 + (q % 2) * 8, by = y0 + (q >> 1) * 8;
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        const v = parseInt(hx[(vf ? 7 - y : y) * 8 + (hf ? 7 - x : x)], 16); if (!v || !pal[v]) continue;
        const p = ((by + y) * dw + bx + x) * 4; d[p] = pal[v][0]; d[p + 1] = pal[v][1]; d[p + 2] = pal[v][2];
      }
    }
  };
  // full 1024-metatile atlas (same layout as the kit PNG)
  R.atlas = document.createElement('canvas'); R.atlas.width = R.atlas.height = 512;
  R.paintAtlas = (only) => {
    const c = R.atlas.getContext('2d'), im = c.createImageData(16, 16);
    for (let m = 0; m < 1024; m++) { if (only && !only.has(m)) continue; im.data.fill(0); R.drawMeta(im.data, 16, m, 0, 0); c.putImageData(im, (m % 32) * 16, (m >> 5) * 16); }
  };
  R.animMetas = new Set(); for (let m = 0; m < 1024; m++) if (anims.some(a => R.usesAnim(m, a))) R.animMetas.add(m);
  R.paintAtlas();
  // tick animations like the game does (every `ticks` frames at 60 fps)
  R.step = () => { let ch = false; const t = performance.now() * 60 / 1000; anims.forEach(a => { if (R.hold === a.name) return; const want = a.order[Math.floor(t / a.ticks) % a.order.length]; if (want !== R.frame[a.name]) { R.frame[a.name] = want; ch = true; } }); return ch; };
  return R;
}

/* ---------- list: what can I change on this map? ---------- */
SCREENS.texList = name => {
  const el = h(`<div class="screen">${topBar('Textures')}<div class="body" id="tb"><p class="hint">Loading the real tiles…</p></div></div>`);
  wireTop(el, 'texList');
  let R, timer;
  (async () => {
    try {
      const ix = await kitFile('index.json', 'json'), info = ix.maps.find(m => m.name === name);
      if (!info || !info.p) throw new Error('old kit');
      R = await loadPair(info);
      const grid = DB.real[name] ? unhex16(DB.real[name].bin) : new Uint16Array(await kitFile('maps/' + name + '.bin'));
      const counts = {}; grid.forEach(v => counts[v & 0x3FF] = (counts[v & 0x3FF] || 0) + 1);
      const used = Object.entries(counts).sort((a, b) => b[1] - a[1]).map(e => +e[0]);
      const b = $('#tb', el); b.innerHTML = '';
      const live = [];
      const card = (m, label) => { const c = document.createElement('canvas'); c.width = c.height = 16; live.push([c, m]); const btn = h(`<button class="texcard"><span>${label || ''}</span></button>`); btn.prepend(c); return btn; };
      const anims = R.anims.filter(a => used.some(m => R.usesAnim(m, a)) || a.sym === info.p && /Water|Flower/.test(a.name));
      if (anims.length) {
        b.appendChild(h('<h3 class="sect">Moving tiles</h3>')); const g = h('<div class="texgrid big"></div>'); b.appendChild(g);
        anims.forEach(a => { let m = used.find(x => R.usesAnim(x, a)); if (m == null) for (let k = 0; k < 1024; k++) if (R.usesAnim(k, a)) { m = k; break; } const c = card(m, animLabel(a)); c.onclick = () => { buzz(); go('texEdit', name, 'anim', a.name); }; g.appendChild(c); });
      }
      b.appendChild(h('<h3 class="sect">Tiles on this map</h3><p class="hint" style="margin:-4px 0 10px">Tap one to redraw it. It changes everywhere it is used.</p>'));
      const g2 = h('<div class="texgrid"></div>'); b.appendChild(g2);
      used.slice(0, 48).forEach(m => { const c = card(m); c.onclick = () => { buzz(); go('texEdit', name, 'meta', m); }; g2.appendChild(c); });
      const paint = () => live.forEach(([c, m]) => { const x = c.getContext('2d'), im = x.createImageData(16, 16); R.drawMeta(im.data, 16, m, 0, 0); x.putImageData(im, 0, 0); });
      paint(); timer = setInterval(() => { if (R.step()) paint(); }, 1000 / 15);
    } catch (e) { $('#tb', el).innerHTML = `<div class="empty"><span class="em">⚠️</span><b>Textures need one new build</b>Go to 🎮 My Game and tap Build. Then come back here.</div>`; }
  })();
  cur.cleanup = () => clearInterval(timer);
  return el;
};

/* ---------- editor: one block (16x16) or one animation, pixel by pixel ---------- */
SCREENS.texEdit = (name, kind, what) => {
  const el = h(`<div class="screen editor">
    <div class="top"><button class="iconbtn" id="backBtn" aria-label="Back">←</button><h1 id="ttl">Textures</h1><button class="iconbtn" id="helpBtn" aria-label="Help">?</button></div>
    <div class="stage"><canvas></canvas><div class="modechip" id="chip">Loading…</div></div>
    <div id="framesBox"></div>
    <div class="palette" id="pal"></div>
    <div class="tools" style="grid-template-columns:repeat(5,1fr)" id="tools"></div></div>`);
  wireTop(el, 'texEdit');
  const stage = $('.stage', el), cv = $('canvas', stage);
  let R, metas = [], cols = 1, SW = 16, SH = 16, color = 1, palSlot = 0, layer = 0, tool = 'pen', anim = null, playing = false, timer;
  const undos = [], redos = [];
  const snapTex = () => JSON.stringify([R.info.p, R.info.s].map(s => texOf(s)));
  const restoreTex = j => { const a = JSON.parse(j); DB.tex[R.info.p] = a[0]; DB.tex[R.info.s] = a[1]; save(); redraw(); };
  const pushUndo = () => { undos.push(snapTex()); if (undos.length > 60) undos.shift(); redos.length = 0; updUndo(); };
  const updUndo = () => { const u = $('#undoBtn', el), r = $('#redoBtn', el); if (u) u.disabled = !undos.length; if (r) r.disabled = !redos.length; };

  let scale = 8, ox = 0, oy = 0, preview = null;
  function layout() {
    const sw = stage.clientWidth, sh = stage.clientHeight; if (!sw) return;
    const pvH = kind === 'meta' ? Math.min(140, sh * .3) : 0;
    scale = Math.max(1, Math.floor(Math.min((sw - 24) / SW, (sh - 24 - pvH) / SH)));
    ox = Math.round((sw - SW * scale) / 2); oy = Math.round((sh - pvH - SH * scale) / 2);
    preview = pvH ? { x: Math.round((sw - pvH * 1.6) / 2), y: sh - pvH - 6, w: Math.round(pvH * 1.6), h: pvH - 6 } : null;
  }
  const sub = document.createElement('canvas');
  function redraw() {
    if (!R) return;
    sub.width = SW; sub.height = SH; const sx = sub.getContext('2d'), im = sx.createImageData(SW, SH);
    metas.forEach((m, i) => R.drawMeta(im.data, SW, m, (i % cols) * 16, ((i / cols) | 0) * 16)); sx.putImageData(im, 0, 0);
    const dpr = window.devicePixelRatio || 1, sw = stage.clientWidth, sh = stage.clientHeight;
    if (cv.width !== Math.round(sw * dpr) || cv.height !== Math.round(sh * dpr)) { cv.width = Math.round(sw * dpr); cv.height = Math.round(sh * dpr); layout(); }
    const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, sw, sh); c.imageSmoothingEnabled = false;
    c.drawImage(sub, ox, oy, SW * scale, SH * scale);
    // 8x8 tile lines + block lines
    c.strokeStyle = 'rgba(255,255,255,.18)'; c.beginPath();
    for (let x = 8; x < SW; x += 8) { c.moveTo(ox + x * scale + .5, oy); c.lineTo(ox + x * scale + .5, oy + SH * scale); }
    for (let y = 8; y < SH; y += 8) { c.moveTo(ox, oy + y * scale + .5); c.lineTo(ox + SW * scale, oy + y * scale + .5); }
    c.stroke(); c.strokeStyle = 'rgba(255,255,255,.5)'; c.strokeRect(ox - .5, oy - .5, SW * scale + 1, SH * scale + 1);
    if (preview) {   // how it looks repeated on the ground
      const t = Math.max(2, Math.floor(preview.h / 48)), n = Math.ceil(preview.w / (16 * t)) + 1, m = Math.ceil(preview.h / (16 * t)) + 1;
      c.save(); c.beginPath(); c.roundRect(preview.x, preview.y, preview.w, preview.h, 14); c.clip();
      for (let y = 0; y < m; y++) for (let x = 0; x < n; x++) c.drawImage(sub, 0, 0, 16, 16, preview.x + x * 16 * t, preview.y + y * 16 * t, 16 * t, 16 * t);
      c.restore(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.roundRect(preview.x, preview.y, preview.w, preview.h, 14); c.stroke();
    }
    if (anim) drawFrames();
  }
  // where does a subject pixel live? -> entry for the chosen layer, the tile pixel index
  function hit(px, py) {
    const i = ((py / 16) | 0) * cols + ((px / 16) | 0), m = metas[i]; if (m == null) return null;
    const lx = px % 16, ly = py % 16, q = (ly >> 3) * 2 + (lx >> 3), ents = R.ents(m);
    const tryL = L => { const e = ents[L * 4 + q], g = e & 0x3FF, hf = e >> 10 & 1, vf = e >> 11 & 1, tx = lx & 7, ty = ly & 7; return { e, g, slot: e >> 12, idx: (vf ? 7 - ty : ty) * 8 + (hf ? 7 - tx : tx) }; };
    let t = tryL(layer); if (layer === 1 && !R.tileHex(t.g)) t = tryL(0);
    return t;
  }
  function setPix(t, v) {
    const w = R.where(t.g), cur0 = R.tileHex(t.g) || '0'.repeat(64); if (parseInt(cur0[t.idx], 16) === v) return false;
    const nx = cur0.slice(0, t.idx) + v.toString(16) + cur0.slice(t.idx + 1);
    if (w.kind === 'anim') { const A = texOf(w.a.sym).anims; (A[w.file] = A[w.file] || {})[w.k] = nx; }
    else if (w.base) texOf(w.sym).tiles[w.k] = nx; else return false;
    return true;
  }
  const subPos = e => { const r = stage.getBoundingClientRect(); return [Math.floor((e.clientX - r.left - ox) / scale), Math.floor((e.clientY - r.top - oy) / scale)]; };
  let drawing = null;
  stage.addEventListener('pointerdown', e => {
    if (!R) return; const [x, y] = subPos(e); if (x < 0 || y < 0 || x >= SW || y >= SH) return;
    const t = hit(x, y); if (!t) return;
    if (tool === 'pick') { const hx = R.tileHex(t.g); color = hx ? parseInt(hx[t.idx], 16) : 0; palSlot = t.slot; tool = 'pen'; renderPal(); renderTools(); return toast('Colour picked 🎯'); }
    if (palSlot !== t.slot) { palSlot = t.slot; renderPal(); }
    stage.setPointerCapture(e.pointerId); drawing = { before: snapTex(), ch: false, lx: x, ly: y };
    if (setPix(t, color)) { drawing.ch = true; redraw(); }
  });
  stage.addEventListener('pointermove', e => {
    if (!drawing) return; const [x1, y1] = subPos(e); let x = drawing.lx, y = drawing.ly; if (x === x1 && y === y1) return;
    const dx = Math.abs(x1 - x), dy = -Math.abs(y1 - y), sx = x < x1 ? 1 : -1, sy = y < y1 ? 1 : -1; let err = dx + dy, ch = false;
    for (;;) { if (x >= 0 && y >= 0 && x < SW && y < SH) { const t = hit(x, y); if (t && setPix(t, color)) ch = true; } if (x === x1 && y === y1) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; x += sx; } if (e2 <= dx) { err += dx; y += sy; } }
    drawing.lx = x1; drawing.ly = y1; if (ch) { drawing.ch = true; redraw(); }
  });
  const up = () => { if (drawing && drawing.ch) { undos.push(drawing.before); if (undos.length > 60) undos.shift(); redos.length = 0; save(); updUndo(); } drawing = null; };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);

  function renderPal() {
    const box = $('#pal', el); box.innerHTML = ''; const pal = R.pal(palSlot);
    pal.forEach((c, i) => {
      const b = h(`<button class="sw ${i === 0 ? 'clear' : ''} ${i === color ? 'on' : ''}" aria-label="${i === 0 ? 'See-through' : 'Colour ' + i}"></button>`);
      if (i) b.style.background = c;
      b.onclick = () => { buzz(); if (i === color && i) return editColour(i); color = i; if (tool === 'pick') tool = 'pen'; renderPal(); renderTools(); if (!i) toast(layer ? 'See-through: shows the ground below' : 'Colour 0 shows the backdrop colour'); };
      box.appendChild(b);
    });
  }
  function editColour(i) {
    sheet(`<h2>Change this colour</h2><p class="hint" style="margin:-6px 0 12px">Every tile that uses this colour changes too (that's how the GBA works).</p>
      <input type="color" id="cc" value="${R.pal(palSlot)[i]}" style="width:100%;height:90px;border:0;border-radius:18px;background:none"><div class="gap"></div><button class="btn main" id="ok">Use this colour</button>`, (s, close) => {
      $('#ok', s).onclick = () => { pushUndo(); const sym = R.palSym(palSlot), T = texOf(sym); const p = [...R.pal(palSlot)]; p[i] = snapHex($('#cc', s).value); T.pals[palSlot] = p; save(); close(); renderPal(); redraw(); };
    });
  }
  const toolBtn = (id, em, label, on) => `<button class="tool ${on ? 'on' : ''}" id="${id}"><span class="em">${em}</span>${label}</button>`;
  function renderTools() {
    const hasTop = metas.some(m => R.ents(m).slice(4).some(e => R.tileHex(e & 0x3FF) && /[1-9a-f]/.test(R.tileHex(e & 0x3FF))));
    $('#tools', el).innerHTML = toolBtn('tPen', '✏️', 'Draw', tool === 'pen') + toolBtn('tPick', '🎯', 'Pick', tool === 'pick') +
      (hasTop ? toolBtn('tLay', layer ? '🔝' : '🟫', layer ? 'Top layer' : 'Ground', false) : toolBtn('tReset', '♻️', 'Reset', false)) + toolBtn('undoBtn', '↩️', 'Undo') + toolBtn('redoBtn', '↪️', 'Redo');
    $('#tPen', el).onclick = () => { tool = 'pen'; renderTools(); };
    $('#tPick', el).onclick = () => { tool = 'pick'; renderTools(); toast('Tap a pixel to copy its colour'); };
    const L = $('#tLay', el); if (L) L.onclick = () => { layer ^= 1; renderTools(); toast(layer ? 'Drawing on the top layer (things on the ground)' : 'Drawing on the ground layer'); };
    const Rs = $('#tReset', el); if (Rs) Rs.onclick = resetAll;
    $('#undoBtn', el).onclick = () => { if (!undos.length) return; redos.push(snapTex()); restoreTex(undos.pop()); updUndo(); };
    $('#redoBtn', el).onclick = () => { if (!redos.length) return; undos.push(snapTex()); restoreTex(redos.pop()); updUndo(); };
    updUndo();
  }
  async function resetAll() {
    if (!await ask('Put this back the way it is in the game?', 'Reset', true)) return;
    pushUndo();
    const gs = new Set(); metas.forEach(m => R.ents(m).forEach(e => gs.add(e & 0x3FF)));
    gs.forEach(g => { const w = R.where(g); if (w.kind === 'anim') { if (anim) anim.frames.forEach(f => { const A = texOf(anim.sym).anims[f.file]; if (A) delete A[w.k]; }); } else delete texOf(w.sym).tiles[w.k]; });
    save(); redraw();
  }
  /* animation frames strip */
  function drawFrames() {
    const box = $('#framesBox', el);
    if (!box.firstChild) {
      box.innerHTML = `<div class="tilestrip frames-strip"></div>`;
      const strip = box.firstChild;
      const play = h('<button class="add" id="play">▶️<br><span style="font-size:12px">Play</span></button>'); strip.appendChild(play);
      play.onclick = () => { playing = !playing; R.hold = playing ? null : anim.name; play.innerHTML = playing ? '⏸️<br><span style="font-size:12px">Stop</span>' : '▶️<br><span style="font-size:12px">Play</span>'; };
      anim.frames.forEach((f, i) => { const b = h(`<button data-f="${i}"><span>Frame ${i + 1}</span></button>`); b.prepend(document.createElement('canvas')); b.onclick = () => { buzz(); playing = false; R.hold = anim.name; R.frame[anim.name] = i; $('#play', el).innerHTML = '▶️<br><span style="font-size:12px">Play</span>'; redraw(); }; strip.appendChild(b); });
      const cp = h('<button class="add">📄<br><span style="font-size:12px">Copy last frame</span></button>'); strip.appendChild(cp);
      cp.onclick = () => { const i = R.frame[anim.name]; if (!i) return toast('This is the first frame'); pushUndo(); const A = texOf(anim.sym).anims; const prev = anim.frames[i - 1], curF = anim.frames[i]; const src = A[prev.file] || {}; A[curF.file] = {}; prev.tiles.forEach((t, k) => A[curF.file][k] = src[k] || t); save(); redraw(); toast('Frame ' + i + ' copied here. Now change it a little ✨'); };
    }
    const curF = R.frame[anim.name];
    $$('[data-f]', box).forEach(b => {
      const i = +b.dataset.f, c = $('canvas', b); b.classList.toggle('on', i === curF);
      const keep = R.frame[anim.name]; R.frame[anim.name] = i; const m = metas[0];
      c.width = c.height = 16; const x = c.getContext('2d'), im = x.createImageData(16, 16); R.drawMeta(im.data, 16, m, 0, 0); x.putImageData(im, 0, 0); R.frame[anim.name] = keep;
    });
  }
  (async () => {
    try {
      const ix = await kitFile('index.json', 'json'), info = ix.maps.find(m => m.name === name);
      R = await loadPair(info);
      if (kind === 'anim') {
        anim = R.anims.find(a => a.name === what); R.hold = anim.name; $('#ttl', el).textContent = animLabel(anim);
        const grid = DB.real[name] ? unhex16(DB.real[name].bin) : new Uint16Array(await kitFile('maps/' + name + '.bin'));
        const usedHere = [...new Set([...grid].map(v => v & 0x3FF))].filter(m => R.usesAnim(m, anim));
        const all = []; for (let m = 0; m < 1024 && all.length < 12; m++) if (R.usesAnim(m, anim) && !usedHere.includes(m)) all.push(m);
        metas = [...usedHere, ...all].slice(0, 12); if (!metas.length) throw new Error('unused'); cols = Math.min(4, metas.length); SW = cols * 16; SH = Math.ceil(metas.length / cols) * 16;
        $('#chip', el).textContent = 'Draw each frame. ▶️ Play to watch it move';
      } else {
        metas = [+what]; $('#ttl', el).textContent = 'Redraw a tile';
        $('#chip', el).textContent = 'Changes it everywhere in your game';
      }
      const e0 = R.ents(metas[0]); palSlot = (e0[0] || 0) >> 12;
      layout(); renderPal(); renderTools(); redraw();
      timer = setInterval(() => { if (playing && R.step()) redraw(); }, 1000 / 30);
    } catch (e) { $('#chip', el).textContent = '⚠️ Textures need one new build (🎮 My Game → Build)'; }
  })();
  const ro = new ResizeObserver(() => { layout(); redraw(); });
  cur.mounted = () => ro.observe(stage);
  cur.cleanup = () => { ro.disconnect(); clearInterval(timer); };
  return el;
};

/* files the build applies (ci/apply_pocket.py, step 2) */
function texFiles() {
  const enc = new TextEncoder();
  return Object.entries(DB.tex).filter(([, t]) => Object.keys(t.tiles).length || Object.keys(t.pals).length || Object.keys(t.anims).length)
    .map(([sym, t]) => [`tex/${sym}.json`, enc.encode(JSON.stringify(t))]);
}
