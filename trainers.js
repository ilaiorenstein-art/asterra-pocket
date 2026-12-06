/* ---------- Trainers: picture, team and what they say. Used by people on real maps (blocks screen) ---------- */
// [picture name in the game, kit file, trainer class, boy/girl]
const TPICS = [['Youngster', 'youngster', 'Youngster', 'm'], ['Lass', 'lass', 'Lass', 'f'], ['Bug Catcher', 'bug_catcher', 'Bug Catcher', 'm'],
  ['Hiker', 'hiker', 'Hiker', 'm'], ['Camper', 'camper', 'Camper', 'm'], ['Picnicker', 'picnicker', 'Picnicker', 'f'],
  ['Fisherman', 'fisherman', 'Fisherman', 'm'], ['Sailor', 'sailor', 'Sailor', 'm'], ['Beauty', 'beauty', 'Beauty', 'f'],
  ['Black Belt', 'black_belt', 'Black Belt', 'm'], ['Battle Girl', 'battle_girl', 'Battle Girl', 'f'], ['Rich Boy', 'rich_boy', 'Rich Boy', 'm'],
  ['Lady', 'lady', 'Lady', 'f'], ['Gentleman', 'gentleman', 'Gentleman', 'm'], ['Psychic M', 'psychic_m', 'Psychic', 'm'],
  ['Psychic F', 'psychic_f', 'Psychic', 'f'], ['Cooltrainer M', 'cooltrainer_m', 'Cooltrainer', 'm'], ['Cooltrainer F', 'cooltrainer_f', 'Cooltrainer', 'f'],
  ['Expert M', 'expert_m', 'Expert', 'm'], ['Expert F', 'expert_f', 'Expert', 'f'], ['Ninja Boy', 'ninja_boy', 'Ninja Boy', 'm'],
  ['School Kid M', 'school_kid_m', 'School Kid', 'm'], ['School Kid F', 'school_kid_f', 'School Kid', 'f'], ['Pokemaniac', 'pokemaniac', 'Pokemaniac', 'm'],
  ['Ruin Maniac', 'ruin_maniac', 'Ruin Maniac', 'm'], ['Hex Maniac', 'hex_maniac', 'Hex Maniac', 'f'], ['Guitarist', 'guitarist', 'Guitarist', 'm'],
  ['Kindler', 'kindler', 'Kindler', 'm'], ['Dragon Tamer', 'dragon_tamer', 'Dragon Tamer', 'm'], ['Parasol Lady', 'parasol_lady', 'Parasol Lady', 'f']];
const TCLASSES = [...new Set(TPICS.map(p => p[2]))];

const trainerPics = {};
function trainerPic(pic, size = 96) {
  const box = h(`<span class="tpic" style="width:${size}px;height:${size}px"><span class="em" style="font-size:${Math.round(size * .55)}px">🧢</span></span>`);
  if (pic && pic.startsWith('ART:')) {
    const a = DB.art.find(x => x.id === pic.slice(4));
    if (a) { box.innerHTML = ''; const c = thumb(a); c.className = 'pimg'; box.appendChild(c); }
    return box;
  }
  const p = TPICS.find(x => x[0] === pic); if (!p) return box;
  const set = url => { box.innerHTML = ''; const im = new Image(); im.src = url; im.className = 'pimg'; box.appendChild(im); };
  if (trainerPics[p[1]]) set(trainerPics[p[1]]);
  else kitFile('trainers/' + p[1] + '.png', 'blob').then(b => { trainerPics[p[1]] = URL.createObjectURL(b); set(trainerPics[p[1]]); }).catch(() => {});
  return box;
}
const trainersList = () => (DB.trainers = DB.trainers || []);
function newTrainer() {
  const t = { id: uid(), name: 'Trainer ' + (trainersList().length + 1), pic: 'Youngster', cls: 'Youngster', gender: 'm',
    mons: [{ species: 'Zigzagoon', level: 5 }], intro: 'Hey! Our eyes met, so we have to battle!', defeat: 'Aww, you won!', updated: Date.now() };
  trainersList().push(t); save(); return t;
}

