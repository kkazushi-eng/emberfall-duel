// Emberfall Duel — controller. Owns the screens (title, battle, reward, win,
// lose), the three-opponent campaign, mouse and keyboard input, and the
// step-by-step animation of the events the pure logic in logic.js returns.
//
// URL parameters: ?seed=N fixes every shuffle; ?shot=start|play|win|lose
// stages that exact screen (the real UI, dealt into a representative state)
// for screenshots.

import { CARDS, OPPONENTS, STARTER_DECK, REWARD_POOL } from './cards.js';
import {
  createBattle, startTurn, playCard, canPlay, resolveCombat, aiChoosePlay,
  nextRound, makeInstance, makeRng, shuffled, defOf,
} from './logic.js';
import { cardFace, cardBack, heroPanel, esc } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const SEED = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 1e9);
const SHOT = params.get('shot');

const app = document.getElementById('app');
const bannerEl = document.getElementById('banner');
const floatersEl = document.getElementById('floaters');
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let screen = 'title';           // title | battle | reward | win | lose
let difficulty = 'normal';      // easy | normal | hard
let oppIndex = 0;
let playerDeckIds = STARTER_DECK.slice();
let wins = 0;
let campaign = { damage: 0, turns: 0, cards: 0 };
let battle = null;
let selectedHand = null;        // index into the player's hand, or null
let kbLane = 1;                 // lane highlighted for keyboard play
let busy = false;               // true while combat / the AI turn animates
let justPlayedUid = null;
let rewardChoices = [];

// ---------------------------------------------------------------- helpers
function showBanner(text, ms = 1100) {
  bannerEl.textContent = text;
  bannerEl.classList.add('show');
  setTimeout(() => bannerEl.classList.remove('show'), ms);
}

function floater(anchorEl, text, cls = '') {
  if (!anchorEl) return;
  const r = anchorEl.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = `floater ${cls}`;
  el.textContent = text;
  el.style.left = `${r.left + r.width / 2}px`;
  el.style.top = `${r.top + r.height / 2}px`;
  floatersEl.appendChild(el);
  setTimeout(() => el.remove(), 1100);
}

const slotEl = (side, lane) => app.querySelector(`.lane-slot[data-side="${side}"][data-lane="${lane}"]`);
const heroEl = (side) => document.getElementById(`hero-${side}`);

function syncHero(side) {
  const el = heroEl(side);
  if (!el || !battle) return;
  const s = battle[side];
  const num = el.querySelector('.life-num');
  if (num) num.textContent = s.life;
  const fill = el.querySelector('.life-fill');
  if (fill) fill.style.width = `${Math.max(0, Math.min(100, (s.life / s.maxLife) * 100))}%`;
}

// Animate logic events over the pre-combat DOM, then the caller re-renders.
async function animateEvents(events) {
  for (const ev of events) {
    if (ev.type === 'attack') {
      const slot = slotEl(ev.side, ev.lane);
      const card = slot && slot.querySelector('.card');
      if (card) card.classList.add(ev.side === 'player' ? 'lunge-up' : 'lunge-down');
      sfx.attack();
      await wait(330);
    } else if (ev.type === 'damage') {
      const slot = slotEl(ev.side, ev.lane);
      floater(slot, `-${ev.amount}`);
      const card = slot && slot.querySelector('.card');
      if (card) {
        card.classList.remove('flash-hit'); void card.offsetWidth; card.classList.add('flash-hit');
        const hp = card.querySelector('.card-hp');
        if (hp) hp.innerHTML = `<span class="badge-icon">♥</span>${Math.max(0, ev.hpAfter)}`;
      }
      sfx.hit();
      await wait(300);
    } else if (ev.type === 'heroDamage' || ev.type === 'fatigue') {
      floater(heroEl(ev.side), `-${ev.amount}`);
      syncHero(ev.side);
      sfx.heroHit();
      if (ev.side === 'player') {
        const main = app.querySelector('.battle-main');
        if (main) { main.classList.remove('shake'); void main.offsetWidth; main.classList.add('shake'); }
      }
      await wait(420);
    } else if (ev.type === 'death') {
      const slot = slotEl(ev.side, ev.lane);
      const card = slot && slot.querySelector('.card');
      if (card) card.classList.add('dying');
      floater(slot, '💥', 'info');
      sfx.death();
      await wait(430);
    } else if (ev.type === 'shieldPop') {
      floater(slotEl(ev.side, ev.lane), 'BLOCKED', 'info');
      sfx.shield();
      await wait(320);
    } else if (ev.type === 'heal' && ev.amount > 0) {
      floater(heroEl(ev.side), `+${ev.amount}`, 'heal');
      syncHero(ev.side);
      sfx.heal();
      await wait(340);
    } else if (ev.type === 'rage') {
      floater(slotEl(ev.side, ev.lane), '+2 ⚔', 'info');
      await wait(280);
    }
  }
}

