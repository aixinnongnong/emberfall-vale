// Emberfall Vale — the authored geography of the vale.
//
// Pure data plus two lookup helpers: where everything is, while other
// modules decide how it is drawn and simulated. Moving a town means
// editing one line here, and renderer, minimap, quest tracker and NPC
export const REGIONS = [
  {
    id: 'emberfields', name: 'Emberfields',
    x: 1250, y: 1150, w: 1950, h: 2450,
    ground: '#c9a24d', groundDark: '#a97f36', accent: '#e8762c', tree: '#7a8c2f',
    desc: 'Amber grasslands warmed by the old crater, dotted with farms and lantern posts.',
  },
  {
    id: 'pinewatch', name: 'Pinewatch',
    x: 0, y: 0, w: 1500, h: 1250,
    ground: '#3f6b3a', groundDark: '#2e522c', accent: '#9fd08a', tree: '#1f4a2e',
    desc: 'A deep pine forest where the watchtower bells answer the woodcutters\u2019 axes.',
  },
  {
    id: 'highmere', name: 'Highmere Peaks',
    x: 1500, y: 0, w: 1700, h: 1150,
    ground: '#8d8aa3', groundDark: '#6d6a82', accent: '#cfd4ea', tree: '#4c5a6e',
    desc: 'Grey-violet heights of scree, shrine bells and thin, bright air.',
  },
  {
    id: 'old-capital', name: 'Old Capital Ruins',
    x: 3200, y: 0, w: 1600, h: 1350,
    ground: '#9a9186', groundDark: '#776e62', accent: '#d8c9a3', tree: '#5f6b4a',
    desc: 'Ash-pale streets and fallen colonnades of the capital the river took.',
  },
  {
    id: 'drowned-coast', name: 'Drowned Coast',
    x: 0, y: 1250, w: 1250, h: 2350,
    ground: '#c2b280', groundDark: '#8fae9b', accent: '#2e8b8b', tree: '#3e7d5a',
    desc: 'Teal shallows and wet sand where drowned bells still toll under the tide.',
  },
  {
    id: 'saltmarsh', name: 'Saltmarsh',
    x: 3200, y: 1350, w: 1600, h: 2250,
    ground: '#d9d3b8', groundDark: '#a9b08a', accent: '#f2ead2', tree: '#6e8a5a',
    desc: 'Pale salt flats and mossy channels that glitter white at noon.',
  },
];
export const TOWNS = [
  {
    id: 'lanternford', name: 'Lanternford', x: 2150, y: 2050, radius: 230,
    roof: '#d98a2b', wall: '#f0e0c0', seed: 1101,
    desc: 'The vale\u2019s crossroads town, lit by amber lanterns that never quite go out.',
  },
  {
    id: 'pinehold', name: 'Pinehold', x: 750, y: 650, radius: 230,
    roof: '#5a7d4a', wall: '#e3d3ae', seed: 2202,
    desc: 'A timber town of sawyers and resin-tappers under the tall pines.',
  },
  {
    id: 'tidehaven', name: 'Tidehaven', x: 620, y: 2050, radius: 230,
    roof: '#2e8b8b', wall: '#efe6d0', seed: 3303,
    desc: 'Fisherfolk mend nets beside a harbour the tide half-owns.',
  },
  {
    id: 'highmere-post', name: 'Highmere Post', x: 2350, y: 620, radius: 230,
    roof: '#7a6a9a', wall: '#ddd6c8', seed: 4404,
    desc: 'A mountain waystation where couriers swap horses and weather stories.',
  },
  {
    id: 'saltgate', name: 'Saltgate', x: 3950, y: 2350, radius: 230,
    roof: '#c2b280', wall: '#f5efdd', seed: 5505,
    desc: 'Salt merchants weigh white harvests behind a gate of bleached timber.',
  },
];
export const LANDMARKS = [
  { id: 'gullspire', name: 'Gullspire Lighthouse', kind: 'lighthouse', x: 320, y: 1500,
    desc: 'Its lamp once guided ships through water that is now mostly marsh.' },
  { id: 'windmill', name: 'Windmill of Three Sails', kind: 'windmill', x: 2750, y: 1750,
    desc: 'Three sails, never four — the fourth was traded to the wind long ago.' },
  { id: 'watchtower', name: 'Watchtower of Pinewatch', kind: 'watchtower', x: 1150, y: 420,
    desc: 'From its top, every smoke column in the pine forest can be counted.' },
  { id: 'standing-stones', name: 'Standing Stones of Dawn', kind: 'stones', x: 1750, y: 1350,
    desc: 'Nine stones that hum faintly in the first minute of sunrise.' },
  { id: 'veilfall', name: 'Veilfall Waterfall', kind: 'waterfall', x: 2850, y: 850,
    desc: 'A white veil of water pouring off the Highmere shelf into the river.' },
  { id: 'cathedral', name: 'Sunken Cathedral', kind: 'cathedral', x: 4300, y: 650,
    desc: 'The old capital\u2019s great church, its nave open to the sky and the rain.' },
  { id: 'aqueduct', name: 'Broken Aqueduct', kind: 'aqueduct', x: 3550, y: 1150,
    desc: 'Arches that carried mountain water to a city that no longer drinks.' },
  { id: 'salt-pans', name: 'Salt Pans of Mirra', kind: 'saltpans', x: 4350, y: 2950,
    desc: 'Mirror-flat pans where the marsh gives up its white harvest.' },
  { id: 'bell-tower', name: 'Drowned Bell Tower', kind: 'belltower', x: 850, y: 2950,
    desc: 'Only the bell chamber clears the shallows; it tolls when storms gather.' },
  { id: 'sawmill', name: 'Old Sawmill', kind: 'sawmill', x: 450, y: 950,
    desc: 'Its great wheel still turns, though no one remembers ordering the timber.' },
  { id: 'shrine', name: 'Highmere Shrine', kind: 'shrine', x: 2050, y: 350,
    desc: 'A wind-scoured shrine where travellers leave ribbons for safe descents.' },
  { id: 'crater', name: 'Emberfall Crater', kind: 'crater', x: 2450, y: 3050,
    desc: 'Where the falling ember struck, and where the World Lantern waits.' },
];
export const ROADS = [
  [{ x: 2150, y: 2050 }, { x: 1850, y: 1650 }, { x: 1500, y: 1250 },
   { x: 1150, y: 950 }, { x: 750, y: 650 }],
  [{ x: 2150, y: 2050 }, { x: 1700, y: 2150 }, { x: 1250, y: 2200 },
   { x: 620, y: 2050 }],
  [{ x: 2150, y: 2050 }, { x: 2050, y: 1650 }, { x: 2150, y: 1200 },
   { x: 2300, y: 900 }, { x: 2350, y: 620 }],
  [{ x: 2150, y: 2050 }, { x: 2450, y: 2150 }, { x: 2950, y: 2250 },
   { x: 3450, y: 2300 }, { x: 3950, y: 2350 }],
  [{ x: 2350, y: 620 }, { x: 2850, y: 700 }, { x: 3400, y: 680 },
   { x: 3900, y: 640 }, { x: 4300, y: 650 }],
  [{ x: 3950, y: 2350 }, { x: 4100, y: 2650 }, { x: 4350, y: 2950 }],
  [{ x: 750, y: 650 }, { x: 950, y: 540 }, { x: 1150, y: 420 }],
  [{ x: 620, y: 2050 }, { x: 470, y: 1800 }, { x: 320, y: 1500 }],
  [{ x: 2150, y: 2050 }, { x: 2250, y: 2450 }, { x: 2350, y: 2750 },
   { x: 2450, y: 3050 }],
];
export const RIVER = [
  { x: 2850, y: 850 }, { x: 2780, y: 1200 }, { x: 2620, y: 1550 },
  { x: 2520, y: 1900 }, { x: 2400, y: 2220 }, { x: 2280, y: 2550 },
  { x: 2080, y: 2820 }, { x: 1920, y: 2980 },
];
/** The lake the river feeds; an ellipse, wider than it is tall. */
export const LAKE = { x: 1550, y: 3000, rx: 430, ry: 260 };
/**
 * Bridges where roads cross the river: the Saltgate road east of
 * Lanternford, the pilgrim road south, and the old capital road near
 * Veilfall. `angle` aligns the deck with the road, `length` spans it.
 */
