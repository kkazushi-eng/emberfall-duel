// Emberfall Duel — rendering. Cards, card backs, hero panels and mana crystals
// are built as HTML strings; all card art is inline SVG drawn from the element,
// so the game ships no image files and makes no network requests.

import { CARDS, ELEMENTS, ABILITIES } from './cards.js';

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));

// One bold silhouette per element: flame, droplet, leaf, mountain.
const GLYPHS = {
  ember: 'M50 6 C58 22 74 30 74 50 A24 24 0 1 1 26 50 C26 36 36 30 40 20 C44 28 48 30 50 34 C52 26 48 16 50 6 Z',
  tide: 'M50 6 C50 6 24 40 24 60 A26 26 0 1 0 76 60 C76 40 50 6 50 6 Z',
  thorn: 'M82 18 C50 16 24 34 20 74 C20 80 24 84 30 83 C66 78 84 52 82 18 Z M28 78 C40 56 56 40 76 28',
  stone: 'M8 82 L38 30 L52 52 L64 34 L92 82 Z',
};

// Deterministic decorative sparks/stars for a card's art window.
function sparks(id, color) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  let out = '';
  for (let i = 0; i < 9; i++) {
    h = (h * 1103515245 + 12345) >>> 0;
    const x = 6 + (h % 88);
    const y = 6 + ((h >> 8) % 80);
    const r = 1 + ((h >> 16) % 3);
    out += `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" opacity="${0.25 + ((h >> 20) % 50) / 100}"/>`;
  }
  return out;
}

export function elementIcon(el, size = 16) {
  const e = ELEMENTS[el];
  return `<svg class="el-icon" width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true"><path d="${GLYPHS[el]}" fill="${e.color}" stroke="${e.deep}" stroke-width="5" stroke-linejoin="round"/></svg>`;
}

export function cardArt(def) {
  const e = ELEMENTS[def.el];
  return `<svg class="card-art-svg" viewBox="0 0 100 92" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><radialGradient id="ag-${def.id}" cx="50%" cy="68%" r="85%">
      <stop offset="0%" stop-color="${e.color}"/><stop offset="55%" stop-color="${e.deep}"/>
      <stop offset="100%" stop-color="#14100d"/></radialGradient></defs>
    <rect width="100" height="92" fill="url(#ag-${def.id})"/>
    ${sparks(def.id, '#ffffff')}
    <ellipse cx="50" cy="84" rx="34" ry="7" fill="#000" opacity="0.35"/>
    <path d="${GLYPHS[def.el]}" transform="translate(14 2) scale(0.72)" fill="#fff7e8" opacity="0.95"/>
    <path d="${GLYPHS[def.el]}" transform="translate(14 2) scale(0.72)" fill="none" stroke="${e.deep}" stroke-width="3" opacity="0.6"/>
  </svg>`;
}

const RARITY_GEM = { common: '#b8c4cc', rare: '#4db2ff', epic: '#c86bff' };

// A full card face. `inst` carries live atk/hp/shield when on the board or in
// hand; pass null for a pristine catalogue card (title screen, rewards).
export function cardFace(def, inst = null, size = 'hand') {
  const e = ELEMENTS[def.el];
  const atk = inst ? inst.atk : def.atk;
  const hp = inst ? inst.hp : def.hp;
  const hurt = inst && inst.hp < inst.maxHp;
  const buffed = inst && inst.atk > def.atk;
  const ability = def.ability ? ABILITIES[def.ability] : null;
  const amount = def.ability === 'mend' ? ` ${def.amount}` : '';
  return `<div class="card card-${size} el-${def.el}" style="--el:${e.color};--deep:${e.deep};--glow:${e.glow}">
    <div class="card-cost" title="Mana cost">${def.cost}</div>
    <div class="card-name">${esc(def.name)}</div>
    <div class="card-art">${cardArt(def)}
      <div class="card-element">${elementIcon(def.el, size === 'hand' ? 17 : 13)}<span>${e.label}</span></div>
      ${inst && inst.shield ? '<div class="card-shield" title="Shield: blocks the first damage">🛡</div>' : ''}
      ${inst && inst.sick && size === 'board' ? '<div class="card-sick" title="Summoning sickness: attacks next turn">💤</div>' : ''}
    </div>
    <div class="card-body">
      ${ability
        ? `<div class="card-ability"><b>${ability.label}${amount}</b><span>${esc(ability.text)}</span></div>`
        : `<div class="card-ability card-plain"><span>No ability — just honest muscle.</span></div>`}
      ${size === 'hand' ? `<div class="card-flavor">“${esc(def.flavor)}”</div>` : ''}
    </div>
    <div class="card-rarity" style="background:${RARITY_GEM[def.rarity]}" title="${def.rarity}"></div>
    <div class="card-atk ${buffed ? 'buffed' : ''}" title="Attack"><span class="badge-icon">⚔</span>${atk}</div>
    <div class="card-hp ${hurt ? 'hurt' : ''}" title="Health"><span class="badge-icon">♥</span>${hp}</div>
  </div>`;
}

export function cardBack(small = false) {
  return `<div class="card-back ${small ? 'card-back-small' : ''}" aria-label="Face-down card">
    <div class="back-inner">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <path d="${GLYPHS.ember}" transform="translate(18 10) scale(0.64)" fill="#ffb066"/>
        <circle cx="50" cy="50" r="44" fill="none" stroke="#ffb066" stroke-width="2.5" opacity="0.7"/>
        <circle cx="50" cy="50" r="37" fill="none" stroke="#ffb066" stroke-width="1.2" opacity="0.45"/>
      </svg>
    </div>
  </div>`;
}

export function manaCrystals(mana, maxMana) {
  let out = '<span class="mana" title="Mana">';
  for (let i = 0; i < maxMana; i++) {
    out += `<span class="crystal ${i < mana ? 'full' : 'spent'}"></span>`;
  }
  return out + `<span class="mana-num">${mana}/${maxMana}</span></span>`;
}

export function heroPanel({ name, sub, life, maxLife, mana, maxMana, deckCount, handCount, avatarEl, side }) {
  const pct = Math.max(0, Math.min(100, (life / maxLife) * 100));
  return `<div class="hero hero-${side}" id="hero-${side}">
    <div class="hero-avatar el-${avatarEl}">${elementIcon(avatarEl, 30)}</div>
    <div class="hero-info">
      <div class="hero-name">${esc(name)} <span class="hero-sub">${esc(sub || '')}</span></div>
      <div class="hero-bars">
        <span class="life-badge" title="Life">♥ <b class="life-num">${life}</b></span>
        <span class="life-bar"><span class="life-fill" style="width:${pct}%"></span></span>
        ${manaCrystals(mana, maxMana)}
        <span class="deck-count" title="Cards left in deck">🂠 ${deckCount}</span>
        ${handCount !== undefined ? `<span class="deck-count" title="Cards in hand">✋ ${handCount}</span>` : ''}
      </div>
    </div>
  </div>`;
}

export function defOfId(id) { return CARDS[id]; }
