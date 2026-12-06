// Asterra Pocket: Maps (paint the world, place things, walk around it)
'use strict';
DB.maps = DB.maps || [];

/* ================= built-in tiles (16 x 16, GBA style) ================= */
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function makeTile(fn, seed = 1) {
  const c = document.createElement('canvas'); c.width = c.height = 16;
  const x = c.getContext('2d');
  const P = (col, X, Y, W = 1, H = 1) => { x.fillStyle = col; x.fillRect(X, Y, W, H); };
  const disc = (cx, cy, r, col) => { for (let y = 0; y < 16; y++) for (let X = 0; X < 16; X++) if ((X + .5 - cx) ** 2 + (y + .5 - cy) ** 2 <= r * r) P(col, X, y); };
  const specks = (col, n, s) => { const R = rng(s); for (let i = 0; i < n; i++) P(col, (R() * 16) | 0, (R() * 16) | 0); };
  fn(P, disc, specks, rng(seed)); return c;
}
const G = { l: '#a8e078', m: '#78c850', d: '#4f9a3a' };
const grassBase = P => {
  P(G.m, 0, 0, 16, 16);
  [[2, 3], [9, 1], [12, 8], [4, 11], [10, 13]].forEach(([x, y]) => { P(G.d, x, y + 1); P(G.d, x + 1, y); P(G.d, x + 2, y + 1); });
  [[6, 6], [14, 3], [1, 14], [13, 12], [7, 15]].forEach(([x, y]) => P(G.l, x, y));
};
const wallBase = P => { P('#f0e0c0', 0, 0, 16, 16); [4, 9, 14].forEach(y => P('#d4bc90', 0, y, 16, 1)); };
const TILES = [
  { id: 'grass', name: 'Grass', walk: 1, draw: P => grassBase(P) },
  { id: 'tall', name: 'Tall grass', walk: 1, wild: 1, draw: P => {
    grassBase(P);
    for (const y0 of [1, 8]) for (const x of [0, 4, 8, 12]) {
      const xx = x + (y0 === 8 ? 2 : 0) & 15;
      P('#2f6f2a', xx, y0 + 5, 4, 2); P('#3f9a38', xx, y0 + 1, 1, 5); P('#3f9a38', xx + 2, y0, 1, 6); P('#90d860', xx + 1, y0 + 2, 1, 4); P('#2f6f2a', xx + 3, y0 + 2, 1, 4);
    }
  } },
  { id: 'flowers', name: 'Flowers', walk: 1, draw: P => {
    grassBase(P);
    [[2, 2, '#f8f8f8'], [10, 9, '#f86880'], [11, 1, '#f8d838']].forEach(([x, y, c]) => { P(c, x + 1, y); P(c, x, y + 1); P(c, x + 2, y + 1); P(c, x + 1, y + 2); P('#f8b830', x + 1, y + 1); });
  } },
  { id: 'path', name: 'Path', walk: 1, draw: (P, d, sp) => { P('#e8d098', 0, 0, 16, 16); sp('#c8a868', 12, 3); sp('#f8e8b8', 8, 7); } },
  { id: 'sand', name: 'Sand', walk: 1, draw: (P, d, sp) => { P('#f0e0a8', 0, 0, 16, 16); [[1, 3], [8, 6], [3, 11], [11, 13]].forEach(([x, y]) => P('#d8c088', x, y, 4, 1)); sp('#fff4c8', 6, 5); } },
  { id: 'water', name: 'Water', walk: 0, draw: (P, d, sp) => {
    P('#4898f0', 0, 0, 16, 16);
    [[1, 3], [9, 7], [3, 12], [12, 14]].forEach(([x, y]) => { P('#98c8f8', x, y, 4, 1); P('#98c8f8', x + 1, y - 1, 2, 1); });
    sp('#3878d8', 8, 9);
  } },
  { id: 'tree', name: 'Tree', walk: 0, draw: (P, disc) => {
    grassBase(P); P('#704020', 6, 11, 4, 5); P('#986030', 7, 11, 2, 5);
    disc(8, 6.5, 7, '#24502a'); disc(8, 6.5, 6, '#3c8c3c'); disc(6.5, 5, 3.2, '#5cae48'); disc(5.5, 4, 1.4, '#88d068');
  } },
  { id: 'bush', name: 'Bush', walk: 0, draw: (P, disc) => { grassBase(P); disc(8, 9, 6.5, '#24502a'); disc(8, 9, 5.5, '#3c9c40'); disc(6.5, 7.5, 2.4, '#70c050'); } },
  { id: 'rock', name: 'Rock', walk: 0, draw: (P, disc) => {
    grassBase(P); P('#3f7a32', 3, 14, 11, 1);
    disc(8, 9, 6.2, '#505058'); disc(8, 9, 5.2, '#9898a0'); disc(6.5, 7.5, 2.2, '#c8c8d0'); P('#707078', 9, 10, 3, 1);
  } },
  { id: 'fence', name: 'Fence', walk: 0, draw: P => {
    grassBase(P);
    P('#5a3818', 0, 5, 16, 3); P('#c08850', 0, 6, 16, 1); P('#5a3818', 0, 10, 16, 3); P('#c08850', 0, 11, 16, 1);
    for (const x of [1, 11]) { P('#5a3818', x, 2, 4, 13); P('#c08850', x + 1, 3, 2, 11); }
  } },
  { id: 'roof', name: 'Roof', walk: 0, draw: P => {
    P('#d04838', 0, 0, 16, 16);
    for (let y = 0; y < 16; y += 4) { P('#f07858', 0, y, 16, 1); P('#982818', 0, y + 3, 16, 1); for (let x = (y / 4 % 2) * 4; x < 16; x += 8) P('#982818', x, y, 1, 3); }
  } },
  { id: 'wall', name: 'Wall', walk: 0, draw: P => wallBase(P) },
  { id: 'window', name: 'Window', walk: 0, draw: P => { wallBase(P); P('#604830', 3, 3, 10, 9); P('#78b8f0', 4, 4, 8, 7); P('#d8f4ff', 5, 5, 2, 2); P('#604830', 8, 4, 1, 7); P('#a08060', 2, 12, 12, 1); } },
  { id: 'door', name: 'Door', walk: 1, draw: P => { wallBase(P); P('#503018', 3, 2, 10, 14); P('#a86430', 4, 3, 8, 13); P('#885020', 4, 8, 8, 1); P('#f8d848', 10, 10, 1, 1); } },
  { id: 'floor', name: 'Wood floor', walk: 1, draw: P => { P('#d8a868', 0, 0, 16, 16); for (let y = 3; y < 16; y += 4) P('#b08048', 0, y, 16, 1); [[5, 0], [12, 4], [2, 8], [9, 12]].forEach(([x, y]) => P('#b08048', x, y, 1, 3)); } },
  { id: 'stone', name: 'Stone floor', walk: 1, draw: P => { P('#b8b8c4', 0, 0, 16, 16); P('#90909c', 0, 7, 16, 1); P('#90909c', 0, 15, 16, 1); P('#90909c', 7, 0, 1, 7); P('#90909c', 3, 8, 1, 7); P('#90909c', 12, 8, 1, 7); P('#d8d8e0', 0, 0, 7, 1); P('#d8d8e0', 8, 0, 8, 1); P('#d8d8e0', 0, 8, 3, 1); P('#d8d8e0', 4, 8, 8, 1); } },
  { id: 'bridge', name: 'Bridge', walk: 1, draw: P => { P('#b07838', 0, 0, 16, 16); for (let x = 3; x < 16; x += 4) P('#704818', x, 0, 1, 16); P('#503010', 0, 0, 16, 2); P('#503010', 0, 14, 16, 2); P('#d09858', 0, 2, 16, 1); } },
  { id: 'snow', name: 'Snow', walk: 1, draw: (P, d, sp) => { P('#f4f8ff', 0, 0, 16, 16); sp('#d0dcf0', 12, 11); sp('#ffffff', 6, 4); } },
  { id: 'cave', name: 'Cave floor', walk: 1, draw: (P, d, sp) => { P('#b09070', 0, 0, 16, 16); sp('#907050', 12, 21); sp('#c8a888', 8, 22); } },
  { id: 'cavewall', name: 'Cave wall', walk: 0, draw: (P, d, sp) => { P('#685848', 0, 0, 16, 16); [[1, 4, 6], [8, 9, 7], [3, 13, 5]].forEach(([x, y, w]) => P('#483828', x, y, w, 1)); sp('#887868', 10, 31); } },
];
const TILE = Object.fromEntries(TILES.map((t, i) => [t.id, t]));
TILES.forEach((t, i) => { t.img = makeTile(t.draw, i * 97 + 13); });

