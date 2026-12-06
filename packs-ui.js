// Asterra Pocket: asset packs. Ready-made things (built in), plus packs friends share as a file or a code you paste.
'use strict';
const PACK_TAG = 'ASTERRA-PACK:';

function packArtToMine(p) {   // pack item -> one of my drawings
  const a = { id: uid(), name: p.name, kind: p.kind || (p.w === 16 && p.h === 32 && (p.frames || []).length === 9 ? 'walker' : 'object'),
    w: p.w, h: p.h, pal: [...p.pal], frames: p.frames ? [...p.frames] : [p.pix], frameNames: p.frameNames || ['Main'], created: Date.now(), updated: Date.now(), fromPack: true };
  DB.art.push(a); return a;
}
const packThumb = p => paint(document.createElement('canvas'), decode(p.frames ? p.frames[0] : p.pix), p.w, p.h, p.pal);

SCREENS.packs = () => {
  const el = h(`<div class="screen">${topBar('Asset packs')}<div class="body">
    <p class="hint" style="margin:0 0 12px">Ready-made things for your maps. Tap a pack to look inside.</p>
    <div id="pl"></div><div class="gap"></div>
    <button class="btn" id="paste">📋 Paste a pack from a friend</button><div class="gap"></div>
    <button class="btn" id="make">📤 Share my things as a pack</button></div></div>`);
  wireTop(el, 'packs');
  const pl = $('#pl', el);
  const all = [...PACKS, ...(DB.packs || [])];
  all.forEach(p => {
    const b = h(`<button class="packcard"><div class="prow"></div><div><b>${esc(p.title)}</b><small>${esc(p.blurb || '')} · ${(p.art || []).length + (p.scripts || []).length} things</small></div></button>`);
    (p.art || []).slice(0, 4).forEach(a => $('.prow', b).appendChild(packThumb(a)));
    if (!(p.art || []).length) $('.prow', b).innerHTML = '<span class="em">🧩</span>';
    b.onclick = () => { buzz(); go('pack', p.id); };
    pl.appendChild(b);
  });
  $('#paste', el).onclick = () => sheet(`<h2>Paste a pack</h2><p class="hint" style="margin:-6px 0 12px">Paste the code a friend sent you, or open their pack file.</p>
      <textarea id="code" rows="5" placeholder="ASTERRA-PACK:…" style="width:100%;font-size:15px;border-radius:16px;padding:12px;background:var(--card);color:var(--text);border:0"></textarea><div class="gap"></div>
      <button class="btn main" id="ok">Add this pack</button><div class="gap"></div><button class="btn" id="file">📁 Open a pack file</button><input type="file" id="fi" accept=".json,.txt,application/json" hidden>`, (s, close) => {
    const take = async txt => { try { const p = await readPack(txt); addPack(p); close(); confetti(); toast(`“${p.title}” added 📦`); replace('packs'); } catch (e) { toast('That code didn\'t work. Copy all of it and try again'); } };
    $('#ok', s).onclick = () => take($('#code', s).value);
    $('#file', s).onclick = () => $('#fi', s).click();
    $('#fi', s).onchange = async e => { const f = e.target.files[0]; if (f) take(await f.text()); };
  });
  $('#make', el).onclick = () => go('packMake');
  return el;
};

SCREENS.pack = id => {
  const p = [...PACKS, ...(DB.packs || [])].find(x => x.id === id);
  const el = h(`<div class="screen">${topBar(p ? p.title : 'Pack')}<div class="body">
    <p class="hint" style="margin:0 0 12px">Tap a thing to add it to your drawings. Then put it on a map with 🌳 Things.</p>
    <div class="grid" id="g"></div><div class="gap"></div><button class="btn main" id="all">＋ Add everything</button>
    ${DB.packs && DB.packs.some(x => x.id === id) ? '<div class="gap"></div><button class="btn" id="del">🗑️ Remove this pack</button>' : ''}</div></div>`);
  wireTop(el, 'pack');
  if (!p) return el;
  const g = $('#g', el), owned = n => DB.art.some(a => a.fromPack && a.name === n);
  (p.art || []).forEach(a => {
    const c = h(`<button class="card"><div class="thumb"></div><b>${esc(a.name)}</b><small>${owned(a.name) ? '✅ Added' : a.w + ' × ' + a.h}</small></button>`);
    $('.thumb', c).appendChild(packThumb(a));
    c.onclick = () => { buzz(); packArtToMine(a); save(); toast(`${a.name} added to your drawings ✨`); $('small', c).textContent = '✅ Added'; };
    g.appendChild(c);
  });
  (p.scripts || []).forEach(sc => {
    const c = h(`<button class="card"><div class="thumb"><span class="em" style="font-size:44px">🧩</span></div><b>${esc(sc.name)}</b><small>Blocks · ${sc.blocks.length}</small></button>`);
    c.onclick = () => { buzz(); addTemplate(sc); toast(`“${sc.name}” saved. Use it when you add a person or sign 🧩`); };
    g.appendChild(c);
  });
  $('#all', el).onclick = () => { (p.art || []).forEach(packArtToMine); (p.scripts || []).forEach(addTemplate); save(); confetti(); toast('Everything added 🎉'); replace('pack', id); };
  const d = $('#del', el); if (d) d.onclick = async () => { if (await ask('Remove this pack? Things you already added stay.', 'Remove', true)) { DB.packs = DB.packs.filter(x => x.id !== id); save(); back(); } };
  return el;
};

