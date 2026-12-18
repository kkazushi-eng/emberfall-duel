// Emberfall Duel — the card pool, the four elements, and the campaign opponents.
// Every name, number and line of flavour here is original to this game.

export const ELEMENTS = {
  ember: { label: 'Ember', color: '#ff7a3c', deep: '#8f2d12', glow: 'rgba(255,122,60,.55)' },
  tide:  { label: 'Tide',  color: '#3fb6e8', deep: '#14507a', glow: 'rgba(63,182,232,.55)' },
  thorn: { label: 'Thorn', color: '#7ed957', deep: '#2c621e', glow: 'rgba(126,217,87,.5)' },
  stone: { label: 'Stone', color: '#e8b64c', deep: '#7a5514', glow: 'rgba(232,182,76,.55)' },
};

export const ABILITIES = {
  swift:  { label: 'Swift',  text: 'Attacks the turn it is played, and strikes first.' },
  shield: { label: 'Shield', text: 'Blocks the first damage it would take.' },
  drain:  { label: 'Drain',  text: 'Your hero heals for the damage it deals.' },
  blast:  { label: 'Blast',  text: 'When it attacks, deals 1 to enemy cards in adjacent lanes.' },
  thorns: { label: 'Thorns', text: 'Attackers take 1 damage back.' },
  rage:   { label: 'Rage',   text: 'Gains +2 Attack whenever it survives damage.' },
  mend:   { label: 'Mend',   text: 'On play: heal your hero.' },
  draw:   { label: 'Insight', text: 'On play: draw a card.' },
};

// id, name, cost, attack, health, element, rarity, ability (or null), ability amount, flavour
const RAW = [
  ['cinder-imp',     'Cinder Imp',      1, 2, 1, 'ember', 'common', 'swift',  0, 'It giggles as the curtains catch.'],
  ['ash-hound',      'Ash Hound',       2, 3, 2, 'ember', 'common', null,     0, 'It fetches sticks. The sticks are on fire.'],
  ['pyre-acolyte',   'Pyre Acolyte',    2, 2, 3, 'ember', 'rare',   'blast',  1, 'Every sermon ends with a bang.'],
  ['magma-brute',    'Magma Brute',     4, 5, 4, 'ember', 'common', null,     0, 'Hugs are strongly discouraged.'],
  ['ember-phoenix',  'Ember Phoenix',   5, 5, 3, 'ember', 'rare',   'swift',  0, 'Death is merely a change of outfit.'],
  ['cindermaw',      'Cindermaw Dragon',7, 8, 7, 'ember', 'epic',   'blast',  1, 'The mountain learned to breathe fire back.'],
  ['mist-sprite',    'Mist Sprite',     1, 1, 3, 'tide',  'common', 'mend',   2, 'A cool cloth for a fevered world.'],
  ['tidecaller',     'Tidecaller',      2, 2, 3, 'tide',  'rare',   'draw',   1, 'The sea answers in riddles and foam.'],
  ['coral-golem',    'Coral Golem',     3, 2, 6, 'tide',  'common', 'shield', 0, 'A reef that decided to walk.'],
  ['riptide-serpent','Riptide Serpent', 4, 4, 4, 'tide',  'rare',   'drain',  0, 'It drinks the strength from swimmers.'],
  ['pearl-oracle',   'Pearl Oracle',    3, 1, 4, 'tide',  'rare',   'mend',   4, 'She reads tomorrow in a single pearl.'],
  ['storm-leviathan','Storm Leviathan', 6, 6, 7, 'tide',  'epic',   'shield', 0, 'Sailors pray it is only weather.'],
  ['bramble-sprout', 'Bramble Sprout',  1, 1, 2, 'thorn', 'common', 'thorns', 1, 'Small, green, and deeply unfriendly.'],
  ['thornback-boar', 'Thornback Boar',  3, 3, 4, 'thorn', 'common', 'thorns', 1, 'Petting it is a one-time mistake.'],
  ['grove-warden',   'Grove Warden',    3, 2, 5, 'thorn', 'rare',   'mend',   3, 'The forest keeps its own ledger.'],
  ['venomshade',     'Venomshade',      4, 4, 3, 'thorn', 'rare',   'swift',  0, 'You hear the leaves. Then nothing.'],
  ['spore-witch',    'Spore Witch',     4, 3, 4, 'thorn', 'rare',   'blast',  1, 'Her garden coughs back.'],
  ['elder-treant',   'Elder Treant',    6, 5, 9, 'thorn', 'epic',   'thorns', 1, 'Older than the road. Angrier, too.'],
  ['pebble-golem',   'Pebble Golem',    1, 0, 4, 'stone', 'common', 'shield', 0, 'It has never won a fight. Or lost one.'],
  ['rune-carver',    'Rune Carver',     2, 2, 2, 'stone', 'rare',   'rage',   2, 'Every scar is a sentence.'],
  ['quarry-knight',  'Quarry Knight',   3, 3, 5, 'stone', 'common', 'shield', 0, 'Sworn to the mountain, paid in gravel.'],
  ['dust-revenant',  'Dust Revenant',   3, 4, 2, 'stone', 'rare',   'drain',  0, 'It remembers being owed a life.'],
  ['basalt-titan',   'Basalt Titan',    5, 4, 8, 'stone', 'rare',   'shield', 0, 'Geology, but with opinions.'],
  ['gilded-colossus','Gilded Colossus', 8, 9, 9, 'stone', 'epic',   'shield', 0, 'Kings melt. It does not.'],
];