const tileCache = {};
function tileImg(id) {
  if (TILE[id]) return TILE[id].img;
  if (id && id.startsWith('u:')) {
    const a = DB.art.find(x => x.id === id.slice(2));
    if (a) { const k = id + a.updated; return tileCache[k] || (tileCache[k] = thumb(a)); }
  }
  return TILE.grass.img;
}
const tileWalk = id => TILE[id] ? TILE[id].walk : 1;
const tileName = id => TILE[id] ? TILE[id].name : ((DB.art.find(a => 'u:' + a.id === id) || {}).name || 'My tile');

/* ================= sprites: default people, sign, ball ================= */
const PERSON = {
  front: ['....kkkkkkkk....', '...krrrrrrrrk...', '..krrrrwwrrrrk..', '..kkkkkkkkkkkk..', '..khsssssssshk..', '..kssksssskssk..', '..kssksssskssk..', '...kssssssssk...', '....kkssssk.....', '...kkbbbbbbkk...', '..ksbbbbbbbbsk..', '..ksbbbbbbbbsk..', '..kkkbbbbbbkkk..'],
  back: ['....kkkkkkkk....', '...krrrrrrrrk...', '..krrrrrrrrrrk..', '..kkkkkkkkkkkk..', '..khhhhhhhhhhk..', '..khhhhhhhhhhk..', '..khhhhhhhhhhk..', '...khhhhhhhhk...', '....kkhhhhk.....', '...kkbbbbbbkk...', '..ksbbbbbbbbsk..', '..ksbbbbbbbbsk..', '..kkkbbbbbbkkk..'],
  side: ['.....kkkkkkk....', '....krrrrrrrk...', '..kkrrrrrrrrk...', '.kkkkkkkkkkkk...', '...kssssshhhk...', '...ksksssshhk...', '...kssssssshk...', '....ksssssk.....', '....kkbbbkk.....', '....kbbbbbbk....', '....kbsbbbbk....', '....kbsbbbbk....', '....kkkbbbkk....'],
  legs: ['....kddddddk....', '....kddkkddk....', '....kddkkddk....', '...kkkk..kkkk...'],
  legsA: ['....kddddddk....', '....kddkkddk....', '...kkkkkkddk....', '.........kkkk...'],
  legsB: ['....kddddddk....', '....kddkkddk....', '....kddkkkkkk...', '...kkkk.........'],
  sideLegs: ['.....kddddk.....', '.....kddddk.....', '.....kdddk......', '....kkkkk.......'],
  sideLegsA: ['.....kddddk.....', '....kddkkddk....', '...kdk....kdk...', '..kkk......kkk..'],
};
const LOOKS = [
  { k: '#303040', r: '#e04848', w: '#f8f8f8', h: '#583828', s: '#f8c8a0', b: '#4878d8', d: '#384868' },
  { k: '#303040', r: '#48a048', w: '#f8f8f8', h: '#302020', s: '#e8b088', b: '#f0a030', d: '#605040' },
  { k: '#303040', r: '#8858d0', w: '#f8f8f8', h: '#e0b040', s: '#f8d0b0', b: '#e85890', d: '#403858' },
  { k: '#303040', r: '#2898c0', w: '#f8f8f8', h: '#a03820', s: '#c08860', b: '#f8f8f8', d: '#386058' },
];
function pixCanvas(rows, cols) {
  const c = document.createElement('canvas'); c.width = 16; c.height = rows.length;
  const x = c.getContext('2d');
  rows.forEach((r, y) => [...r].forEach((ch, X) => { if (ch !== '.' && cols[ch]) { x.fillStyle = cols[ch]; x.fillRect(X, y, 1, 1); } }));
  return c;
}
const lookCache = {};
// 9 frames in the same order as the "Walking person" drawing template
function defaultFrames(n = 0) {
  if (lookCache[n]) return lookCache[n];
  const L = LOOKS[n % LOOKS.length], P = PERSON;
  const f = (top, legs) => pixCanvas([...top, ...legs], L);
  return lookCache[n] = [f(P.front, P.legs), f(P.back, P.legs), f(P.side, P.sideLegs),
    f(P.front, P.legsA), f(P.front, P.legsB), f(P.back, P.legsA), f(P.back, P.legsB), f(P.side, P.sideLegsA), f(P.side, P.sideLegs)];
}
const artFrameCache = {};
function spriteFrames(artId, look) {
  const a = artId && DB.art.find(x => x.id === artId);
  if (!a) return defaultFrames(look || 0);
  const k = a.id + a.updated;
  if (!artFrameCache[k]) artFrameCache[k] = a.frames.map((_, i) => thumb(a, i));
  const fr = artFrameCache[k];
  return Array.from({ length: 9 }, (_, i) => fr[i] || fr[[0, 1, 2, 0, 0, 1, 1, 2, 2][i]] || fr[0]);
}
const SIGN_IMG = makeTile(P => { P('#4a2c10', 7, 9, 2, 6); P('#4a2c10', 1, 2, 14, 8); P('#c88848', 2, 3, 12, 6); P('#a06830', 3, 5, 10, 1); P('#a06830', 3, 7, 8, 1); P('#2a6a28', 4, 15, 8, 1); });
const BALL_IMG = makeTile((P, disc) => {
  P('#3f7a32', 4, 13, 8, 1);
  disc(8, 8.5, 5.5, '#202028'); disc(8, 8.5, 4.5, '#f8f8f8');
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if ((x + .5 - 8) ** 2 + (y + .5 - 8.5) ** 2 <= 20.25 && y < 8) P('#e83838', x, y);
  P('#202028', 3, 8, 10, 1); disc(8, 8.5, 1.8, '#202028'); disc(8, 8.5, 1, '#f8f8f8'); P('#ff9090', 6, 5, 1, 1);
});
const THING_TYPES = [
  { type: 'person', em: '🧍', name: 'Person', hint: 'Someone who talks' },
  { type: 'sign', em: '🪧', name: 'Sign', hint: 'Shows a message' },
  { type: 'item', em: '🎁', name: 'Item', hint: 'Something to find' },
  { type: 'door', em: '🚪', name: 'Door', hint: 'Goes to another map' },
  { type: 'start', em: '⭐', name: 'Start', hint: 'Where you begin' },
];
const ITEMS = ['Potion', 'Super Potion', 'Poké Ball', 'Great Ball', 'Antidote', 'Repel', 'Rare Candy', 'Escape Rope', 'Revive', 'Ether', 'Fresh Water', 'Oran Berry', 'Map', 'Old Key', 'TM Cut'];