function addTemplate(sc) { DB.templates = DB.templates || []; if (!DB.templates.some(t => t.name === sc.name)) DB.templates.push(JSON.parse(JSON.stringify(sc))); }
function addPack(p) { DB.packs = DB.packs || []; p.id = 'u_' + uid(); DB.packs.push(p); save(); }

async function readPack(txt) {
  txt = txt.trim();
  let json;
  if (txt.startsWith('{')) json = txt;
  else {
    const b64 = txt.replace(PACK_TAG, '').replace(/\s+/g, '');
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    json = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  }
  const p = JSON.parse(json);
  if (!p || (!Array.isArray(p.art) && !Array.isArray(p.scripts))) throw new Error('not a pack');
  p.art = (p.art || []).filter(a => a.w && a.h && a.pal && (a.pix || a.frames) && a.w <= 64 && a.h <= 64);
  p.scripts = (p.scripts || []).filter(s => s.name && Array.isArray(s.blocks));
  p.title = String(p.title || 'Friend\'s pack').slice(0, 40); p.blurb = String(p.blurb || 'Shared with you').slice(0, 60);
  return p;
}
async function packCode(p) {
  const gz = await new Response(new Blob([JSON.stringify(p)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
  let s = ''; new Uint8Array(gz).forEach(b => s += String.fromCharCode(b));
  return PACK_TAG + btoa(s);
}

SCREENS.packMake = () => {
  const el = h(`<div class="screen">${topBar('Share a pack')}<div class="body">
    <p class="hint" style="margin:0 0 12px">Tap the things to put in your pack.</p><div class="grid" id="g"></div><div class="gap"></div>
    <button class="btn main" id="go">📤 Share pack</button></div></div>`);
  wireTop(el, 'packMake');
  const pick = new Set(), g = $('#g', el);
  const items = [...DB.art.map(a => ({ t: 'art', a })), ...(DB.templates || []).map(s => ({ t: 'sc', s }))];
  if (!items.length) g.outerHTML = '<div class="empty"><span class="em">🎨</span><b>Nothing to share yet</b>Draw something or make some blocks first.</div>';
  items.forEach((it, i) => {
    const c = h(`<button class="card"><div class="thumb"></div><b>${esc(it.t === 'art' ? it.a.name : it.s.name)}</b><small>Tap to add</small></button>`);
    if (it.t === 'art') $('.thumb', c).appendChild(thumb(it.a)); else $('.thumb', c).innerHTML = '<span class="em" style="font-size:44px">🧩</span>';
    c.onclick = () => { buzz(); pick.has(i) ? pick.delete(i) : pick.add(i); c.classList.toggle('on', pick.has(i)); $('small', c).textContent = pick.has(i) ? '✅ In the pack' : 'Tap to add'; };
    g && g.appendChild(c);
  });
  $('#go', el).onclick = async () => {
    if (!pick.size) return toast('Tap some things first');
    const title = await askText('Name your pack', 'My pack', 30); if (!title) return;
    const sel = [...thumbk].map(i => items[i]);
    const p = { app: 'Asterra Pocket pack', v: 1, title, blurb: 'Made by a friend',
      art: sel.filter(x => x.t === 'art').map(x => ({ name: x.a.name, kind: x.a.kind, w: x.a.w, h: x.a.h, pal: x.a.pal, frames: x.a.frames, frameNames: x.a.frameNames })),
      scripts: sel.filter(x => x.t === 'sc').map(x => x.s) };
    const code = await packCode(p);
    sheet(`<h2>Your pack is ready 🎉</h2><p class="hint" style="margin:-6px 0 12px">Send the file, or copy the code into a chat. Your friend taps 📋 Paste a pack.</p>
      <button class="btn main" id="sf">📤 Send the file</button><div class="gap"></div><button class="btn" id="cc">📋 Copy the code</button>`, (s, close) => {
      $('#sf', s).onclick = () => { shareFile(new File([JSON.stringify(p)], slug(title) + '.asterrapack.json', { type: 'application/json' })); close(); };
      $('#cc', s).onclick = async () => { try { await navigator.clipboard.writeText(code); toast('Code copied 📋'); } catch (e) { toast('Couldn\'t copy. Use Send the file instead'); } close(); };
    });
  };
  return el;
};
