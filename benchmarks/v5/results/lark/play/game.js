'use strict';

const supply = [1, 1, 2, 1, 2, 2];
const dropCommands = ['one', 'two', 'three', 'four'];

function initial() {
  return { turn: 0, row: [0, 0, 0, 0], score: 0, status: 'live', side: 0, flips: 2, pocket: 0, combo: 0 };
}

function settle(state) {
  const packed = state.row.filter(Boolean);
  if (state.side === 1) packed.reverse();

  const result = [];
  let merges = 0;
  for (let i = 0; i < packed.length; i++) {
    if (packed[i] === packed[i + 1]) {
      const tile = packed[i] * 2;
      result.push(tile);
      state.score += tile;
      merges++;
      i++; // A matched pair is consumed once; its output cannot merge again this turn.
    } else {
      result.push(packed[i]);
    }
  }

  while (result.length < 4) result.push(0);
  if (state.side === 1) result.reverse();
  state.row = result;
  if (merges > 0) {
    state.score += state.combo;
    state.combo = Math.min(3, state.combo + 1);
    if (merges === 2) state.flips = Math.min(2, state.flips + 1);
  } else {
    state.combo = 0;
  }
}

function step(state, command) {
  if (state.status !== 'live') return state;

  const next = { ...state, row: [...state.row] };
  const incoming = supply[state.turn % supply.length];
  const slot = dropCommands.indexOf(command);
  if (slot !== -1) {
    if (state.row[slot] !== 0) return state;
    next.row[slot] = incoming;
  } else if (command === 'flip') {
    if (state.flips === 0) return state;
    next.flips--;
    next.side = 1 - state.side;
  } else if (command === 'swap') {
    if (state.pocket !== 0) {
      const open = state.side === 0 ? state.row.indexOf(0) : state.row.lastIndexOf(0);
      if (open === -1) return state;
      next.row[open] = state.pocket;
    }
    next.pocket = incoming;
  } else {
    return state;
  }

  settle(next);
  next.turn++;
  const noMove = !next.row.includes(0) && next.flips === 0 && next.pocket !== 0;
  if (next.score >= 25) next.status = 'won';
  else if (next.turn >= 10 || noMove) next.status = 'lost';
  return next;
}

if (typeof module !== 'undefined') module.exports = { initial, step };
else window.game = { initial, step };
