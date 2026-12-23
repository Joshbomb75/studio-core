'use strict';

const assert = require('node:assert/strict');
const { initial, step } = require('./play/game.js');

const commands = ['west', 'center', 'east', 'rain', 'graft', 'compost'];
const start = {
  turn: 0, beds: [1, 0, 2], water: 4, fruit: 0, status: 'live',
  mulch: 1, shield: [0, 0, 0], chain: 0
};

function apply(state, command) {
  const previous = JSON.parse(JSON.stringify(state));
  const next = step(state, command);
  assert.deepStrictEqual(state, previous, 'The input state changed during ' + command);
  return next;
}

function play(history) {
  let state = initial();
  assert.deepStrictEqual(state, start);
  for (const command of history.split(' ').filter(Boolean)) {
    assert.equal(state.status, 'live', 'History ended before ' + command);
    const next = apply(state, command);
    assert.equal(next.turn, state.turn + 1, 'Expected a legal turn for ' + command);
    state = next;
  }
  return state;
}

function expectState(history, expected) {
  assert.deepStrictEqual(play(history), expected, history);
}

function expectIdle(history, rejected) {
  const state = play(history);
  const expected = JSON.parse(JSON.stringify(state));
  for (const command of rejected) {
    assert.deepStrictEqual(apply(state, command), expected, 'Unexpected action: ' + command + ' after ' + history);
  }
}

assert.deepStrictEqual(initial(), start);
expectIdle('', ['unknown', '', 'restart', null, 'toString']);

// Rain is legal at capacity and even-turn growth comes before harvest.
expectState('rain rain', {
  turn: 2, beds: [3, 0, 0], water: 5, fruit: 2, status: 'live',
  mulch: 2, shield: [0, 0, 0], chain: 1
});

// Single harvest, direction and wraparound of spread.
expectState('west', {
  turn: 1, beds: [0, 1, 2], water: 3, fruit: 2, status: 'live',
  mulch: 2, shield: [0, 0, 0], chain: 1
});
expectState('east', {
  turn: 1, beds: [2, 0, 0], water: 3, fruit: 2, status: 'live',
  mulch: 2, shield: [0, 0, 0], chain: 1
});

// Two or three simultaneous harvests; spread survives the resets but
// cannot trigger another harvest on the same beat.
expectState('west west', {
  turn: 2, beds: [1, 3, 0], water: 2, fruit: 7, status: 'live',
  mulch: 3, shield: [0, 0, 0], chain: 2
});
expectState('center west', {
  turn: 2, beds: [1, 1, 1], water: 2, fruit: 6, status: 'live',
  mulch: 3, shield: [0, 0, 0], chain: 1
});

// Frost follows harvesting and spread. Chain bonus is once per beat;
// fruit below the exhibition target remains live.
expectState('west west west', {
  turn: 3, beds: [0, 0, 0], water: 1, fruit: 13, status: 'live',
  mulch: 3, shield: [0, 0, 0], chain: 3
});
expectState('west west west west', {
  turn: 4, beds: [0, 1, 0], water: 0, fruit: 18, status: 'live',
  mulch: 3, shield: [0, 0, 0], chain: 3
});
expectState('west west west west rain', {
  turn: 5, beds: [0, 1, 0], water: 2, fruit: 18, status: 'live',
  mulch: 3, shield: [0, 0, 0], chain: 0
});
expectIdle('west west west west', ['west', 'center', 'east', 'compost']);
expectIdle('west west west', ['compost']);
expectIdle('west west rain', ['compost']); // enough water but no occupied bed

// Graft rotates the beds, boosts even an empty center, and spends
// mulch before harvesting can replenish it.
expectState('graft', {
  turn: 1, beds: [2, 2, 0], water: 4, fruit: 0, status: 'live',
  mulch: 0, shield: [0, 0, 0], chain: 0
});
expectIdle('graft', ['graft']);
expectState('west graft', {
  turn: 2, beds: [0, 3, 2], water: 3, fruit: 5, status: 'live',
  mulch: 2, shield: [0, 0, 0], chain: 2
});

expectState('rain rain graft', {
  turn: 3, beds: [0, 0, 0], water: 5, fruit: 5, status: 'live',
  mulch: 2, shield: [0, 0, 0], chain: 2
});

// Compost protects occupied beds, refreshes rather than stacks,
// wears down immediately, and survives a harvest.
expectState('compost', {
  turn: 1, beds: [1, 0, 2], water: 2, fruit: 0, status: 'live',
  mulch: 1, shield: [1, 0, 1], chain: 0
});
expectState('compost compost', {
  turn: 2, beds: [3, 0, 0], water: 0, fruit: 2, status: 'live',
  mulch: 2, shield: [1, 0, 1], chain: 1
});
expectIdle('west compost', ['compost']); // occupied but only one water
expectState('west west compost', {
  turn: 3, beds: [1, 0, 0], water: 0, fruit: 11, status: 'live',
  mulch: 3, shield: [1, 1, 0], chain: 3
});

// Rotating a shield changes which plot survives frost.
expectState('west compost graft', {
  turn: 3, beds: [0, 1, 2], water: 1, fruit: 5, status: 'live',
  mulch: 2, shield: [0, 0, 0], chain: 0
});

// The empty west has an expiring shield. Fresh compost must retain
// that protection for the spread from east on the final frost beat.
expectState('west east rain rain graft graft west compost', {
  turn: 8, beds: [0, 1, 3], water: 2, fruit: 11, status: 'live',
  mulch: 3, shield: [1, 1, 1], chain: 1
});
expectState('west east rain rain graft graft west compost compost', {
  turn: 9, beds: [1, 1, 0], water: 0, fruit: 14, status: 'lost',
  mulch: 3, shield: [0, 1, 1], chain: 2
});

// Early win, final-beat win takes priority over loss, and final loss.
const earlyWin = 'west west east rain west';
expectState(earlyWin, {
  turn: 5, beds: [0, 1, 0], water: 2, fruit: 21, status: 'won',
  mulch: 3, shield: [0, 0, 0], chain: 3
});
const fullSeason = 'west west west west rain rain rain rain ';
const deadlineWin = fullSeason + 'center';
const deadlineLoss = fullSeason + 'west';
expectState(deadlineWin, {
  turn: 9, beds: [0, 0, 0], water: 4, fruit: 20, status: 'won',
  mulch: 3, shield: [0, 0, 0], chain: 1
});
expectState(deadlineLoss, {
  turn: 9, beds: [1, 1, 0], water: 4, fruit: 18, status: 'lost',
  mulch: 3, shield: [0, 0, 0], chain: 0
});
for (const ended of [earlyWin, deadlineWin, deadlineLoss]) {
  expectIdle(ended, [...commands, 'unknown']);
}

assert.deepStrictEqual(initial(), start);
console.log('Frost Orchard engine cases passed.');
