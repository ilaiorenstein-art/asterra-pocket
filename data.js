// Static data for Asterra Pocket
const TYPES = {
  Normal:'#9fa19f', Fire:'#e62829', Water:'#2980ef', Grass:'#3fa129', Electric:'#f4c000', Ice:'#3dcef3',
  Fighting:'#ff8000', Poison:'#9141cb', Ground:'#915121', Flying:'#81b9ef', Psychic:'#ef4179', Bug:'#91a119',
  Rock:'#afa981', Ghost:'#704170', Dragon:'#5060e1', Dark:'#624d4e', Steel:'#60a1b8', Fairy:'#ef70ef'
};

const STATS = [['hp','HP'],['atk','Attack'],['def','Defense'],['spa','Sp. Atk'],['spd','Sp. Def'],['spe','Speed']];

// What you can draw. frames = named frames; preview = frame order for the play button
const TEMPLATES = [
  {kind:'front', em:'🐉', name:'Pokémon (front)', w:64, h:64, hint:'64 × 64 · how it looks to you in battle'},
  {kind:'back',  em:'🦎', name:'Pokémon (back)',  w:64, h:64, hint:'64 × 64 · your side of the battle'},
  {kind:'trainer',em:'🧢', name:'Trainer',        w:64, h:64, hint:'64 × 64 · the big picture before a battle'},
  {kind:'walker',em:'🚶', name:'Walking person',  w:16, h:32, hint:'16 × 32 · walks around the map',
    frames:['Front','Back','Side','Front step 1','Front step 2','Back step 1','Back step 2','Side step 1','Side step 2'],
    preview:[3,0,4,0]},
  {kind:'portrait',em:'🙂', name:'Talking portrait', w:80, h:80, hint:'80 × 80 · close-up for cutscenes',
    frames:['Normal','Talking'], preview:[0,1]},
  {kind:'item',  em:'🎒', name:'Item icon',       w:24, h:24, hint:'24 × 24 · shows in your bag'},
  {kind:'tile',  em:'🟩', name:'Map tile',        w:16, h:16, hint:'16 × 16 · a piece of the world'},
  {kind:'object',em:'🌳', name:'Map object',      w:32, h:32, hint:'32 × 32 · a tree, rock or sign · see-through parts keep the ground under it'},
];

// Starter palettes (slot 0 is always "see-through")
const PALETTES = {
  'Classic': ['#98c8b8','#f8f8f8','#d8d8d8','#a0a0a0','#585858','#202020','#f8d0a0','#d89870','#a85838','#f86048','#b02828','#f8d830','#58b858','#287838','#58a0f8','#2850a8'],
  'Fire':    ['#98c8b8','#fff8e0','#ffe080','#ffb040','#f87020','#d03818','#902010','#481008','#f8d0a0','#c88858','#704028','#f8f8f8','#a0a0a0','#505050','#202020','#ffd8f0'],
  'Water':   ['#98c8b8','#f0f8ff','#b8e0f8','#78b8f0','#4888e0','#2858b8','#183080','#081848','#f8f0c0','#d8c078','#988048','#f8f8f8','#a0a0a0','#505050','#202020','#f8a0b8'],
  'Grass':   ['#98c8b8','#f0fff0','#c0f0a0','#88d868','#50b040','#308828','#205818','#103008','#f8e8a0','#d8a858','#985830','#f8f8f8','#a8a8a8','#505050','#202020','#f888a8'],
  'Spooky':  ['#98c8b8','#f8f0ff','#d0b8f8','#a080e0','#7050b8','#483088','#281858','#100830','#f8f8a0','#f8c040','#c06818','#e8f8f8','#90a8b0','#485058','#181820','#ff5878'],
};