/* ================= map helpers ================= */
function renderMap(map, withThings) {
  const c = document.createElement('canvas'); c.width = map.w * 16; c.height = map.h * 16;
  const x = c.getContext('2d');
  map.tiles.forEach((id, i) => x.drawImage(tileImg(id), (i % map.w) * 16, ((i / map.w) | 0) * 16));
  if (withThings) drawThings(x, map, 16, 0, 0);
  return c;
}
function drawThings(ctx, map, s, ox, oy) {
  ctx.imageSmoothingEnabled = false;
  [...map.things].sort((a, b) => a.y - b.y).forEach(t => {
    const X = ox + t.x * s, Y = oy + t.y * s;
    if (t.type === 'person') { const f = spriteFrames(t.sprite, t.look)[{ down: 0, up: 1, left: 2, right: 2 }[t.dir || 'down']]; const hh = f.height * s / 16;
      if (t.dir === 'right') { ctx.save(); ctx.translate(X + s, 0); ctx.scale(-1, 1); ctx.drawImage(f, 0, Y + s - hh, s, hh); ctx.restore(); } else ctx.drawImage(f, X, Y + s - hh, s, hh); }
    else if (t.type === 'sign') ctx.drawImage(SIGN_IMG, X, Y, s, s);
    else if (t.type === 'item') ctx.drawImage(BALL_IMG, X, Y, s, s);
    else if (t.type === 'door') { ctx.font = `${s * .8}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🚪', X + s / 2, Y + s / 2); }
  });
  if (map.start) { const X = ox + map.start.x * s, Y = oy + map.start.y * s; ctx.font = `${s * .8}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('⭐', X + s / 2, Y + s / 2); }
}
function mapThumb(map) { const c = renderMap(map, true); c.style.cssText = 'width:92%;height:92%;object-fit:contain;image-rendering:pixelated'; return c; }

/* ================= My Maps ================= */
SCREENS.maps = () => {
  const el = h(`<div class="screen">${topBar('Maps')}<div class="body">
    <button class="btn main big2" id="realMaps">🌍 Edit your game's maps</button><div class="gap"></div>
    <button class="btn" id="newMap">＋ New phone map</button><div class="grid" id="g"></div></div></div>`);
  wireTop(el, 'maps');
  $('#realMaps', el).onclick = () => { buzz(); go('realList'); };
  $('#newMap', el).onclick = () => { buzz(); newMapSheet(); };
  const g = $('#g', el), list = [...DB.maps].sort((a, b) => b.updated - a.updated);
  if (!list.length) g.replaceWith(h(`<div class="empty"><span class="em">🗺️</span><b>No maps yet</b>Tap ＋ New map to build your first town or route.</div>`));
  list.forEach(m => {
    const c = h(`<button class="card"><div class="thumb"></div><b>${esc(m.name)}</b><small>${m.w} × ${m.h} squares</small></button>`);
    $('.thumb', c).appendChild(mapThumb(m));
    c.onclick = () => { buzz(); go('mapEdit', m.id); };
    g.appendChild(c);
  });
  return el;
};
function newMapSheet() {
  const SIZES = [['Small', 15, 10, 'One screen'], ['Medium', 25, 20, 'A town'], ['Large', 40, 30, 'A big route']];
  const GROUNDS = ['grass', 'sand', 'snow', 'path', 'cave', 'floor', 'water'];
  let size = 1, ground = 'grass';
  sheet(`<h2>New map</h2>
    <div class="field"><label>Name</label><input id="mName" maxlength="24" value="Map ${DB.maps.length + 1}"></div>
    <div class="field"><label>Size</label><div class="seg" id="mSize">${SIZES.map((s, i) => `<button data-i="${i}" class="${i === size ? 'on' : ''}">${s[0]}<br><small style="font-weight:400;opacity:.8">${s[3]}</small></button>`).join('')}</div></div>
    <div class="field"><label>Start with</label><div class="tilestrip" id="mGround" style="padding:0"></div></div>
    <button class="btn main" id="mGo">Create map</button>`, (s, close) => {
    $$('#mSize button', s).forEach(b => b.onclick = () => { buzz(); size = +b.dataset.i; $$('#mSize button', s).forEach(x => x.classList.toggle('on', x === b)); });
    GROUNDS.forEach(id => {
      const b = h(`<button class="${id === ground ? 'on' : ''}"></button>`);
      const c = tileImg(id); const cv = document.createElement('canvas'); cv.width = cv.height = 16; cv.getContext('2d').drawImage(c, 0, 0);
      b.append(cv, document.createTextNode(TILE[id].name));
      b.onclick = () => { buzz(); ground = id; $$('#mGround button', s).forEach(x => x.classList.toggle('on', x === b)); };
      $('#mGround', s).appendChild(b);
    });
    $('#mGo', s).onclick = () => {
      const [, w, hh] = SIZES[size];
      const m = { id: uid(), name: $('#mName', s).value.trim() || 'My map', w, h: hh, tiles: Array(w * hh).fill(ground),
        walls: (tileWalk(ground) ? '0' : '1').repeat(w * hh), things: [], start: { x: (w / 2) | 0, y: (hh / 2) | 0 }, wild: [], created: Date.now(), updated: Date.now() };
      DB.maps.push(m); save(); close(); go('mapEdit', m.id);
    };
  });
}

/* ================= Map editor ================= */
SCREENS.mapEdit = id => {
  const map = DB.maps.find(m => m.id === id);
  if (!map) return SCREENS.maps();
  const W = map.w, H = map.h;
  let tiles = map.tiles.slice(), walls = [...map.walls].map(Number), things = JSON.parse(JSON.stringify(map.things)), start = map.start ? { ...map.start } : null;
  let mode = 'paint', tool = 'brush', tile = map.lastTile && (TILE[map.lastTile] || DB.art.some(a => 'u:' + a.id === map.lastTile)) ? map.lastTile : (TILE[tiles[0]] ? 'path' : 'grass');
  let thingType = 'person', grid = true;
  const undos = [], redos = [];
  const el = h(`<div class="screen editor">
    <div class="top"><button class="iconbtn" id="backBtn" aria-label="Back">←</button><h1 id="mapName"></h1>
      <button class="iconbtn" id="playBtn" aria-label="Walk around" style="background:linear-gradient(135deg,#21b8a6,#3d8bff)">▶</button><button class="iconbtn" id="helpBtn" aria-label="Help">?</button></div>
    <div class="seg modes"><button data-m="paint" class="on">🖌️ Paint</button><button data-m="walls">🚧 Walls</button><button data-m="things">🧍 Things</button></div>
    <div class="stage"><canvas></canvas><div class="zoombtns"><button id="zin" aria-label="Zoom in">＋</button><button id="zout" aria-label="Zoom out">−</button><button id="zfit" aria-label="Fit">⤢</button></div></div>
    <div id="panel"></div></div>`);
  wireTop(el, 'mapEdit');
  const stage = $('.stage', el), cv = $('canvas', stage);
  const mapCv = document.createElement('canvas'); mapCv.width = W * 16; mapCv.height = H * 16;
  const mctx = mapCv.getContext('2d');
  let scale = 2, ox = 0, oy = 0, fitted = false;

  const snap = () => ({ tiles: tiles.slice(), walls: walls.slice(), things: JSON.stringify(things), start: start && { ...start } });
  const restore = s => { tiles = s.tiles.slice(); walls = s.walls.slice(); things = JSON.parse(s.things); start = s.start && { ...s.start }; renderAll(); };
  const commit = () => { map.tiles = tiles.slice(); map.walls = walls.join(''); map.things = things; map.start = start; map.lastTile = tile; map.updated = Date.now(); save(); };
  const pushUndo = s => { undos.push(s); if (undos.length > 50) undos.shift(); redos.length = 0; updUndo(); };
  const updUndo = () => { const u = $('#undoBtn', el), r = $('#redoBtn', el); if (u) u.disabled = !undos.length; if (r) r.disabled = !redos.length; };
  const doUndo = () => { if (!undos.length) return; redos.push(snap()); restore(undos.pop()); commit(); updUndo(); buzz(); };
  const doRedo = () => { if (!redos.length) return; undos.push(snap()); restore(redos.pop()); commit(); updUndo(); buzz(); };

  const renderCell = i => mctx.drawImage(tileImg(tiles[i]), (i % W) * 16, ((i / W) | 0) * 16);
  function renderAll() { for (let i = 0; i < tiles.length; i++) renderCell(i); draw(); }
  function fit() {
    const sw = stage.clientWidth, sh = stage.clientHeight; if (!sw || !sh) return;
    scale = Math.min((sw - 20) / (W * 16), (sh - 20) / (H * 16));
    scale = Math.max(scale, 1.5); // squares stay big enough to tap
    ox = (sw - W * 16 * scale) / 2; oy = (sh - H * 16 * scale) / 2;
    if (W * 16 * scale > sw) { ox = 10; oy = Math.max(10, oy); }
    fitted = true; draw();
  }
  function zoomAt(f, cx, cy) { const ns = clamp(scale * f, .5, 8); ox = cx - (cx - ox) * (ns / scale); oy = cy - (cy - oy) * (ns / scale); scale = ns; draw(); }
  function draw() {
    const dpr = window.devicePixelRatio || 1, sw = stage.clientWidth, sh = stage.clientHeight;
    if (cv.width !== Math.round(sw * dpr) || cv.height !== Math.round(sh * dpr)) { cv.width = Math.round(sw * dpr); cv.height = Math.round(sh * dpr); }
    const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, sw, sh);
    const s = 16 * scale, aw = W * s, ah = H * s;
    c.imageSmoothingEnabled = false; c.drawImage(mapCv, ox, oy, aw, ah);
    if (mode === 'walls') {
      c.fillStyle = 'rgba(255,50,80,.45)';
      walls.forEach((v, i) => { if (v) c.fillRect(ox + (i % W) * s, oy + ((i / W) | 0) * s, s, s); });
      c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = Math.max(1, s / 12);
      walls.forEach((v, i) => { if (!v || s < 14) return; const X = ox + (i % W) * s, Y = oy + ((i / W) | 0) * s, p = s * .3; c.beginPath(); c.moveTo(X + p, Y + p); c.lineTo(X + s - p, Y + s - p); c.moveTo(X + s - p, Y + p); c.lineTo(X + p, Y + s - p); c.stroke(); });
    }
    c.globalAlpha = mode === 'paint' ? .55 : 1; drawThings(c, { things, start }, s, ox, oy); c.globalAlpha = 1;
    if (grid && s >= 12) {
      c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 1; c.beginPath();
      for (let x = 1; x < W; x++) { const X = Math.round(ox + x * s) + .5; c.moveTo(X, oy); c.lineTo(X, oy + ah); }
      for (let y = 1; y < H; y++) { const Y = Math.round(oy + y * s) + .5; c.moveTo(ox, Y); c.lineTo(ox + aw, Y); }
      c.stroke();
    }
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.strokeRect(Math.round(ox) - .5, Math.round(oy) - .5, Math.round(aw) + 1, Math.round(ah) + 1);
  }

  /* editing actions */
  let changed = false;
  function paintCell(x, y) {
    if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x;
    if (tiles[i] === tile) return;
    tiles[i] = tile; walls[i] = tileWalk(tile) ? 0 : 1; changed = true; renderCell(i);
  }
  function lineCells(x0, y0, x1, y1, fn) {
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let err = dx + dy;
    for (;;) { fn(x0, y0); if (x0 === x1 && y0 === y1) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; } }
  }
  function fillCells(x, y) {
    const t = tiles[y * W + x]; if (t === tile) return;
    const st = [[x, y]];
    while (st.length) { const [px, py] = st.pop(); if (px < 0 || py < 0 || px >= W || py >= H) continue; const i = py * W + px; if (tiles[i] !== t) continue; tiles[i] = tile; walls[i] = tileWalk(tile) ? 0 : 1; changed = true; renderCell(i); st.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]); }
  }
  function tapThing(x, y) {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const ex = things.find(t => t.x === x && t.y === y);
    if (ex) return editThing(ex);
    const before = snap();
    if (thingType === 'start') { start = { x, y }; pushUndo(before); commit(); draw(); return toast('⭐ This is where you start walking'); }
    const t = { id: uid(), type: thingType, x, y };
    if (thingType === 'person') { t.dir = 'down'; t.text = ''; t.look = things.filter(q => q.type === 'person').length % LOOKS.length; t.walks = false; }
    if (thingType === 'sign') t.text = '';
    if (thingType === 'item') t.item = 'Potion';
    if (thingType === 'door') t.toMap = null;
    things.push(t); pushUndo(before); commit(); draw();
    editThing(t, true);
  }

  /* pointer */
  const ptrs = new Map(); let act = null, pinch = null, lockout = false;
  const pos = e => { const r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const cellAt = p => [Math.floor((p.x - ox) / (16 * scale)), Math.floor((p.y - oy) / (16 * scale))];
  stage.addEventListener('pointerdown', e => {
    if (e.target.closest('.zoombtns')) return;
    stage.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, pos(e));
    if (ptrs.size === 2) {
      if (act && act.changed) restore(act.before); act = null;
      const [a, b] = [...ptrs.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, s: scale, ox, oy }; lockout = true; return;
    }
    if (ptrs.size > 2 || lockout) return;
    const p = pos(e), [x, y] = cellAt(p); changed = false;
    act = { before: snap(), lx: x, ly: y, sx: p.x, sy: p.y, moved: false };
    if (mode === 'paint') {
      if (tool === 'pick') { if (x >= 0 && y >= 0 && x < W && y < H) { tile = tiles[y * W + x]; tool = 'brush'; renderPanel(); toast(`Picked: ${tileName(tile)}`); } act = null; return; }
      if (tool === 'fill') { if (x >= 0 && y >= 0 && x < W && y < H) fillCells(x, y); }
      else paintCell(x, y);
      act.changed = changed; draw();
    } else if (mode === 'walls') {
      if (x >= 0 && y >= 0 && x < W && y < H) { act.val = walls[y * W + x] ? 0 : 1; walls[y * W + x] = act.val; act.changed = true; draw(); }
    }
  });
  stage.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, pos(e));
    if (pinch && ptrs.size >= 2) {
      const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, ns = clamp(pinch.s * d / pinch.d, .5, 8);
      ox = mx - (pinch.mx - pinch.ox) * (ns / pinch.s); oy = my - (pinch.my - pinch.oy) * (ns / pinch.s); scale = ns; draw(); return;
    }
    if (!act) return;
    const p = pos(e), [x, y] = cellAt(p);
    if (Math.hypot(p.x - act.sx, p.y - act.sy) > 10) act.moved = true;
    if (x === act.lx && y === act.ly) return;
    if (mode === 'paint' && tool === 'brush') { changed = false; lineCells(act.lx, act.ly, x, y, paintCell); act.changed = act.changed || changed; draw(); }
    if (mode === 'walls' && act.val !== undefined) { lineCells(act.lx, act.ly, x, y, (cx, cy) => { if (cx >= 0 && cy >= 0 && cx < W && cy < H) walls[cy * W + cx] = act.val; }); draw(); }
    act.lx = x; act.ly = y;
  });
  const up = e => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null;
    if (act && ptrs.size === 0) {
      if (mode === 'things' && !act.moved && !lockout) { const [x, y] = cellAt(pos(e)); tapThing(x, y); }
      else if (act.changed) { pushUndo(act.before); commit(); }
      act = null;
    }
    if (ptrs.size === 0) lockout = false;
  };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  stage.addEventListener('wheel', e => { e.preventDefault(); const p = pos(e); zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, p.x, p.y); }, { passive: false });
  $('#zin', el).onclick = () => zoomAt(1.3, stage.clientWidth / 2, stage.clientHeight / 2);
  $('#zout', el).onclick = () => zoomAt(1 / 1.3, stage.clientWidth / 2, stage.clientHeight / 2);
  $('#zfit', el).onclick = fit;

  /* bottom panel per mode */
  $$('.modes button', el).forEach(b => b.onclick = () => { buzz(); mode = b.dataset.m; $$('.modes button', el).forEach(x => x.classList.toggle('on', x === b)); renderPanel(); draw(); });
  const toolBtn = (id, em, label, on) => `<button class="tool ${on ? 'on' : ''}" id="${id}"><span class="em">${em}</span>${label}</button>`;
  function renderPanel() {
    const p = $('#panel', el); p.innerHTML = '';
    if (mode === 'paint') {
      const strip = h('<div class="tilestrip"></div>');
      const add = (id, label) => {
        const b = h(`<button class="${id === tile ? 'on' : ''}"></button>`);
        const c = document.createElement('canvas'); c.width = c.height = 16; c.getContext('2d').drawImage(tileImg(id), 0, 0);
        b.append(c, document.createTextNode(label)); b.onclick = () => { buzz(); tile = id; if (tool === 'pick') tool = 'brush'; renderPanel(); };
        strip.appendChild(b);
      };
      TILES.forEach(t => add(t.id, t.name));
      DB.art.filter(a => a.kind === 'tile').forEach(a => add('u:' + a.id, a.name));
      const nt = h('<button class="add">＋<br><span style="font-size:12px;color:var(--dim)">Draw a tile</span></button>');
      nt.onclick = () => { const a = newArt(TEMPLATES.find(t => t.kind === 'tile')); tile = 'u:' + a.id; commit(); go('editor', a.id); };
      strip.appendChild(nt);
      p.appendChild(strip);
      p.appendChild(h(`<div class="tools">${toolBtn('tBrush', '🖌️', 'Brush', tool === 'brush')}${toolBtn('tFill', '🪣', 'Fill', tool === 'fill')}${toolBtn('tPick', '🎯', 'Pick', tool === 'pick')}${toolBtn('undoBtn', '↩️', 'Undo')}${toolBtn('redoBtn', '↪️', 'Redo')}${toolBtn('moreBtn', '⋯', 'More')}</div>`));
      $('#tBrush', p).onclick = () => { tool = 'brush'; renderPanel(); };
      $('#tFill', p).onclick = () => { tool = 'fill'; renderPanel(); };
      $('#tPick', p).onclick = () => { tool = 'pick'; renderPanel(); toast('Tap a square to copy its tile'); };
      requestAnimationFrame(() => { const on = $('.tilestrip .on', p); on && on.scrollIntoView({ inline: 'center', block: 'nearest' }); });
    } else if (mode === 'walls') {
      p.appendChild(h(`<p class="modehint">Red squares can't be walked on. <b>Tap or drag</b> to block or open them.</p>`));
      p.appendChild(h(`<div class="tools" style="grid-template-columns:repeat(3,1fr)">${toolBtn('undoBtn', '↩️', 'Undo')}${toolBtn('redoBtn', '↪️', 'Redo')}${toolBtn('moreBtn', '⋯', 'More')}</div>`));
    } else {
      const strip = h('<div class="tilestrip things"></div>');
      THING_TYPES.forEach(t => {
        const b = h(`<button class="${t.type === thingType ? 'on' : ''}"><span class="em">${t.em}</span>${t.name}</button>`);
        b.onclick = () => { buzz(); thingType = t.type; renderPanel(); toast(`${t.em} ${t.hint}: tap the map to place it`); };
        strip.appendChild(b);
      });
      p.appendChild(strip);
      p.appendChild(h(`<p class="modehint">Pick one, then <b>tap the map</b>. Tap something already on the map to change it.</p>`));
      p.appendChild(h(`<div class="tools" style="grid-template-columns:repeat(3,1fr)">${toolBtn('undoBtn', '↩️', 'Undo')}${toolBtn('redoBtn', '↪️', 'Redo')}${toolBtn('moreBtn', '⋯', 'More')}</div>`));
    }
    $('#undoBtn', p).onclick = doUndo; $('#redoBtn', p).onclick = doRedo; $('#moreBtn', p).onclick = more;
    updUndo();
  }

  /* thing editor */
  function editThing(t, isNew) {
    const before = snap(); let dirty = false;
    const done = () => { if (dirty && !isNew) pushUndo(before); commit(); draw(); };
    const T = THING_TYPES.find(x => x.type === t.type);
    let body = '';
    if (t.type === 'person') body = `
      <div class="field"><label>What they say</label><textarea id="tText" rows="3" maxlength="200" placeholder="e.g. I love Pokémon!">${esc(t.text)}</textarea></div>
      <div class="field"><label>Looks like</label><div class="tilestrip" id="tLook" style="padding:0"></div></div>
      <div class="field"><label>Facing</label><div class="seg" id="tDir">${[['down', '⬇️'], ['up', '⬆️'], ['left', '⬅️'], ['right', '➡️']].map(([d, e]) => `<button data-d="${d}" class="${(t.dir || 'down') === d ? 'on' : ''}">${e}</button>`).join('')}</div></div>
      <button class="toggle ${t.walks ? 'on' : ''}" id="tWalk">Walks around <i></i></button>`;
    if (t.type === 'sign') body = `<div class="field"><label>What the sign says</label><textarea id="tText" rows="3" maxlength="200" placeholder="e.g. DAWNMERE TOWN">${esc(t.text)}</textarea></div>`;
    if (t.type === 'item') body = `<div class="field"><label>Which item?</label><input id="tItem" list="itemList" maxlength="16" value="${esc(t.item)}"><datalist id="itemList">${ITEMS.map(i => `<option value="${esc(i)}">`).join('')}</datalist></div>`;
    if (t.type === 'door') body = `<div class="field"><label>Where does it go?</label><div id="tMaps"></div></div><p class="hint">When you walk onto this square, you go to that map.</p>`;
    sheet(`<h2>${T.em} ${T.name}</h2>${body}<div class="gap"></div><div class="row"><button class="btn danger" id="tDel">Remove</button><button class="btn main" id="tDone">Done</button></div>`, (s, close) => {
      const mark = () => { dirty = true; };
      const tx = $('#tText', s); if (tx) tx.oninput = () => { t.text = tx.value; mark(); };
      const ti = $('#tItem', s); if (ti) ti.oninput = () => { t.item = ti.value; mark(); };
      if (t.type === 'person') {
        const strip = $('#tLook', s);
        const opt = (frames, label, on, pick) => {
          const b = h(`<button class="${on ? 'on' : ''}"></button>`);
          const c = document.createElement('canvas'); c.width = 16; c.height = frames[0].height; c.getContext('2d').drawImage(frames[0], 0, 0);
          b.append(c, document.createTextNode(label)); b.onclick = () => { buzz(); pick(); mark(); $$('button', strip).forEach(x => x.classList.toggle('on', x === b)); draw(); };
          strip.appendChild(b);
        };
        LOOKS.forEach((_, i) => opt(defaultFrames(i), 'Kid ' + (i + 1), !t.sprite && (t.look || 0) === i, () => { t.sprite = null; t.look = i; }));
        DB.art.filter(a => a.kind === 'walker').forEach(a => opt(spriteFrames(a.id), a.name, t.sprite === a.id, () => { t.sprite = a.id; }));
        const nb = h('<button class="add">＋<br><span style="font-size:12px;color:var(--dim)">Draw one</span></button>');
        nb.onclick = () => { const a = newArt(TEMPLATES.find(x => x.kind === 'walker')); t.sprite = a.id; commit(); close(); go('editor', a.id); };
        strip.appendChild(nb);
        $$('#tDir button', s).forEach(b => b.onclick = () => { t.dir = b.dataset.d; mark(); $$('#tDir button', s).forEach(x => x.classList.toggle('on', x === b)); draw(); });
        $('#tWalk', s).onclick = e => { t.walks = !t.walks; mark(); e.currentTarget.classList.toggle('on', t.walks); };
      }
      if (t.type === 'door') {
        const box = $('#tMaps', s), others = DB.maps.filter(m => m.id !== map.id);
        if (!others.length) box.appendChild(h('<p class="hint">Make another map first (like the inside of a house), then come back and connect this door.</p>'));
        others.forEach(m => {
          const b = h(`<button class="toggle ${t.toMap === m.id ? 'on' : ''}">${esc(m.name)} <i></i></button>`);
          b.onclick = () => { t.toMap = t.toMap === m.id ? null : m.id; mark(); $$('.toggle', box).forEach(x => x.classList.toggle('on', x === b && t.toMap === m.id)); };
          box.appendChild(b);
        });
      }
      $('#tDel', s).onclick = () => { if (!isNew) pushUndo(before); things = things.filter(x => x !== t); dirty = false; isNew = true; close(); commit(); draw(); };
      $('#tDone', s).onclick = () => { close(); };
      // closing the sheet any way saves
      const obs = new MutationObserver(() => { if (!document.contains(s)) { obs.disconnect(); done(); } });
      obs.observe(document.body, { childList: true });
    });
  }

  /* More menu */
  function more() {
    buzz();
    const item = (id, em, label, on) => `<button data-m="${id}" class="${on ? 'on' : ''}"><span class="em">${em}</span>${label}</button>`;
    sheet(`<h2>This map</h2><div class="sheetgrid">
      ${item('wild', '🌿', 'Wild Pokémon')}${item('grid', '▦', 'Grid ' + (grid ? 'on' : 'off'), grid)}${item('rename', '🏷️', 'Rename')}
      ${item('png', '💾', 'Save picture')}${item('copy', '📄', 'Make a copy')}${item('delete', '❌', 'Delete')}</div>`,
    (s, close) => $$('[data-m]', s).forEach(b => b.onclick = async () => {
      buzz(); close(); const m = b.dataset.m;
      if (m === 'grid') { grid = !grid; draw(); }
      if (m === 'rename') { const n = await askText('Name this map', map.name, 24); if (n) { map.name = n; commit(); $('#mapName', el).textContent = n; } }
      if (m === 'wild') wildSheet(map);
      if (m === 'png') { commit(); renderMap(map, false).toBlob(bl => shareFile(new File([bl], slug(map.name) + '.png', { type: 'image/png' }))); }
      if (m === 'copy') { commit(); const c = JSON.parse(JSON.stringify(map)); c.id = uid(); c.name = map.name + ' copy'; c.created = c.updated = Date.now(); DB.maps.push(c); save(); toast('Copy saved to My Maps 📄'); }
      if (m === 'delete') {
        if (!(await ask(`Delete “${map.name}” for good?`, 'Delete', true))) return;
        DB.maps = DB.maps.filter(x => x.id !== map.id); DB.maps.forEach(o => o.things.forEach(t => { if (t.toMap === map.id) t.toMap = null; }));
        save(true); cur.cleanup = null; back();
      }
    }));
  }

  const onKey = e => { if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); e.shiftKey ? doRedo() : doUndo(); } };
  document.addEventListener('keydown', onKey);
  $('#playBtn', el).onclick = () => { buzz(); commit(); go('play', map.id); };
  $('#mapName', el).textContent = map.name;
  $('#mapName', el).onclick = async () => { const n = await askText('Name this map', map.name, 24); if (n) { map.name = n; commit(); $('#mapName', el).textContent = n; } };
  const ro = new ResizeObserver(() => { if (!fitted) fit(); else draw(); });
  cur.mounted = () => { renderPanel(); renderAll(); ro.observe(stage); };
  cur.cleanup = () => { ro.disconnect(); document.removeEventListener('keydown', onKey); commit(); save(true); };
  return el;
};

