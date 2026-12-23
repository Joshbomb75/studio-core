'use strict';

function initial() {
  return {
    turn: 0,
    beds: [1, 0, 2],
    water: 4,
    fruit: 0,
    status: 'live',
    mulch: 1,
    shield: [0, 0, 0],
    chain: 0
  };
}

function step(state, command) {
  if (state.status !== 'live') return state;

  const s = { ...state, beds: [...state.beds], shield: [...state.shield] };
  const bedIndex = ['west', 'center', 'east'].indexOf(command);

  if (bedIndex >= 0 && s.water > 0) {
    s.water--;
    s.beds[bedIndex] = Math.min(3, s.beds[bedIndex] + 2);
  } else if (command === 'rain') {
    s.water = Math.min(5, s.water + 2);
  } else if (command === 'graft' && s.mulch > 0) {
    s.mulch--;
    s.beds.unshift(s.beds.pop());
    s.shield.unshift(s.shield.pop());
    s.beds[1] = Math.min(3, s.beds[1] + 1);
  } else if (command === 'compost' && s.water >= 2 && s.beds.some(v => v > 0)) {
    s.water -= 2;
    s.shield = s.shield.map((shield, i) => s.beds[i] > 0 ? 2 : shield);
  } else {
    return state;
  }

  s.turn++;
  if (s.turn % 2 === 0) {
    s.beds = s.beds.map(growth => growth > 0 ? Math.min(3, growth + 1) : 0);
  }

  // Finish the entire harvest before any new growth spreads.
  const harvested = s.beds.map(growth => growth === 3);
  const count = harvested.filter(Boolean).length;
  if (count > 0) {
    s.fruit += 2 * count + s.chain;
    s.chain = Math.min(3, s.chain + 1);
    s.mulch = Math.min(3, s.mulch + count);
    s.beds = s.beds.map((growth, i) => harvested[i] ? 0 : growth);
    harvested.forEach((ripe, i) => {
      if (ripe) {
        const right = (i + 1) % s.beds.length;
        s.beds[right] = Math.min(3, s.beds[right] + 1);
      }
    });
  } else {
    s.chain = 0;
  }

  if (s.turn % 3 === 0) {
    s.beds = s.beds.map((growth, i) => s.shield[i] > 0 ? growth : Math.max(0, growth - 1));
  }
  s.shield = s.shield.map(shield => Math.max(0, shield - 1));
  s.status = s.fruit >= 19 ? 'won' : s.turn >= 9 ? 'lost' : 'live';
  return s;
}

if (typeof module !== 'undefined') module.exports = { initial, step };
else window.game = { initial, step };
