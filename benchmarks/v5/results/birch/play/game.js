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
  const bed = ['west', 'center', 'east'].indexOf(command);

  if (bed >= 0 && s.water >= 1) {
    s.water -= 1;
    s.beds[bed] = Math.min(3, s.beds[bed] + 2);
  } else if (command === 'rain') {
    s.water = Math.min(5, s.water + 2);
  } else if (command === 'graft' && s.mulch >= 1) {
    s.mulch -= 1;
    s.beds = [s.beds[2], s.beds[0], s.beds[1]];
    s.shield = [s.shield[2], s.shield[0], s.shield[1]];
    s.beds[1] = Math.min(3, s.beds[1] + 1);
  } else if (command === 'compost' && s.water >= 2 && s.beds.some(v => v > 0)) {
    s.water -= 2;
    s.shield = s.shield.map((v, i) => s.beds[i] > 0 ? 2 : v);
  } else {
    return state;
  }

  s.turn += 1;
  if (s.turn % 2 === 0) {
    s.beds = s.beds.map(v => v > 0 ? Math.min(3, v + 1) : v);
  }

  const harvested = s.beds.map(v => v === 3);
  const harvestCount = harvested.filter(Boolean).length;
  if (harvestCount > 0) {
    s.fruit += 2 * harvestCount + s.chain;
    s.chain = Math.min(3, s.chain + 1);
    s.mulch = Math.min(3, s.mulch + harvestCount);

    s.beds = s.beds.map((v, i) => {
      const growth = harvested[i] ? 0 : v;
      const spread = harvested[(i + 2) % 3] ? 1 : 0;
      return Math.min(3, growth + spread);
    });
  } else {
    s.chain = 0;
  }

  if (s.turn % 3 === 0) {
    s.beds = s.beds.map((v, i) => s.shield[i] > 0 ? v : Math.max(0, v - 1));
  }
  s.shield = s.shield.map(v => Math.max(0, v - 1));
  s.status = s.fruit >= 19 ? 'won' : s.turn >= 9 ? 'lost' : 'live';
  return s;
}

if (typeof module !== 'undefined') module.exports = { initial, step };
else window.game = { initial, step };