function wildSheet(map) {
  map.wild = map.wild || [];
  sheet(`<h2>🌿 Wild Pokémon</h2><p class="hint" style="margin:-6px 0 14px">These can jump out when you walk in tall grass.</p><div id="wl"></div><div class="gap"></div><button class="btn main" id="wDone">Done</button>`, (s, close) => {
    const box = $('#wl', s);
    if (!DB.mons.length) box.appendChild(h('<p class="hint">You haven\'t made any Pokémon yet. Make some in 🐾 Pokémon first!</p>'));
    DB.mons.forEach(m => {
      const b = h(`<button class="toggle ${map.wild.includes(m.id) ? 'on' : ''}"><span style="display:flex;align-items:center;gap:12px"><span class="thumb" style="width:52px;flex:none"></span>${esc(m.name || 'No name')}</span><i></i></button>`);
      const a = DB.art.find(x => x.id === m.front); a ? $('.thumb', b).appendChild(thumb(a)) : $('.thumb', b).appendChild(h('<span style="font-size:28px">🥚</span>'));
      b.onclick = () => { buzz(); const i = map.wild.indexOf(m.id); i >= 0 ? map.wild.splice(i, 1) : map.wild.push(m.id); b.classList.toggle('on', i < 0); map.updated = Date.now(); save(); };
      box.appendChild(b);
    });
    $('#wDone', s).onclick = close;
  });
}