const MOVES = `Absorb Acid Acrobatics Aerial-Ace Air-Slash Amnesia Ancient-Power Aqua-Jet Aqua-Tail Astonish Aura-Sphere Bite Blaze-Kick Blizzard Body-Slam Bounce Brave-Bird Brick-Break Bubble Bubble-Beam Bug-Bite Bulk-Up Bullet-Seed Calm-Mind Charm Confuse-Ray Confusion Crunch Cut Dark-Pulse Dazzling-Gleam Defense-Curl Dig Disarming-Voice Double-Kick Double-Team Dragon-Breath Dragon-Claw Dragon-Dance Dragon-Pulse Drain-Punch Draining-Kiss Drill-Peck Dynamic-Punch Earth-Power Earthquake Ember Energy-Ball Extrasensory Extreme-Speed Fairy-Wind Fake-Out Feint-Attack Fire-Blast Fire-Fang Fire-Punch Fire-Spin Flail Flame-Charge Flame-Wheel Flamethrower Flare-Blitz Flash-Cannon Fly Focus-Blast Foul-Play Fury-Attack Fury-Swipes Giga-Drain Glare Growl Growth Gust Harden Headbutt Heat-Wave Hex Hidden-Power High-Jump-Kick Horn-Attack Hurricane Hydro-Pump Hyper-Beam Hyper-Voice Hypnosis Ice-Beam Ice-Fang Ice-Punch Ice-Shard Icy-Wind Iron-Defense Iron-Head Iron-Tail Leaf-Blade Leafage Leech-Life Leech-Seed Leer Lick Light-Screen Low-Kick Mach-Punch Magical-Leaf Mega-Drain Metal-Claw Moonblast Mud-Shot Mud-Slap Nasty-Plot Night-Shade Night-Slash Outrage Payback Peck Petal-Dance Pin-Missile Play-Rough Poison-Jab Poison-Powder Poison-Sting Pound Power-Gem Protect Psybeam Psychic Psyshock Quick-Attack Rain-Dance Rapid-Spin Razor-Leaf Recover Reflect Rest Roar Rock-Slide Rock-Throw Rock-Tomb Roost Sand-Attack Sandstorm Scald Scary-Face Scratch Screech Seed-Bomb Shadow-Ball Shadow-Claw Shadow-Sneak Signal-Beam Sing Slam Slash Sleep-Powder Sludge-Bomb Smokescreen Snarl Solar-Beam Spark Spore Stealth-Rock Steel-Wing Stomp Stone-Edge String-Shot Struggle-Bug Stun-Spore Sucker-Punch Sunny-Day Supersonic Surf Swift Swords-Dance Tackle Tail-Whip Take-Down Teleport Thunder Thunder-Fang Thunder-Punch Thunder-Wave Thunderbolt Thunder-Shock Toxic Tri-Attack Twister U-turn Vine-Whip Volt-Switch Water-Gun Water-Pulse Waterfall Whirlpool Will-O-Wisp Wing-Attack Withdraw Wrap X-Scissor Yawn Zen-Headbutt`.split(' ').map(s=>s.replace(/-/g,' '));

const ABILITIES = `Adaptability Battle-Armor Blaze Chlorophyll Clear-Body Compound-Eyes Cursed-Body Cute-Charm Damp Drizzle Drought Early-Bird Effect-Spore Flame-Body Flash-Fire Frisk Guts Huge-Power Hustle Hydration Hyper-Cutter Ice-Body Immunity Inner-Focus Insomnia Intimidate Iron-Fist Keen-Eye Levitate Lightning-Rod Limber Magic-Guard Marvel-Scale Moxie Multiscale Natural-Cure Oblivious Overgrow Own-Tempo Pickup Pixilate Poison-Point Pressure Prankster Rain-Dish Regenerator Rock-Head Rough-Skin Run-Away Sand-Veil Serene-Grace Shed-Skin Sheer-Force Shell-Armor Shield-Dust Simple Skill-Link Sniper Snow-Cloak Solar-Power Speed-Boost Static Steadfast Sturdy Swarm Swift-Swim Synchronize Technician Thick-Fat Tough-Claws Torrent Unaware Vital-Spirit Volt-Absorb Water-Absorb Water-Veil Wonder-Guard`.split(' ').map(s=>s.replace(/-/g,' '));

// First-launch tutorial cards
const WELCOME = [
  {em:'✨', t:'Welcome to Asterra Pocket', p:'Make the art and Pokémon for your own GBA game, right on your phone.'},
  {em:'🎨', t:'Draw pixel art', p:'Pick what you want to make. The app keeps it GBA-ready for you: right size, right colours.'},
  {em:'🐾', t:'Create Pokémon', p:'Give them a name, types, stats and moves, then add the sprites you drew.'},
  {em:'🗺️', t:'Build maps', p:'Paint towns and routes, add people and signs, then walk around them yourself.'},
  {em:'📦', t:'Send it to your PC', p:'One tap packs everything up. Your PC puts it into the game. Everything saves by itself.'},
];