export const BRIDGES = [
  { x: 2420, y: 2140, angle: 0.18, length: 190 },
  { x: 2285, y: 2520, angle: 1.32, length: 180 },
  { x: 2835, y: 820, angle: 0.1, length: 170 },
];
export const BEACONS = [
  { id: 'beacon-gullspire', name: 'Gullspire Beacon', x: 320, y: 1500 },
  { id: 'beacon-highmere', name: 'Highmere Beacon', x: 2050, y: 350 },
  { id: 'beacon-windmill', name: 'Windmill Beacon', x: 2750, y: 1750 },
  { id: 'beacon-crater', name: 'Crater Beacon', x: 2450, y: 3050 },
  { id: 'beacon-saltpans', name: 'Salt Pan Beacon', x: 4350, y: 2950 },
];
export const QUESTS = [
  {
    id: 'oil-for-the-windmill', title: 'Oil for the Windmill', type: 'deliver',
    brief: 'The miller\u2019s three sails have stopped for want of lamp oil.',
    objective: 'Carry the oil to the Windmill of Three Sails',
    reward: 30, giver: 'Maren the Chandler',
    target: { x: 2750, y: 1750, label: 'Windmill of Three Sails' },
    doneText: 'The sails creak, catch, and turn. The miller pays with a grin.',
  },
  {
    id: 'relight-gullspire', title: 'Relight Gullspire', type: 'beacon',
    brief: 'Ships still steer by a lighthouse that has been dark for a year.',
    objective: 'Light the beacon at Gullspire Lighthouse',
    reward: 40, giver: 'Old Tam, Tidehaven',
    target: { x: 320, y: 1500, label: 'Gullspire Lighthouse' },
    doneText: 'Gullspire blooms with light, and gulls scatter like sparks.',
  },
  {
    id: 'the-lost-shepherd', title: 'The Lost Shepherd', type: 'talk',
    brief: 'A shepherd has not come down from the standing stones in days.',
    objective: 'Find the shepherd at the Standing Stones of Dawn',
    reward: 35, giver: 'Lanternford notice board', npcId: 'shepherd',
    target: { x: 1750, y: 1350, label: 'Standing Stones of Dawn' },
    doneText: 'He was only listening to the stones hum. He walks home whistling.',
  },
  {
    id: 'moonherbs', title: 'Moonherbs of the Saltmarsh', type: 'gather',
    brief: 'Moonherbs bloom pale in the marsh; the Saltgate healer needs five.',
    objective: 'Gather 5 moonherbs in the Saltmarsh',
    reward: 45, giver: 'Healer Sella of Saltgate',
    gatherPoints: [
      { x: 3750, y: 2800 }, { x: 3900, y: 2950 }, { x: 4050, y: 2820 },
      { x: 4150, y: 3050 }, { x: 3850, y: 3100 },
    ],
    target: { x: 3750, y: 2800, label: 'Saltmarsh' },
    doneText: 'Five moonherbs, cool and silver in your satchel.',
  },
  {
    id: 'herbs-for-saltgate', title: 'Herbs for Saltgate', type: 'deliver',
    brief: 'Fresh moonherbs fade by morning; get them to Saltgate quickly.',
    objective: 'Deliver the moonherbs to Saltgate',
    reward: 40, giver: 'Your own conscience',
    target: { x: 3950, y: 2350, label: 'Saltgate' },
    doneText: 'Healer Sella brews at once. The whole street smells of mint and rain.',
  },
  {
    id: 'flame-on-highmere', title: 'Flame on Highmere', type: 'beacon',
    brief: 'The shrine beacon answers Gullspire; light it and join the chain.',
    objective: 'Light the beacon at the Highmere Shrine',
    reward: 55, giver: 'Courier-keeper Bessa',
    target: { x: 2050, y: 350, label: 'Highmere Shrine' },
    doneText: 'Two flames now speak across the vale, coast to mountain.',
  },
  {
    id: 'the-archivist', title: 'The Archivist of the Drowned Capital',
    type: 'escort',
    brief: 'An archivist still catalogues the Sunken Cathedral, alone.',
    objective: 'Escort the archivist to the Broken Aqueduct',
    reward: 70, giver: 'Highmere Post ledger', npcId: 'archivist',
    target: { x: 4300, y: 650, label: 'Sunken Cathedral' },
    escortTo: { x: 3550, y: 1150, label: 'Broken Aqueduct' },
    doneText: 'She locks the archive gate behind her and breathes free air.',
  },
  {
    id: 'world-lantern', title: 'Light the World Lantern', type: 'final',
    brief: 'Every beacon lit, every road walked. One light remains.',
    objective: 'Light the World Lantern at Emberfall Crater',
    reward: 120, giver: 'The vale itself',
    target: { x: 2450, y: 3050, label: 'Emberfall Crater' },
    doneText: 'The World Lantern rises, and the whole vale glows like a held ember.',
  },
];
/** Hidden ember shards scattered across the vale for explorers. */
export const SHARD_COUNT = 40;
export const NPC_DEFS = [
  { id: 'maren', name: 'Maren', role: 'Chandler', home: { x: 2080, y: 1980 }, wander: 90, color: '#d98a2b',
    lines: ['Lamp oil, candles, wicks — if it burns, I sell it.', 'The windmill owes me for three barrels. Three!'] },
  { id: 'bram', name: 'Bram', role: 'Stablehand', home: { x: 2260, y: 2140 }, wander: 70, color: '#8a5a33',
    lines: ['Your horse has opinions about the Saltgate road. All bad.', 'Brush first, saddle second. Always.'] },
  { id: 'odile', name: 'Odile', role: 'Baker', home: { x: 2150, y: 1960 }, wander: 60, color: '#e8c87a',
    lines: ['Ember-rolls, still warm from the stone oven.', 'Lanternford runs on bread and gossip, in that order.'] },
  { id: 'fenn', name: 'Fenn', role: 'Notice-keeper', home: { x: 2180, y: 2070 }, wander: 50, color: '#6e8a5a',
    lines: ['Every quest in the vale starts as a note on my board.', 'Read the board, mind the board, thank the board.'] },
  { id: 'halvard', name: 'Halvard', role: 'Sawyer', home: { x: 720, y: 620 }, wander: 100, color: '#5a7d4a',
    lines: ['Pinehold timber built half the vale, and we\u2019re proud of it.', 'Mind the resin. It never washes out. Ever.'] },
  { id: 'pippa', name: 'Pippa', role: 'Resin-tapper', home: { x: 800, y: 700 }, wander: 120, color: '#9fd08a',
    lines: ['The pines sing when the wind is right. Listen.', 'I tapped a tree that hummed back once. Once.'] },
  { id: 'old-tam', name: 'Old Tam', role: 'Retired keeper', home: { x: 600, y: 1980 }, wander: 80, color: '#2e8b8b',
    lines: ['Forty years I kept Gullspire. The dark there is wrong.', 'Light her again and I\u2019ll sleep through a whole night.'] },
  { id: 'sanna', name: 'Sanna', role: 'Net-mender', home: { x: 660, y: 2120 }, wander: 90, color: '#4f9fd8',
    lines: ['The tide brings nets, bottles, and once, a piano.', 'Drowned bells mean storm. Mark my words.'] },
  { id: 'bessa', name: 'Bessa', role: 'Courier-keeper', home: { x: 2320, y: 590 }, wander: 70, color: '#7a6a9a',
    lines: ['Post goes out at dawn, weather or no weather.', 'The shrine beacon has been cold too long, friend.'] },
  { id: 'korin', name: 'Korin', role: 'Horse trader', home: { x: 2400, y: 670 }, wander: 80, color: '#a97f36',
    lines: ['Mountain horses: small, stubborn, unkillable.', 'No, I will not trade for a haunted saddle again.'] },
  { id: 'sella', name: 'Sella', role: 'Healer', home: { x: 3920, y: 2300 }, wander: 70, color: '#c2b280',
    lines: ['Moonherbs, marsh-mint, salt poultices — I cure most things.', 'The marsh gives generously, if you ask at dusk.'] },
  { id: 'dain', name: 'Dain', role: 'Salt merchant', home: { x: 3990, y: 2400 }, wander: 90, color: '#e8e0c8',
    lines: ['Salt is just the sea, remembering itself.', 'Mirra pans yield the whitest harvest in the vale.'] },
  { id: 'shepherd', name: 'Wren the Shepherd', role: 'Shepherd', home: { x: 1780, y: 1390 }, wander: 130, color: '#b8c98a',
    lines: ['Oh! People. The stones were humming a new tune.', 'My flock is fine. I just lost track of the days.', 'Tell Lanternford I\u2019ll be down by supper.'] },
  { id: 'archivist', name: 'Archivist Ilse', role: 'Archivist', home: { x: 4300, y: 690 }, wander: 60, color: '#cfd4ea',
    lines: ['Mind the catalogues. The rain has opinions about them.', 'The capital drowned, but its library refuses to.', 'Walk me to the aqueduct and I\u2019ll call it a holiday.'] },
  { id: 'miller-joss', name: 'Joss', role: 'Miller', home: { x: 2750, y: 1810 }, wander: 80, color: '#e8762c',
    lines: ['Three sails is plenty. Four is showing off.', 'No oil, no flour. It\u2019s a simple economy.'] },
  { id: 'watcher-rue', name: 'Rue', role: 'Watchkeeper', home: { x: 1150, y: 470 }, wander: 60, color: '#3f6b3a',
    lines: ['I count smoke columns. Today: eleven. All friendly.', 'The forest is quiet. I distrust quiet, politely.'] },
  { id: 'pilgrim-ana', name: 'Ana', role: 'Pilgrim', home: { x: 2050, y: 410 }, wander: 90, color: '#f2ead2',
    lines: ['I leave a ribbon for every safe descent.', 'The shrine wind takes worries. Try it.'] },
  { id: 'panworker-mirra', name: 'Mirra', role: 'Pan-worker', home: { x: 4320, y: 2900 }, wander: 110, color: '#ffffff',
    lines: ['My grandmother named these pans. I just rake them.', 'At noon the flats are too bright to look at. Beautiful.'] },
  { id: 'bell-ringer', name: 'Tobias', role: 'Bell-ringer', home: { x: 880, y: 2900 }, wander: 90, color: '#8fae9b',
    lines: ['The drowned bell tolls itself. I just listen.', 'Storm coming when it rings twice.'] },
  { id: 'sawyer-greta', name: 'Greta', role: 'Millwright', home: { x: 480, y: 1000 }, wander: 80, color: '#776e62',
    lines: ['The old wheel turns for no one. I oil it anyway.', 'Timber remembers the forest. So do I.'] },
  { id: 'ferryman', name: 'Lio', role: 'Ferryman', home: { x: 1500, y: 2760 }, wander: 100, color: '#3d7ea6',
    lines: ['Lake crossings, fair price, no questions about the singing.', 'The water glows a little at night. Harmless. Mostly.'] },
  { id: 'crater-keeper', name: 'Ember-Keeper Sova', role: 'Crater keeper', home: { x: 2450, y: 2980 }, wander: 70, color: '#e85d2a',
    lines: ['The crater breathes warm. It has since the fall.', 'When every beacon burns, the Lantern will know.'] },
  { id: 'road-warden', name: 'Warden Cas', role: 'Road warden', home: { x: 3100, y: 2280 }, wander: 160, color: '#c9a24d',
    lines: ['Roads keep themselves, if someone walks them.', 'Bridge timbers checked. You may pass, traveller.'] },
  { id: 'stone-reader', name: 'Professor Yule', role: 'Stone-reader', home: { x: 3550, y: 1200 }, wander: 90, color: '#9a9186',
    lines: ['The aqueduct arches spell a word. I nearly have it.', 'Ruins are just books that fell over.'] },
];
/**
 * Which region contains a point? First match wins, so Emberfields (listed
 * first) claims its overlap with Pinewatch. Points outside every
 * rectangle fall back to Emberfields so callers always get a palette.
 */
export function regionAt(x, y) {
  for (const region of REGIONS) {
    if (x >= region.x && x < region.x + region.w &&
        y >= region.y && y < region.y + region.h) {
      return region;
    }
  }
  return REGIONS[0];
}
/**
 * The town whose built-up radius contains a point, or null in the wilds.
 * Used for the entering-town banner and keeping wild scenery out of
 * market squares.
 */
export function townAt(x, y) {
  for (const town of TOWNS) {
    const dx = x - town.x;
    const dy = y - town.y;
    if (dx * dx + dy * dy <= town.radius * town.radius) return town;
  }
  return null;
}