/* ================= Walk mode ================= */
SCREENS.play = startId => {
  let map, mapCv, walls, people, taken = new Set();
  const el = h(`<div class="screen play">
    <div class="top"><button class="iconbtn" id="backBtn" aria-label="Back">←</button><h1 id="pName"></h1>
      <button class="iconbtn" id="lookBtn" aria-label="Change your look">🧍</button><button class="iconbtn" id="helpBtn" aria-label="Help">?</button></div>
    <div class="gbawrap"><canvas width="240" height="160"></canvas><div class="say" hidden></div><div class="enc" hidden></div><div class="fade"></div></div>
    <div class="pad">
      <div class="dpad"><button data-d="up" class="u" aria-label="Up">▲</button><button data-d="left" class="l" aria-label="Left">◀</button><button data-d="right" class="r" aria-label="Right">▶</button><button data-d="down" class="d" aria-label="Down">▼</button></div>
      <div class="ab"><button id="bBtn">B<small>Hold to run</small></button><button id="aBtn">A<small>Talk</small></button></div>
    </div></div>`);
  wireTop(el, 'play');
  const cv = $('canvas', el), ctx = cv.getContext('2d'), sayEl = $('.say', el), encEl = $('.enc', el), fadeEl = $('.fade', el);
  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const me = { x: 0, y: 0, dir: 'down', moving: false, prog: 0, fx: 0, fy: 0, step: 0, turn: 0 };
  let held = null, running = false, dialog = null, busy = false, raf, last = performance.now();

  function load(m, arriveFrom) {
    map = m; mapCv = renderMap(m, false); walls = [...m.walls].map(Number); taken = new Set();
    people = m.things.filter(t => t.type === 'person').map(t => ({ ...t, ox: t.x, oy: t.y, moving: false, prog: 0, fx: t.x, fy: t.y, step: 0, wait: 1500 + Math.random() * 2500 }));
    $('#pName', el).textContent = m.name;
    let spot = null;
    if (arriveFrom) { const d = m.things.find(t => t.type === 'door' && t.toMap === arriveFrom); if (d) spot = { x: d.x, y: d.y, out: true }; }
    if (!spot && m.start) spot = { ...m.start };
    if (!spot) spot = { x: (m.w / 2) | 0, y: (m.h / 2) | 0 };
    me.x = me.fx = spot.x; me.y = me.fy = spot.y; me.moving = false;
    if (spot.out) { for (const [dx, dy, dir] of [[0, 1, 'down'], [0, -1, 'up'], [1, 0, 'right'], [-1, 0, 'left']]) if (free(spot.x + dx, spot.y + dy)) { me.x = me.fx = spot.x + dx; me.y = me.fy = spot.y + dy; me.dir = dir; break; } }
  }
  const thingAt = (x, y) => map.things.find(t => t.x === x && t.y === y && t.type !== 'person' && !(t.type === 'item' && taken.has(t.id)));
  const personAt = (x, y) => people.find(p => (p.x === x && p.y === y) || (p.moving && Math.round(p.fx) === x && Math.round(p.fy) === y));
  function free(x, y, who) {
    if (x < 0 || y < 0 || x >= map.w || y >= map.h || walls[y * map.w + x]) return false;
    const t = thingAt(x, y); if (t && t.type !== 'door') return false;
    const p = personAt(x, y); if (p && p !== who) return false;
    if (who && me.x === x && me.y === y) return false;
    return true;
  }
  function say(text, then) {
    const pages = []; let cur = '';
    String(text || '...').split(/\s+/).forEach(w => { if ((cur + ' ' + w).trim().length > 60) { pages.push(cur.trim()); cur = w; } else cur += ' ' + w; });
    if (cur.trim()) pages.push(cur.trim());
    dialog = { pages, i: 0, then }; showPage();
  }
  function showPage() { sayEl.hidden = false; sayEl.innerHTML = esc(dialog.pages[dialog.i]) + '<span class="more">▼</span>'; }
  function pressA() {
    buzz();
    if (encEl.hidden === false) return;
    if (dialog) { if (++dialog.i < dialog.pages.length) showPage(); else { const t = dialog.then; dialog = null; sayEl.hidden = true; t && t(); } return; }
    if (me.moving || busy) return;
    const [dx, dy] = DIRS[me.dir], fx = me.x + dx, fy = me.y + dy;
    const p = personAt(fx, fy);
    if (p) { p.dir = { up: 'down', down: 'up', left: 'right', right: 'left' }[me.dir]; return say(p.text || '...'); }
    const t = thingAt(fx, fy);
    if (t && t.type === 'sign') return say(t.text || '(The sign is blank.)');
    if (t && t.type === 'item') { taken.add(t.id); confetti(); return say(`You found a ${(t.item || 'mystery item').toUpperCase()}!`); }
  }
  function onStep() {
    const t = thingAt(me.x, me.y);
    if (t && t.type === 'door') {
      const dest = DB.maps.find(m => m.id === t.toMap);
      if (!dest) return toast('This door doesn\'t lead anywhere yet. Connect it in Things 🚪');
      return warp(dest);
    }
    const tid = map.tiles[me.y * map.w + me.x];
    if (TILE[tid] && TILE[tid].wild && map.wild && map.wild.length && Math.random() < .13) encounter();
  }
  function warp(dest) {
    busy = true; fadeEl.classList.add('on');
    setTimeout(() => { const from = map.id; load(dest, from); fadeEl.classList.remove('on'); setTimeout(() => busy = false, 250); }, 320);
  }
  function encounter() {
    const ids = map.wild.filter(id => DB.mons.some(m => m.id === id)); if (!ids.length) return;
    const mon = DB.mons.find(m => m.id === ids[(Math.random() * ids.length) | 0]);
    busy = true; held = null; buzz(); fadeEl.classList.add('flash');
    setTimeout(() => {
      fadeEl.classList.remove('flash');
      encEl.hidden = false;
      encEl.innerHTML = `<div class="foe"><div class="ground"></div></div><div class="enctext">A wild ${esc((mon.name || '???').toUpperCase())} appeared!</div>
        <div class="encbtns"><button class="btn" id="eRun">🏃 Run</button><button class="btn main" id="eCatch">⚪ Throw ball</button></div>`;
      const a = DB.art.find(x => x.id === mon.front);
      $('.foe', encEl).appendChild(a ? thumb(a) : h('<span style="font-size:60px">🥚</span>'));
      const end = msg => { encEl.hidden = true; busy = false; if (msg) say(msg); };
      $('#eRun', encEl).onclick = () => { buzz(); end('Got away safely!'); };
      $('#eCatch', encEl).onclick = () => {
        buzz(); const ok = Math.random() < .55;
        $('.enctext', encEl).textContent = '...'; $('.encbtns', encEl).style.visibility = 'hidden'; $('.foe canvas, .foe span', encEl).classList.add('wobble');
        setTimeout(() => { if (ok) { confetti(); end(`Gotcha! ${(mon.name || '???').toUpperCase()} was caught!`); } else end(`Oh no! ${(mon.name || '???').toUpperCase()} broke free and ran away!`); }, 1300);
      };
    }, 700);
  }

  function update(dt) {
    // player
    if (!dialog && !busy && encEl.hidden) {
      if (!me.moving && held) {
        if (me.dir !== held) { me.dir = held; me.turn = 90; }
        else if (me.turn > 0) me.turn -= dt;
        else {
          const [dx, dy] = DIRS[held], nx = me.x + dx, ny = me.y + dy;
          if (free(nx, ny)) { me.moving = true; me.prog = 0; me.ox = me.x; me.oy = me.y; me.x = nx; me.y = ny; me.step ^= 1; }
        }
      }
    }
    if (me.moving) {
      me.prog += dt / (running ? 120 : 220);
      if (me.prog >= 1) { me.moving = false; me.prog = 1; me.fx = me.x; me.fy = me.y; onStep(); }
      else { me.fx = me.ox + (me.x - me.ox) * me.prog; me.fy = me.oy + (me.y - me.oy) * me.prog; }
    }
    // people who walk around (stay within 2 squares of home)
    people.forEach(p => {
      if (p.moving) { p.prog += dt / 300; if (p.prog >= 1) { p.moving = false; p.fx = p.x; p.fy = p.y; } else { p.fx = p.px + (p.x - p.px) * p.prog; p.fy = p.py + (p.y - p.py) * p.prog; } return; }
      if (!p.walks || dialog) return;
      p.wait -= dt; if (p.wait > 0) return;
      p.wait = 1200 + Math.random() * 2600;
      const d = Object.keys(DIRS)[(Math.random() * 4) | 0], [dx, dy] = DIRS[d], nx = p.x + dx, ny = p.y + dy;
      p.dir = d;
      if (Math.abs(nx - p.ox) <= 2 && Math.abs(ny - p.oy) <= 2 && free(nx, ny, p)) { p.moving = true; p.prog = 0; p.px = p.x; p.py = p.y; p.x = nx; p.y = ny; p.step ^= 1; }
    });
  }
  const FRAME = { down: [0, 3, 4], up: [1, 5, 6], left: [2, 7, 8], right: [2, 7, 8] };
  function drawWalker(frames, who, X, Y) {
    const f = frames[FRAME[who.dir][who.moving && who.prog < .5 ? 1 + who.step : 0]];
    const hh = f.height, yy = Math.round(Y + 16 - hh - (who.moving && who.prog < .5 ? 1 : 0));
    if (who.dir === 'right') { ctx.save(); ctx.translate(Math.round(X) + 16, 0); ctx.scale(-1, 1); ctx.drawImage(f, 0, yy); ctx.restore(); }
    else ctx.drawImage(f, Math.round(X), yy);
  }
  function render() {
    const MW = map.w * 16, MH = map.h * 16;
    let cx = me.fx * 16 + 8 - 120, cy = me.fy * 16 + 8 - 80;
    cx = MW <= 240 ? (MW - 240) / 2 : clamp(cx, 0, MW - 240); cy = MH <= 160 ? (MH - 160) / 2 : clamp(cy, 0, MH - 160);
    cx = Math.round(cx); cy = Math.round(cy);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 240, 160);
    ctx.imageSmoothingEnabled = false;
    ctx.save(); ctx.translate(-cx, -cy);
    ctx.drawImage(mapCv, 0, 0);
    const drawList = [];
    map.things.forEach(t => {
      if (t.type === 'sign') drawList.push([t.y, () => ctx.drawImage(SIGN_IMG, t.x * 16, t.y * 16)]);
      if (t.type === 'item' && !taken.has(t.id)) drawList.push([t.y, () => ctx.drawImage(BALL_IMG, t.x * 16, t.y * 16)]);
    });
    people.forEach(p => drawList.push([p.fy, () => drawWalker(spriteFrames(p.sprite, p.look), p, p.fx * 16, p.fy * 16)]));
    drawList.push([me.fy, () => drawWalker(spriteFrames(DB.player), me, me.fx * 16, me.fy * 16)]);
    drawList.sort((a, b) => a[0] - b[0]).forEach(d => d[1]());
    ctx.restore();
  }
  function loop(t) { const dt = Math.min(50, t - last); last = t; update(dt); render(); raf = requestAnimationFrame(loop); }

  /* controls */
  const dpad = $('.dpad', el);
  const dirAt = e => { const b = document.elementFromPoint(e.clientX, e.clientY); return b && b.closest('.dpad button') ? b.closest('.dpad button').dataset.d : null; };
  const setHeld = d => { if (d !== held) { held = d; $$('.dpad button', el).forEach(b => b.classList.toggle('on', b.dataset.d === d)); if (d) buzz(); } };
  dpad.addEventListener('pointerdown', e => { e.preventDefault(); dpad.setPointerCapture(e.pointerId); setHeld(dirAt(e)); if (dialog && held) pressA(); });
  dpad.addEventListener('pointermove', e => { if (dpad.hasPointerCapture(e.pointerId)) setHeld(dirAt(e)); });
  const release = () => setHeld(null);
  dpad.addEventListener('pointerup', release); dpad.addEventListener('pointercancel', release);
  $('#aBtn', el).addEventListener('pointerdown', e => { e.preventDefault(); pressA(); });
  const bb = $('#bBtn', el);
  bb.addEventListener('pointerdown', e => { e.preventDefault(); running = true; bb.classList.add('on'); if (dialog) pressA(); });
  const stopRun = () => { running = false; bb.classList.remove('on'); };
  bb.addEventListener('pointerup', stopRun); bb.addEventListener('pointercancel', stopRun); bb.addEventListener('pointerleave', stopRun);
  $('.gbawrap', el).addEventListener('click', () => { if (dialog) pressA(); });
  const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
  const kd = e => { if (KEYS[e.key]) { e.preventDefault(); setHeld(KEYS[e.key]); } else if (e.key === 'z' || e.key === 'Enter' || e.key === ' ') pressA(); else if (e.key === 'x') running = true; };
  const ku = e => { if (KEYS[e.key] === held) setHeld(null); if (e.key === 'x') running = false; };
  document.addEventListener('keydown', kd); document.addEventListener('keyup', ku);

  $('#lookBtn', el).onclick = () => {
    const walkers = DB.art.filter(a => a.kind === 'walker');
    sheet(`<h2>🧍 Your look</h2><p class="hint" style="margin:-6px 0 14px">Draw a <b>Walking person</b> in 🎨 Draw to use your own character.</p><div class="tilestrip" id="lk" style="padding:0"></div>`, (s, close) => {
      const add = (frames, label, id) => {
        const b = h(`<button class="${(DB.player || null) === id ? 'on' : ''}"></button>`);
        const c = document.createElement('canvas'); c.width = 16; c.height = frames[0].height; c.getContext('2d').drawImage(frames[0], 0, 0);
        b.append(c, document.createTextNode(label)); b.onclick = () => { buzz(); DB.player = id; save(); close(); };
        $('#lk', s).appendChild(b);
      };
      add(defaultFrames(0), 'Default', null);
      walkers.forEach(a => add(spriteFrames(a.id), a.name, a.id));
    });
  };

  load(DB.maps.find(m => m.id === startId) || DB.maps[0]);
  cur.mounted = () => { raf = requestAnimationFrame(loop); };
  cur.cleanup = () => { cancelAnimationFrame(raf); document.removeEventListener('keydown', kd); document.removeEventListener('keyup', ku); };
  return el;
};

