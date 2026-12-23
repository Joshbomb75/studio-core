'use strict';

const drops = ['one', 'two', 'three', 'four'];
const supply = [1, 1, 2, 1, 2, 2];

function initial() {
  return {
    turn: 0,
    row: [0, 0, 0, 0],
    score: 0,
    status: 'live',
    side: 0,
    flips: 2,
    pocket: 0,
    combo: 0
  };
}

function step(state, command) {
  if (state.status !== 'live') return state;

  const s = { ...state, row: [...state.row] };
  const nextTile = supply[s.turn % supply.length];
  const slot = drops.indexOf(command);

  if (slot !== -1) {
    if (s.row[slot] !== 0) return state;
    s.row[slot] = nextTile;
  } else if (command === 'flip') {
    if (s.flips === 0) return state;
    s.flips--;
    s.side = 1 - s.side;
  } else if (command === 'swap') {
    if (s.pocket !== 0) {
      const open = s.side === 0 ? s.row.indexOf(0) : s.row.lastIndexOf(0);
      if (open === -1) return state;
      s.row[open] = s.pocket;
    }
    s.pocket = nextTile;
  } else {
    return state;
  }

  // Scan only the original packed tiles, so merge results cannot merge again.
  const packed = s.row.filter(Boolean);
  if (s.side === 1) packed.reverse();
  const settled = [];
  let merges = 0;
  for (let i = 0; i < packed.length; i++) {
    const tile = packed[i];
    if (tile === packed[i + 1]) {
      const combined = tile * 2;
      settled.push(combined);
      s.score += combined;
      merges++;
      i++;
    } else {
      settled.push(tile);
    }
  }

  while (settled.length < 4) settled.push(0);
  s.row = s.side === 0 ? settled : settled.reverse();

  if (merges) {
    s.score += s.combo;
    s.combo = Math.min(3, s.combo + 1);
  } else {
    s.combo = 0;
  }
  if (merges === 2) s.flips = Math.min(2, s.flips + 1);

  s.turn++;
  const stuck = !s.row.includes(0) && s.flips === 0 && s.pocket !== 0;
  s.status = s.score >= 25 ? 'won' : s.turn >= 10 || stuck ? 'lost' : 'live';
  return s;
}

if (typeof module !== 'undefined') module.exports = { initial, step };
else window.game = { initial, step };