export const CARDS = {};
for (const [id, name, cost, atk, hp, el, rarity, ability, amount, flavor] of RAW) {
  CARDS[id] = { id, name, cost, atk, hp, el, rarity, ability, amount, flavor };
}
export const CARD_LIST = RAW.map((r) => CARDS[r[0]]);

const copies = (pairs) => pairs.flatMap(([id, n]) => Array(n).fill(id));

// The deck the player starts the campaign with: 24 cards, a friendly curve.
export const STARTER_DECK = copies([
  ['cinder-imp', 2], ['mist-sprite', 2], ['bramble-sprout', 2], ['pebble-golem', 1],
  ['ash-hound', 2], ['pyre-acolyte', 1], ['tidecaller', 1], ['rune-carver', 1],
  ['coral-golem', 2], ['thornback-boar', 2], ['quarry-knight', 1], ['dust-revenant', 1],
  ['magma-brute', 1], ['riptide-serpent', 1], ['venomshade', 1], ['grove-warden', 1],
  ['ember-phoenix', 1], ['basalt-titan', 1],
]);

// Three opponents in sequence, each with a themed deck and a bigger life total.
export const OPPONENTS = [
  {
    name: 'Sef, the Bramble Witch',
    title: 'Keeper of the overgrown road',
    life: 18,
    avatar: 'thorn',
    taunt: 'Mind the thorns, dear. They mind you.',
    deck: copies([
      ['bramble-sprout', 3], ['mist-sprite', 2], ['thornback-boar', 3], ['grove-warden', 2],
      ['coral-golem', 2], ['spore-witch', 2], ['venomshade', 2], ['tidecaller', 2],
      ['elder-treant', 1], ['pearl-oracle', 1],
    ]),
  },
  {
    name: 'Rho, Captain of Cinders',
    title: 'Scourge of the ash fleet',
    life: 22,
    avatar: 'ember',
    taunt: 'I have burned better decks than yours.',
    deck: copies([
      ['cinder-imp', 3], ['ash-hound', 3], ['pyre-acolyte', 2], ['pebble-golem', 1],
      ['magma-brute', 3], ['quarry-knight', 2], ['dust-revenant', 2], ['ember-phoenix', 2],
      ['rune-carver', 2], ['basalt-titan', 1], ['cindermaw', 1],
    ]),
  },
  {
    name: 'The Ashen Sovereign',
    title: 'Last ruler of the emberfall',
    life: 26,
    avatar: 'stone',
    taunt: 'Kneel, and I shall make it quick.',
    deck: copies([
      ['cinder-imp', 2], ['mist-sprite', 1], ['ash-hound', 2], ['pyre-acolyte', 2],
      ['tidecaller', 1], ['rune-carver', 2], ['coral-golem', 1], ['thornback-boar', 1],
      ['magma-brute', 2], ['riptide-serpent', 2], ['venomshade', 1], ['spore-witch', 1],
      ['ember-phoenix', 1], ['basalt-titan', 1], ['storm-leviathan', 1], ['elder-treant', 1],
      ['cindermaw', 1], ['gilded-colossus', 1],
    ]),
  },
];

// Cards that can be offered as a between-battles reward (the shiny ones).
export const REWARD_POOL = CARD_LIST
  .filter((c) => c.rarity !== 'common')
  .map((c) => c.id);
