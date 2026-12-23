'use strict';

const assert = require('node:assert/strict');
const { initial, step } = require('./play/game.js');

const commands = ['one', 'two', 'three', 'four', 'flip', 'swap'];
const start = {
  turn: 0, row: [0, 0, 0, 0], score: 0, status: 'live',
  side: 0, flips: 2, pocket: 0, combo: 0
};

function apply(state, command) {
  const snapshot = JSON.parse(JSON.stringify(state));
  const next = step(state, command);
  assert.deepEqual(state, snapshot, `Input changed on ${command}`);
  return next;
}

function instruct(history, expected) {
  let state = initial();
  for (const command of history.split(' ').filter(Boolean)) {
    assert.equal(state.status, 'live', `Premature end during ${history}`);
    const next = apply(state, command);
    assert.equal(next.turn, state.turn + 1, `Expected legal ${command} during ${history}`);
    state = next;
  }
  assert.deepEqual(state, { ...start, ...expected }, history);
  return state;
}

function reject(state, ...actions) {
  for (const action of actions) {
    assert.deepEqual(apply(state, action), state, `Expected rejection: ${action}`);
  }
}

assert.deepEqual(initial(), start);
reject(initial(), 'restart', 'invalid', null, undefined);

// Physical slots, stable packing, occupied-slot rejection and first merge.
const first = instruct('four', { turn: 1, row: [1, 0, 0, 0] });
reject(first, 'one');
instruct('four three', { turn: 2, row: [2, 0, 0, 0], score: 2, combo: 1 });
instruct('four three four', { turn: 3, row: [4, 0, 0, 0], score: 7, combo: 2 });

// Flip toggles the packing side, spends a charge, skips supply and resets combo when no merge occurs.
instruct('one two flip', {
  turn: 3, row: [0, 0, 0, 2], score: 2, side: 1, flips: 1
});
instruct('flip one', { turn: 2, row: [0, 0, 0, 1], side: 1, flips: 1 });
const exhausted = instruct('flip flip', { turn: 2, flips: 0 });
reject(exhausted, 'flip');
instruct('flip flip four', { turn: 3, row: [2, 0, 0, 0], flips: 0 });

// Empty pocket banks only; a filled pocket is exchanged nearest the packing side.
instruct('swap', { turn: 1, pocket: 1 });
instruct('swap swap', { turn: 2, row: [1, 0, 0, 0], pocket: 1 });
instruct('one swap two three swap', {
  turn: 5, row: [1, 2, 2, 0], score: 2, pocket: 2, combo: 1
});
instruct('one flip swap swap', {
  turn: 4, row: [0, 0, 2, 1], side: 1, flips: 1, pocket: 1
});

// Direction determines which two tiles in a triple merge; the third remains.
instruct('one swap two three swap four', {
  turn: 6, row: [1, 4, 2, 0], score: 7, pocket: 2, combo: 2
});
instruct('one swap two flip swap one', {
  turn: 6, row: [0, 0, 2, 4], score: 7, side: 1, flips: 1, pocket: 2, combo: 2
});

// Single-scan results do not cascade, and either non-drop command can settle them next turn.
instruct('one two two swap two three', {
  turn: 6, row: [4, 4, 0, 0], score: 11, pocket: 1, combo: 1
});
instruct('one swap two flip swap', {
  turn: 5, row: [0, 0, 2, 2], score: 2, side: 1, flips: 1, pocket: 2, combo: 1
});
instruct('one swap two three swap flip', {
  turn: 6, row: [0, 0, 1, 4], score: 7, side: 1, flips: 1, pocket: 2, combo: 2
});
instruct('one two two flip one one swap', {
  turn: 7, row: [0, 0, 0, 8], score: 20, side: 1, flips: 1, pocket: 1, combo: 2
});

// Consecutive merges raise combo to three, then hold there. Score 24 still plays on.
instruct('one swap two three swap four swap', {
  turn: 7, row: [1, 4, 4, 0], score: 13, pocket: 1, combo: 3
});
instruct('one swap two three swap four swap four', {
  turn: 8, row: [1, 8, 1, 0], score: 24, pocket: 1, combo: 3
});

// Two disjoint pairs score both merges, add the previous combo only once, and restore a flip.
instruct('one two two swap two swap four swap four', {
  turn: 9, row: [8, 4, 0, 0], score: 28, status: 'won', pocket: 1, combo: 3
});
const restored = instruct('one two two flip one swap one one one swap', {
  turn: 10, row: [0, 0, 4, 8], score: 28, status: 'won', side: 1, pocket: 1, combo: 3
});

// A full row is live with a flip available, even if the pocket is occupied.
const flipOnly = instruct('one swap two three four', {
  turn: 5, row: [1, 2, 1, 2], pocket: 1
});
reject(flipOnly, 'one', 'two', 'three', 'four', 'swap');
instruct('one swap two three four flip', {
  turn: 6, row: [1, 2, 1, 2], side: 1, flips: 1, pocket: 1
});

// A full row with no flips survives while the pocket is empty; banking is the last action.
const swapOnly = instruct('one flip one one one flip', {
  turn: 6, row: [2, 1, 2, 1], flips: 0
});
reject(swapOnly, 'one', 'two', 'three', 'four', 'flip');
const earlyLoss = instruct('one flip one one one flip swap', {
  turn: 7, row: [2, 1, 2, 1], status: 'lost', flips: 0, pocket: 1
});

// Final-turn loss with an open slot and victory precedence at turn ten.
const timeout = instruct('one two two two flip one flip four four four', {
  turn: 10, row: [2, 8, 1, 0], score: 24, status: 'lost', flips: 0, combo: 3
});
const finalWin = instruct('one two two flip one one one one swap swap', {
  turn: 10, row: [0, 0, 4, 8], score: 28, status: 'won', side: 1, flips: 1, pocket: 1, combo: 1
});
for (const state of [restored, earlyLoss, timeout, finalWin]) {
  reject(state, ...commands, 'invalid', 'restart');
}

assert.deepEqual(initial(), start);
console.log('Kiln Nine engine scenarios passed.');