// ---------------------------------------------------------------- title
function renderTitle() {
  screen = 'title';
  const fan = ['ember-phoenix', 'cindermaw', 'elder-treant'];
  const embers = Array.from({ length: 26 }, (_, i) => {
    const left = (i * 37.7) % 100;
    const size = 4 + (i % 5) * 2.2;
    const dur = 5.5 + (i % 7) * 1.1;
    const delay = (i % 11) * 0.7;
    return `<span style="left:${left}%;width:${size}px;height:${size}px;animation-duration:${dur}s;animation-delay:${delay}s"></span>`;
  }).join('');
  app.innerHTML = `<div class="title-screen">
    <div class="title-embers">${embers}</div>
    <div class="game-logo">
      <div class="over">A lane battler of fire and thorn</div>
      <h1>EMBERFALL DUEL</h1>
      <div class="tag">Three lanes. Four elements. One very rude dragon.</div>
    </div>
    <div class="title-mid">
      <div class="title-fan">${fan.map((id, i) => `<div class="fan-${i}">${cardFace(CARDS[id])}</div>`).join('')}</div>
      <div class="howto">
        <h2>How to play</h2>
        <ul>
          <li><b>Play cards</b> into your three lanes. Mana grows by 1 each round, up to 8.</li>
          <li>When you <b>End Turn</b>, your ready cards strike the card across their lane — or the enemy hero if the lane is open.</li>
          <li>Mind the keywords: <b>Swift</b> strikes first, <b>Shield</b> blocks a hit, <b>Drain</b> heals you, <b>Blast</b> singes neighbours, <b>Thorns</b> bite back.</li>
          <li>Beat <b>three opponents</b> in a row. After each win, draft a new card into your deck. Drop their life to 0 before they drop yours!</li>
        </ul>
      </div>
    </div>
    <div class="title-controls">
      <div class="difficulty-row"><span>Difficulty</span>
        ${['easy', 'normal', 'hard'].map((d) =>
          `<button class="btn-ghost ${difficulty === d ? 'active' : ''}" data-action="difficulty" data-value="${d}">${d[0].toUpperCase() + d.slice(1)}</button>`).join('')}
      </div>
      <button class="btn start-btn" data-action="start">⚔ &nbsp;Start the Duel</button>
      <div class="controls-hint"><b>1–5</b> select card &nbsp; <b>Arrow keys</b> lane &nbsp; <b>Enter</b> play &nbsp; <b>E</b> end turn &nbsp; <b>M</b> mute &nbsp;·&nbsp; or just click</div>
    </div>
  </div>`;
}

// ---------------------------------------------------------------- battle
function startCampaign() {
  oppIndex = 0;
  wins = 0;
  playerDeckIds = STARTER_DECK.slice();
  campaign = { damage: 0, turns: 0, cards: 0 };
  startBattle();
}

function startBattle() {
  const opp = OPPONENTS[oppIndex];
  battle = createBattle({
    seed: SEED + oppIndex * 101,
    playerDeck: playerDeckIds,
    enemyDeck: opp.deck,
    playerLife: 20,
    enemyLife: opp.life + (difficulty === 'hard' ? 3 : difficulty === 'easy' ? -3 : 0),
    enemyManaBonus: difficulty === 'hard' && oppIndex === 2 ? 1 : 0,
  });
  battle.log.push(`${opp.name} — ${opp.title}.`);
  battle.log.push(`“${opp.taunt}”`);
  battle.log.push('Your turn. Play cards, then End Turn to attack.');
  selectedHand = null;
  kbLane = 1;
  busy = false;
  screen = 'battle';
  renderBattle();
  showBanner(`Opponent ${oppIndex + 1}: ${opp.name.split(',')[0]}`, 1400);
}