SCREENS.trainers = () => {
  const el = h(`<div class="screen">${topBar('Trainers')}<div class="body" id="b"></div></div>`);
  wireTop(el, 'trainers');
  const b = $('#b', el);
  const add = h(`<button class="btn main big2">＋ New trainer</button>`);
  add.onclick = () => { buzz(); go('trainer', newTrainer().id); };
  b.appendChild(add); b.appendChild(h('<div class="gap"></div>'));
  if (!trainersList().length) b.appendChild(h(`<div class="empty"><span class="em">🧢</span><b>No trainers yet</b>Make one, then put them on a map:<br>🗺️ My Game → a map → 🧑 Events → a person → ⚔️ Trainer.</div>`));
  [...trainersList()].sort((x, y) => y.updated - x.updated).forEach(t => {
    const c = h(`<button class="trcard"><span class="tp"></span><div><b>${esc(t.name)}</b><small>${t.mons.map(m => esc(m.species) + ' ' + m.level).join(' · ')}</small></div></button>`);
    $('.tp', c).appendChild(trainerPic(t.pic, 64));
    c.onclick = () => { buzz(); go('trainer', t.id); };
    b.appendChild(c);
  });
  return el;
};

SCREENS.trainer = id => {
  const t = trainersList().find(x => x.id === id);
  if (!t) return SCREENS.trainers();
  const el = h(`<div class="screen">${topBar('Trainer')}<div class="body" id="b"></div></div>`);
  wireTop(el, 'trainer');
  const b = $('#b', el);
  const upd = () => { t.updated = Date.now(); save(); draw(); };
  function draw() {
    const own = t.pic.startsWith('ART:');
    b.innerHTML = `
      <button class="trhero" id="pic"><span id="pp"></span><small>Tap to change the picture</small></button>
      <div class="field"><label>Name</label><button class="btn" id="nm">✏️ ${esc(t.name)}</button></div>
      <div class="field"><label>Boy or girl?</label><div class="seg"><button data-g="m" class="${t.gender !== 'f' ? 'on' : ''}">👦 Boy</button><button data-g="f" class="${t.gender === 'f' ? 'on' : ''}">👧 Girl</button></div></div>
      ${own ? `<div class="field"><label>What kind of trainer?</label><button class="btn" id="cls">${esc(t.cls)}</button></div>` : ''}
      <h3 class="sect">Team <small>${t.mons.length} of 6</small></h3><div id="team"></div>
      ${t.mons.length < 6 ? '<button class="addblock" id="addm">＋ Add a Pokémon</button>' : ''}
      <h3 class="sect">What they say</h3>
      <button class="saycard" id="intro"><small>⚔️ Before the battle</small>“${esc(t.intro)}”</button>
      <button class="saycard" id="defeat"><small>🏳️ When they lose</small>“${esc(t.defeat)}”</button>
      <div class="gap"></div><button class="btn danger" id="del">🗑️ Delete trainer</button>`;
    $('#pp', b).appendChild(trainerPic(t.pic, 128));
    $('#pic', b).onclick = choosePic;
    $('#nm', b).onclick = async () => { const n = await askText('Trainer name', t.name, 10); if (n) { t.name = n.trim(); upd(); } };
    $$('.seg button', b).forEach(x => x.onclick = () => { buzz(); t.gender = x.dataset.g; upd(); });
    if (own) $('#cls', b).onclick = () => chooser('What kind of trainer?', TCLASSES.map(c => [c, c]), t.cls, v => { t.cls = v; upd(); });
    t.mons.forEach((m, i) => {
      const r = h(`<div class="monrow"><button class="mname">🐾 ${esc(m.species)}</button><div class="numrow"><button class="btn" data-d="-1">−</button><b>Lv ${m.level}</b><button class="btn" data-d="1">＋</button></div><button class="iconbtn x" aria-label="Remove">✖</button></div>`);
      $('.mname', r).onclick = () => chooser('Which Pokémon?', MONS.map(n => [n, n]), m.species, v => { m.species = v; upd(); });
      $$('[data-d]', r).forEach(x => x.onclick = () => { buzz(); m.level = Math.max(1, Math.min(100, m.level + +x.dataset.d * (m.level >= 10 ? 1 : 1))); upd(); });
      $('.x', r).onclick = () => { if (t.mons.length < 2) return toast('A trainer needs at least one Pokémon'); t.mons.splice(i, 1); upd(); };
      $('#team', b).appendChild(r);
    });
    const am = $('#addm', b);
    if (am) am.onclick = () => chooser('Which Pokémon?', MONS.map(n => [n, n]), null, v => { t.mons.push({ species: v, level: (t.mons[t.mons.length - 1] || { level: 5 }).level }); upd(); });
    $('#intro', b).onclick = async () => { const s = await askText('Before the battle they say…', t.intro, 120); if (s) { t.intro = s; upd(); } };
    $('#defeat', b).onclick = async () => { const s = await askText('When they lose they say…', t.defeat, 120); if (s) { t.defeat = s; upd(); } };
    $('#del', b).onclick = async () => {
      if (!await ask(`Delete ${t.name}? People using this trainer stop battling.`, 'Delete', true)) return;
      DB.trainers = trainersList().filter(x => x !== t);
      Object.values(DB.real || {}).forEach(r => (r.events || []).forEach(e => { if (e.trainer === t.id) delete e.trainer; }));
      save(); back();
    };
  }
  function choosePic() {
    const mine = DB.art.filter(a => a.kind === 'trainer' || (a.w === 64 && a.h === 64 && a.kind !== 'front' && a.kind !== 'back'));
    sheet(`<h2>Trainer picture</h2><h3 class="sect">My drawings</h3><div class="ppick big" id="mine"></div>
      <button class="btn" id="draw">✏️ Draw a new one</button><h3 class="sect">From the game</h3><div class="ppick big" id="game"></div>`, (s, close) => {
      if (!mine.length) $('#mine', s).appendChild(h('<p class="hint">Nothing yet. Draw a 64 × 64 trainer and it shows up here.</p>'));
      mine.forEach(a => { const v = 'ART:' + a.id, x = h(`<button class="${t.pic === v ? 'on' : ''}"><span>${esc(a.name)}</span></button>`); x.prepend(trainerPic(v, 72)); x.onclick = () => { buzz(); t.pic = v; close(); upd(); }; $('#mine', s).appendChild(x); });
      TPICS.forEach(([n, , c, g]) => { const x = h(`<button class="${t.pic === n ? 'on' : ''}"><span>${esc(n.replace(/ [MF]$/, ''))}</span></button>`); x.prepend(trainerPic(n, 72)); x.onclick = () => { buzz(); t.pic = n; t.cls = c; t.gender = g; close(); upd(); }; $('#game', s).appendChild(x); });
      $('#draw', s).onclick = () => { const a = newArt(TEMPLATES.find(q => q.kind === 'trainer'), t.name); t.pic = 'ART:' + a.id; save(); close(); go('editor', a.id); };
    });
  }
  draw();
  return el;
};

