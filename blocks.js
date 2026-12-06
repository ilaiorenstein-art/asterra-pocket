// Asterra Pocket: block coding. People, signs and step-on spots get little programs made of big coloured blocks
// (like Scratch). "Try it" plays them on the phone; the cloud build turns them into real game scripts.
'use strict';

const CATS = {
  talk:  { name: 'Talk',     color: '#3d8bff' },
  give:  { name: 'Give',     color: '#21b86b' },
  mon:   { name: 'Pokémon',  color: '#ff5c7a' },
  move:  { name: 'Move',     color: '#9b5cff' },
  mem:   { name: 'Remember', color: '#ff9a3c' },
  other: { name: 'Other',    color: '#5a6b8c' },
};
const BLOCKS = {
  say:      { cat: 'talk', em: '💬', name: 'Say', fields: [['text', 'text', 'Hello there!']] },
  ask:      { cat: 'talk', em: '❓', name: 'Ask yes or no', fields: [['text', 'text', 'Do you want it?']], slots: [['yes', 'If they say YES'], ['no', 'If they say NO']] },
  give:     { cat: 'give', em: '🎁', name: 'Give an item', fields: [['item', 'item', 'ITEM_POTION'], ['n', 'num', 1, 1, 99, 'How many']] },
  money:    { cat: 'give', em: '💰', name: 'Give money', fields: [['n', 'num', 500, 1, 99999, '₽']] },
  heal:     { cat: 'give', em: '💚', name: 'Heal your Pokémon' },
  battle:   { cat: 'mon',  em: '⚔️', name: 'Wild battle', fields: [['species', 'mon', 'SPECIES_ZIGZAGOON'], ['level', 'num', 5, 1, 100, 'Level']] },
  face:     { cat: 'move', em: '👀', name: 'Look at the player', person: true },
  move:     { cat: 'move', em: '🚶', name: 'Walk', fields: [['dir', 'dir', 'down'], ['steps', 'num', 2, 1, 9, 'Steps']], person: true },
  hide:     { cat: 'move', em: '🙈', name: 'Go away for good', person: true },
  remember: { cat: 'mem',  em: '🚩', name: 'Remember', fields: [['flag', 'flag', 'talked to them']] },
  ifrem:    { cat: 'mem',  em: '🤔', name: 'If remembered', fields: [['flag', 'flag', 'talked to them']], slots: [['then', 'If yes'], ['else', 'If not']] },
  once:     { cat: 'mem',  em: '🥇', name: 'First time only', slots: [['then', 'The first time'], ['after', 'Every time after']] },
  sound:    { cat: 'other', em: '🎵', name: 'Play a sound', fields: [['sfx', 'sfx', 'MUS_OBTAIN_ITEM']] },
  wait:     { cat: 'other', em: '⏳', name: 'Wait', fields: [['sec', 'num', 1, 1, 10, 'Seconds']] },
  warp:     { cat: 'other', em: '🚪', name: 'Go to another map', fields: [['map', 'map', ''], ['x', 'num', 5, 0, 200, 'X'], ['y', 'num', 5, 0, 200, 'Y']] },
};
const GIVE_ITEMS = [['ITEM_POTION', 'Potion'], ['ITEM_SUPER_POTION', 'Super Potion'], ['ITEM_HYPER_POTION', 'Hyper Potion'], ['ITEM_FULL_RESTORE', 'Full Restore'],
  ['ITEM_REVIVE', 'Revive'], ['ITEM_ANTIDOTE', 'Antidote'], ['ITEM_PARALYZE_HEAL', 'Paralyze Heal'], ['ITEM_FULL_HEAL', 'Full Heal'], ['ITEM_ETHER', 'Ether'],
  ['ITEM_POKE_BALL', 'Poké Ball'], ['ITEM_GREAT_BALL', 'Great Ball'], ['ITEM_ULTRA_BALL', 'Ultra Ball'], ['ITEM_MASTER_BALL', 'Master Ball'],
  ['ITEM_REPEL', 'Repel'], ['ITEM_ESCAPE_ROPE', 'Escape Rope'], ['ITEM_RARE_CANDY', 'Rare Candy'], ['ITEM_NUGGET', 'Nugget'], ['ITEM_PEARL', 'Pearl'],
  ['ITEM_ORAN_BERRY', 'Oran Berry'], ['ITEM_SITRUS_BERRY', 'Sitrus Berry'], ['ITEM_FIRE_STONE', 'Fire Stone'], ['ITEM_WATER_STONE', 'Water Stone'],
  ['ITEM_THUNDER_STONE', 'Thunder Stone'], ['ITEM_LEAF_STONE', 'Leaf Stone'], ['ITEM_MOON_STONE', 'Moon Stone'], ['ITEM_LEFTOVERS', 'Leftovers'],
  ['ITEM_EXP_SHARE', 'Exp. Share'], ['ITEM_LUCKY_EGG', 'Lucky Egg'], ['ITEM_OLD_ROD', 'Old Rod'], ['ITEM_BICYCLE', 'Bike']];