function boardRow(side) {
  const s = battle[side];
  return `<div class="board-row ${side}-board">${s.board.map((inst, lane) => {
    const targetable = side === 'player' && selectedHand !== null && !busy && !inst
      && canPlay(battle, 'player', selectedHand, lane);
    const kb = side === 'player' && selectedHand !== null && kbLane === lane && !inst;
    return `<div class="lane-slot ${targetable ? 'targetable' : ''} ${kb ? 'kb-focus' : ''}"
        data-side="${side}" data-lane="${lane}">
      <span class="lane-num">Lane ${lane + 1}</span>
      ${inst ? `<div class="${inst.uid === justPlayedUid ? 'just-played' : ''}">${cardFace(defOf(inst), inst, 'board')}</div>`
             : '<div class="lane-empty">◇</div>'}
    </div>`;
  }).join('')}</div>`;
}

function renderBattle() {
  const opp = OPPONENTS[oppIndex];
  const p = battle.player;
  const e = battle.enemy;
  const anyPlayable = p.hand.some((inst, i) => [0, 1, 2].some((lane) => canPlay(battle, 'player', i, lane)));
  const pips = OPPONENTS.map((_, i) => `<span class="${i < wins ? 'won' : 'todo'}">${i < wins ? '★' : '☆'}</span>`).join('');
  const turnText = busy ? 'The enemy is plotting…'
    : selectedHand !== null ? 'Now click a glowing lane (or arrow keys + Enter).'
    : 'Your turn — play cards, then End Turn to attack.';
  app.innerHTML = `<div class="battle">
    <div class="battle-main">
      <div class="top-row">
        ${heroPanel({ name: opp.name, sub: opp.title, life: e.life, maxLife: e.maxLife, mana: e.mana, maxMana: e.maxMana, deckCount: e.deck.length, handCount: e.hand.length, avatarEl: opp.avatar, side: 'enemy' })}
        <div class="campaign-chip"><b>Opponent ${oppIndex + 1} of 3</b> · ${difficulty}<br><span class="pips">${pips}</span></div>
        <button class="icon-btn" data-action="mute" title="Mute (M)">${isMuted() ? '🔇' : '🔊'}</button>
      </div>
      <div class="enemy-hand">
        <span class="enemy-hand-label">Enemy<br>hand</span>
        <span class="backs">${e.hand.map((_, i) =>
          `<span style="--tilt:${(i - (e.hand.length - 1) / 2) * 4}deg">${cardBack(true)}</span>`).join('')}</span>
        <span class="enemy-hand-label">${e.hand.length}<br>cards</span>
      </div>
      ${boardRow('enemy')}
      <div class="center-row">
        ${heroPanel({ name: 'You', sub: 'the Emberfall challenger', life: p.life, maxLife: p.maxLife, mana: p.mana, maxMana: p.maxMana, deckCount: p.deck.length, avatarEl: 'ember', side: 'player' })}
        <div>
          <div class="round-chip">Round <b>${battle.round}</b></div>
          <div class="turn-label">${turnText}</div>
        </div>
        <button class="btn end-turn ${!busy && !anyPlayable ? 'pulse' : ''}" data-action="end-turn" ${busy ? 'disabled' : ''}>End Turn ⚔</button>
      </div>
      ${boardRow('player')}
      <div class="player-hand">
        ${p.hand.length === 0 ? '<div class="hand-empty">Your hand is empty — End Turn and draw next round.</div>'
          : p.hand.map((inst, i) => {
            const playable = [0, 1, 2].some((lane) => canPlay(battle, 'player', i, lane));
            const afford = defOf(inst).cost <= p.mana;
            return `<div class="hand-card ${playable ? 'playable' : ''} ${afford ? '' : 'unaffordable'} ${selectedHand === i ? 'selected' : ''}"
                data-hand="${i}" title="${esc(defOf(inst).name)}">
              <span class="hand-key">${i + 1}</span>${cardFace(defOf(inst), inst, 'hand')}
            </div>`;
          }).join('')}
      </div>
    </div>
    <aside class="sidebar">
      <div class="side-panel">
        <h3>Score</h3>
        <div class="score-grid">
          <span>Battles won</span><b>${wins} / 3</b>
          <span>Damage dealt</span><b>${campaign.damage + battle.stats.damageDealt}</b>
          <span>Turns taken</span><b>${campaign.turns + battle.stats.turns}</b>
          <span>Cards in deck</span><b>${playerDeckIds.length}</b>
        </div>
      </div>
      <div class="side-panel log-panel">
        <h3>Battle log</h3>
        <div class="battle-log" id="battle-log">${battle.log.slice(-14).map((line) => `<div>${esc(line)}</div>`).join('')}</div>
      </div>
      <div class="side-panel">
        <h3>Controls</h3>
        <div class="controls-hint"><b>Click</b> card, then lane<br><b>1–5</b> select · <b>Arrows</b> lane · <b>Enter</b> play<br><b>E</b> end turn · <b>M</b> mute · <b>Esc</b> cancel</div>
      </div>
    </aside>
  </div>`;
  const log = document.getElementById('battle-log');
  if (log) log.scrollTop = log.scrollHeight;
  justPlayedUid = null;
}

