// Emberfall Duel — pure battle logic. No DOM, no timers: every function takes a
// state object, mutates it, and returns a list of events describing what happened
// so the UI can animate them and the Node test can simulate whole games.

import { CARDS } from './cards.js';

export const LANES = 3;
export const MAX_MANA = 8;
export const HAND_LIMIT = 7;
export const OPENING_HAND = 5;

// Small deterministic RNG (mulberry32) so ?seed= replays the same shuffle.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffled(ids, rng) {
  const deck = ids.slice();
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

let nextUid = 1;
export function makeInstance(id) {
  const def = CARDS[id];
  return {
    uid: nextUid++, id, atk: def.atk, hp: def.hp, maxHp: def.hp,
    shield: def.ability === 'shield', sick: true,
  };
}

function makeSide(deckIds, life, rng) {
  return {
    life, maxLife: life, mana: 0, maxMana: 0, fatigue: 0,
    deck: shuffled(deckIds, rng), hand: [], board: [null, null, null],
  };
}

export function createBattle({ seed = 1, playerDeck, enemyDeck, playerLife = 20, enemyLife = 20, enemyManaBonus = 0 }) {
  const rng = makeRng(seed);
  const state = {
    rng, seed, round: 1, winner: null, enemyManaBonus,
    player: makeSide(playerDeck, playerLife, rng),
    enemy: makeSide(enemyDeck, enemyLife, rng),
    log: [], stats: { damageDealt: 0, turns: 0, cardsPlayed: 0 },
  };
  for (let i = 0; i < OPENING_HAND; i++) {
    drawCard(state, 'player', []);
    drawCard(state, 'enemy', []);
  }
  state.player.maxMana = 1;
  state.player.mana = 1;
  state.stats.turns = 1;
  return state;
}

export const other = (side) => (side === 'player' ? 'enemy' : 'player');
export const defOf = (inst) => CARDS[inst.id];

function note(state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.shift();
}

// Draw one card; an empty deck means escalating fatigue damage, so no game stalls.
export function drawCard(state, side, events) {
  const s = state[side];
  if (s.deck.length === 0) {
    s.fatigue += 1;
    s.life -= s.fatigue;
    events.push({ type: 'fatigue', side, amount: s.fatigue, lifeAfter: s.life });
    note(state, `${side === 'player' ? 'You' : 'Enemy'} take ${s.fatigue} fatigue damage.`);
    checkWinner(state, events);
    return null;
  }
  const inst = makeInstance(s.deck.pop());
  if (s.hand.length >= HAND_LIMIT) {
    events.push({ type: 'burn', side, id: inst.id });
    note(state, `${defOf(inst).name} burns away — hand is full.`);
    return null;
  }
  s.hand.push(inst);
  events.push({ type: 'draw', side, uid: inst.uid });
  return inst;
}

// Begin a side's turn: mana grows by one each round (cap 8) and refills,
// summoning sickness lifts, and the side draws (except the player's first turn).
export function startTurn(state, side) {
  const events = [];
  const s = state[side];
  if (side === 'player' && state.round > 1) state.stats.turns += 1;
  const bonus = side === 'enemy' ? state.enemyManaBonus : 0;
  s.maxMana = Math.min(MAX_MANA, state.round + bonus);
  s.mana = s.maxMana;
  for (const inst of s.board) if (inst) inst.sick = false;
  const openingTurn = side === 'player' && state.round === 1;
  if (!openingTurn) drawCard(state, side, events);
  events.push({ type: 'turn', side, round: state.round });
  return events;
}

export function canPlay(state, side, handIndex, lane) {
  const s = state[side];
  const inst = s.hand[handIndex];
  if (!inst || state.winner) return false;
  if (lane < 0 || lane >= LANES || s.board[lane]) return false;
  return defOf(inst).cost <= s.mana;
}