/* ================= pack export for maps ================= */
function packMaps(enc, artFile) {
  const files = [], blobs = [];
  DB.maps.forEach(m => {
    const n = slug(m.name);
    const tname = id => TILE[id] ? id : (id.startsWith('u:') && artFile[id.slice(2)] ? `art/${artFile[id.slice(2)]}.png` : 'grass');
    const grid = [], blocked = [];
    for (let y = 0; y < m.h; y++) { grid.push(m.tiles.slice(y * m.w, y * m.w + m.w).map(tname)); blocked.push([...m.walls.slice(y * m.w, y * m.w + m.w)].map(Number)); }
    const out = { name: m.name, width: m.w, height: m.h, start: m.start, tiles: grid, blocked,
      things: m.things.map(t => ({ ...t, sprite: t.sprite && artFile[t.sprite] ? `art/${artFile[t.sprite]}.png` : null, toMap: t.toMap ? (DB.maps.find(x => x.id === t.toMap) || {}).name || null : undefined })),
      wildPokemon: (m.wild || []).map(id => (DB.mons.find(x => x.id === id) || {}).name).filter(Boolean) };
    files.push([`maps/${n}.json`, enc.encode(JSON.stringify(out, null, 1))]);
    blobs.push([`maps/${n}.png`, new Promise(r => renderMap(m, false).toBlob(r))]);
  });
  return { files, blobs };
}