async function playerPlayCard(handIndex, lane) {
  if (busy || screen !== 'battle') return;
  if (!canPlay(battle, 'player', handIndex, lane)) { sfx.error(); return; }
  const events = playCard(battle, 'player', handIndex, lane);
  const played = events.find((ev) => ev.type === 'play');
  justPlayedUid = played ? played.uid : null;
  selectedHand = null;
  sfx.play();
  renderBattle();
  await animateEvents(events.filter((ev) => ev.type === 'heal' || ev.type === 'fatigue'));
  renderBattle();
  if (battle.winner) finishBattle();
}

async function endTurn() {
  if (busy || screen !== 'battle' || battle.winner) return;
  busy = true;
  selectedHand = null;
  renderBattle();
  // Your board attacks.
  showBanner('Your cards attack!', 750);
  await wait(420);
  await animateEvents(resolveCombat(battle, 'player'));
  renderBattle();
  if (battle.winner) return finishBattle();
  // Enemy turn: draw, play cards one at a time, then attack.
  showBanner('Enemy turn', 800);
  sfx.turn();
  await wait(520);
  await animateEvents(startTurn(battle, 'enemy'));
  renderBattle();
  if (battle.winner) return finishBattle();
  let guard = 0;
  while (guard++ < 10) {
    const choice = aiChoosePlay(battle, 'enemy', difficulty);
    if (!choice) break;
    const events = playCard(battle, 'enemy', choice.handIndex, choice.lane);
    const played = events.find((ev) => ev.type === 'play');
    justPlayedUid = played ? played.uid : null;
    sfx.play();
    renderBattle();
    await animateEvents(events.filter((ev) => ev.type === 'heal' || ev.type === 'fatigue'));
    renderBattle();
    if (battle.winner) return finishBattle();
    await wait(430);
  }
  await animateEvents(resolveCombat(battle, 'enemy'));
  renderBattle();
  if (battle.winner) return finishBattle();
  // Back to the player with fresh mana and a new card.
  nextRound(battle);
  await animateEvents(startTurn(battle, 'player'));
  busy = false;
  sfx.draw();
  renderBattle();
  showBanner('Your turn', 750);
}

function finishBattle() {
  busy = false;
  campaign.damage += battle.stats.damageDealt;
  campaign.turns += battle.stats.turns;
  campaign.cards += battle.stats.cardsPlayed;
  if (battle.winner === 'player') {
    wins += 1;
    sfx.win();
    if (oppIndex >= OPPONENTS.length - 1) renderWin();
    else renderReward();
  } else {
    sfx.lose();
    renderLose();
  }
}

// ---------------------------------------------------------------- reward / ends
function statStrip() {
  return `<div class="stat-strip">
    <div class="stat-box"><div class="num">${wins}/3</div><div class="lbl">Battles won</div></div>
    <div class="stat-box"><div class="num">${campaign.damage}</div><div class="lbl">Damage dealt</div></div>
    <div class="stat-box"><div class="num">${campaign.turns}</div><div class="lbl">Turns taken</div></div>
    <div class="stat-box"><div class="num">${campaign.cards}</div><div class="lbl">Cards played</div></div>
  </div>`;
}

function renderReward() {
  screen = 'reward';
  const opp = OPPONENTS[oppIndex];
  const rng = makeRng(SEED * 7 + oppIndex * 31 + 5);
  rewardChoices = shuffled(REWARD_POOL, rng).slice(0, 3);
  app.innerHTML = `<div class="end-screen reward-screen">
    <div class="crest">🏆</div>
    <h1 style="color:#ffb066">Victory over ${esc(opp.name.split(',')[0])}!</h1>
    <div class="sub">Choose one card to add to your deck (${playerDeckIds.length} → ${playerDeckIds.length + 1} cards).
      Next: <b>${esc(OPPONENTS[oppIndex + 1].name)}</b>, ${esc(OPPONENTS[oppIndex + 1].title)}.</div>
    <div class="reward-row">
      ${rewardChoices.map((id, i) =>
        `<button class="reward-choice" data-action="reward" data-value="${i}" title="Add ${esc(CARDS[id].name)}">${cardFace(CARDS[id])}</button>`).join('')}
    </div>
    <div class="end-actions">
      <button class="btn-ghost" data-action="reward-skip">Skip the reward</button>
    </div>
    <div class="controls-hint" style="margin-top:14px"><b>1–3</b> choose a card</div>
  </div>`;
}