/* files for the build (ci/pocket_cast.py): walking people and trainer pictures used in the game, and the trainers */
function pngStrip(art) {   // frames side by side, the way overworld sheets are laid out (9 frames -> 144 x 32)
  const n = art.frames.length, W = art.w * n, all = new Uint8Array(W * art.h);
  art.frames.forEach((f, i) => { const px = decode(f); for (let y = 0; y < art.h; y++) all.set(px.subarray(y * art.w, (y + 1) * art.w), y * W + i * art.w); });
  return pngIndexed(all, W, art.h, art.pal);
}
async function castFiles() {
  const out = [], walkers = new Set(), tpics = new Set(), used = new Set();
  Object.values(DB.real || {}).forEach(r => (r.events || []).forEach(e => {
    if (e.gfx && e.gfx.startsWith('ART:')) walkers.add(e.gfx.slice(4));
    if (e.trainer) used.add(e.trainer);
  }));
  const trainers = trainersList().filter(t => used.has(t.id));
  trainers.forEach(t => { if (t.pic.startsWith('ART:')) tpics.add(t.pic.slice(4)); });
  for (const id of walkers) { const a = DB.art.find(x => x.id === id); if (a && a.kind === 'walker' && a.frames.length === 9 && a.frames.some(f => decode(f).some(v => v))) out.push([`people/${id}.png`, await blobBytes(pngStrip(a))]); }
  for (const id of tpics) { const a = DB.art.find(x => x.id === id); if (a && a.w === 64 && a.h === 64 && decode(a.frames[0]).some(v => v)) out.push([`trainerpics/${id}.png`, await blobBytes(pngIndexed(decode(a.frames[0]), 64, 64, a.pal))]); }
  out.push(['trainers.json', new TextEncoder().encode(JSON.stringify({ trainers: trainers.map(t => ({ id: t.id, name: t.name, cls: t.cls, pic: t.pic, gender: t.gender, mons: t.mons, intro: t.intro, defeat: t.defeat })) }))]);
  return out;
}
