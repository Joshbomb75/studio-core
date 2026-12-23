'use strict';
function initial() {
  return {
    turn: 0, deck: [1, 2, 3, 2, 1, 3], hp: 8, foe: 18,
    guard: 0, rage: 0, status: 'live', mirror: 2, seal: 1, exile: []
  };
}

function playCard(state, card) {
  const damage = [0, 4, 0, 1][card];
  const guard = state.guard + [0, 0, 4, 2][card];
  const overflow = Math.max(0, guard - 5);
  state.guard = Math.min(5, guard);
  state.foe = Math.max(0, state.foe - damage - 2 * overflow);
}

function step(state, command) {
  if (state.status !== 'live') return state;
  let index = ['first', 'second', 'third'].indexOf(command);
  const isMirror = command === 'mirror';
  const isSeal = command === 'seal';
  if ((isMirror && !state.mirror) || (isSeal && !state.seal)) return state;
  if (index < 0 && !isMirror && !isSeal) return state;

  const s = {...state, deck: [...state.deck], exile: [...state.exile]};
  if (isMirror) {
    s.mirror--;
    index = 0;
  }
  if (isSeal) {
    s.seal--;
    s.exile.push(s.deck.splice(1, 1)[0]);
    index = 1;
  }

  const card = s.deck.splice(index, 1)[0];
  s.deck.push(card);
  playCard(s, card);
  if (isMirror && s.foe > 0) playCard(s, card);

  const damage = [2, 3, 5][s.turn % 3] + s.rage;
  s.turn++;
  if (s.foe > 0) {
    const absorbed = Math.min(s.guard, damage);
    s.guard -= absorbed;
    s.hp = Math.max(0, s.hp - (damage - absorbed));
    if (absorbed === damage) {
      if (s.rage >= 1) s.mirror = Math.min(2, s.mirror + 1);
      s.rage = Math.min(3, s.rage + 1);
    } else {
      s.rage = 0;
    }
    if (isMirror) s.foe = Math.max(0, s.foe - absorbed);
  }

  if (s.turn % 3 === 0) {
    s.deck.push(...s.exile);
    s.exile = [];
    s.seal = 1;
  }

  s.status = !s.hp ? 'lost' : !s.foe ? 'won' : s.turn >= 9 ? 'lost' : 'live';
  return s;
}
if (typeof module !== 'undefined') module.exports = {initial,step};
else window.game = {initial,step};