function pickReward(index) {
  if (index !== null && rewardChoices[index]) playerDeckIds.push(rewardChoices[index]);
  oppIndex += 1;
  sfx.select();
  startBattle();
}

function endCardsFan(ids) {
  return `<div class="end-cards">${ids.map((id, i) =>
    `<div class="fan-${i}">${cardFace(CARDS[id], null, 'board')}</div>`).join('')}</div>`;
}

function renderWin() {
  screen = 'win';
  app.innerHTML = `<div class="end-screen win">
    <div class="crest">👑</div>
    <h1>Champion of the Emberfall!</h1>
    <div class="sub">The Ashen Sovereign's crown rolls across the felt. Three opponents beaten,
      one deck forged in fire, tide, thorn and stone. The lanes are yours.</div>
    ${endCardsFan(['cindermaw', 'gilded-colossus', 'storm-leviathan'])}
    ${statStrip()}
    <div class="end-actions">
      <button class="btn" data-action="again">▶ Play Again</button>
      <button class="btn-ghost" data-action="title">Title Screen</button>
    </div>
    <div class="controls-hint" style="margin-top:16px"><b>R</b> play again</div>
  </div>`;
  showBanner('VICTORY!', 1600);
}

function renderLose() {
  screen = 'lose';
  const opp = OPPONENTS[oppIndex];
  app.innerHTML = `<div class="end-screen lose">
    <div class="crest">💀</div>
    <h1>Defeat</h1>
    <div class="sub">${esc(opp.name)} stands over the ashes of your deck.</div>
    <div class="taunt">“${esc(opp.taunt)}”</div>
    ${endCardsFan(['elder-treant', 'cindermaw', 'ember-phoenix'])}
    ${statStrip()}
    <div class="end-actions">
      <button class="btn" data-action="retry">↻ Retry this Battle</button>
      <button class="btn-ghost" data-action="again">New Campaign</button>
      <button class="btn-ghost" data-action="title">Title Screen</button>
    </div>
    <div class="controls-hint" style="margin-top:16px"><b>R</b> retry battle</div>
  </div>`;
  showBanner('DEFEAT', 1400);
}

// ---------------------------------------------------------------- input
app.addEventListener('click', (event) => {
  const actionEl = event.target.closest('[data-action]');
  if (actionEl) {
    const action = actionEl.dataset.action;
    if (action === 'difficulty') { difficulty = actionEl.dataset.value; sfx.click(); renderTitle(); }
    else if (action === 'start') { sfx.select(); startCampaign(); }
    else if (action === 'end-turn') endTurn();
    else if (action === 'mute') { setMuted(!isMuted()); if (screen === 'battle') renderBattle(); }
    else if (action === 'reward') pickReward(Number(actionEl.dataset.value));
    else if (action === 'reward-skip') pickReward(null);
    else if (action === 'again') { sfx.select(); startCampaign(); }
    else if (action === 'retry') { sfx.select(); startBattle(); }
    else if (action === 'title') { sfx.click(); renderTitle(); }
    return;
  }
  if (screen !== 'battle' || busy) return;
  const handEl = event.target.closest('.hand-card');
  if (handEl) {
    const i = Number(handEl.dataset.hand);
    if (selectedHand === i) { selectedHand = null; sfx.click(); }
    else if (defOf(battle.player.hand[i]).cost > battle.player.mana) {
      sfx.error();
      showBanner('Not enough mana!', 700);
      return;
    } else {
      selectedHand = i;
      const empty = [0, 1, 2].find((lane) => !battle.player.board[lane]);
      if (empty !== undefined) kbLane = empty;
      sfx.select();
    }
    renderBattle();
    return;
  }
  const slot = event.target.closest('.lane-slot[data-side="player"]');
  if (slot && selectedHand !== null) {
    playerPlayCard(selectedHand, Number(slot.dataset.lane));
  }
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'm') {
    setMuted(!isMuted());
    if (screen === 'battle') renderBattle();
    return;
  }
  if (screen === 'title') {
    if (key === 'enter' || key === ' ') { event.preventDefault(); sfx.select(); startCampaign(); }
    return;
  }
  if (screen === 'reward') {
    const i = ['1', '2', '3'].indexOf(key);
    if (i >= 0) pickReward(i);
    return;
  }
  if (screen === 'win') {
    if (key === 'r' || key === 'enter') startCampaign();
    return;
  }
  if (screen === 'lose') {
    if (key === 'r' || key === 'enter') startBattle();
    return;
  }
  if (screen !== 'battle' || busy) return;
  if (key >= '1' && key <= '9') {
    const i = Number(key) - 1;
    if (i < battle.player.hand.length) {
      if (defOf(battle.player.hand[i]).cost > battle.player.mana) { sfx.error(); showBanner('Not enough mana!', 700); return; }
      selectedHand = selectedHand === i ? null : i;
      const empty = [0, 1, 2].find((lane) => !battle.player.board[lane]);
      if (empty !== undefined) kbLane = empty;
      sfx.select();
      renderBattle();
    }
  } else if (key === 'arrowleft' || key === 'arrowright') {
    event.preventDefault();
    kbLane = Math.max(0, Math.min(2, kbLane + (key === 'arrowleft' ? -1 : 1)));
    sfx.click();
    renderBattle();
  } else if (key === 'enter') {
    if (selectedHand !== null) playerPlayCard(selectedHand, kbLane);
  } else if (key === 'e' || key === ' ') {
    event.preventDefault();
    endTurn();
  } else if (key === 'escape') {
    selectedHand = null;
    renderBattle();
  }
});