export function playCard(state, side, handIndex, lane) {
  const events = [];
  if (!canPlay(state, side, handIndex, lane)) return events;
  const s = state[side];
  const [inst] = s.hand.splice(handIndex, 1);
  const def = defOf(inst);
  s.mana -= def.cost;
  inst.sick = def.ability !== 'swift';
  s.board[lane] = inst;
  if (side === 'player') state.stats.cardsPlayed += 1;
  events.push({ type: 'play', side, lane, uid: inst.uid, id: inst.id });
  note(state, `${side === 'player' ? 'You play' : 'Enemy plays'} ${def.name} in lane ${lane + 1}.`);
  if (def.ability === 'mend') {
    const healed = Math.min(def.amount, s.maxLife - s.life);
    s.life += healed;
    events.push({ type: 'heal', side, amount: healed, lifeAfter: s.life });
    if (healed > 0) note(state, `${def.name} mends ${healed} life.`);
  }
  if (def.ability === 'draw') {
    drawCard(state, side, events);
    note(state, `${def.name} grants insight — a card is drawn.`);
  }
  return events;
}

// Deal damage to the card in a lane. Shield eats the first hit whole; Rage
// answers surviving damage with +2 Attack. Returns damage actually dealt.
function damageCard(state, side, lane, amount, events, cause) {
  const inst = state[side].board[lane];
  if (!inst || amount <= 0) return 0;
  if (inst.shield) {
    inst.shield = false;
    events.push({ type: 'shieldPop', side, lane, uid: inst.uid });
    note(state, `${defOf(inst).name}'s shield shatters, blocking the hit.`);
    return 0;
  }
  inst.hp -= amount;
  events.push({ type: 'damage', side, lane, uid: inst.uid, amount, hpAfter: inst.hp, cause });
  if (inst.hp <= 0) {
    state[side].board[lane] = null;
    events.push({ type: 'death', side, lane, uid: inst.uid, id: inst.id });
    note(state, `${defOf(inst).name} is destroyed.`);
  } else if (defOf(inst).ability === 'rage') {
    inst.atk += defOf(inst).amount;
    events.push({ type: 'rage', side, lane, uid: inst.uid, atkAfter: inst.atk });
    note(state, `${defOf(inst).name} rages to ${inst.atk} Attack.`);
  }
  return amount;
}

function damageHero(state, side, amount, events, cause) {
  if (amount <= 0) return 0;
  const s = state[side];
  s.life -= amount;
  if (side === 'enemy') state.stats.damageDealt += amount;
  events.push({ type: 'heroDamage', side, amount, lifeAfter: s.life, cause });
  checkWinner(state, events);
  return amount;
}

function checkWinner(state, events) {
  if (state.winner) return;
  if (state.enemy.life <= 0 && state.player.life <= 0) state.winner = 'player';
  else if (state.enemy.life <= 0) state.winner = 'player';
  else if (state.player.life <= 0) state.winner = 'enemy';
  if (state.winner) events.push({ type: 'gameOver', winner: state.winner });
}

// End-of-turn combat for one side: each ready card strikes the card across its
// lane, or the hero if the lane is open. Swift strikes first (a killing blow
// takes no retaliation); otherwise both cards deal damage at once.
export function resolveCombat(state, side) {
  const events = [];
  const foe = other(side);
  for (let lane = 0; lane < LANES; lane++) {
    if (state.winner) break;
    const attacker = state[side].board[lane];
    if (!attacker || attacker.sick || attacker.atk <= 0) continue;
    const aDef = defOf(attacker);
    const defender = state[foe].board[lane];
    events.push({ type: 'attack', side, lane, uid: attacker.uid, id: attacker.id, target: defender ? 'card' : 'hero' });
    let dealt = 0;
    if (!defender) {
      dealt = damageHero(state, foe, attacker.atk, events, 'attack');
      note(state, `${aDef.name} hits ${foe === 'player' ? 'you' : 'the enemy hero'} for ${attacker.atk}.`);
    } else {
      const dDef = defOf(defender);
      if (aDef.ability === 'swift') {
        dealt = damageCard(state, foe, lane, attacker.atk, events, 'attack');
        if (state[foe].board[lane] === defender && defender.atk > 0) {
          damageCard(state, side, lane, defender.atk, events, 'retaliate');
        }
      } else {
        const back = defender.atk;
        dealt = damageCard(state, foe, lane, attacker.atk, events, 'attack');
        if (back > 0) damageCard(state, side, lane, back, events, 'retaliate');
      }
      note(state, `${aDef.name} clashes with ${dDef.name} in lane ${lane + 1}.`);
      if (dDef.ability === 'thorns' && dealt > 0 && state[side].board[lane] === attacker) {
        damageCard(state, side, lane, dDef.amount, events, 'thorns');
        note(state, `Thorns bite ${aDef.name} for ${dDef.amount}.`);
      }
    }
    if (aDef.ability === 'blast' && state[side].board[lane] === attacker) {
      for (const near of [lane - 1, lane + 1]) {
        if (near >= 0 && near < LANES && state[foe].board[near]) {
          damageCard(state, foe, near, aDef.amount, events, 'blast');
          note(state, `${aDef.name}'s blast singes lane ${near + 1}.`);
        }
      }
    }
    if (aDef.ability === 'drain' && dealt > 0 && state[side].board[lane] === attacker) {
      const s = state[side];
      const healed = Math.min(dealt, s.maxLife - s.life);
      if (healed > 0) {
        s.life += healed;
        events.push({ type: 'heal', side, amount: healed, lifeAfter: s.life });
        note(state, `${aDef.name} drains ${healed} life back.`);
      }
    }
  }
  return events;
}

