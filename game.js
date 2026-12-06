// Asterra Pocket: My Game (connect to the private game repo, build the real ROM, play it)
'use strict';

/* ---------- settings (kept OUT of DB so packs never contain the key) ---------- */
const GH_KEY = 'asterra-gh';
const ghCfg = () => { try { return JSON.parse(localStorage.getItem(GH_KEY)) || {}; } catch (e) { return {}; } };
const ghSave = c => localStorage.setItem(GH_KEY, JSON.stringify(c));
const DEFAULT_REPO = 'ilaiorenstein-art/asterra-game';
async function gh(path, opts = {}) {
  const c = ghCfg();
  const r = await fetch('https://api.github.com' + path, {
    method: opts.method || 'GET', body: opts.body ? JSON.stringify(opts.body) : undefined,
    headers: { Authorization: 'Bearer ' + c.token, Accept: opts.accept || 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
  });
  if (!r.ok) { const t = await r.text(); const e = new Error(r.status + ' ' + t.slice(0, 160)); e.status = r.status; throw e; }
  if (opts.raw) return r;
  return r.status === 204 ? null : r.json();
}
const repoPath = () => '/repos/' + (ghCfg().repo || DEFAULT_REPO);

/* ---------- ROM storage (IndexedDB: the ROM is ~32 MB) ---------- */
function idb() {
  return new Promise((res, rej) => { const q = indexedDB.open('asterra-pocket', 1); q.onupgradeneeded = () => q.result.createObjectStore('files'); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
}
async function idbPut(k, v) { const d = await idb(); return new Promise((res, rej) => { const t = d.transaction('files', 'readwrite'); t.objectStore('files').put(v, k); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
async function idbGet(k) { const d = await idb(); return new Promise((res, rej) => { const q = d.transaction('files').objectStore('files').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); }

const ago = iso => {
  const s = (Date.now() - new Date(iso)) / 1000;
  return s < 90 ? 'just now' : s < 3600 ? Math.round(s / 60) + ' min ago' : s < 86400 ? Math.round(s / 3600) + ' h ago' : Math.round(s / 86400) + ' days ago';
};

/* ---------- My Game screen ---------- */
SCREENS.game = () => {
  const el = h(`<div class="screen">${topBar('My Game')}<div class="body" id="gb"></div></div>`);
  wireTop(el, 'game');
  const body = $('#gb', el);
  let poll;
  cur.cleanup = () => clearTimeout(poll);
  if (!ghCfg().token) { connectView(body); return el; }

  body.innerHTML = `
    <div class="card status" id="st"><div class="stat-row"><span class="em" id="stEm">⏳</span><div><b id="stT">Checking your game…</b><small id="stS"></small></div></div></div>
    <div class="gap"></div>
    <button class="btn main big2" id="playBtn2">▶ Play my game</button><div class="gap"></div>
    <button class="btn" id="buildBtn">🔨 Build with my phone changes</button><div class="gap"></div>
    <button class="btn" id="dlBtn">⬇️ Get the .gba file</button>
    <p class="hint" style="text-align:center;margin-top:16px">Building happens on GitHub's computers. It takes about 10–20 minutes. You can leave the app while it builds.</p>
    <div class="gap"></div><button class="btn ghost" id="discBtn">Disconnect</button>`;

  let latest = null;
  async function refresh() {
    clearTimeout(poll);
    try {
      const [runs, info] = await Promise.all([
        gh(repoPath() + '/actions/runs?per_page=1'),
        gh(repoPath() + '/contents/build.json?ref=rom', { accept: 'application/vnd.github.raw' }).catch(() => null),
      ]);
      latest = info;
      const run = runs.workflow_runs[0];
      const set = (em, t, s) => { $('#stEm', el).textContent = em; $('#stT', el).textContent = t; $('#stS', el).textContent = s; };
      if (run && run.status !== 'completed') {
        set('🔨', 'Building your game…', `Started ${ago(run.created_at)} · “${run.display_title}”. This page updates by itself.`);
        poll = setTimeout(refresh, 15000);
      } else if (run && run.conclusion === 'failure') {
        set('❌', 'The last build had a problem', `${ago(run.updated_at)}. ${info ? 'Your last working ROM can still be played.' : ''}`);
        $('#st', el).onclick = () => window.open(run.html_url, '_blank');
        $('#stS', el).textContent += ' Tap here to see what went wrong.';
      } else if (info) set('✅', 'Your ROM is ready', `Built ${ago(info.built)} · “${info.message}”`);
      else set('🕐', 'No ROM yet', 'Tap Build to make the first one.');
      $('#playBtn2', el).disabled = !info; $('#dlBtn', el).disabled = !info;
    } catch (e) {
      $('#stEm', el).textContent = '⚠️'; $('#stT', el).textContent = e.status === 401 ? 'Your key stopped working' : "Couldn't reach GitHub";
      $('#stS', el).textContent = e.status === 401 ? 'Tap Disconnect and connect again with a new key.' : 'Check your internet and try again.';
    }
  }

  async function getRom() {
    const cached = await idbGet('rom').catch(() => null);
    if (cached && latest && cached.commit === latest.commit) return cached.data;
    toast('Downloading your game… (about 32 MB)');
    const r = await gh(repoPath() + '/contents/asterra.gba?ref=rom', { accept: 'application/vnd.github.raw', raw: true });
    const data = await r.arrayBuffer();
    await idbPut('rom', { commit: latest ? latest.commit : '', data }).catch(() => {});
    return data;
  }
  $('#playBtn2', el).onclick = async () => {
    buzz();
    try { await getRom(); go('emu'); } catch (e) { toast("Couldn't download the game. Try again."); }
  };
  $('#dlBtn', el).onclick = async () => {
    buzz();
    try { const d = await getRom(); shareFile(new File([d], 'asterra.gba', { type: 'application/octet-stream' })); } catch (e) { toast("Couldn't download the game. Try again."); }
  };
  $('#buildBtn', el).onclick = async () => {
    buzz();
    if (!(await ask('Send your phone drawings, Pokémon and maps to your game and build a new ROM?', 'Build it'))) return;
    const b = $('#buildBtn', el); b.disabled = true; b.textContent = '📤 Sending your changes…';
    try {
      const sent = await sendToGame();
      if (!sent) await gh(repoPath() + '/actions/workflows/build.yml/dispatches', { method: 'POST', body: { ref: 'main' } });
      toast('Build started! 🔨'); confetti();
      setTimeout(refresh, 4000);
    } catch (e) { toast('Something went wrong: ' + (e.status || e.message)); }
    b.disabled = false; b.textContent = '🔨 Build with my phone changes';
  };
  $('#discBtn', el).onclick = async () => {
    if (!(await ask('Disconnect from your game on this phone?', 'Disconnect', true))) return;
    const c = ghCfg(); delete c.token; ghSave(c); replace('game');
  };
  refresh();
  return el;
};

function connectView(body) {
  body.innerHTML = `
    <div class="empty" style="padding:10px 6px 18px"><span class="em">🎮</span><b>Connect your game</b>Do this once. Then you can build and play your real ROM from your phone.</div>
    <div class="card steps"><b>1. Make a key on GitHub</b><small>Tap the button. Sign in if asked.<br>
      • <b>Token name:</b> Asterra Pocket<br>• <b>Expiration:</b> 1 year (or what you like)<br>
      • <b>Repository access:</b> Only select repositories → <b>asterra-game</b><br>
      • <b>Permissions → Repository:</b> Contents = <b>Read and write</b>, Actions = <b>Read and write</b><br>
      • Tap <b>Generate token</b> and copy it.</small>
      <button class="btn" id="openGh">🔑 Open GitHub</button></div>
    <div class="gap"></div>
    <div class="card steps"><b>2. Paste the key here</b><small>It stays on this phone only.</small>
      <input id="tok" type="password" autocomplete="off" placeholder="github_pat_…"><button class="btn main" id="conn">Connect</button></div>`;
  $('#openGh', body).onclick = () => window.open('https://github.com/settings/personal-access-tokens/new', '_blank');
  $('#conn', body).onclick = async () => {
    const t = $('#tok', body).value.trim(); if (!t) return toast('Paste your key first');
    const c = ghCfg(); c.token = t; c.repo = c.repo || DEFAULT_REPO; ghSave(c);
    try { await gh(repoPath()); confetti(); toast('Connected! 🎉'); replace('game'); }
    catch (e) { delete c.token; ghSave(c); toast(e.status === 404 ? "That key can't see asterra-game. Check step 1." : "That key didn't work. Check step 1."); }
  };
}

/* ---------- send the phone's work into the game repo (asterra/pocket/) ---------- */
async function sendToGame() {
  const { files, pngs } = makePack();
  for (const [n, b] of pngs) files.push([n, await blobBytes(await b)]);
  if (typeof realMapFiles === 'function') files.push(...realMapFiles());
  if (typeof castFiles === 'function') files.push(...await castFiles());
  const ref = await gh(repoPath() + '/git/ref/heads/main');
  const head = await gh(repoPath() + '/git/commits/' + ref.object.sha);
  const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  const tree = [];
  for (const [name, data] of files) {
    const blob = await gh(repoPath() + '/git/blobs', { method: 'POST', body: { content: b64(data), encoding: 'base64' } });
    tree.push({ path: 'asterra/pocket/' + name, mode: '100644', type: 'blob', sha: blob.sha });
  }
  const t = await gh(repoPath() + '/git/trees', { method: 'POST', body: { base_tree: head.tree.sha, tree } });
  if (t.sha === head.tree.sha) return false; // nothing changed
  const c = await gh(repoPath() + '/git/commits', { method: 'POST', body: { message: 'Phone changes from Asterra Pocket', tree: t.sha, parents: [ref.object.sha] } });
  await gh(repoPath() + '/git/refs/heads/main', { method: 'PATCH', body: { sha: c.sha } });
  return true;
}

/* ---------- play the real ROM inside the app ---------- */
SCREENS.emu = () => {
  const el = h(`<div class="screen emu"><div class="top"><button class="iconbtn" id="backBtn" aria-label="Back">←</button><h1>Asterra</h1></div>
    <iframe src="emulator.html" allow="autoplay; fullscreen; gamepad" title="Game"></iframe></div>`);
  $('#backBtn', el).onclick = back;
  return el;
};

startApp();