// ---------------------------------------------------------------- shot staging
function stagePlayShot() {
  oppIndex = 1;
  wins = 1;
  playerDeckIds = STARTER_DECK.concat(['cindermaw']);
  campaign = { damage: 18, turns: 9, cards: 14 };
  const opp = OPPONENTS[oppIndex];
  battle = createBattle({
    seed: SEED, playerDeck: playerDeckIds, enemyDeck: opp.deck,
    playerLife: 20, enemyLife: opp.life,
  });
  const place = (side, lane, id, hp, sick) => {
    const inst = makeInstance(id);
    inst.hp = hp; inst.sick = sick;
    battle[side].board[lane] = inst;
  };
  place('player', 0, 'magma-brute', 3, false);
  place('player', 1, 'coral-golem', 6, false);
  place('enemy', 0, 'thornback-boar', 4, false);
  place('enemy', 2, 'riptide-serpent', 2, false);
  battle.player.hand = ['ember-phoenix', 'pyre-acolyte', 'venomshade', 'mist-sprite', 'basalt-titan']
    .map((id) => makeInstance(id));
  battle.enemy.hand = battle.enemy.hand.slice(0, 4);
  battle.player.deck = battle.player.deck.slice(0, 11);
  battle.enemy.deck = battle.enemy.deck.slice(0, 9);
  battle.round = 6;
  battle.player.life = 16; battle.player.mana = 4; battle.player.maxMana = 6;
  battle.enemy.life = 14; battle.enemy.mana = 2; battle.enemy.maxMana = 6;
  battle.stats = { damageDealt: 8, turns: 6, cardsPlayed: 9 };
  battle.log = [
    'Rho, Captain of Cinders — Scourge of the ash fleet.',
    'You play Coral Golem in lane 2.',
    'Enemy plays Riptide Serpent in lane 3.',
    'Magma Brute clashes with Thornback Boar in lane 1.',
    'Your turn. Play cards, then End Turn to attack.',
  ];
  selectedHand = 2; // Venomshade selected: lane 3 glows as the target
  kbLane = 2;
  busy = false;
  screen = 'battle';
  renderBattle();
}

function stageEndShot(win) {
  oppIndex = win ? 2 : 2;
  wins = win ? 3 : 2;
  campaign = win
    ? { damage: 74, turns: 31, cards: 42 }
    : { damage: 57, turns: 27, cards: 35 };
  if (win) renderWin(); else renderLose();
  bannerEl.classList.remove('show');
}

if (SHOT === 'play') stagePlayShot();
else if (SHOT === 'win') stageEndShot(true);
else if (SHOT === 'lose') stageEndShot(false);
else renderTitle();

if (SHOT) {
  requestAnimationFrame(() => requestAnimationFrame(() => { window.__shotReady = true; }));
}