// ---- The opponent's brain -------------------------------------------------
// Greedy heuristic: value the body, reward favourable trades, open-lane face
// damage and lethal, and block lanes that threaten lethal next turn.

const ABILITY_VALUE = { swift: 1.6, shield: 1.4, drain: 1.2, blast: 1.3, thorns: 1.0, rage: 1.1, mend: 1.0, draw: 1.8 };

export function scorePlay(state, side, handIndex, lane) {
  const s = state[side];
  const foe = state[other(side)];
  const def = defOf(s.hand[handIndex]);
  let score = def.atk * 1.25 + def.hp * 0.9 + (def.ability ? ABILITY_VALUE[def.ability] : 0);
  score -= def.cost * 0.35; // prefer spending mana efficiently, not just big cards
  const across = foe.board[lane];
  if (!across) {
    score += def.atk * 0.9; // unblocked lane: face damage every turn
    if (def.atk >= foe.life && def.ability === 'swift') score += 100; // lethal now
    if (def.atk >= foe.life) score += 12; // lethal next turn
  } else {
    if (def.atk >= across.hp && def.hp > across.atk) score += 6; // free kill
    else if (def.atk >= across.hp) score += 3.5; // even trade
    if (def.ability === 'shield' && across.atk >= 3) score += 2;
    if (across.atk >= s.life) score += 25; // block a lethal lane
    else if (across.atk >= 4) score += 2.5; // blunt a big attacker
  }
  if (def.ability === 'mend' && s.life > s.maxLife - 3) score -= 2;
  return score;
}

// Choose the AI's next play, or null when it is done. Difficulty bends how
// faithfully it follows the heuristic: easy blunders, hard never does.
export function aiChoosePlay(state, side, difficulty = 'normal') {
  const s = state[side];
  const options = [];
  for (let h = 0; h < s.hand.length; h++) {
    for (let lane = 0; lane < LANES; lane++) {
      if (canPlay(state, side, h, lane)) {
        options.push({ handIndex: h, lane, score: scorePlay(state, side, h, lane) });
      }
    }
  }
  if (options.length === 0) return null;
  options.sort((a, b) => b.score - a.score);
  const blunder = difficulty === 'easy' ? 0.45 : difficulty === 'normal' ? 0.12 : 0;
  if (state.rng() < blunder) {
    return options[Math.floor(state.rng() * options.length)];
  }
  // On easy, sometimes the AI simply holds its cards and passes.
  if (difficulty === 'easy' && state.rng() < 0.15) return null;
  return options[0];
}

// Play out one full AI turn (used by the headless test; the UI steps it slowly).
export function aiTakeTurn(state, side, difficulty = 'normal') {
  const events = [];
  let guard = 0;
  while (!state.winner && guard++ < 12) {
    const choice = aiChoosePlay(state, side, difficulty);
    if (!choice) break;
    events.push(...playCard(state, side, choice.handIndex, choice.lane));
  }
  events.push(...resolveCombat(state, side));
  return events;
}

// Advance the round counter after both sides have acted.
export function nextRound(state) {
  state.round += 1;
}