const MONS = ['Bulbasaur', 'Charmander', 'Squirtle', 'Pikachu', 'Eevee', 'Pidgey', 'Rattata', 'Caterpie', 'Weedle', 'Oddish', 'Psyduck', 'Growlithe',
  'Abra', 'Geodude', 'Magikarp', 'Gastly', 'Onix', 'Snorlax', 'Dratini', 'Chikorita', 'Cyndaquil', 'Totodile', 'Togepi', 'Mareep', 'Treecko', 'Torchic',
  'Mudkip', 'Poochyena', 'Zigzagoon', 'Wurmple', 'Lotad', 'Seedot', 'Taillow', 'Wingull', 'Ralts', 'Shroomish', 'Makuhita', 'Aron', 'Electrike',
  'Roselia', 'Trapinch', 'Swablu', 'Feebas', 'Absol', 'Bagon', 'Beldum'];
const SFX = [['MUS_OBTAIN_ITEM', '🎉 Got something'], ['MUS_HEAL', '💚 Healing tune'], ['MUS_LEVEL_UP', '⭐ Level up'], ['MUS_OBTAIN_BADGE', '🏅 Badge tune'],
  ['SE_DOOR', '🚪 Door'], ['SE_SUCCESS', '✅ Yes!'], ['SE_FAILURE', '❌ Oops'], ['SE_PIN', '📍 Ding'], ['SE_BALL_OPEN', '⚪ Poké Ball'], ['SE_EXIT', '👣 Footsteps']];
const PEOPLE = [['BOY_1', '🧒 Boy'], ['GIRL_1', '👧 Girl'], ['LITTLE_BOY', '👦 Little boy'], ['LITTLE_GIRL', '👧 Little girl'], ['WOMAN_2', '👩 Woman'],
  ['MAN_1', '👨 Man'], ['FAT_MAN', '🧔 Big man'], ['OLD_MAN', '👴 Old man'], ['OLD_WOMAN', '👵 Old woman'], ['YOUNGSTER', '🧢 Youngster'], ['LASS', '🎀 Lass'],
  ['BUG_CATCHER', '🐛 Bug catcher'], ['HIKER', '🎒 Hiker'], ['FISHERMAN', '🎣 Fisher'], ['SAILOR', '⚓ Sailor'], ['SCIENTIST_1', '🔬 Scientist'],
  ['NURSE', '🩺 Nurse'], ['GENTLEMAN', '🎩 Gentleman'], ['BEAUTY', '💃 Beauty'], ['BLACK_BELT', '🥋 Black belt'], ['COOK', '🍳 Cook'], ['CAMPER', '⛺ Camper'],
  ['PICNICKER', '🧺 Picnicker'], ['SWIMMER_M', '🏊 Swimmer'], ['POKEFAN_F', '💖 Pokéfan'], ['MART_EMPLOYEE', '🛒 Shop worker'], ['PROF_BIRCH', '🧑‍🔬 Professor'],
  ['MOM', '🏠 Mum'], ['RICH_BOY', '💎 Rich kid'], ['TWIN', '👯 Twin']];