// Coach marks per screen: [css selector, text]
const COACH = {
  home: [
    ['.tile.game','Your real game: build the ROM and play it.'],
    ['.tile.draw','Draw sprites, portraits, items and tiles.'],
    ['.tile.mon','Make your own Pokémon here.'],
    ['.tile.maps','Build towns and routes, then walk around them.'],
    ['.tile.share','When you are ready, pack everything up for your PC.'],
    ['#helpBtn','Lost? Tap ? on any screen to see the tips again.'],
  ],
  art: [
    ['#newArt','Tap here to start a new drawing.'],
  ],
  pick: [
    ['.tpl','Choose what to draw. The size is set for you, so it always fits the game.'],
  ],
  editor: [
    ['.stage','This is your canvas. Draw with one finger. Use two fingers (or the + and − buttons) to zoom and move.'],
    ['.palette','Your 16 colours. Tap one to use it. Tap it again to change it. The first one is see-through.'],
    ['.tools','Your tools: pen, eraser and fill. Undo and Redo fix mistakes.'],
    ['#moreBtn','More has extras: lines, boxes, mirror drawing, photo to sprite and more.'],
    ['#backBtn','Your art saves by itself. Tap back when you are done.'],
  ],
  mons: [
    ['#newMon','Tap here to create a new Pokémon.'],
  ],
  monEdit: [
    ['#f-name','Give it a name (up to 12 letters).'],
    ['.types','Tap one or two types.'],
    ['.sprites','Add the front and back sprites you drew.'],
  ],
  maps: [
    ['#realMaps','Open the real maps of your game (with the real tiles) and change them.'],
    ['#newMap','Or sketch a brand-new map here on your phone.'],
  ],
  mapEdit: [
    ['.modes','Three modes: Paint the ground, mark Walls, and place Things like people, signs, items and doors.'],
    ['.tilestrip','Pick a tile, then draw on the map with your finger. Two fingers move and zoom.'],
    ['#playBtn','Tap ▶ to walk around your map!'],
  ],
  realList: [
    ['#q','Type part of a map name to find it.'],
  ],
  realEdit: [
    ['.stage','Your real map. Draw with one finger, use two fingers to move and zoom.'],
    ['.tilestrip','Tiles this map uses most. Tap 🧩 All tiles to see every tile.'],
    ['.modes','🌳 Things puts your own drawings (trees, rocks, signs) on the map. 🚧 Walls picks where you can walk.'],
    ['#moreBtn','When you are happy, Build ROM puts your changes into the game.'],
  ],
  texList: [
    ['.texgrid','Tap a tile to redraw it: grass, path, water… It changes everywhere in your game.'],
  ],
  texEdit: [
    ['.stage','Draw on the big tile. The strip below shows it repeated, like on the ground.'],
    ['#pal','Tap a colour to draw with it. Tap it again to change the colour itself.'],
  ],
  packs: [
    ['#pl','Ready-made trees, signs and event ideas. Tap a pack to look inside.'],
    ['#paste','Got a pack from a friend? Paste it here.'],
  ],
  blocks: [
    ['.addblock','Add blocks to say what happens. They run from top to bottom.'],
    ['#try','Try it here on your phone before you build the game.'],
    ['#tpl','Not sure where to start? Pick a ready-made idea.'],
  ],
  trainers: [
    ['.big2','Make a trainer: a picture, a team of Pokémon and what they say.'],
  ],
  trainer: [
    ['#pic','Pick a picture from the game, or use your own 64 × 64 drawing.'],
    ['#team','Up to 6 Pokémon. Tap a name to swap it, use − and ＋ for the level.'],
    ['#intro','What they say before and after the battle.'],
  ],
  play: [
    ['.dpad','Hold an arrow to walk. Hold B to run.'],
    ['#aBtn','Press A to talk to people, read signs and pick up items.'],
    ['#lookBtn','Change how you look here.'],
  ],
  game: [
    ['#playBtn2','Play your real ROM right here in the app.'],
    ['#buildBtn','Sends what you made on the phone to your game and builds a new ROM.'],
    ['#dlBtn','Save the .gba to your phone to play it in your emulator app.'],
  ],
  share: [
    ['#exportBtn','Packs all your art and Pokémon into one file. Send it to your PC (email, Drive, cable…).'],
    ['#importBtn','Got a pack from your PC or another phone? Open it here.'],
  ],
};
