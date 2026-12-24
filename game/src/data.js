// Embermere Vale — story data: zones, valefolk, quests, items, honours.
// Everything the journal, dialog and map need to know about the world.
'use strict';
const WORLD_SIZE = 520;            // playable square, metres across
const ZONES = [
  { id:'village', name:'Embermere Village', sub:'HEARTH OF THE VALE', x:0,    z:96,   r:58 },
  { id:'meadow',  name:'Sunmeadow',         sub:'THE GOLDEN FIELDS',  x:-6,   z:6,    r:78 },
  { id:'forest',  name:'Pinewhisper Wood',  sub:'WHERE TREES REMEMBER',x:-148, z:26,  r:86 },
  { id:'lake',    name:'Mirror Lake',       sub:'STILL WATER, DEEP SECRETS', x:146, z:44, r:82 },
  { id:'snow',    name:'Frostcrown Peak',   sub:'THE ROOF OF THE VALE', x:-64, z:-162, r:96 },
  { id:'desert',  name:'The Ashen Dunes',   sub:'RUINS OF THE OLD KINGS', x:152, z:-138, r:96 },
  { id:'marsh',   name:'Lantern Marsh',     sub:'FOLLOW NO LIGHT BUT YOUR OWN', x:-168, z:-96, r:70 },
];
const BEACONS = [
  { id:'village', name:'Hearth Beacon',   x:14,   z:78,   zone:'Embermere Village' },
  { id:'forest',  name:'Pine Beacon',     x:-150, z:-6,   zone:'Pinewhisper Wood' },
  { id:'lake',    name:'Mirror Beacon',   x:118,  z:86,   zone:'Mirror Lake' },
  { id:'snow',    name:'Frost Beacon',    x:-64,  z:-196, zone:'Frostcrown Peak' },
  { id:'desert',  name:'Ash Beacon',      x:186,  z:-176, zone:'The Ashen Dunes' },
];
// Main quest chain. stage index lives in state.mainStage.
const MAIN_QUESTS = [
  { title:'The Dimming Vale',      desc:'Speak with Elder Maren by the village well.',            target:{x:4,z:92,label:'Elder Maren'} },
  { title:'First Flame',           desc:'Light the Hearth Beacon on the village green.',          target:{x:14,z:78,label:'Hearth Beacon'} },
  { title:'Whispers in the Pine',  desc:'Cross Sunmeadow west and light the Pine Beacon.',         target:{x:-150,z:-6,label:'Pine Beacon'} },
  { title:'Still Water',           desc:'Follow the east road to Mirror Lake. Light its beacon.', target:{x:118,z:86,label:'Mirror Beacon'} },
  { title:'The Roof of the Vale',  desc:'Climb Frostcrown Peak and light the Frost Beacon.',      target:{x:-64,z:-196,label:'Frost Beacon'} },
  { title:'Ashes of Kings',        desc:'Enter the Ashen Dunes. Light the Ash Beacon.',           target:{x:186,z:-176,label:'Ash Beacon'} },
  { title:'The Ash Warden',        desc:'Face the Ash Warden in the ruined court. End the dimming.', target:{x:150,z:-128,label:'Ruined Court'} },
  { title:'Dawn Over Embermere',   desc:'Return to Elder Maren. The vale is lit again.',           target:{x:4,z:92,label:'Elder Maren'} },
  { title:'Keeper of the Vale',    desc:'The beacons burn. Explore, fish, and help the valefolk.', target:null },
];
const SIDE_QUESTS = [
  { id:'herbs',   giver:'bram',  title:'Bitterroot for Bram',   desc:'Gather 4 bitterroot herbs in Sunmeadow for Bram the herbalist.', need:{item:'herb',n:4}, reward:{coins:35,xp:40} },
  { id:'wolves',  giver:'sella', title:'Wolves at the Fence',   desc:'Drive off 3 wolves prowling Pinewhisper Wood.',                   need:{kill:'wolf',n:3}, reward:{coins:60,xp:70} },
  { id:'fish',    giver:'pip',   title:'Pip\'s Big Catch',      desc:'Catch 3 fish from the Mirror Lake dock for Pip.',                 need:{item:'fish',n:3}, reward:{coins:45,xp:50} },
  { id:'crystals',giver:'orla',  title:'Frost Crystals',        desc:'Bring Orla 3 frost crystals from Frostcrown Peak.',               need:{item:'crystal',n:3}, reward:{coins:90,xp:90} },
  { id:'relics',  giver:'tomas', title:'Relics of the Old Kings',desc:'Recover 3 sun relics from the Ashen Dunes ruins.',               need:{item:'relic',n:3}, reward:{coins:110,xp:110} },
  { id:'slimes',  giver:'mira',  title:'Slimes in the Marsh',   desc:'Thin out 4 marsh slimes in Lantern Marsh.',                       need:{kill:'slime',n:4}, reward:{coins:55,xp:65} },
  { id:'letter',  giver:'maren', title:'A Letter North',        desc:'Carry Maren\'s letter to Orla at the Frostcrown camp.',           need:{deliver:'orla'}, reward:{coins:40,xp:60} },
  { id:'skeletons',giver:'tomas',title:'Bones That Walk',       desc:'Shatter 4 skeletons haunting the ruined court.',                  need:{kill:'skeleton',n:4}, reward:{coins:95,xp:100} },
];
const ITEMS = {
  potion:  { name:'Ember Potion', icon:'🧪', desc:'Restores 60 health. Press Q.', price:25, use:'heal' },
  tonic:   { name:'Frost Tonic',  icon:'❄️', desc:'Restores 120 health and stamina.', price:55, use:'heal2' },
  herb:    { name:'Bitterroot',   icon:'🌿', desc:'A sharp-smelling meadow herb. Brew at a campfire.', price:6 },
  fish:    { name:'Mirror Trout', icon:'🐟', desc:'Fresh from Mirror Lake. Cook at a campfire.', price:12 },
  meal:    { name:'Grilled Trout',icon:'🍽️', desc:'Restores 90 health.', price:30, use:'meal' },
  crystal: { name:'Frost Crystal',icon:'💎', desc:'Cold light trapped in ice.', price:40 },
  relic:   { name:'Sun Relic',    icon:'☀️', desc:'A golden disc of the old kings.', price:60 },
  arrow:   { name:'Arrows',       icon:'🏹', desc:'For the vale bow. Press K.', price:3 },
  key:     { name:'Brass Key',    icon:'🗝️', desc:'Opens the ruined court gate chest.', price:0 },
  charm:   { name:'Lantern Charm',icon:'🏮', desc:'+20 max health while carried.', price:120 },
  boots:   { name:'Wind Boots',   icon:'🥾', desc:'Run 15% faster while carried.', price:140 },
  sword2:  { name:'Dawnblade',    icon:'🗡️', desc:'Sword damage +8 while carried.', price:180 },
};
const NPCS = [
  { id:'maren', name:'Elder Maren', role:'Keeper of Embermere', x:4,   z:92,  color:0x7a4a8c, skin:0xe8b98d, hat:'hood' },
  { id:'bram',  name:'Bram',        role:'Herbalist',           x:-16, z:104, color:0x4a7a3a, skin:0xd9a06b, hat:'cap' },
  { id:'sella', name:'Sella',       role:'Hunter of the Pine',  x:-104,z:44,  color:0x5a4632, skin:0xc98a5a, hat:'hood' },
  { id:'pip',   name:'Pip',         role:'Fisher of Mirror Lake',x:104,z:64,  color:0x2e6b8a, skin:0xe8b98d, hat:'cap' },
  { id:'orla',  name:'Orla',        role:'Frostcrown Hermit',   x:-40, z:-132,color:0x9fc6d8, skin:0xf0c8a0, hat:'hood' },
  { id:'tomas', name:'Tomas',       role:'Relic Hunter',        x:118, z:-104,color:0xb07a3a, skin:0xb87a4e, hat:'cap' },
  { id:'mira',  name:'Mira',        role:'Marsh Lantern-Keeper',x:-150,z:-72, color:0x3a6b5a, skin:0xd9a06b, hat:'hood' },
  { id:'fen',   name:'Fenwick',     role:'Travelling Merchant', x:22,  z:108, color:0x8c3a3a, skin:0xe0aa7a, hat:'cap', shop:true },
  { id:'willa', name:'Willa',       role:'Stablehand',          x:-26, z:82,  color:0x6b5a8c, skin:0xf0c8a0, hat:'cap' },
  { id:'dain',  name:'Dain',        role:'Village Smith',       x:30,  z:92,  color:0x4a4a52, skin:0xc98a5a, hat:'none', shop:true },
];
const ACHIEVEMENTS = [
  { id:'first_light', icon:'🔥', name:'First Light',      desc:'Light your first beacon.' },
  { id:'all_beacons', icon:'🌅', name:'All Five Flames',  desc:'Light every beacon of the vale.' },
  { id:'warden',      icon:'👑', name:'Wardenfall',       desc:'Defeat the Ash Warden.' },
  { id:'explorer',    icon:'🧭', name:'Vale Walker',      desc:'Discover all seven regions.' },
  { id:'rider',       icon:'🐴', name:'Horsefriend',      desc:'Ride a horse across the vale.' },
  { id:'angler',      icon:'🎣', name:'Mirror Angler',    desc:'Catch 5 fish.' },
  { id:'slayer',      icon:'⚔️', name:'Monster Bane',     desc:'Defeat 25 monsters.' },
  { id:'helper',      icon:'🤝', name:'Friend of the Vale',desc:'Complete 4 side quests.' },
  { id:'rich',        icon:'◉',  name:'Full Pockets',     desc:'Hold 500 coins at once.' },
  { id:'level5',      icon:'⭐', name:'Seasoned',         desc:'Reach level 5.' },
  { id:'level10',     icon:'🌟', name:'Legend of Embermere',desc:'Reach level 10.' },
  { id:'night',       icon:'🌙', name:'Night Owl',        desc:'Survive until dawn after midnight.' },
  { id:'chef',        icon:'🍳', name:'Campfire Cook',    desc:'Cook or brew at a campfire 3 times.' },
  { id:'swimmer',     icon:'🏊', name:'Mirror Swimmer',   desc:'Swim across Mirror Lake.' },
];
// Dialog trees: node -> {text, choices:[{label, next|action}]}. Actions are
// interpreted by main.js (quest offers, shop, lore, gifts).
const DIALOGS = {
  maren: {
    start:{ text:'Wren. You feel it too, don\'t you? The beacons have gone dark, one by one, and the dusk comes earlier every day. The Ash Warden is awake in the dunes.', choices:[
      {label:'Tell me what to do.', next:'task'},
      {label:'What is the Ash Warden?', next:'warden'},
      {label:'I\'ll just look around first.', action:'close'} ]},
    warden:{ text:'An old king who would not die, bound in ash beneath the ruined court. While the beacons burned, he slept. Light them all, and his chains of light will hold him weak enough to face.', choices:[
      {label:'Then I\'ll light them.', next:'task'} ]},
    task:{ text:'Begin here: light the Hearth Beacon on the green, east of the well. Then follow the roads — pine, mirror, frost, ash. Take these coins, and mind the wolves after dark.', choices:[
      {label:'I won\'t let the vale go dark. (Accept)', action:'accept_main'},
      {label:'Any other work going?', action:'offer:letter'},
      {label:'Not yet.', action:'close'} ]},
    after:{ text:'The flames climb the sky again, Wren. Whatever road you take now, the vale walks it with you.', choices:[
      {label:'Thank you, Elder.', action:'close'} ]},
    mid:{ text:'The beacons you\'ve lit burn steady. Follow the golden route on your map — and rest at campfires when you must.', choices:[
      {label:'Any other work going?', action:'offer:letter'},
      {label:'On my way.', action:'close'} ]},
  },
  bram:{ start:{ text:'Mind the bitterroot, Wren — no, wait, you\'re not trampling it. Good. I brew ember potions from the stuff, but my knees won\'t carry me to Sunmeadow anymore.', choices:[
      {label:'I\'ll gather some for you.', action:'offer:herbs'},
      {label:'How do potions work?', next:'how'},
      {label:'Just passing.', action:'close'} ]},
    how:{ text:'Four bitterroot at any campfire brews a potion. Or buy them from Fenwick, if you enjoy overpaying.', choices:[{label:'Noted.', action:'close'}]} },
  sella:{ start:{ text:'Wolves, Wren. Bold ones, out of Pinewhisper. They took two of my snares and nearly took my leg. Thin the pack and I\'ll teach you the bow.', choices:[
      {label:'Consider it done.', action:'offer:wolves'},
      {label:'You\'d teach me the bow?', next:'bow'},
      {label:'Stay safe, Sella.', action:'close'} ]},
    bow:{ text:'A vale bow, yew and patience. Arrows from any merchant. Aim with your eyes, loose with K. But first — wolves.', choices:[{label:'Wolves first.', action:'offer:wolves'}]} },
  pip:{ start:{ text:'Shh. The trout are thinking. …You ever fish the Mirror? Stand on my dock, cast with E, and strike when the ring closes. Bring me three and I\'ll make it worth your while.', choices:[
      {label:'Three trout, coming up.', action:'offer:fish'},
      {label:'Any tips?', next:'tip'},
      {label:'Happy fishing.', action:'close'} ]},
    tip:{ text:'Dawn and dusk bite best. And cook them at a campfire — raw trout is a sad supper.', choices:[{label:'Thanks, Pip.', action:'close'}]} },
  orla:{ start:{ text:'A visitor, on Frostcrown, in this wind. Either brave or lost. The crystals here sing when the beacon is dark — bring me three and I\'ll pay in coin and counsel.', choices:[
      {label:'I\'ll fetch your crystals.', action:'offer:crystals'},
      {label:'Counsel first.', next:'counsel'},
      {label:'Just climbing through.', action:'close'} ]},
    counsel:{ text:'Skeletons fear the dawnblade. Slimes fear nothing, being mostly water and spite. And you — you should fear the cold less and the Warden more.', choices:[{label:'Understood.', action:'close'}]} },
  tomas:{ start:{ text:'Sun relics, friend! Golden discs of the old kings, scattered in the dunes. I pay handsomely, and I ask no questions about the skeletons guarding them.', choices:[
      {label:'I\'ll dig up three relics.', action:'offer:relics'},
      {label:'About those skeletons…', action:'offer:skeletons'},
      {label:'Another time.', action:'close'} ]} },
  mira:{ start:{ text:'Careful in my marsh, Wren. The lights here are not all mine. The slimes grow fat on lantern oil — thin them out and the path stays safe.', choices:[
      {label:'I\'ll thin the slimes.', action:'offer:slimes'},
      {label:'Whose lights are they?', next:'lights'},
      {label:'I\'ll watch my step.', action:'close'} ]},
    lights:{ text:'Travellers who followed the wrong glow. I keep mine amber. Remember: amber is home, blue is the marsh lying to you.', choices:[{label:'Amber is home.', action:'close'}]} },
  fen:{ start:{ text:'Fenwick, purveyor of potions, arrows and excellent decisions! Everything a beacon-lighter needs, priced almost fairly.', choices:[
      {label:'Show me your wares.', action:'shop'},
      {label:'Sell my finds.', action:'shop'},
      {label:'Just browsing the horizon.', action:'close'} ]} },
  dain:{ start:{ text:'Smithy\'s hot, Wren. Dawnblade steel, wind boots, lantern charms — I make gear that keeps heroes breathing. Coin talks.', choices:[
      {label:'Let me see the gear.', action:'shop'},
      {label:'Fine work, Dain.', action:'close'} ]} },
  willa:{ start:{ text:'That\'s Biscuit, our mare. Gentle as snowfall, fast as gossip. Press F beside her to ride — she\'ll carry you anywhere the road goes, and plenty of places it doesn\'t.', choices:[
      {label:'Hello, Biscuit.', action:'close'},
      {label:'Any riding tips?', next:'tip'} ]},
    tip:{ text:'Shift to gallop, space to hop fences. She won\'t swim, mind — horses have standards.', choices:[{label:'Fair enough.', action:'close'}]} },
};
const ENEMY_TYPES = {
  slime:   { name:'Marsh Slime', hp:34,  dmg:7,  speed:3.2, xp:14, coins:[3,9],   scale:1,   color:0x5ac86b },
  wolf:    { name:'Pine Wolf',   hp:52,  dmg:11, speed:6.4, xp:22, coins:[5,14],  scale:1,   color:0x6b6f78 },
  skeleton:{ name:'Court Skeleton',hp:78,dmg:14, speed:4.4, xp:34, coins:[10,24], scale:1,   color:0xe8e2d0 },
  golem:   { name:'Frost Golem', hp:150, dmg:20, speed:3.0, xp:70, coins:[25,50], scale:1.7, color:0xa8c8dc },
  warden:  { name:'The Ash Warden',hp:520,dmg:26,speed:4.0, xp:400,coins:[200,200],scale:2.6,color:0x3a3230 },
};
const SHOP_STOCK = {
  fen:  ['potion','tonic','arrow','herb','meal'],
  dain: ['sword2','boots','charm','potion','arrow'],
};
const LANDMARKS = [
  { name:'Embermere Village', x:0, z:96, icon:'⌂' }, { name:'Windmill Hill', x:-52, z:38, icon:'✦' },
  { name:'Mirror Lake Dock', x:104, z:60, icon:'⚓' }, { name:'Frostcrown Camp', x:-40, z:-132, icon:'▲' },
  { name:'Ruined Court', x:150, z:-128, icon:'♜' }, { name:'Lantern Marsh', x:-158, z:-84, icon:'🏮' },
  { name:'Old Stone Bridge', x:64, z:18, icon:'═' }, { name:'Pinewhisper Heart', x:-150, z:20, icon:'♣' },
];