const WALKS = [['still', '🧍 Stands still'], ['look', '🔄 Looks around'], ['wander', '🚶 Walks around']];
const DIRS = [['up', '⬆️ Up'], ['down', '⬇️ Down'], ['left', '⬅️ Left'], ['right', '➡️ Right']];
const EV_KINDS = { person: { em: '🧑', name: 'Person' }, sign: { em: '🪧', name: 'Sign' }, step: { em: '✨', name: 'Step-on spot' } };

const itemName = c => (GIVE_ITEMS.find(i => i[0] === c) || [c, c.replace(/^ITEM_/, '').replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, m => m.toUpperCase())])[1];
const monName = c => c.replace(/^SPECIES_/, '').toLowerCase().replace(/(^|_)\w/g, m => m.replace('_', ' ').toUpperCase());
const sfxName = c => (SFX.find(s => s[0] === c) || [c, c])[1];
const personName = g => { if (g && g.startsWith('ART:')) { const a = DB.art.find(x => x.id === g.slice(4)); return '🎨 ' + (a ? a.name : 'My drawing'); } return (PEOPLE.find(p => p[0] === g) || [g, '🧑 Person'])[1]; };
const newBlock = t => { const d = BLOCKS[t], b = { t }; (d.fields || []).forEach(f => b[f[0]] = f[2]); (d.slots || []).forEach(s => b[s[0]] = []); return b; };

const BLOCK_TEMPLATES = [
  { name: 'Nurse: heals your team', kind: 'person', gfx: 'NURSE', blocks: [{ t: 'say', text: 'Welcome! We restore your tired Pokémon to full health.' },
    { t: 'ask', text: 'Shall I heal your Pokémon?', yes: [{ t: 'heal' }, { t: 'sound', sfx: 'MUS_HEAL' }, { t: 'say', text: 'Your Pokémon are fighting fit! We hope to see you again!' }], no: [{ t: 'say', text: 'We hope to see you again!' }] }] },
  { name: 'Gift: gives something once', kind: 'person', gfx: 'OLD_MAN', blocks: [{ t: 'face' },
    { t: 'once', then: [{ t: 'say', text: 'You look like a real trainer. Take this!' }, { t: 'give', item: 'ITEM_POKE_BALL', n: 5 }], after: [{ t: 'say', text: 'Use those Poké Balls well!' }] }] },
  { name: 'Item on the ground', kind: 'person', gfx: 'BOY_1', ball: true, blocks: [{ t: 'give', item: 'ITEM_POTION', n: 1 }, { t: 'hide' }] },
  { name: 'Wild Pokémon that waits', kind: 'person', gfx: 'BOY_1', blocks: [{ t: 'say', text: 'Grrr!' }, { t: 'battle', species: 'SPECIES_ZIGZAGOON', level: 8 }, { t: 'hide' }] },
  { name: 'Guard: only lets you pass later', kind: 'step', blocks: [{ t: 'ifrem', flag: 'have the pass', then: [], else: [{ t: 'say', text: 'Sorry, you can\'t go this way yet.' }, { t: 'warp', map: '', x: 5, y: 5 }] }] },
  { name: 'Sign: a town welcome', kind: 'sign', blocks: [{ t: 'say', text: 'Welcome to our town! A quiet place by the sea.' }] },
];
if (typeof PACKS !== 'undefined') PACKS.push({ id: 'events', title: '🧩 Event ideas', blurb: 'Ready-made blocks: nurse, gifts, guards', art: [], scripts: BLOCK_TEMPLATES });

/* people pictures from the kit (fall back to the emoji) */
const peoplePics = {};
function personPic(gfx, size = 48) {
  const box = h(`<span class="ppic" style="width:${size}px;height:${size}px"><span class="em" style="font-size:${Math.round(size * .66)}px">${personName(gfx).split(' ')[0]}</span></span>`);
  const set = url => { box.innerHTML = ''; const im = new Image(); im.src = url; im.className = 'pimg'; box.appendChild(im); };
  if (gfx && gfx.startsWith('ART:')) { const a = DB.art.find(x => x.id === gfx.slice(4)); if (a) { box.innerHTML = ''; const c = thumb(a); c.className = 'pimg'; box.appendChild(c); } return box; }
  if (peoplePics[gfx]) set(peoplePics[gfx]);
  else kitFile('people/' + gfx + '.png', 'blob').then(b => { peoplePics[gfx] = URL.createObjectURL(b); set(peoplePics[gfx]); }).catch(() => {});
  return box;
}

