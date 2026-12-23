'use strict';
const assert = require('node:assert/strict');
const { initial, step } = require('./play/game.js');

const commands = ['one', 'two', 'three', 'four', 'flip', 'swap'];
const expected = (turn, row, score, side, flips, pocket, combo, status = 'live') =>
  ({ turn, row, score, status, side, flips, pocket, combo });
const start = expected(0, [0, 0, 0, 0], 0, 0, 2, 0, 0);

function transition(state, command) {
  const before = JSON.parse(JSON.stringify(state));
  const after = step(state, command);
  assert.deepEqual(state, before, `input mutated during ${command}`);
  return after;
}

function play(history) {
  let state = initial();
  for (const command of history.split(' ')) {
    const next = transition(state, command);
    assert.equal(next.turn, state.turn + 1, `expected legal move in ${history}: ${command}`);
    state = next;
  }
  return state;
}

function check(history, result) {
  const state = play(history);
  assert.deepEqual(state, result, history);
  return state;
}

function reject(state, ...rejectedCommands) {
  for (const command of rejectedCommands) {
    assert.deepEqual(transition(state, command), state, `expected rejected move: ${command}`);
  }
}

assert.deepEqual(initial(), start);
reject(initial(), 'unknown', '', 'restart', 'ONE');
check('four', expected(1, [1, 0, 0, 0], 0, 0, 2, 0, 0));
reject(play('four'), 'one');
check('four two', expected(2, [2, 0, 0, 0], 2, 0, 2, 0, 1));
check('one two two', expected(3, [4, 0, 0, 0], 7, 0, 2, 0, 2));

// Flipping skips supply and moves the same physical tile to the other end.
check('one two flip', expected(3, [0, 0, 0, 2], 2, 1, 1, 0, 0));
check('one two flip one', expected(4, [0, 0, 1, 2], 2, 1, 1, 0, 0));
reject(play('flip flip'), 'flip');

// A fresh bank takes no board position; swapping later inserts the old value.
check('swap', expected(1, [0, 0, 0, 0], 0, 0, 2, 1, 0));
check('one swap swap', expected(3, [2, 0, 0, 0], 2, 0, 2, 2, 1));
check('flip swap swap', expected(3, [0, 0, 0, 1], 0, 1, 1, 2, 0));

// A freshly fused tile must not feed a second pair in either direction.
// Oriented [2,2,4] gives [4,4], which can then merge on a later move.
check('one two two swap two swap four flip', expected(8, [0, 0, 4, 4], 14, 1, 1, 2, 2));
check('one two two flip one swap one one flip', expected(9, [4, 4, 0, 0], 14, 0, 0, 2, 2));
check('one swap two three swap four', expected(6, [1, 4, 2, 0], 7, 0, 2, 2, 2));
check('one swap two flip swap one', expected(6, [0, 0, 2, 4], 7, 1, 1, 2, 2));

// Previous combo is paid once per turn with a merge; a run of merges caps at three.
check('one swap two three swap four swap four', expected(8, [1, 8, 1, 0], 24, 0, 2, 1, 3));
// [4,4,2,2] makes 8 and 4. Add 12+2, not 12+2+2, to 14.
const doubleAtCap = check('one two two swap two swap four swap four', expected(9, [8, 4, 0, 0], 28, 0, 2, 1, 3, 'won'));
// Same double merge toward right restores a spent flip and wins on the final turn.
const lastWin = check('one two two flip one swap one one one swap', expected(10, [0, 0, 4, 8], 28, 1, 2, 1, 3, 'won'));
check('flip flip one swap two two three four swap four', expected(10, [8, 2, 0, 0], 23, 0, 1, 2, 3, 'lost'));

// A full board is still live with either kind of escape, even after all slots fill.
const fullBoth = check('one flip one one one', expected(5, [2, 1, 2, 1], 0, 1, 1, 0, 0));
reject(fullBoth, 'one', 'two', 'three', 'four');
const fullSwap = check('one flip one one one flip', expected(6, [2, 1, 2, 1], 0, 0, 0, 0, 0));
reject(fullSwap, 'one', 'two', 'three', 'four', 'flip');
const fullFlip = check('one flip one one one swap', expected(6, [2, 1, 2, 1], 0, 1, 1, 2, 0));
reject(fullFlip, 'one', 'two', 'three', 'four', 'swap');
const earlyLoss = check('one flip one one one flip swap', expected(7, [2, 1, 2, 1], 0, 0, 0, 1, 0, 'lost'));
check('one flip one one one swap flip', expected(7, [2, 1, 2, 1], 0, 0, 0, 2, 0, 'lost'));
const lastLoss = check('one two two two flip one flip four four four', expected(10, [2, 8, 1, 0], 24, 0, 0, 0, 3, 'lost'));
for (const end of [doubleAtCap, lastWin, earlyLoss, lastLoss]) reject(end, ...commands, 'restart', 'unknown');
assert.deepEqual(initial(), start);

// Independently calculate transitions using physical positions traversed in packing order.
// Explore only genuine histories rooted at initial; rejected moves are verified separately.
function predict(state, command) {
  if (state.status !== 'live') return state;
  const slots = state.row.slice();
  const value = [1, 1, 2, 1, 2, 2][state.turn % 6];
  let { side, flips, pocket, combo, score } = state;
  const physicalSlot = commands.slice(0, 4).indexOf(command);

  if (physicalSlot >= 0) {
    if (slots[physicalSlot]) return state;
    slots[physicalSlot] = value;
  } else if (command === 'flip') {
    if (!flips) return state;
    side ^= 1;
    flips -= 1;
  } else if (command === 'swap') {
    const free = slots.map((tile, i) => tile === 0 ? i : -1).filter(i => i >= 0);
    if (pocket && free.length === 0) return state;
    if (pocket) slots[side ? Math.max(...free) : Math.min(...free)] = pocket;
    pocket = value;
  } else {
    return state;
  }

  const order = side ? [3, 2, 1, 0] : [0, 1, 2, 3];
  const tiles = order.map(i => slots[i]).filter(tile => tile > 0);
  const row = [0, 0, 0, 0];
  let destination = 0;
  let mergedPairs = 0;
  while (tiles.length) {
    let tile = tiles.shift();
    if (tile === tiles[0]) {
      tile += tiles.shift();
      score += tile;
      mergedPairs += 1;
    }
    row[order[destination++]] = tile;
  }
  if (mergedPairs) {
    score += combo;
    combo = combo < 3 ? combo + 1 : 3;
  } else {
    combo = 0;
  }
  if (mergedPairs === 2 && flips < 2) flips++;
  const turn = state.turn + 1;
  let status = 'live';
  if (score >= 25) status = 'won';
  else if (turn === 10 || (destination === 4 && !flips && pocket)) status = 'lost';
  return expected(turn, row, score, side, flips, pocket, combo, status);
}

const key = s => JSON.stringify(Object.keys(start).map(field => s[field]));
const queue = [{ state: initial(), history: [] }];
const seen = new Set([key(queue[0].state)]);
let checked = 0;
for (let i = 0; i < queue.length; i++) {
  const { state, history } = queue[i];
  for (const command of [...commands, 'unknown']) {
    const after = transition(state, command);
    assert.deepEqual(after, predict(state, command), [...history, command].join(' '));
    checked++;
    const fingerprint = key(after);
    if (after.turn === state.turn + 1 && !seen.has(fingerprint)) {
      seen.add(fingerprint);
      queue.push({ state: after, history: [...history, command] });
    }
  }
}
console.log(`Passed exact scenarios and ${checked} transitions across ${seen.size} reachable states.`);
