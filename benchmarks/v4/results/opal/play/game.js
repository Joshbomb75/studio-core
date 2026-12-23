'use strict';

function initial() {
  return {
    turn: 0,
    deck: [1, 2, 3, 2, 1, 3],
    hp: 8,
    foe: 18,
    guard: 0,
    rage: 0,
    status: 'live',
    mirror: 2,
    seal: 1,
    exile: []
  };
}

function playCard(s, card) {
  const damage = card === 1 ? 4 : card === 3 ? 1 : 0;
  const guard = card === 2 ? 4 : card === 3 ? 2 : 0;
  const totalGuard = s.guard + guard;
  const excess = Math.max(0, totalGuard - 5);
  s.guard = Math.min(5, totalGuard);
  s.foe = Math.max(0, s.foe - damage - 2 * excess);
}

function step(state, command) {
  if (state.status !== 'live') return state;
  const index = ['first', 'second', 'third'].indexOf(command);
  const mirror = command === 'mirror';
  const seal = command === 'seal';
  if (index < 0 && !mirror && !seal) return state;
  if ((mirror && !state.mirror) || (seal && !state.seal)) return state;

  const s = {...state, deck: [...state.deck], exile: [...state.exile]};
  let playIndex = index;
  if (mirror) {
    s.mirror--;
    playIndex = 0;
  } else if (seal) {
    s.seal--;
    s.exile.push(s.deck.splice(1, 1)[0]);
    playIndex = 1;
  }

  const card = s.deck.splice(playIndex, 1)[0];
  s.deck.push(card);
  playCard(s, card);
  if (mirror && s.foe > 0) playCard(s, card);

  if (s.foe > 0) {
    const damage = [2, 3, 5][s.turn % 3] + s.rage;
    const absorbed = Math.min(damage, s.guard);
    const fullyAbsorbed = absorbed === damage;
    s.guard -= absorbed;
    s.hp = Math.max(0, s.hp - (damage - absorbed));
    if (fullyAbsorbed && s.rage >= 1) s.mirror = Math.min(2, s.mirror + 1);
    s.rage = fullyAbsorbed ? Math.min(3, s.rage + 1) : 0;
    if (mirror) s.foe = Math.max(0, s.foe - absorbed);
  }

  s.turn++;
  if (s.turn % 3 === 0) {
    s.deck.push(...s.exile);
    s.exile = [];
    s.seal = 1;
  }
  s.status = !s.hp ? 'lost' : !s.foe ? 'won' : s.turn >= 9 ? 'lost' : 'live';
  return s;
}

if (typeof module !== 'undefined') module.exports = {initial, step};
else window.game = {initial, step};