/* ---------- the block editor ---------- */
SCREENS.blocks = (mapName, evId) => {
  const R = DB.real[mapName], ev = R && (R.events || []).find(e => e.id === evId);
  const el = h(`<div class="screen">${topBar(ev ? EV_KINDS[ev.kind].name : 'Blocks')}<div class="body blocks-body" id="bb"></div>
    <div class="bbar"><button class="btn" id="tpl">💡 Ideas</button><button class="btn main" id="try">▶️ Try it</button></div></div>`);
  wireTop(el, 'blocks');
  if (!ev) { $('#bb', el).innerHTML = '<p class="hint">This one was removed.</p>'; return el; }
  const isPerson = ev.kind === 'person';
  const body = $('#bb', el);
  const saveEv = () => { R.updated = Date.now(); save(); };

  function render() {
    body.innerHTML = '';
    // who / what
    if (isPerson) {
      const who = h(`<div class="evhead"><button class="evlook" id="look"></button><div><b>${esc(personName(ev.gfx).replace(/^\S+ /, ''))}</b>
        <button class="chip" id="walk">${WALKS.find(w => w[0] === ev.walk)[1]}</button></div></div>`);
      $('#look', who).appendChild(personPic(ev.gfx, 64));
      $('#look', who).onclick = choosePerson; $('#walk', who).onclick = () => chooser('How do they move?', WALKS, ev.walk, v => { ev.walk = v; saveEv(); render(); });
      body.appendChild(who);
      const tr = ev.trainer && trainersList().find(t => t.id === ev.trainer);
      const tc = h(`<button class="trbar ${tr ? 'on' : ''}"><span class="em">⚔️</span><div><b>${tr ? 'Trainer: ' + esc(tr.name) : 'Make them a trainer'}</b><small>${tr ? 'Battles you when they see you. The blocks below play after you win.' : 'They battle you when they see you'}</small></div></button>`);
      tc.onclick = chooseTrainer; body.appendChild(tc);
    } else body.appendChild(h(`<p class="hint" style="margin:0 0 10px">${ev.kind === 'sign' ? '🪧 Runs when the player reads the sign.' : '✨ Runs when the player steps on this square.'}</p>`));
    body.appendChild(h('<p class="hint" style="margin:4px 0 10px">The blocks run from top to bottom.</p>'));
    body.appendChild(list(ev.blocks, []));
  }
  function list(arr, path) {
    const box = h('<div class="blist"></div>');
    arr.forEach((b, i) => box.appendChild(blockEl(b, [...path, i])));
    const add = h(`<button class="addblock">＋ Add a block</button>`);
    add.onclick = () => addSheet(arr);
    box.appendChild(add);
    return box;
  }
  function label(b) {
    switch (b.t) {
      case 'say': case 'ask': return `“${esc(b.text)}”`;
      case 'give': return `<span class="val">${b.n} × ${esc(itemName(b.item))}</span>`;
      case 'money': return `<span class="val">₽${b.n}</span>`;
      case 'battle': return `<span class="val">${esc(monName(b.species))} · Lv ${b.level}</span>`;
      case 'move': return `<span class="val">${DIRS.find(d => d[0] === b.dir)[1]} × ${b.steps}</span>`;
      case 'remember': case 'ifrem': return `<span class="val">“${esc(b.flag)}”</span>`;
      case 'sound': return `<span class="val">${esc(sfxName(b.sfx))}</span>`;
      case 'wait': return `<span class="val">${b.sec} s</span>`;
      case 'warp': return `<span class="val">${b.map ? esc(nice(b.map)) + ` (${b.x}, ${b.y})` : 'choose a map'}</span>`;
      default: return '';
    }
  }
  function blockEl(b, path) {
    const d = BLOCKS[b.t], col = CATS[d.cat].color;
    const el2 = h(`<div class="blk" style="--bc:${col}"><button class="bhead"><span class="bem">${d.em}</span><span class="btxt"><b>${d.name}</b> ${label(b)}</span></button></div>`);
    $('.bhead', el2).onclick = () => editSheet(b, path);
    (d.slots || []).forEach(([k, lab]) => { const s = h(`<div class="slot"><div class="slab">${lab}</div></div>`); s.appendChild(list(b[k], [...path, k])); el2.appendChild(s); });
    return el2;
  }
  const parentOf = path => { let arr = ev.blocks; for (let i = 0; i < path.length - 1; i++) { const p = path[i]; arr = typeof p === 'number' ? arr[p] : arr[p]; } return arr; };
  function addSheet(arr) {
    sheet(`<h2>Add a block</h2><div id="cats"></div>`, (s, close) => {
      const box = $('#cats', s);
      Object.entries(CATS).forEach(([c, cd]) => {
        const items = Object.entries(BLOCKS).filter(([, d]) => d.cat === c && (!d.person || isPerson));
        if (!items.length) return;
        box.appendChild(h(`<h3 class="sect" style="color:${cd.color}">${cd.name}</h3>`));
        const g = h('<div class="bpick"></div>');
        items.forEach(([t, d]) => { const b = h(`<button style="--bc:${cd.color}"><span class="bem">${d.em}</span>${d.name}</button>`); b.onclick = () => { buzz(); const nb = newBlock(t); arr.push(nb); saveEv(); close(); render(); if ((d.fields || []).length) editSheet(nb, null); }; g.appendChild(b); });
        box.appendChild(g);
      });
    });
  }
  function editSheet(b, path) {
    const d = BLOCKS[b.t];
    const arr = path ? parentOf(path) : null, idx = path ? path[path.length - 1] : -1;
    sheet(`<h2>${d.em} ${d.name}</h2><div id="ff"></div>
      ${path ? `<div class="gap"></div><div class="row3"><button class="btn" id="up">⬆️ Up</button><button class="btn" id="dn">⬇️ Down</button><button class="btn danger" id="rm">🗑️ Delete</button></div>` : ''}
      <div class="gap"></div><button class="btn main" id="ok">Done</button>`, (s, close) => {
      const ff = $('#ff', s);
      (d.fields || []).forEach(([k, type, def, min, max, lab]) => {
        if (type === 'text') { const t = h(`<textarea rows="3" maxlength="200" class="tin">${esc(b[k])}</textarea>`); t.oninput = () => b[k] = t.value; ff.appendChild(t); ff.appendChild(h('<p class="hint" style="margin:6px 0 10px">Tip: write [name] for the player\'s name.</p>')); }
        else if (type === 'num') { const r = h(`<label class="numrow"><span>${lab || ''}</span><button class="nb">−</button><input type="number" min="${min}" max="${max}" value="${b[k]}"><button class="nb">＋</button></label>`); const inp = $('input', r); const set = v => { b[k] = clamp(+v || min, min, max); inp.value = b[k]; }; const [m, p] = $$('.nb', r); m.onclick = e => { e.preventDefault(); set(b[k] - 1); }; p.onclick = e => { e.preventDefault(); set(b[k] + 1); }; inp.onchange = () => set(inp.value); ff.appendChild(r); }
        else {
          const show = () => type === 'item' ? itemName(b[k]) : type === 'mon' ? monName(b[k]) : type === 'sfx' ? sfxName(b[k]) : type === 'dir' ? DIRS.find(x => x[0] === b[k])[1] : type === 'map' ? (b[k] ? nice(b[k]) : 'Choose a map') : '“' + b[k] + '”';
          const btn = h(`<button class="btn pickbtn">${esc(show())} ▾</button>`); ff.appendChild(btn); ff.appendChild(h('<div class="gap"></div>'));
          const done = v => { b[k] = v; btn.textContent = show() + ' ▾'; };
          btn.onclick = () => {
            if (type === 'item') chooser('Which item?', GIVE_ITEMS, b[k], done, 'ITEM_');
            if (type === 'mon') chooser('Which Pokémon?', MONS.map(m => ['SPECIES_' + m.toUpperCase(), m]), b[k], done, 'SPECIES_');
            if (type === 'sfx') chooser('Which sound?', SFX, b[k], done);
            if (type === 'dir') chooser('Which way?', DIRS, b[k], done);
            if (type === 'flag') { const known = [...new Set(allFlags())].map(f => [f, '🚩 ' + f]); chooser('What to remember?', known, b[k], done, 'NEW'); }
            if (type === 'map') kitFile('index.json', 'json').then(ix => chooser('Which map?', ix.maps.map(m => [m.name, nice(m.name)]), b[k], done)).catch(() => toast('Connect your game first'));
          };
        }
      });
      if (!(d.fields || []).length) ff.appendChild(h(`<p class="hint">${d.slots ? 'Put blocks inside the boxes under it.' : 'This block has nothing to set.'}</p>`));
      const fin = () => { saveEv(); close(); render(); };
      $('#ok', s).onclick = fin;
      if (path) {
        $('#up', s).onclick = () => { if (idx > 0) { [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]]; } fin(); };
        $('#dn', s).onclick = () => { if (idx < arr.length - 1) { [arr[idx + 1], arr[idx]] = [arr[idx], arr[idx + 1]]; } fin(); };
        $('#rm', s).onclick = () => { arr.splice(idx, 1); fin(); toast('Block deleted'); };
      }
    });
  }
  function allFlags() { const out = []; Object.values(DB.real).forEach(r => (r.events || []).forEach(e => { const walk = a => a.forEach(b => { if (b.flag) out.push(b.flag); Object.values(BLOCKS[b.t].slots || []).forEach(([k]) => walk(b[k] || [])); }); walk(e.blocks); })); return out.length ? out : ['talked to them']; }
  function chooseTrainer() {
    const opts = trainersList().map(t => [t.id, '🧢 ' + t.name]);
    sheet(`<h2>Trainer battle</h2><div class="chlist" id="cl"></div><div class="gap"></div><button class="btn main" id="nw">＋ New trainer</button>${ev.trainer ? '<div class="gap"></div><button class="btn" id="off">🚫 Not a trainer</button>' : ''}`, (s, close) => {
      if (!opts.length) $('#cl', s).appendChild(h('<p class="hint">No trainers yet. Make one: pick a picture, a team and what they say.</p>'));
      opts.forEach(([v, n]) => { const b = h(`<button class="${v === ev.trainer ? 'on' : ''}">${esc(n)}</button>`); b.onclick = () => { buzz(); ev.trainer = v; saveEv(); close(); render(); }; $('#cl', s).appendChild(b); });
      $('#nw', s).onclick = () => { const t = newTrainer(); ev.trainer = t.id; saveEv(); close(); go('trainer', t.id); };
      if ($('#off', s)) $('#off', s).onclick = () => { delete ev.trainer; saveEv(); close(); render(); };
    });
  }
  function choosePerson() {
    sheet(`<h2>Who is it?</h2><h3 class="sect">My drawings</h3><div class="ppick" id="mine"></div><button class="btn" id="drawp">✏️ Draw a new person</button><h3 class="sect">From the game</h3><div class="ppick" id="pp"></div>`, (s, close) => {
      const mine = DB.art.filter(a => a.kind === 'walker');
      if (!mine.length) $('#mine', s).appendChild(h('<p class="hint">Draw a 🚶 Walking person and they can walk around your game.</p>'));
      mine.forEach(a => { const g = 'ART:' + a.id, b = h(`<button class="${g === ev.gfx ? 'on' : ''}"><span>${esc(a.name)}</span></button>`); b.prepend(personPic(g, 48)); b.onclick = () => { buzz(); ev.gfx = g; saveEv(); close(); render(); }; $('#mine', s).appendChild(b); });
      $('#drawp', s).onclick = () => { const a = newArt(TEMPLATES.find(q => q.kind === 'walker')); ev.gfx = 'ART:' + a.id; saveEv(); close(); go('editor', a.id); };
      PEOPLE.forEach(([g, n]) => { const b = h(`<button class="${g === ev.gfx ? 'on' : ''}"><span>${n.replace(/^\S+ /, '')}</span></button>`); b.prepend(personPic(g, 48)); b.onclick = () => { buzz(); ev.gfx = g; saveEv(); close(); render(); }; $('#pp', s).appendChild(b); });
    });
  }
  $('#tpl', el).onclick = () => {
    const list2 = [...BLOCK_TEMPLATES, ...(DB.templates || []).filter(t => !BLOCK_TEMPLATES.some(x => x.name === t.name))].filter(t => !t.kind || t.kind === ev.kind);
    sheet(`<h2>Ideas</h2><p class="hint" style="margin:-6px 0 12px">Start from a ready-made idea, then change it.</p><div id="tl"></div><div class="gap"></div><button class="btn" id="sv">💾 Save these blocks as my idea</button>`, (s, close) => {
      list2.forEach(t => { const b = h(`<button class="tpl"><span class="em">🧩</span><div><b>${esc(t.name)}</b><small>${t.blocks.length} blocks</small></div></button>`); b.onclick = async () => { if (ev.blocks.length && !await ask('Replace your blocks with this idea?', 'Replace')) return; ev.blocks = JSON.parse(JSON.stringify(t.blocks)); if (t.gfx && isPerson) ev.gfx = t.gfx; saveEv(); close(); render(); toast('Now change the words to make it yours ✏️'); }; $('#tl', s).appendChild(b); });
      $('#sv', s).onclick = async () => { const n = await askText('Name this idea', '', 30); if (!n) return; DB.templates = DB.templates || []; DB.templates.push({ name: n, kind: ev.kind, gfx: ev.gfx, blocks: JSON.parse(JSON.stringify(ev.blocks)) }); save(); close(); toast('Saved. You can share it in 📦 Asset packs'); };
    });
  };
  $('#try', el).onclick = () => tryRun(ev);
  render();
  return el;
};

function chooser(title, opts, curV, done, custom) {
  sheet(`<h2>${title}</h2>${opts.length > 8 ? '<input id="q" placeholder="🔍 Search" autocomplete="off"><div class="gap"></div>' : ''}<div class="chlist" id="cl"></div>
    ${custom ? '<div class="gap"></div><button class="btn" id="own">✏️ Type my own</button>' : ''}`, (s, close) => {
    const draw = () => {
      const q = ($('#q', s) || { value: '' }).value.toLowerCase(); const box = $('#cl', s); box.innerHTML = '';
      opts.filter(o => !q || o[1].toLowerCase().includes(q)).forEach(([v, n]) => { const b = h(`<button class="${v === curV ? 'on' : ''}">${esc(n)}</button>`); b.onclick = () => { buzz(); done(v); close(); }; box.appendChild(b); });
    };
    if ($('#q', s)) $('#q', s).oninput = draw; draw();
    if (custom) $('#own', s).onclick = async () => {
      const t = await askText(custom === 'NEW' ? 'What should the game remember?' : 'Type the name', '', 30); if (!t) return;
      done(custom === 'NEW' ? t.trim().toLowerCase() : custom + t.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_')); close();
    };
  });
}

/* ---------- Try it: plays the blocks right on the phone ---------- */
const simMemory = new Set();
function tryRun(ev) {
  const ov = h(`<div class="sim"><div class="simstage"><div class="simwho"></div><div class="simact" id="act"></div></div>
    <div class="simbox"><p id="st"></p><div class="simbtns" id="sb"></div></div>
    <div class="simtop"><button class="btn" id="mem">🧠 Forget memories</button><button class="btn" id="x">✖ Close</button></div></div>`);
  document.body.appendChild(ov);
  if (ev.kind === 'person') $('.simwho', ov).appendChild(personPic(ev.gfx, 96)); else $('.simwho', ov).innerHTML = `<span class="em" style="font-size:80px">${EV_KINDS[ev.kind].em}</span>`;
  let stop = false; const close = () => { stop = true; ov.remove(); };
  $('#x', ov).onclick = close; $('#mem', ov).onclick = () => { simMemory.clear(); toast('Memories forgotten. Try again!'); };
  const st = $('#st', ov), sb = $('#sb', ov), act = $('#act', ov);
  const player = DB.player && DB.player.name || 'You';
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const tap = () => new Promise(r => { sb.innerHTML = '<button class="btn main">▼ Next</button>'; sb.firstChild.onclick = () => { sb.innerHTML = ''; r(); }; });
  const type = async txt => { st.textContent = ''; for (const ch of txt.replace(/\[name\]/gi, player)) { if (stop) return; st.textContent += ch; await wait(18); } };
  const beep = (f = 880, d = .12) => { try { const a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = f; o.type = 'square'; g.gain.value = .05; o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + d); } catch (e) {} };
  const show = async (em, txt) => { act.textContent = em; act.classList.remove('pop'); void act.offsetWidth; act.classList.add('pop'); await type(txt); await tap(); };
  let gone = false;
  async function run(list) {
    for (const b of list) {
      if (stop || gone) return;
      switch (b.t) {
        case 'say': act.textContent = ''; await type(b.text); await tap(); break;
        case 'ask': { await type(b.text); const yes = await new Promise(r => { sb.innerHTML = '<button class="btn main">Yes</button><button class="btn">No</button>'; const [y, n] = sb.children; y.onclick = () => r(true); n.onclick = () => r(false); }); sb.innerHTML = ''; await run(yes ? b.yes : b.no); break; }
        case 'give': beep(660); beep(990, .2); await show('🎁', `${player} got ${b.n > 1 ? b.n + ' × ' : ''}${itemName(b.item)}!`); break;
        case 'money': beep(1200); await show('💰', `${player} got ₽${b.n}!`); break;
        case 'heal': beep(523); await show('💚', 'Your Pokémon are fully healed!'); break;
        case 'battle': await show('⚔️', `A wild ${monName(b.species)} (Lv ${b.level}) appeared!`); await show('🏆', `(In the game the battle happens here.)`); break;
        case 'face': await show('👀', 'They turn to look at you.'); break;
        case 'move': await show('🚶', `They walk ${b.dir} ${b.steps} step${b.steps > 1 ? 's' : ''}.`); break;
        case 'hide': await show('🙈', 'They are gone for good.'); gone = true; break;
        case 'remember': simMemory.add(b.flag); await show('🚩', `The game remembers “${b.flag}”.`); break;
        case 'ifrem': await run(simMemory.has(b.flag) ? b.then : b.else); break;
        case 'once': { const k = 'once:' + ev.id; const first = !simMemory.has(k); simMemory.add(k); await run(first ? b.then : b.after); break; }
        case 'sound': beep(b.sfx.startsWith('MUS') ? 784 : 440, .25); await show('🎵', sfxName(b.sfx)); break;
        case 'wait': act.textContent = '⏳'; st.textContent = '…'; await wait(b.sec * 1000); break;
        case 'warp': await show('🚪', `${player} goes to ${b.map ? nice(b.map) : '(no map chosen)'}.`); return;
      }
    }
  }
  const trn = ev.kind === 'person' && ev.trainer && trainersList().find(t => t.id === ev.trainer);
  async function battle() {
    act.textContent = ''; await type(trn.intro); await tap();
    const w = $('.simwho', ov); const keep = [...w.childNodes]; w.innerHTML = ''; w.appendChild(trainerPic(trn.pic, 128)); beep(330, .3);
    await show('⚔️', `${trn.name} wants to battle! (${trn.mons.map(m => m.species + ' Lv ' + m.level).join(', ')})`);
    await show('🏆', '(In the game the battle happens here.)');
    act.textContent = ''; await type(trn.defeat); await tap(); w.innerHTML = ''; keep.forEach(n => w.appendChild(n));
  }
  (async () => { if (trn) await battle(); if (stop) return; if (!ev.blocks.length && trn) {} else if (!ev.blocks.length) { await type('There are no blocks yet. Add some first!'); await tap(); } else await run(ev.blocks); if (stop) return; act.textContent = '✅'; st.textContent = 'The end. Tap ▶️ again to play it once more.'; sb.innerHTML = '<button class="btn main">▶️ Again</button>'; sb.firstChild.onclick = () => { close(); tryRun(ev); }; })();
}

/* files for the build (ci/apply_pocket.py, step 4) */
function eventFiles() {
  const enc = new TextEncoder();
  return Object.entries(DB.real).filter(([, r]) => (r.events || []).length).map(([n, r]) => [`realevents/${n}.json`, enc.encode(JSON.stringify({ events: r.events }))]);
}
